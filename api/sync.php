<?php
declare(strict_types=1);

// Keeps the browsers working on an event in step.
//
// Every list (participants, prizes, winners) is stored per entry, so two people editing different
// entries never undo each other. Each event has a revision that goes up with every change; a browser
// asks for "everything after revision N". The stage templates of the team live under event '*'.

const LISTS = ['participants' => 'peserta', 'prizes' => 'hadiah', 'winners' => 'pemenang', 'looks' => 'template'];
const TEAM_SPACE = '*';
const LOCK_SECONDS = 15;
const MAX_ITEM = 2_000_000;

function valid_id(mixed $id): bool
{
    return is_string($id) && preg_match('/^[A-Za-z0-9._-]{1,64}$/', $id) === 1;
}

function sync(array $s, array $in): array
{
    $client = text($in['client'] ?? '', 40);
    $rejected = [];
    foreach ((array) ($in['ops'] ?? []) as $op) {
        try {
            apply_op($s, (array) $op);
        } catch (Fail $fail) {
            $rejected[] = ['id' => text($op['id'] ?? '', 60), 'reason' => $fail->reason];
        }
    }

    $only = $in['only'] ?? null;
    if (!$s['team']) $only = $s['event_id'];
    if ($only !== null && !valid_id($only)) throw new Fail(400, 'bad-request');

    if ($only !== null || valid_id($in['viewing'] ?? null)) {
        $lock = $in['lock'] ?? '';
        $event = $only ?? $in['viewing'];
        if ($lock === 'take') {
            q('UPDATE events SET lock_by = ?, lock_name = ?, lock_until = ? WHERE id = ? AND (lock_until < ? OR lock_by = ?)',
                [$client, $s['name'], time() + LOCK_SECONDS, $event, time(), $client]);
        } elseif ($lock === 'release') {
            q('UPDATE events SET lock_until = 0 WHERE id = ? AND lock_by = ?', [$event, $client]);
        }
    }
    $viewing = $only ?? (valid_id($in['viewing'] ?? null) ? $in['viewing'] : null);
    if ($s['seen_at'] < time() - 8 || $s['seen_event'] !== $viewing) {
        q('UPDATE sessions SET seen_at = ?, seen_event = ? WHERE token = ?', [time(), $viewing, $s['token']]);
    }

    $events = $only !== null
        ? q('SELECT * FROM events WHERE id IN (?, ?) AND deleted_at IS NULL', [$only, TEAM_SPACE])->fetchAll()
        : q('SELECT * FROM events WHERE deleted_at IS NULL')->fetchAll();
    $since = (array) ($in['since'] ?? []);
    $out = ['events' => [], 'ids' => [], 'lock' => null, 'rejected' => $rejected];
    foreach ($events as $event) {
        $id = $event['id'];
        if ($id !== TEAM_SPACE) $out['ids'][] = $id;
        if ($id === $viewing && $event['lock_until'] >= time()) {
            $out['lock'] = ['name' => $event['lock_name'], 'mine' => $event['lock_by'] === $client];
        }
        $rev = (int) $event['rev'];
        $known = (int) ($since[$id] ?? 0);
        if ($known === $rev) continue;
        $out['events'][] = changes($event, $known > $rev ? 0 : $known);
    }
    return $out;
}

function changes(array $event, int $known): array
{
    $rows = q('SELECT kind, id, seq, data, deleted FROM items WHERE event_id = ? AND rev > ?' . ($known === 0 ? ' AND deleted = 0' : ''), [$event['id'], $known]);
    $up = [];
    $del = [];
    while ($row = $rows->fetch(PDO::FETCH_NUM)) {
        [$kind, $id, $seq, $data, $deleted] = $row;
        if ($deleted) $del[$kind][] = $id;
        else $up[$kind][] = [(float) $seq, json_decode($data)];
    }
    return [
        'id' => $event['id'],
        'rev' => (int) $event['rev'],
        'full' => $known === 0,
        'event' => ['id' => $event['id'], 'name' => $event['name'], 'template' => $event['template'], 'createdAt' => $event['created_at']],
        'up' => (object) $up,
        'del' => (object) $del,
    ];
}

