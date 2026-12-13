<?php
    declare(strict_types=1);

    require_once __DIR__ . '/../config/database.php';

    setJsonHeaders();

    if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
        sendJson(['error' => 'Metode tidak diizinkan. Gunakan GET.'], 405);
    }

    $id = isset($_GET['id']) ? (int) $_GET['id'] : 0;
    if ($id <= 0) {
        sendJson(['error' => 'Parameter id tidak valid. Contoh: ?id=1'], 400);
    }

    try {
        $pdo = getDbConnection();

        $stmt = $pdo->prepare('
            SELECT
                d.id, d.kategori_id, k.nama_kategori AS kategori,
                d.nama, d.kabupaten_kota, d.kecamatan, d.alamat,
                d.harga_tiket, d.estimasi_biaya, d.durasi_menit,
                d.jam_buka, d.deskripsi, d.fasilitas, d.foto,
                d.status_popularitas
            FROM destinasi d
            JOIN kategori k ON d.kategori_id = k.id
            WHERE d.id = :id
            LIMIT 1
        ');
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();

        if (!$row) {
            sendJson(['error' => 'Destinasi tidak ditemukan.'], 404);
        }

        sendJson([
            'destinasi' => [
                'id'                 => (int) $row['id'],
                'kategori_id'        => (int) $row['kategori_id'],
                'kategori'           => $row['kategori'],
                'nama'               => $row['nama'],
                'kabupaten_kota'     => $row['kabupaten_kota'],
                'kecamatan'          => $row['kecamatan'],
                'alamat'             => $row['alamat'],
                'harga_tiket'        => (int) $row['harga_tiket'],
                'estimasi_biaya'     => (int) $row['estimasi_biaya'],
                'durasi_menit'       => (int) $row['durasi_menit'],
                'jam_buka'           => $row['jam_buka'],
                'deskripsi'          => $row['deskripsi'],
                'fasilitas'          => $row['fasilitas'],
                'foto'               => $row['foto'],
                'status_popularitas' => $row['status_popularitas'],
            ],
        ]);
    } catch (Throwable $e) {
        sendJson([
            'error'   => 'Gagal mengambil detail destinasi.',
            'details' => $e->getMessage(),
        ], 500);
    }