<?php
declare(strict_types=1);

// Uploaded pictures and videos. They arrive in pieces, so the host's upload limit doesn't matter.

const MEDIA_TYPES = [
    'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif', 'image/svg+xml' => 'svg', 'image/avif' => 'avif',
    'video/mp4' => 'mp4', 'video/webm' => 'webm', 'video/quicktime' => 'mov', 'video/ogg' => 'ogv',
];
const MEDIA_ID = '/^[a-f0-9]{32}\.[a-z0-9]{3,4}$/';
const MAX_MEDIA = 210 * 1024 * 1024;

function media_file(string $id): string
{
    $dir = home_dir() . '/spin-media';
    if (!is_dir($dir)) mkdir($dir, 0700);
    return "$dir/$id";
}

function upload_media(array $get): array
{
    $type = (string) ($get['type'] ?? '');
    $size = (int) ($get['size'] ?? 0);
    $offset = (int) ($get['offset'] ?? 0);
    if (!isset(MEDIA_TYPES[$type])) throw new Fail(415, 'bad-type');
    if ($size < 1 || $size > MAX_MEDIA) throw new Fail(413, 'too-large');

    $id = (string) ($get['id'] ?? '');
    if ($offset === 0) {
        clean_media();
        $id = bin2hex(random_bytes(16)) . '.' . MEDIA_TYPES[$type];
        q('INSERT INTO media (id, type, size, created_at) VALUES (?,?,?,?)', [$id, $type, $size, time()]);
    } elseif (!preg_match(MEDIA_ID, $id) || !q('SELECT 1 FROM media WHERE id = ? AND done = 0 AND size = ?', [$id, $size])->fetch()) {
        throw new Fail(404, 'gone');
    }

    $file = fopen(media_file($id), 'c+b');
    fseek($file, $offset);
    $written = (int) stream_copy_to_stream(fopen('php://input', 'rb'), $file, $size - $offset + 1);
    fclose($file);
    $next = $offset + $written;
    if ($next > $size || $written === 0) throw new Fail(400, 'bad-request');
    if ($next === $size) q('UPDATE media SET done = 1 WHERE id = ?', [$id]);
    return ['id' => $id, 'offset' => $next, 'done' => $next === $size];
}

// Deletes events a month after they were removed, and files nothing refers to anymore. New files
// get two days: they may sit in an unsaved draft.
function clean_media(): void
{
    foreach (q('SELECT id FROM events WHERE deleted_at < ?', [time() - 30 * 86400])->fetchAll(PDO::FETCH_COLUMN) as $event) {
        q('DELETE FROM items WHERE event_id = ?', [$event]);
        q('DELETE FROM history WHERE event_id = ?', [$event]);
        q('DELETE FROM events WHERE id = ?', [$event]);
    }
    foreach (q('SELECT id FROM media WHERE created_at < ? LIMIT 200', [time() - 2 * 86400])->fetchAll(PDO::FETCH_COLUMN) as $id) {
        if (q('SELECT 1 FROM items WHERE deleted = 0 AND data LIKE ? LIMIT 1', ["%srv:$id%"])->fetch()) continue;
        q('DELETE FROM media WHERE id = ?', [$id]);
        @unlink(media_file($id));
    }
}

// Names are 128 random bits, so knowing the address is the permission to see the file.
function send_media(string $id): never
{
    $row = preg_match(MEDIA_ID, $id) ? q('SELECT type, size FROM media WHERE id = ? AND done = 1', [$id])->fetch() : null;
    if (!$row || !is_file(media_file($id))) throw new Fail(404, 'gone');
    $size = (int) $row['size'];
    [$from, $to] = [0, $size - 1];
    header('Content-Type: ' . $row['type']);
    header('Cache-Control: public, max-age=31536000, immutable');
    header('Accept-Ranges: bytes');
    header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox"); // an SVG can't run scripts
    if (preg_match('/^bytes=(\d*)-(\d*)$/', $_SERVER['HTTP_RANGE'] ?? '', $m) && $m[1] . $m[2] !== '') {
        if ($m[1] === '') $from = max(0, $size - (int) $m[2]);
        else [$from, $to] = [(int) $m[1], $m[2] === '' ? $to : min($to, (int) $m[2])];
        if ($from > $to) {
            http_response_code(416);
            header("Content-Range: bytes */$size");
            exit;
        }
        http_response_code(206);
        header("Content-Range: bytes $from-$to/$size");
    }
    header('Content-Length: ' . ($to - $from + 1));
    while (ob_get_level()) ob_end_clean();
    set_time_limit(0);
    $file = fopen(media_file($id), 'rb');
    fseek($file, $from);
    for ($left = $to - $from + 1; $left > 0 && !connection_aborted(); $left -= 262144) {
        echo fread($file, min(262144, $left));
        flush();
    }
    exit;
}
