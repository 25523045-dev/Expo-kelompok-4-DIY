<?php
    declare(strict_types=1);

    require_once __DIR__ . '/../config/database.php';

    setJsonHeaders();

    function resolveUserId(PDO $pdo, array $src): int
    {
        if (!empty($src['user_id']) && is_numeric($src['user_id'])) {
            return (int) $src['user_id'];
        }
        $username = trim((string) ($src['username'] ?? ''));
        if ($username !== '') {
            $stmt = $pdo->prepare('SELECT id FROM users WHERE username = :u LIMIT 1');
            $stmt->execute([':u' => $username]);
            return (int) ($stmt->fetchColumn() ?: 0);
        }
        return 0;
    }

    try {
        $pdo = getDbConnection();

        // --- 1. AMBIL DAFTAR FAVORIT USER (GET ?username=... atau ?user_id=...) ---
        if ($_SERVER['REQUEST_METHOD'] === 'GET') {
            $userId = resolveUserId($pdo, $_GET);
            if ($userId <= 0) {
                sendJson(['ok' => true, 'favorites' => []]);
            }

            $stmt = $pdo->prepare('SELECT destinasi_id FROM favorit WHERE user_id = :uid ORDER BY created_at DESC');
            $stmt->execute([':uid' => $userId]);
            $ids = array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN));

            sendJson(['ok' => true, 'favorites' => $ids]);
        }

        // --- 2. TOGGLE FAVORIT (POST { username/user_id, destinasi_id }) ---
        if ($_SERVER['REQUEST_METHOD'] === 'POST') {
            $raw   = file_get_contents('php://input');
            $input = json_decode($raw ?: '{}', true);
            if (!is_array($input)) {
                $input = $_POST;
            }

            $userId = resolveUserId($pdo, $input);
            $destId = (int) ($input['destinasi_id'] ?? 0);

            if ($userId <= 0 || $destId <= 0) {
                sendJson(['ok' => false, 'message' => 'User atau destinasi tidak valid.'], 400);
            }

            $cek = $pdo->prepare('SELECT id FROM favorit WHERE user_id = :uid AND destinasi_id = :did LIMIT 1');
            $cek->execute([':uid' => $userId, ':did' => $destId]);
            $existingId = $cek->fetchColumn();

            if ($existingId) {
                $pdo->prepare('DELETE FROM favorit WHERE id = :id')->execute([':id' => $existingId]);
                $isFav = false;
            } else {
                $pdo->prepare('INSERT INTO favorit (user_id, destinasi_id) VALUES (:uid, :did)')
                    ->execute([':uid' => $userId, ':did' => $destId]);
                $isFav = true;
            }

            sendJson(['ok' => true, 'favorited' => $isFav]);
        }

        sendJson(['ok' => false, 'message' => 'Metode tidak diizinkan.'], 405);
    } catch (Throwable $e) {
        sendJson(['ok' => false, 'message' => 'Gagal memproses favorit.', 'details' => $e->getMessage()], 500);
    }