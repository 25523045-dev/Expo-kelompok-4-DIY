<?php
    declare(strict_types=1);

    require_once __DIR__ . '/../config/database.php';

    setJsonHeaders();

    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        sendJson(['ok' => false, 'message' => 'Metode tidak diizinkan. Gunakan POST.'], 405);
    }

    $raw   = file_get_contents('php://input');
    $input = json_decode($raw ?: '{}', true);
    if (!is_array($input)) {
        $input = $_POST;
    }

    $action = strtolower(trim((string) ($input['action'] ?? '')));

    function formatUser(array $row): array
    {
        return [
            'id'        => (int) $row['id'],
            'username'  => $row['username'],
            'email'     => $row['email'],
            'nama'      => $row['nama'],
            'role'      => $row['role'],
            'roleLabel' => $row['role_label'],
            'provider'  => $row['provider'],
            'avatar'    => $row['avatar'] ?? '',
        ];
    }
  
    function ensureStaffSeed(PDO $pdo): void
    {
        $defaults = [
            ['wisatawan', 'wisatawan@jogja.id', 'jogja2026', 'Nasywan Kuswanto', 'wisatawan', 'Wisatawan'],
            ['staf_dinpar', 'staf@dinpar.jogjaprov.go.id', 'staf123', 'Staf Dinas Pariwisata', 'staf', 'Staf Dinas Pariwisata'],
            ['admin', 'admin@jogjajelajah.id', 'admin123', 'Administrator Sistem', 'admin', 'Administrator'],
        ];
        $stmt = $pdo->prepare("
            INSERT IGNORE INTO users (username, email, password_hash, nama, role, role_label, provider)
            VALUES (:u, :e, :p, :n, :r, :rl, 'local')
        ");
        foreach ($defaults as [$u, $e, $pass, $n, $r, $rl]) {
            $stmt->execute([
                ':u'  => $u,
                ':e'  => $e,
                ':p'  => password_hash($pass, PASSWORD_DEFAULT),
                ':n'  => $n,
                ':r'  => $r,
                ':rl' => $rl,
            ]);
        }
    }
  
    try {
        $pdo = getDbConnection(); 
        ensureStaffSeed($pdo);
  
        // --- 1. REGISTER WISATAWAN ---
        if ($action === 'register') {
            $nama     = mb_substr(trim((string) ($input['nama'] ?? '')), 0, 50);
            $email    = strtolower(trim((string) ($input['email'] ?? '')));
            $password = (string) ($input['password'] ?? '');
  
            if (mb_strlen($nama) < 2) {
                sendJson(['ok' => false, 'message' => 'Nama lengkap minimal 2 karakter.'], 400);
            }
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) { 
                sendJson(['ok' => false, 'message' => 'Masukkan alamat email yang valid.'], 400); 
            }
            if (strlen($password) < 6) {
                sendJson(['ok' => false, 'message' => 'Kata sandi minimal 6 karakter.'], 400);
            }
  
            $cek = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
            $cek->execute([':email' => $email]);
            if ($cek->fetch()) {
                sendJson(['ok' => false, 'message' => 'Email ini sudah terdaftar. Silakan langsung masuk.'], 409);
            }
  
            $baseUser = preg_replace('/[^a-z0-9_]/', '', explode('@', $email)[0]) ?: ('user' . time()); 
            $username = $baseUser;
            $uCek = $pdo->prepare('SELECT id FROM users WHERE username = :u LIMIT 1');
            $uCek->execute([':u' => $username]);
            if ($uCek->fetch()) {
                $username = $baseUser . '_' . substr((string) time(), -4);
            }
  
            $stmt = $pdo->prepare("
                INSERT INTO users (username, email, password_hash, nama, role, role_label, provider)
                VALUES (:u, :e, :p, :n, 'wisatawan', 'Wisatawan', 'local')
            ");
            $stmt->execute([
                ':u' => $username,
                ':e' => $email, 
                ':p' => password_hash($password, PASSWORD_DEFAULT),
                ':n' => $nama,
            ]);
  
            $newId = (int) $pdo->lastInsertId();
            $row = $pdo->query("SELECT * FROM users WHERE id = {$newId}")->fetch();
            sendJson(['ok' => true, 'user' => formatUser($row)], 201);
        }
  
        // --- 2. LOGIN (EMAIL ATAU USERNAME) ---
        if ($action === 'login') {
            $identifier   = strtolower(trim((string) ($input['identifier'] ?? '')));
            $password     = (string) ($input['password'] ?? '');
            $expectedRole = trim((string) ($input['expectedRole'] ?? ''));
  
            if ($identifier === '' || $password === '') {
                sendJson(['ok' => false, 'message' => 'Mohon isi email/username dan kata sandi.'], 400);
            }
  
            $stmt = $pdo->prepare('SELECT * FROM users WHERE LOWER(username) = :id1 OR LOWER(email) = :id2 LIMIT 1'); 
            $stmt->execute([':id1' => $identifier, ':id2' => $identifier]); 
            $user = $stmt->fetch();                                                                                                 
  
            if (!$user || $user['password_hash'] === '' || !password_verify($password, $user['password_hash'])) {
                sendJson(['ok' => false, 'message' => 'Email/username atau kata sandi tidak cocok.'], 401);
            }

            if ($expectedRole === 'staf' && $user['role'] === 'wisatawan') {
                sendJson(['ok' => false, 'message' => 'Akun ini terdaftar sebagai Wisatawan. Silakan masuk melalui tab Wisatawan.'],
                403);
            }

            sendJson(['ok' => true, 'user' => formatUser($user)]);
        }

        // --- 3. LOGIN GOOGLE ---
        if ($action === 'google') {
            $email  = strtolower(trim((string) ($input['email'] ?? '')));
            $nama   = mb_substr(trim((string) ($input['nama'] ?? '')), 0, 50) ?: explode('@', $email)[0];
            $avatar = trim((string) ($input['avatar'] ?? ''));

            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                sendJson(['ok' => false, 'message' => 'Email Google tidak valid.'], 400);
            }

            $stmt = $pdo->prepare('SELECT * FROM users WHERE email = :email LIMIT 1');
            $stmt->execute([':email' => $email]);
            $user = $stmt->fetch();

            if (!$user) {
                $baseUser = preg_replace('/[^a-z0-9_]/', '', explode('@', $email)[0]) ?: ('google_' . time());
                $username = $baseUser;
                $uCek = $pdo->prepare('SELECT id FROM users WHERE username = :u LIMIT 1');
                $uCek->execute([':u' => $username]);
                if ($uCek->fetch()) {
                    $username = $baseUser . '_' . substr((string) time(), -4);
                }

                $ins = $pdo->prepare("
                    INSERT INTO users (username, email, password_hash, nama, role, role_label, provider, avatar)
                    VALUES (:u, :e, '', :n, 'wisatawan', 'Akun Google', 'google', :av)
                ");
                $ins->execute([':u' => $username, ':e' => $email, ':n' => $nama, ':av' => $avatar]);
                $newId = (int) $pdo->lastInsertId();
                $user = $pdo->query("SELECT * FROM users WHERE id = {$newId}")->fetch();
            } else {
                $upd = $pdo->prepare("UPDATE users SET nama = :n, avatar = COALESCE(NULLIF(:av, ''), avatar) WHERE id = :id");
                $upd->execute([':n' => $nama, ':av' => $avatar, ':id' => (int) $user['id']]);
                $userId = (int) $user['id'];
                $user = $pdo->query("SELECT * FROM users WHERE id = {$userId}")->fetch();
            }

            sendJson(['ok' => true, 'user' => formatUser($user)]);
        }

        // --- 4. UPDATE FOTO PROFIL ---
        if ($action === 'avatar') {
            $username = trim((string) ($input['username'] ?? ''));
            $avatar   = (string) ($input['avatar'] ?? '');
            if ($username === '') {
                sendJson(['ok' => false, 'message' => 'Username tidak valid.'], 400);
            }
            $pdo->prepare('UPDATE users SET avatar = :av WHERE username = :u')
                ->execute([':av' => $avatar, ':u' => $username]);
            sendJson(['ok' => true]);
        }

        sendJson(['ok' => false, 'message' => 'Aksi tidak dikenali.'], 400);
    } catch (Throwable $e) {
        sendJson(['ok' => false, 'message' => 'Gagal memproses akun.', 'details' => $e->getMessage()], 500);
    }