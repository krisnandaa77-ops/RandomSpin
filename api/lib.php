<?php
declare(strict_types=1);

// Configuration, database, sessions and small helpers.
// The configuration and uploaded files live next to public_html, where no browser can reach them
// and where a new deploy never touches them.

final class Fail extends Exception
{
    public function __construct(public int $status, public string $reason, string $message = '')
    {
        parent::__construct($message ?: $reason);
    }
}

function home_dir(): string
{
    return getenv('SPIN_HOME') ?: dirname(__DIR__, 2);
}

function config(): ?array
{
    static $config = null;
    $file = home_dir() . '/spin-config.php';
    return $config ??= is_file($file) ? require $file : null;
}

function connect(array $c): PDO
{
    $db = new PDO("mysql:host={$c['db_host']};port={$c['db_port']};dbname={$c['db_name']};charset=utf8mb4", $c['db_user'], $c['db_password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::MYSQL_ATTR_FOUND_ROWS => true, // an UPDATE that changes nothing still counts its row
    ]);
    $db->exec("SET SESSION sql_mode='STRICT_TRANS_TABLES,NO_ENGINE_SUBSTITUTION'");
    return $db;
}

function db(): PDO
{
    static $db = null;
    if ($db === null) {
        if (!config()) throw new Fail(503, 'not-installed');
        $db = connect(config());
    }
    return $db;
}

function q(string $sql, array $params = []): PDOStatement
{
    $statement = db()->prepare($sql);
    $statement->execute($params);
    return $statement;
}

function marks(array $values): string
{
    return implode(',', array_fill(0, count($values), '?'));
}

function to_json(mixed $value): string
{
    return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
}

// One line of plain text from whatever the browser sent.
function text(mixed $value, int $max): string
{
    if (!is_string($value) && !is_int($value) && !is_float($value)) return '';
    return mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string) $value) ?? ''), 0, $max);
}

function is_secure(): bool
{
    return ($_SERVER['HTTPS'] ?? 'off') !== 'off' || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
}

// ----- Secrets. PINs are stored encrypted, not hashed: the team has to be able to read them back. -----

function seal(string $plain): string
{
    $nonce = random_bytes(12);
    $box = openssl_encrypt($plain, 'aes-256-gcm', hex2bin(config()['secret']), OPENSSL_RAW_DATA, $nonce, $tag);
    return base64_encode($nonce . $tag . $box);
}

function unseal(?string $sealed): string
{
    if (!$sealed) return '';
    $raw = base64_decode($sealed);
    $plain = openssl_decrypt(substr($raw, 28), 'aes-256-gcm', hex2bin(config()['secret']), OPENSSL_RAW_DATA, substr($raw, 0, 12), substr($raw, 12, 16));
    return $plain === false ? '' : $plain;
}

// ----- Sessions. A session belongs to a team account, or to an operator of one event. -----

const COOKIE = 'spin_session';
const SESSION_DAYS = 30;

function set_cookie(string $value, int $expires): void
{
    setcookie(COOKIE, $value, ['expires' => $expires, 'path' => '/', 'secure' => is_secure(), 'httponly' => true, 'samesite' => 'Lax']);
}

function start_session(?int $userId, ?string $eventId, string $name): void
{
    $token = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
    $expires = time() + SESSION_DAYS * 86400;
    q('DELETE FROM sessions WHERE expires_at < ?', [time()]);
    q('INSERT INTO sessions (token, user_id, event_id, name, seen_at, expires_at) VALUES (?,?,?,?,?,?)',
        [hash('sha256', $token), $userId, $eventId, $name, time(), $expires]);
    set_cookie($token, $expires);
}

function current_session(): ?array
{
    $token = $_COOKIE[COOKIE] ?? '';
    if (!is_string($token) || $token === '') return null;
    $row = q('SELECT s.*, u.email, u.is_owner, u.name AS user_name FROM sessions s LEFT JOIN users u ON u.id = s.user_id
        WHERE s.token = ? AND s.expires_at > ?', [hash('sha256', $token), time()])->fetch();
    if (!$row) return null;
    $row['team'] = $row['user_id'] !== null;
    if ($row['team']) $row['name'] = $row['user_name'];
    return $row;
}

function need_session(): array
{
    return current_session() ?? throw new Fail(401, 'signed-out');
}

function need_team(): array
{
    $s = need_session();
    return $s['team'] ? $s : throw new Fail(403, 'team-only');
}

function need_owner(): array
{
    $s = need_team();
    return $s['is_owner'] ? $s : throw new Fail(403, 'owner-only');
}

function may_open(array $s, string $eventId): bool
{
    return $s['team'] || $s['event_id'] === $eventId;
}

// ----- Slowing down whoever guesses passwords and PINs -----

function client_ip(): string
{
    return substr($_SERVER['REMOTE_ADDR'] ?? '', 0, 45);
}

function check_attempts(string $key, int $max, int $seconds): void
{
    q('DELETE FROM attempts WHERE at < ?', [time() - 3600]);
    $count = (int) q('SELECT COUNT(*) FROM attempts WHERE k = ? AND at > ?', [$key, time() - $seconds])->fetchColumn();
    if ($count >= $max) throw new Fail(429, 'too-many');
}

function failed_attempt(string ...$keys): void
{
    foreach ($keys as $key) q('INSERT INTO attempts (k, at) VALUES (?, ?)', [$key, time()]);
}

// ----- History -----

function note(string $eventId, array $session, string $text): void
{
    q('INSERT INTO history (event_id, at, actor, team, note) VALUES (?,?,?,?,?)',
        [$eventId, time(), $session['name'], $session['team'] ? 1 : 0, mb_substr($text, 0, 400)]);
}
