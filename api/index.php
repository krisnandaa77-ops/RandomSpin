<?php
declare(strict_types=1);

require __DIR__ . '/lib.php';
require __DIR__ . '/sync.php';
require __DIR__ . '/media.php';

// sha256 of the random setup key. The key installs the app and creates the first account, and does
// nothing once an account exists.
const SETUP_KEY_HASH = '5171b28a6a4c4934de0414460ebbef430b2f2307e9ab1d0f66175bd0f0bd61f0';

const RESERVED_SLUGS = ['admin', 'api', 'media', 'assets', 'spin', 'masuk', 'mulai', 'tim', 'fonts', 'login', 'index', 'www'];
const MIN_PASSWORD = 8;

ini_set('display_errors', '0');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function reply(array $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    $body = to_json($data);
    if (strlen($body) > 2000 && str_contains($_SERVER['HTTP_ACCEPT_ENCODING'] ?? '', 'gzip') && !ini_get('zlib.output_compression')) {
        header('Content-Encoding: gzip');
        $body = gzencode($body, 5);
    }
    echo $body;
    exit;
}

function body(): array
{
    $data = json_decode((string) file_get_contents('php://input'), true, 32);
    return is_array($data) ? $data : throw new Fail(400, 'bad-request');
}

function check_setup_key(mixed $key): void
{
    if (!is_string($key) || !hash_equals(SETUP_KEY_HASH, hash('sha256', $key))) throw new Fail(403, 'bad-key');
}

function who(?array $s): array
{
    if (!$s) return ['role' => null];
    if (!$s['team']) return ['role' => 'operator', 'name' => $s['name'], 'eventId' => $s['event_id']];
    return ['role' => 'team', 'id' => (int) $s['user_id'], 'name' => $s['name'], 'email' => $s['email'], 'owner' => (bool) $s['is_owner']];
}

function password_for(mixed $value): string
{
    if (!is_string($value) || mb_strlen($value) < MIN_PASSWORD || strlen($value) > 200) throw new Fail(422, 'weak-password');
    return password_hash($value, PASSWORD_DEFAULT);
}

function add_user(array $in, bool $owner): int
{
    $email = mb_strtolower(text($in['email'] ?? '', 190));
    $name = text($in['name'] ?? '', 60);
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || $name === '') throw new Fail(422, 'bad-account');
    $password = password_for($in['password'] ?? null);
    if (q('SELECT 1 FROM users WHERE email = ?', [$email])->fetch()) throw new Fail(409, 'email-taken');
    q('INSERT INTO users (email, name, password, is_owner, created_at) VALUES (?,?,?,?,?)', [$email, $name, $password, $owner ? 1 : 0, time()]);
    return (int) db()->lastInsertId();
}

function need_event(mixed $id): array
{
    $event = valid_id($id) ? q('SELECT * FROM events WHERE id = ? AND deleted_at IS NULL', [$id])->fetch() : null;
    return $event ?: throw new Fail(404, 'gone');
}

function share_state(array $event, bool $team): array
{
    return ['slug' => $event['slug'], 'shared' => (bool) $event['shared'], 'pin' => $team ? unseal($event['pin']) : null];
}

// ----- What each address does -----

function install(array $in): array
{
    check_setup_key($in['key'] ?? null);
    if (config()) throw new Fail(409, 'installed');
    $c = [
        'db_host' => text($in['db_host'] ?? '', 100) ?: 'localhost',
        'db_port' => (int) ($in['db_port'] ?? 3306),
        'db_name' => text($in['db_name'] ?? '', 100),
        'db_user' => text($in['db_user'] ?? '', 100),
        'db_password' => (string) ($in['db_password'] ?? ''),
        'secret' => bin2hex(random_bytes(32)),
    ];
    try {
        $db = connect($c);
    } catch (PDOException $error) {
        throw new Fail(422, 'no-database', $error->getMessage());
    }
    $schema = str_replace("\r\n", "\n", file_get_contents(__DIR__ . '/schema.sql'));
    foreach (array_filter(array_map('trim', explode(";\n", $schema))) as $statement) $db->exec($statement);
    $file = home_dir() . '/spin-config.php';
    if (@file_put_contents($file, '<?php return ' . var_export($c, true) . ";\n") === false) throw new Fail(500, 'cannot-write', home_dir());
    @chmod($file, 0600);
    return ['ok' => true];
}