function apply_op(array $s, array $op): void
{
    $eventId = $op['event'] ?? '';
    $kind = $op['kind'] ?? '';
    if ($eventId !== TEAM_SPACE && !valid_id($eventId)) throw new Fail(400, 'bad-request');
    if (($eventId === TEAM_SPACE || $kind === 'create' || $kind === 'drop') ? !$s['team'] : !may_open($s, $eventId)) {
        throw new Fail(403, 'forbidden');
    }
    if (($eventId === TEAM_SPACE) !== ($kind === 'looks')) throw new Fail(400, 'bad-request');
    $imported = $s['team'] && !empty($op['imported']); // moved from a backup: not new work, so no history

    if ($kind === 'create') {
        $made = q('INSERT IGNORE INTO events (id, name, template, created_at) VALUES (?,?,?,?)', [
            $eventId, text($op['name'] ?? '', 60) ?: 'Acara', text($op['template'] ?? '', 20), text($op['createdAt'] ?? '', 30),
        ])->rowCount();
        if ($made) note($eventId, $s, $imported ? 'Memindahkan acara dari file cadangan' : 'Membuat acara');
        return;
    }
    if ($kind === 'drop') {
        q('UPDATE events SET deleted_at = ?, slug = NULL, shared = 0 WHERE id = ? AND deleted_at IS NULL', [time(), $eventId]);
        q('DELETE FROM sessions WHERE event_id = ?', [$eventId]);
        return;
    }

    db()->beginTransaction();
    try {
        // Holding the event's row makes changes to one event happen one after another.
        $event = q('SELECT * FROM events WHERE id = ? AND deleted_at IS NULL FOR UPDATE', [$eventId])->fetch();
        if (!$event) throw new Fail(404, 'gone');
        $rev = (int) $event['rev'] + 1;
        $notes = match (true) {
            $kind === 'event' => rename_event($event, $op),
            $kind === 'settings' => merge_settings($eventId, $rev, (array) ($op['patch'] ?? [])),
            isset(LISTS[$kind]) => merge_list($eventId, $kind, $rev, (array) ($op['up'] ?? []), (array) ($op['del'] ?? [])),
            default => throw new Fail(400, 'bad-request'),
        };
        if ($notes !== null) {
            q('UPDATE events SET rev = ? WHERE id = ?', [$rev, $eventId]);
            if ($eventId !== TEAM_SPACE && !$imported) foreach ($notes as $line) note($eventId, $s, $line);
        }
        db()->commit();
    } catch (Throwable $error) {
        db()->rollBack();
        throw $error;
    }
}

// The functions below return the lines for the history, or null when nothing changed.

function rename_event(array $event, array $op): ?array
{
    $name = text($op['name'] ?? '', 60);
    if ($name === '' || $name === $event['name']) return null;
    q('UPDATE events SET name = ? WHERE id = ?', [$name, $event['id']]);
    return ["Mengganti nama acara menjadi \"$name\""];
}

const SETTING_NAMES = [
    'title' => 'judul', 'spinDuration' => 'lama mengacak', 'allowDuplicate' => 'boleh menang lagi', 'useBib' => 'nomor BIB',
    'drawMode' => 'cara mengundi', 'theme' => 'template layar', 'font' => 'huruf', 'progressStyle' => 'animasi',
    'numbered' => 'nomor urut', 'gridColumns' => 'nama per baris', 'screenMode' => 'ukuran layar', 'screenWidth' => 'ukuran layar',
    'screenHeight' => 'ukuran layar', 'screenFit' => 'penempatan layar', 'backgroundUrl' => 'gambar latar', 'backgroundFit' => 'gambar latar',
    'backgroundPosition' => 'gambar latar', 'backgroundBlur' => 'gambar latar', 'overlayOpacity' => 'gambar latar', 'logoUrl' => 'logo',
    'colorMain' => 'warna', 'colorBase' => 'warna', 'slotBg' => 'warna', 'slotText' => 'warna', 'slotBorder' => 'warna',
    'titleColor' => 'warna', 'prizeTextColor' => 'warna', 'btnColor' => 'warna',
];

