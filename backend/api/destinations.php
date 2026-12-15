<?php
    declare(strict_types=1);

    require_once __DIR__ . '/../config/database.php';

    setJsonHeaders();

    if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
        sendJson(['error' => 'Metode tidak diizinkan. Gunakan GET.'], 405);
    }

    try {
        $pdo = getDbConnection();

        // 1. Ambil daftar kategori
        $katStmt = $pdo->query('SELECT id, nama_kategori FROM kategori ORDER BY id ASC');
        $kategori = array_map(static function (array $row): array {
            return [
                'id'            => (int) $row['id'],
                'nama_kategori' => $row['nama_kategori'],
            ];
        }, $katStmt->fetchAll());

        // 2. Siapkan filter opsional dari URL (?q=, ?kategori=, ?wilayah=, ?status=, ?max_biaya=)
        $conditions = [];
        $params     = [];

        $q = trim((string) ($_GET['q'] ?? ''));
        if ($q !== '') {
            $conditions[]  = '(d.nama LIKE :q1 OR d.kecamatan LIKE :q2 OR d.deskripsi LIKE :q3)';
            $likeQ         = '%' . $q . '%';
            $params[':q1'] = $likeQ;
            $params[':q2'] = $likeQ;
            $params[':q3'] = $likeQ;
        }

        $katFilter = trim((string) ($_GET['kategori'] ?? ''));
        if ($katFilter !== '' && strtolower($katFilter) !== 'semua') {
            $conditions[]        = 'k.nama_kategori = :kategori';
            $params[':kategori'] = $katFilter;
        }

        $wilayah = trim((string) ($_GET['wilayah'] ?? ''));
        if ($wilayah !== '' && strtolower($wilayah) !== 'semua') {
            $conditions[]       = 'd.kabupaten_kota = :wilayah';
            $params[':wilayah'] = $wilayah;
        }                                                                                                                           
                                                                                                                                    
        $status = trim((string) ($_GET['status'] ?? ''));                                                                           
        if ($status === 'populer' || $status === 'alternatif') {                                                                    
            $conditions[]      = 'd.status_popularitas = :status';                                                                  
            $params[':status'] = $status;                                                                                           
        }                                                                                                                           
                                                                                                                                    
        if (isset($_GET['max_biaya']) && is_numeric($_GET['max_biaya'])) {                                                          
            $conditions[]         = 'd.estimasi_biaya <= :max_biaya';                                                               
            $params[':max_biaya'] = (int) $_GET['max_biaya'];                                                                       
        }                                                                                                                           
                                                                                                                                    
        $sql = '                                                                                                                    
            SELECT                                                                                                                  
                d.id, d.kategori_id, k.nama_kategori AS kategori,                                                                   
                d.nama, d.kabupaten_kota, d.kecamatan, d.alamat,                                                                    
                d.harga_tiket, d.estimasi_biaya, d.durasi_menit,                                                                    
                d.jam_buka, d.deskripsi, d.fasilitas, d.foto,                                                                       
                d.status_popularitas                                                                                                
            FROM destinasi d                                                                                                        
            JOIN kategori k ON d.kategori_id = k.id                                                                                 
        ';                                                                                                                          
                                                                                                                                    
        if ($conditions) {                                                                                                          
            $sql .= ' WHERE ' . implode(' AND ', $conditions);                                                                      
        }
        $sql .= ' ORDER BY d.id ASC';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        $destinasi = array_map(static function (array $row): array {
            return [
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
            ];
        }, $stmt->fetchAll());

        sendJson([
            'metadata' => [
                'proyek'           => 'Sistem Rekomendasi Destinasi Wisata Yogyakarta',
                'kelompok'         => 'Kelompok 4 - Haswa Kost',
                'sumber'           => 'mysql',
                'jumlah_destinasi' => count($destinasi),
            ],
            'kategori'  => $kategori,
            'destinasi' => $destinasi,
        ]);
    } catch (Throwable $e) {
        sendJson([
            'error'   => 'Gagal mengambil data destinasi dari database.',
            'details' => $e->getMessage(),
        ], 500);
    }