function first_account(array $in): array
{
    check_setup_key($in['key'] ?? null);
    if (q('SELECT 1 FROM users LIMIT 1')->fetch()) throw new Fail(409, 'installed');
    start_session(add_user($in, true), null, text($in['name'], 60));
    return ['ok' => true];
}

function login(array $in): array
{
    $email = mb_strtolower(text($in['email'] ?? '', 190));
    $keys = ['login-ip:' . client_ip(), 'login:' . mb_substr($email, 0, 100)];
    check_attempts($keys[0], 30, 900);
    check_attempts($keys[1], 10, 900);
    $user = q('SELECT * FROM users WHERE email = ?', [$email])->fetch();
    // Takes as long for an unknown address, so the answer doesn't tell which accounts exist.
    $right = password_verify((string) ($in['password'] ?? ''), $user['password'] ?? password_hash('-', PASSWORD_DEFAULT));
    if (!$user || !$right) {
        failed_attempt(...$keys);
        throw new Fail(401, 'bad-login');
    }
    start_session((int) $user['id'], null, $user['name']);
    return ['ok' => true];
}

function shared_event(string $slug): array
{
    $event = q('SELECT * FROM events WHERE slug = ? AND shared = 1 AND deleted_at IS NULL', [$slug])->fetch();
    return $event ?: throw new Fail(404, 'gone');
}

// Someone opens the link of an event.
function look_up(string $slug): array
{
    $event = shared_event($slug);
    $s = current_session();
    return ['name' => $event['name'], 'eventId' => $s && may_open($s, $event['id']) ? $event['id'] : null];
}

function join_event(array $in): array
{
    $slug = text($in['slug'] ?? '', 40);
    $name = text($in['name'] ?? '', 60);
    if ($name === '') throw new Fail(422, 'no-name');
    $keys = ['pin-ip:' . client_ip() . ':' . $slug, 'pin:' . $slug];
    check_attempts($keys[0], 20, 900);
    check_attempts($keys[1], 300, 3600);
    $event = shared_event($slug);
    $pin = unseal($event['pin']);
    if ($pin === '' || !hash_equals($pin, text($in['pin'] ?? '', 12))) {
        failed_attempt(...$keys);
        throw new Fail(401, 'bad-pin');
    }
    start_session(null, $event['id'], $name);
    note($event['id'], ['name' => $name, 'team' => false], 'Masuk lewat link');
    return ['ok' => true, 'eventId' => $event['id']];
}

function logout(): array
{
    if ($s = current_session()) q('DELETE FROM sessions WHERE token = ?', [$s['token']]);
    set_cookie('', 1);
    return ['ok' => true];
}

function share(array $s, array $in): array
{
    $event = need_event($in['event'] ?? null);
    $slug = mb_strtolower(text($in['slug'] ?? '', 40));
    $pin = text($in['pin'] ?? '', 12);
    $shared = (bool) ($in['shared'] ?? false);
    if (!preg_match('/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/', $slug)) throw new Fail(422, 'bad-slug');
    if (in_array($slug, RESERVED_SLUGS, true)) throw new Fail(409, 'slug-taken');
    if (!preg_match('/^\d{6}$/', $pin)) throw new Fail(422, 'bad-pin');
    if (q('SELECT 1 FROM events WHERE slug = ? AND id <> ?', [$slug, $event['id']])->fetch()) throw new Fail(409, 'slug-taken');
    q('UPDATE events SET slug = ?, pin = ?, shared = ? WHERE id = ?', [$slug, seal($pin), $shared ? 1 : 0, $event['id']]);
    $newPin = $event['pin'] !== null && unseal($event['pin']) !== $pin;
    // Whoever came in with the old PIN, or through a link that is now off, has to sign in again.
    if ($newPin || !$shared) q('DELETE FROM sessions WHERE event_id = ?', [$event['id']]);
    if ($shared && !$event['shared']) note($event['id'], $s, 'Mengaktifkan link');
    if (!$shared && $event['shared']) note($event['id'], $s, 'Mematikan link');
    if ($newPin) note($event['id'], $s, 'Mengganti PIN');
    return share_state(need_event($event['id']), true);
}

