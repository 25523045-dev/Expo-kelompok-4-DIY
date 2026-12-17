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

    try {
        $pdo = getDbConnection();

        // --- 1. AMBIL ULASAN (GET ?destinasi_id=1 atau semua) ---
        if ($method === 'GET') {
            $destId = isset($_GET['destinasi_id']) ? (int) $_GET['destinasi_id'] : 0;

            if ($destId > 0) {
                $stmt = $pdo->prepare('
                    SELECT id, destinasi_id, nama, badge, rating, tipe, komentar, helpful, created_at
                    FROM ulasan
                    WHERE destinasi_id = :destinasi_id
                    ORDER BY created_at DESC, id DESC
                ');
                $stmt->execute([':destinasi_id' => $destId]);
            } else {
                $stmt = $pdo->query(' 
                    SELECT id, destinasi_id, nama, badge, rating, tipe, komentar, helpful, created_at 
                    FROM ulasan
                    ORDER BY created_at DESC, id DESC
                ');
            }
  
            $rows = array_map(static function (array $r): array {
                return [
                    'id'           => 'db-' . $r['id'], 
                    'db_id'        => (int) $r['id'],
                    'destinasi_id' => (int) $r['destinasi_id'],
                    'nama'         => $r['nama'], 
                    'badge'        => $r['badge'], 
                    'rating'       => (int) $r['rating'],
                    'tipe'         => $r['tipe'],
                    'komentar'     => $r['komentar'],
                    'helpful'      => (int) $r['helpful'], 
                    'tanggal'      => date('d M Y', strtotime($r['created_at'])),
                    'isUserReview' => true,
                ];
            }, $stmt->fetchAll());
  
            sendJson(['success' => true, 'ulasan' => $rows]);
        } 
  
        $raw   = file_get_contents('php://input');
        $input = json_decode($raw ?: '{}', true);
        if (!is_array($input)) {
            $input = $_POST;
        } 
  
        // --- 2. HAPUS ULASAN UNTUK MODERASI STAF (DELETE ?id=...) ---
        if ($method === 'DELETE') {
            $rawId = (string) ($_GET['id'] ?? $input['id'] ?? '');
            $dbId  = (int) str_replace('db-', '', $rawId); 
            if ($dbId <= 0) {
                sendJson(['error' => 'ID ulasan tidak valid.'], 400);
            }
            $stmt = $pdo->prepare('DELETE FROM ulasan WHERE id = :id');
            $stmt->execute([':id' => $dbId]);
            sendJson(['success' => true, 'message' => 'Ulasan berhasil dihapus.', 'id' => $dbId]);
        }
  
        // --- 3. TAMBAH ULASAN BARU ATAU TOMBOL "MEMBANTU" (POST) --- 
        if ($method === 'POST') {
            $action = strtolower(trim((string) ($input['action'] ?? 'create')));
  
            if ($action === 'helpful') {
                $rawId = (string) ($input['id'] ?? '');
                $dbId  = (int) str_replace('db-', '', $rawId);
                if ($dbId <= 0) {
                    sendJson(['error' => 'ID ulasan tidak valid.'], 400);
                }
                $pdo->prepare('UPDATE ulasan SET helpful = helpful + 1 WHERE id = :id')
                    ->execute([':id' => $dbId]);
                $count = (int) $pdo->query("SELECT helpful FROM ulasan WHERE id = {$dbId}")->fetchColumn(); 
                sendJson(['success' => true, 'helpful' => $count]);
            }
  
            $destId   = (int) ($input['destinasi_id'] ?? 0); 
            $nama     = trim((string) ($input['nama'] ?? '')); 
            $badge    = trim((string) ($input['badge'] ?? 'Wisatawan'));
            $rating   = max(1, min(5, (int) ($input['rating'] ?? 5)));
            $tipe     = trim((string) ($input['tipe'] ?? 'Solo'));
            $komentar = trim((string) ($input['komentar'] ?? '')); 
  
            if ($destId <= 0 || $nama === '' || $komentar === '') {
                sendJson(['error' => 'Destinasi, nama, dan komentar wajib diisi.'], 400);
            }

            $stmt = $pdo->prepare('
                INSERT INTO ulasan (destinasi_id, nama, badge, rating, tipe, komentar)
                VALUES (:destinasi_id, :nama, :badge, :rating, :tipe, :komentar)
            ');
            $stmt->execute([
                ':destinasi_id' => $destId,
                ':nama'         => $nama,
                ':badge'        => $badge,
                ':rating'       => $rating,
                ':tipe'         => $tipe,
                ':komentar'     => $komentar,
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
                    'badge'        => $badge,
                    'rating'       => $rating,
                    'tipe'         => $tipe,
                    'komentar'     => $komentar,
                    'helpful'      => 0,
                    'tanggal'      => 'Baru saja',
                    'isUserReview' => true,
                ],
            ], 201);
        }

        sendJson(['error' => 'Metode tidak diizinkan.'], 405);
    } catch (Throwable $e) {
        sendJson(['error' => 'Gagal memproses ulasan.', 'details' => $e->getMessage()], 500);
    }