<?php
    declare(strict_types=1);

    require_once __DIR__ . '/../config/database.php';

    header('Content-Type: application/json; charset=utf-8');
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');

    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(204);
        exit;
    }

    $method = $_SERVER['REQUEST_METHOD'];
    $raw    = file_get_contents('php://input');
    $input  = json_decode($raw ?: '{}', true);
    if (!is_array($input)) {
        $input = $_POST;
    }

    // Boleh kirim ?id= di URL atau di body JSON
    $id     = isset($_GET['id']) ? (int) $_GET['id'] : (int) ($input['id'] ?? 0);
    $action = strtolower(trim((string) ($input['action'] ?? '')));
  
    if ($method === 'DELETE' || ($method === 'POST' && $action === 'delete')) {
        $mode = 'delete';
    } elseif ($method === 'PUT' || ($method === 'POST' && ($action === 'update' || $id > 0))) {
        $mode = 'update';
    } elseif ($method === 'POST') {
        $mode = 'create';
    } else {
        sendJson(['error' => 'Metode tidak diizinkan. Gunakan POST, PUT, atau DELETE.'], 405);
    }
  
    try {
        $pdo = getDbConnection();
  
        // --- 1. HAPUS DESTINASI ---
        if ($mode === 'delete') {
            if ($id <= 0) {
                sendJson(['error' => 'ID destinasi wajib diisi untuk menghapus.'], 400);
            }
            $stmt = $pdo->prepare('DELETE FROM destinasi WHERE id = :id');
            $stmt->execute([':id' => $id]);
            if ($stmt->rowCount() === 0) {                                                                                          
                sendJson(['error' => 'Destinasi tidak ditemukan.'], 404);
            }
            sendJson(['success' => true, 'message' => 'Destinasi berhasil dihapus.', 'id' => $id]);
        }
  
        // --- 2. VALIDASI INPUT UNTUK TAMBAH / EDIT ---
        $nama           = trim((string) ($input['nama'] ?? ''));
        $kategoriNama   = trim((string) ($input['kategori'] ?? ''));
        $kategoriId     = (int) ($input['kategori_id'] ?? 0);
        $kabupatenKota  = trim((string) ($input['kabupaten_kota'] ?? 'Kota Yogyakarta'));
        $kecamatan      = trim((string) ($input['kecamatan'] ?? ''));
        $alamat         = trim((string) ($input['alamat'] ?? ''));
        $hargaTiket     = max(0, (int) ($input['harga_tiket'] ?? 0));
        $estimasiBiaya  = max(0, (int) ($input['estimasi_biaya'] ?? 0));
        $durasiMenit    = max(15, (int) ($input['durasi_menit'] ?? 60));
        $jamBuka        = trim((string) ($input['jam_buka'] ?? '08:00 - 17:00'));
        $deskripsi      = trim((string) ($input['deskripsi'] ?? ''));
        $fasilitas      = trim((string) ($input['fasilitas'] ?? 'Parkir, Toilet'));
        $foto           = trim((string) ($input['foto'] ?? ''));
        if ($foto === '') {
            $foto = 'assets/images/hero-jogja.jpg';
        }
        $statusPop      = trim((string) ($input['status_popularitas'] ?? 'alternatif'));

        // Simpan upload foto base64 dari Dashboard Admin ke file gambar asli agar ringan & tidak terpotong VARCHAR(255)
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
                        $fileName = 'dest_' . date('Ymd_His') . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
                        $destPath = $uploadDir . '/' . $fileName;
                        if (is_dir($uploadDir) && @file_put_contents($destPath, $binary) !== false) {
                            $foto = 'assets/images/uploads/' . $fileName;
                        }
                    }
                }
            }
        }

        // Jika foto berupa URL sangat panjang atau fallback data URI (>240 karakter), perluas kolom foto otomatis
        if (strlen($foto) > 240) {
            try {
                $pdo->exec('ALTER TABLE destinasi MODIFY foto LONGTEXT NOT NULL');
            } catch (Throwable $_alterErr) {
                // Abaikan jika sudah LONGTEXT atau tidak perlu
            }
        }
  
        if ($nama === '' || $kecamatan === '' || $deskripsi === '') {
            sendJson(['error' => 'Nama, kecamatan, dan deskripsi wajib diisi.'], 400);
        }
        if (!in_array($kabupatenKota, ['Kota Yogyakarta', 'Sleman'], true)) {
            sendJson(['error' => 'Wilayah harus Kota Yogyakarta atau Sleman.'], 400);
        }
        if (!in_array($statusPop, ['populer', 'alternatif'], true)) {
            $statusPop = 'alternatif';
        }
  
        // Cari kategori_id dari nama kategori jika belum berupa angka
        if ($kategoriId <= 0 && $kategoriNama !== '') {
            $katStmt = $pdo->prepare('SELECT id FROM kategori WHERE nama_kategori = :nama LIMIT 1');
            $katStmt->execute([':nama' => $kategoriNama]);
            $kategoriId = (int) ($katStmt->fetchColumn() ?: 0);
        }
        if ($kategoriId <= 0) {
            sendJson(['error' => 'Kategori tidak valid.'], 400);
        }

        $params = [
            ':kategori_id'        => $kategoriId,
            ':nama'               => $nama,
            ':kabupaten_kota'     => $kabupatenKota,
            ':kecamatan'          => $kecamatan,
            ':alamat'             => $alamat !== '' ? $alamat : "{$kecamatan}, {$kabupatenKota}",
            ':harga_tiket'        => $hargaTiket,
            ':estimasi_biaya'     => $estimasiBiaya,
            ':durasi_menit'       => $durasiMenit,
            ':jam_buka'           => $jamBuka,
            ':deskripsi'          => $deskripsi,
            ':fasilitas'          => $fasilitas,
            ':foto'               => $foto,
            ':status_popularitas' => $statusPop,
        ];

        // --- 3. TAMBAH DESTINASI BARU (INSERT) ---
        if ($mode === 'create') {
            $sql = '
                INSERT INTO destinasi (
                    kategori_id, nama, kabupaten_kota, kecamatan, alamat,
                    harga_tiket, estimasi_biaya, durasi_menit, jam_buka,
                    deskripsi, fasilitas, foto, status_popularitas
                ) VALUES (
                    :kategori_id, :nama, :kabupaten_kota, :kecamatan, :alamat,
                    :harga_tiket, :estimasi_biaya, :durasi_menit, :jam_buka,
                    :deskripsi, :fasilitas, :foto, :status_popularitas
                )
            ';
            $pdo->prepare($sql)->execute($params);
            $newId = (int) $pdo->lastInsertId();
            sendJson(['success' => true, 'message' => 'Destinasi berhasil ditambahkan.', 'id' => $newId], 201);
        }

        // --- 4. EDIT DESTINASI (UPDATE) ---
        if ($id <= 0) {
            sendJson(['error' => 'ID destinasi wajib diisi untuk mengubah data.'], 400);
        }
        $params[':id'] = $id;
        $sql = '
            UPDATE destinasi SET
                kategori_id = :kategori_id,
                nama = :nama,
                kabupaten_kota = :kabupaten_kota,
                kecamatan = :kecamatan,
                alamat = :alamat,
                harga_tiket = :harga_tiket,
                estimasi_biaya = :estimasi_biaya,
                durasi_menit = :durasi_menit,
                jam_buka = :jam_buka,
                deskripsi = :deskripsi,
                fasilitas = :fasilitas,
                foto = :foto,
                status_popularitas = :status_popularitas
            WHERE id = :id
        ';
        $pdo->prepare($sql)->execute($params);
        sendJson(['success' => true, 'message' => 'Destinasi berhasil diperbarui.', 'id' => $id]);
    } catch (Throwable $e) {
        sendJson([
            'error'   => 'Gagal memproses data destinasi.',
            'details' => $e->getMessage(),
        ], 500);
    }