function activity(array $s, mixed $eventId): array
{
    $event = need_event($eventId);
    if (!may_open($s, $event['id'])) throw new Fail(403, 'forbidden');
    return [
        'share' => share_state($event, $s['team']),
        'online' => q('SELECT name, MAX(team) AS team FROM
            (SELECT COALESCE(u.name, s.name) AS name, s.user_id IS NOT NULL AS team FROM sessions s LEFT JOIN users u ON u.id = s.user_id
             WHERE s.seen_event = ? AND s.seen_at > ?) people GROUP BY name ORDER BY name', [$event['id'], time() - 30])->fetchAll(),
        'history' => q('SELECT id, at, actor, team, note FROM history WHERE event_id = ? ORDER BY id DESC LIMIT 200', [$event['id']])->fetchAll(),
    ];
}

function team(): array
{
    return ['users' => q('SELECT id, name, email, is_owner AS owner FROM users ORDER BY id')->fetchAll()];
}

function change_password(array $s, array $in): array
{
    $id = (int) ($in['id'] ?? 0);
    if ($id === (int) $s['user_id']) {
        check_attempts("own:$id", 10, 900);
        if (!password_verify((string) ($in['current'] ?? ''), q('SELECT password FROM users WHERE id = ?', [$id])->fetchColumn())) {
            failed_attempt("own:$id");
            throw new Fail(422, 'bad-login');
        }
    } elseif (!$s['is_owner']) {
        throw new Fail(403, 'owner-only');
    }
    q('UPDATE users SET password = ? WHERE id = ?', [password_for($in['password'] ?? null), $id]);
    q('DELETE FROM sessions WHERE user_id = ? AND token <> ?', [$id, $s['token']]);
    return ['ok' => true];
}

function remove_user(array $s, array $in): array
{
    $id = (int) ($in['id'] ?? 0);
    if ($id === (int) $s['user_id'] && (int) q('SELECT COUNT(*) FROM users')->fetchColumn() > 1) throw new Fail(409, 'own-account');
    q('DELETE FROM sessions WHERE user_id = ?', [$id]);
    q('DELETE FROM users WHERE id = ?', [$id]);
    return ['ok' => true];
}

// ----- Routing -----

try {
    $path = trim((string) parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH), '/');
    $post = ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST';
    if (!$post && str_starts_with($path, 'media/')) send_media(substr($path, 6));

    // A page on another site can't send this header, so it can't act in someone's name.
    if ($post && ($_SERVER['HTTP_X_SPIN'] ?? '') !== '1') throw new Fail(403, 'forbidden');
    $route = ($post ? 'POST ' : 'GET ') . preg_replace('#^api/#', '', $path);

    if (str_starts_with($route, 'GET link/')) reply(look_up(text(substr($route, 9), 40)));
    reply(match ($route) {
        'GET me' => config()
            ? who(current_session()) + ['fresh' => !q('SELECT 1 FROM users LIMIT 1')->fetch()]
            : ['role' => null, 'fresh' => true, 'installed' => false],
        'POST install' => install(body()),
        'POST first' => first_account(body()),
        'POST login' => login(body()),
        'POST logout' => logout(),
        'POST join' => join_event(body()),
        'POST sync' => sync(need_session(), body()),
        'POST media' => need_session() ? upload_media($_GET) : [],
        'GET activity' => activity(need_session(), $_GET['event'] ?? null),
        'POST share' => share(need_team(), body()),
        'GET team' => need_team() ? team() : [],
        'POST team/add' => need_owner() ? ['id' => add_user(body(), false)] : [],
        'POST team/password' => change_password(need_team(), body()),
        'POST team/remove' => remove_user(need_owner(), body()),
        default => throw new Fail(404, 'no-route'),
    });
} catch (Fail $fail) {
    reply(['error' => $fail->reason, 'detail' => $fail->getMessage()], $fail->status);
} catch (Throwable $error) {
    error_log('spin: ' . $error->getMessage() . ' in ' . $error->getFile() . ':' . $error->getLine());
    reply(['error' => 'server'], 500);
}
