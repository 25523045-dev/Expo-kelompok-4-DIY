<?php
    declare(strict_types=1);

    require_once __DIR__ . '/../config/database.php';

    header('Content-Type: application/json; charset=utf-8');
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');

    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(204);
        exit;
    }

    $method = $_SERVER['REQUEST_METHOD'];

    function ensureReviewColumns(PDO $pdo): void
    {
        try {
            $cols = [];
            foreach ($pdo->query('SHOW COLUMNS FROM ulasan')->fetchAll() as $col) {
                $cols[strtolower((string) $col['Field'])] = true;
            }
            $migrations = [
                'avatar'         => 'ALTER TABLE ulasan ADD COLUMN avatar LONGTEXT NULL AFTER badge',
                'tags'           => "ALTER TABLE ulasan ADD COLUMN tags VARCHAR(255) NOT NULL DEFAULT '' AFTER tipe",
                'foto'           => "ALTER TABLE ulasan ADD COLUMN foto VARCHAR(255) NOT NULL DEFAULT '' AFTER komentar",
                'staff_reply'    => 'ALTER TABLE ulasan ADD COLUMN staff_reply TEXT NULL AFTER helpful',
                'staff_reply_by' => 'ALTER TABLE ulasan ADD COLUMN staff_reply_by VARCHAR(100) NULL AFTER staff_reply',
                'staff_reply_at' => 'ALTER TABLE ulasan ADD COLUMN staff_reply_at TIMESTAMP NULL AFTER staff_reply_by',
            ];
            foreach ($migrations as $name => $sql) {
                if (!isset($cols[$name])) {
                    $pdo->exec($sql);
                }
            }
        } catch (Throwable $_e) {
            // Abaikan jika hak ALTER terbatas; query tetap berjalan pada kolom yang tersedia
        }
    }

    function saveReviewPhoto(PDO $pdo, string $foto): string
    {
        $foto = trim($foto);
        if ($foto === '') {
            return '';
        }

        if (str_starts_with(strtolower($foto), 'data:image/')) {
            $commaPos = strpos($foto, ',');
            if ($commaPos !== false) {
                $meta = strtolower(substr($foto, 0, $commaPos));
                $b64  = substr($foto, $commaPos + 1);
                if (str_contains($meta, ';base64') && preg_match('/^data:image\/(jpeg|jpg|png|webp|gif)/', $meta, $m)) {
                    $ext = $m[1] === 'jpeg' ? 'jpg' : $m[1];
                    $binary = base64_decode(preg_replace('/\s+/', '', $b64), true);
                    if ($binary !== false && strlen($binary) > 100) {
                        $uploadDir = __DIR__ . '/../../assets/images/uploads';
                        if (!is_dir($uploadDir)) {
                            @mkdir($uploadDir, 0755, true);
                        }
                        $fileName = 'rev_' . date('Ymd_His') . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
                        $destPath = $uploadDir . '/' . $fileName;
                        if (is_dir($uploadDir) && @file_put_contents($destPath, $binary) !== false) {
                            return 'assets/images/uploads/' . $fileName;
                        }
                    }
                }
            }
        }

        if (strlen($foto) > 240) {
            try {
                $pdo->exec('ALTER TABLE ulasan MODIFY foto LONGTEXT NOT NULL');
            } catch (Throwable $_e) {}
        }

        return $foto;
    }

    function parseTagsArray(?string $raw): array
    {
        if (!$raw) {
            return [];
        }
        $parts = array_map('trim', explode(',', $raw));
        return array_values(array_filter($parts, static fn(string $t): bool => $t !== ''));
    }

    function formatReviewRow(array $r): array
    {
        $ts = !empty($r['created_unix']) ? (int) $r['created_unix'] : (!empty($r['created_at']) ? (int) strtotime((string) $r['created_at']) : time());
        $replyTs = !empty($r['staff_reply_unix']) ? (int) $r['staff_reply_unix'] : (!empty($r['staff_reply_at']) ? (int) strtotime((string) $r['staff_reply_at']) : 0);
        return [
            'id'            => 'db-' . $r['id'],
            'db_id'         => (int) $r['id'],
            'destinasi_id'  => (int) $r['destinasi_id'],
            'nama'          => (string) $r['nama'],
            'badge'         => (string) ($r['badge'] ?? 'Wisatawan'),
            'avatar'        => (string) ($r['avatar'] ?? ''),
            'rating'        => (int) $r['rating'],
            'tipe'          => (string) ($r['tipe'] ?? 'Solo'),
            'tags'          => parseTagsArray(isset($r['tags']) ? (string) $r['tags'] : ''),
            'komentar'      => (string) $r['komentar'],
            'foto'          => (string) ($r['foto'] ?? ''),
            'helpful'       => (int) ($r['helpful'] ?? 0),
            'staffReply'    => (string) ($r['staff_reply'] ?? ''),
            'staffReplyBy'  => (string) ($r['staff_reply_by'] ?? ''),
            'staffReplyAt'  => $replyTs > 0 ? date('d M Y', $replyTs) : '',
            'createdTs'     => $ts > 0 ? ($ts * 1000) : (time() * 1000),
            'tanggal'       => $ts > 0 ? date('d M Y', $ts) : 'Baru saja',
            'isUserReview'  => true,
        ];
    }

    try {
        $pdo = getDbConnection();
        ensureReviewColumns($pdo);

        // --- 1. AMBIL ULASAN (GET ?destinasi_id=1 atau semua) ---
        if ($method === 'GET') {
            $destId = isset($_GET['destinasi_id']) ? (int) $_GET['destinasi_id'] : 0;

            if ($destId > 0) {
                $stmt = $pdo->prepare('
                    SELECT id, destinasi_id, nama, badge, avatar, rating, tipe, tags, komentar, foto,
                           helpful, staff_reply, staff_reply_by, staff_reply_at, created_at,
                           UNIX_TIMESTAMP(created_at) AS created_unix,
                           UNIX_TIMESTAMP(staff_reply_at) AS staff_reply_unix
                    FROM ulasan
                    WHERE destinasi_id = :destinasi_id
                    ORDER BY created_at DESC, id DESC
                ');
                $stmt->execute([':destinasi_id' => $destId]);
            } else {
                $stmt = $pdo->query('
                    SELECT id, destinasi_id, nama, badge, avatar, rating, tipe, tags, komentar, foto,
                           helpful, staff_reply, staff_reply_by, staff_reply_at, created_at,
                           UNIX_TIMESTAMP(created_at) AS created_unix,
                           UNIX_TIMESTAMP(staff_reply_at) AS staff_reply_unix
                    FROM ulasan
                    ORDER BY created_at DESC, id DESC
                ');
            }

            $rows = array_map('formatReviewRow', $stmt->fetchAll());
            sendJson(['success' => true, 'ulasan' => $rows]);
        }

        $raw   = file_get_contents('php://input');
        $input = json_decode($raw ?: '{}', true);
        if (!is_array($input)) {
            $input = $_POST;
        }

        $action = strtolower(trim((string) ($input['action'] ?? 'create')));

        // --- 2. HAPUS ULASAN UNTUK MODERASI STAF (DELETE atau POST action=delete) ---
        if ($method === 'DELETE' || ($method === 'POST' && $action === 'delete')) {
            $rawId = (string) ($_GET['id'] ?? $input['id'] ?? '');
            $dbId  = (int) str_replace('db-', '', $rawId);
            if ($dbId <= 0) {
                sendJson(['error' => 'ID ulasan tidak valid.'], 400);
            }
            $stmt = $pdo->prepare('DELETE FROM ulasan WHERE id = :id');
            $stmt->execute([':id' => $dbId]);
            sendJson(['success' => true, 'message' => 'Ulasan berhasil dihapus.', 'id' => $dbId]);
        }

        // --- 3. AKSI POST: HELPFUL (+1/-1), REPLY STAF, ATAU TAMBAH ULASAN ---
        if ($method === 'POST') {
            if ($action === 'helpful') {
                $rawId = (string) ($input['id'] ?? '');
                $dbId  = (int) str_replace('db-', '', $rawId);
                $delta = isset($input['delta']) ? (int) $input['delta'] : 1;
                $delta = $delta < 0 ? -1 : 1;
                if ($dbId <= 0) {
                    sendJson(['error' => 'ID ulasan tidak valid.'], 400);
                }
                $stmt = $pdo->prepare('UPDATE ulasan SET helpful = GREATEST(0, helpful + :delta) WHERE id = :id');
                $stmt->execute([':delta' => $delta, ':id' => $dbId]);
                $cntStmt = $pdo->prepare('SELECT helpful FROM ulasan WHERE id = :id');
                $cntStmt->execute([':id' => $dbId]);
                $count = (int) $cntStmt->fetchColumn();
                sendJson(['success' => true, 'helpful' => $count]);
            }

            if ($action === 'reply') {
                $rawId   = (string) ($input['id'] ?? '');
                $dbId    = (int) str_replace('db-', '', $rawId);
                $reply   = mb_substr(trim((string) ($input['reply'] ?? '')), 0, 500);
                $replyBy = mb_substr(trim((string) ($input['reply_by'] ?? 'Staf Dinas Pariwisata')), 0, 100);
                if ($replyBy === '') {
                    $replyBy = 'Staf Dinas Pariwisata';
                }
                if ($dbId <= 0) {
                    sendJson(['error' => 'ID ulasan tidak valid.'], 400);
                }

                if ($reply === '') {
                    $stmt = $pdo->prepare('
                        UPDATE ulasan
                        SET staff_reply = NULL, staff_reply_by = NULL, staff_reply_at = NULL
                        WHERE id = :id
                    ');
                    $stmt->execute([':id' => $dbId]);
                    sendJson([
                        'success'      => true,
                        'staffReply'   => '',
                        'staffReplyBy' => '',
                        'staffReplyAt' => '',
                    ]);
                }

                $stmt = $pdo->prepare('
                    UPDATE ulasan
                    SET staff_reply = :reply, staff_reply_by = :by, staff_reply_at = CURRENT_TIMESTAMP
                    WHERE id = :id
                ');
                $stmt->execute([':reply' => $reply, ':by' => $replyBy, ':id' => $dbId]);
                sendJson([
                    'success'      => true,
                    'staffReply'   => $reply,
                    'staffReplyBy' => $replyBy,
                    'staffReplyAt' => date('d M Y'),
                ]);
            }

            // --- TAMBAH ULASAN BARU ---
            $destId   = (int) ($input['destinasi_id'] ?? 0);
            $nama     = mb_substr(trim((string) ($input['nama'] ?? '')), 0, 100);
            $badge    = mb_substr(trim((string) ($input['badge'] ?? 'Wisatawan')), 0, 80);
            $avatar   = trim((string) ($input['avatar'] ?? ''));
            $rating   = max(1, min(5, (int) ($input['rating'] ?? 5)));
            $tipe     = mb_substr(trim((string) ($input['tipe'] ?? 'Solo')), 0, 30);
            $komentar = mb_substr(trim((string) ($input['komentar'] ?? '')), 0, 600);

            $rawTags = $input['tags'] ?? [];
            if (is_array($rawTags)) {
                $cleanTags = array_slice(
                    array_values(array_filter(array_map(static fn($t): string => mb_substr(trim((string) $t), 0, 36), $rawTags))),
                    0,
                    5
                );
                $tagsStr = implode(', ', $cleanTags);
            } else {
                $tagsStr = mb_substr(trim((string) $rawTags), 0, 255);
                $cleanTags = parseTagsArray($tagsStr);
            }

            if ($destId <= 0 || $nama === '' || $komentar === '') {
                sendJson(['error' => 'Destinasi, nama, dan komentar wajib diisi.'], 400);
            }

            $fotoSaved = saveReviewPhoto($pdo, (string) ($input['foto'] ?? ''));

            $stmt = $pdo->prepare('
                INSERT INTO ulasan (destinasi_id, nama, badge, avatar, rating, tipe, tags, komentar, foto)
                VALUES (:destinasi_id, :nama, :badge, :avatar, :rating, :tipe, :tags, :komentar, :foto)
            ');
            $stmt->execute([
                ':destinasi_id' => $destId,
                ':nama'         => $nama,
                ':badge'        => $badge !== '' ? $badge : 'Wisatawan',
                ':avatar'       => $avatar !== '' ? $avatar : null,
                ':rating'       => $rating,
                ':tipe'         => $tipe !== '' ? $tipe : 'Solo',
                ':tags'         => $tagsStr,
                ':komentar'     => $komentar,
                ':foto'         => $fotoSaved,
            ]);

            $newId = (int) $pdo->lastInsertId();
            sendJson([
                'success' => true,
                'message' => 'Ulasan berhasil disimpan ke database.',
                'ulasan'  => [
                    'id'           => 'db-' . $newId,
                    'db_id'        => $newId,
                    'destinasi_id' => $destId,
                    'nama'         => $nama,
                    'badge'        => $badge !== '' ? $badge : 'Wisatawan',
                    'avatar'       => $avatar,
                    'rating'       => $rating,
                    'tipe'         => $tipe !== '' ? $tipe : 'Solo',
                    'tags'         => $cleanTags,
                    'komentar'     => $komentar,
                    'foto'         => $fotoSaved,
                    'helpful'      => 0,
                    'staffReply'   => '',
                    'staffReplyBy' => '',
                    'staffReplyAt' => '',
                    'createdTs'    => time() * 1000,
                    'tanggal'      => 'Baru saja',
                    'isUserReview' => true,
                ],
            ], 201);
        }

        sendJson(['error' => 'Metode tidak diizinkan.'], 405);
    } catch (Throwable $e) {
        sendJson(['error' => 'Gagal memproses ulasan.', 'details' => $e->getMessage()], 500);
    }