function merge_settings(string $eventId, int $rev, array $patch): ?array
{
    $row = q("SELECT data FROM items WHERE event_id = ? AND kind = 'settings' AND id = 's'", [$eventId])->fetchColumn();
    $now = $row === false ? [] : json_decode($row, true);
    $changed = [];
    foreach ($patch as $key => $value) {
        if (!preg_match('/^[A-Za-z]{1,40}$/', (string) $key) || !(is_scalar($value) || $value === null)) continue;
        if (array_key_exists($key, $now) && $now[$key] === $value) continue;
        $now[$key] = $value;
        $changed[] = $key;
    }
    if (!$changed) return null;
    $data = to_json($now);
    if (strlen($data) > MAX_ITEM) throw new Fail(413, 'too-large');
    q("INSERT INTO items (event_id, kind, id, data, rev) VALUES (?, 'settings', 's', ?, ?)
        ON DUPLICATE KEY UPDATE data = VALUES(data), rev = VALUES(rev)", [$eventId, $data, $rev]);
    if ($row === false) return []; // the starting settings of a new event
    $names = array_unique(array_filter(array_map(fn ($key) => SETTING_NAMES[$key] ?? null, $changed)));
    return $names ? ['Mengubah ' . implode(', ', $names)] : [];
}

function merge_list(string $eventId, string $kind, int $rev, array $up, array $del): ?array
{
    $incoming = []; // id -> [position, stored text, entry]
    foreach ($up as $entry) {
        $item = (array) ($entry[1] ?? []);
        $id = (string) ($item['id'] ?? '');
        if (!valid_id($id)) throw new Fail(400, 'bad-request');
        $data = to_json($item);
        if (strlen($data) > MAX_ITEM) throw new Fail(413, 'too-large');
        $incoming[$id] = [(float) ($entry[0] ?? 0), $data, $item];
    }
    $gone = array_values(array_filter(array_map('strval', $del), 'valid_id'));

    $stored = [];
    foreach (array_chunk([...array_map('strval', array_keys($incoming)), ...$gone], 500) as $ids) {
        $rows = q('SELECT id, data FROM items WHERE event_id = ? AND kind = ? AND deleted = 0 AND id IN (' . marks($ids) . ')', [$eventId, $kind, ...$ids]);
        foreach ($rows as $row) $stored[$row['id']] = $row['data'];
    }

    $added = [];
    $edited = [];
    $write = [];
    foreach ($incoming as $id => [$seq, $data, $item]) {
        if (!isset($stored[$id])) $added[] = $item;
        elseif ($stored[$id] !== $data) $edited[] = [json_decode($stored[$id], true), $item];
        else continue;
        array_push($write, $eventId, $kind, (string) $id, $seq, $data, $rev);
    }
    foreach (array_chunk($write, 6 * 300) as $values) {
        q('INSERT INTO items (event_id, kind, id, seq, data, rev) VALUES ' . implode(',', array_fill(0, intdiv(count($values), 6), '(?,?,?,?,?,?)'))
            . ' ON DUPLICATE KEY UPDATE seq = IF(deleted = 1, VALUES(seq), seq), data = VALUES(data), rev = VALUES(rev), deleted = 0', $values);
    }

    $removed = [];
    foreach ($gone as $id) {
        if (isset($stored[$id]) && !isset($incoming[$id])) $removed[$id] = json_decode($stored[$id], true);
    }
    foreach (array_chunk(array_map('strval', array_keys($removed)), 500) as $ids) {
        q('UPDATE items SET deleted = 1, rev = ? WHERE event_id = ? AND kind = ? AND id IN (' . marks($ids) . ')', [$rev, $eventId, $kind, ...$ids]);
    }

    if (!$added && !$edited && !$removed) return null;
    return describe($kind, $added, $edited, array_values($removed));
}

function names(array $items): string
{
    $names = array_map(fn ($item) => text($item['name'] ?? '', 60), array_slice($items, 0, 3));
    $more = count($items) - count($names);
    return implode(', ', $names) . ($more > 0 ? " dan $more lainnya" : '');
}

function describe(string $kind, array $added, array $edited, array $removed): array
{
    $what = LISTS[$kind];
    $lines = [];
    if ($kind === 'winners' && $added) {
        if ($removed) return ['Mengundi ulang ' . text($removed[0]['prizeName'] ?? '', 60) . ': ' . names($removed) . ' diganti ' . names($added)];
        $byPrize = [];
        foreach ($added as $winner) $byPrize[text($winner['prizeName'] ?? '', 60)][] = $winner;
        foreach ($byPrize as $prize => $winners) $lines[] = "Mengundi $prize: " . names($winners);
    } elseif ($added) {
        $lines[] = 'Menambah ' . count($added) . " $what: " . names($added);
    }

    if ($kind === 'participants') {
        $moved = array_filter($edited, fn ($pair) => ($pair[0]['isPresent'] ?? null) !== ($pair[1]['isPresent'] ?? null));
        foreach ([[true, 'hadir'], [false, 'absen']] as [$value, $label]) {
            $group = array_column(array_filter($moved, fn ($pair) => ($pair[1]['isPresent'] ?? null) === $value), 1);
            if ($group) $lines[] = "Menandai $label: " . names($group);
        }
        $edited = array_diff_key($edited, $moved);
    }
    foreach (array_slice($edited, 0, 3) as [$before, $after]) {
        $detail = [];
        if (($before['name'] ?? '') !== ($after['name'] ?? '')) $detail[] = 'menjadi ' . text($after['name'] ?? '', 60);
        if (($before['quota'] ?? null) != ($after['quota'] ?? null)) $detail[] = 'jumlah ' . text($before['quota'] ?? '', 6) . ' menjadi ' . text($after['quota'] ?? '', 6);
        if (($before['image'] ?? '') !== ($after['image'] ?? '')) $detail[] = 'gambar';
        if (($before['prizeName'] ?? '') !== ($after['prizeName'] ?? '')) $detail[] = 'hadiah menjadi ' . text($after['prizeName'] ?? '', 60);
        $lines[] = "Mengubah $what " . text($before['name'] ?? '', 60) . ($detail ? ' (' . implode(', ', $detail) . ')' : '');
    }
    if (count($edited) > 3) $lines[] = 'Mengubah ' . (count($edited) - 3) . " $what lainnya";
    if ($removed) $lines[] = 'Menghapus ' . count($removed) . " $what: " . names($removed);
    return $lines;
}
