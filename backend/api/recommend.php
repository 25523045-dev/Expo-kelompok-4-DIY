<?php
    declare(strict_types=1);

    require_once __DIR__ . '/../config/database.php';

    setJsonHeaders();

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $raw   = file_get_contents('php://input');
        $input = json_decode($raw ?: '{}', true);
        if (!is_array($input)) {
            $input = $_POST;
        }
    } elseif ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $input = $_GET;
    } else {
        sendJson(['error' => 'Metode tidak diizinkan. Gunakan GET atau POST.'], 405);
    }

    $minat               = trim((string) ($input['minat'] ?? 'Semua'));
    $anggaran            = isset($input['anggaran']) && is_numeric($input['anggaran']) ? max(0, (int) $input['anggaran']) : 35000;
    $lamaKunjunganJam    = isset($input['lama_kunjungan_jam']) && is_numeric($input['lama_kunjungan_jam']) ? max(0.5, (float)
    $input['lama_kunjungan_jam']) : 2.0;
    $prioritasAlternatif = filter_var($input['prioritas_alternatif'] ?? true, FILTER_VALIDATE_BOOLEAN);
    $strictBudget        = filter_var($input['strict_budget'] ?? false, FILTER_VALIDATE_BOOLEAN);
    $limit               = isset($input['limit']) && is_numeric($input['limit']) ? max(3, min(25, (int) $input['limit'])) : 5;

    $waktuMenit = $lamaKunjunganJam * 60;

    function formatRp(int $amount): string
    {
        return 'Rp' . number_format($amount, 0, ',', '.');
    }

    try {
        $pdo = getDbConnection();

        $stmt = $pdo->query('
            SELECT
                d.id, d.kategori_id, k.nama_kategori AS kategori,
                d.nama, d.kabupaten_kota, d.kecamatan, d.alamat,
                d.harga_tiket, d.estimasi_biaya, d.durasi_menit,
                d.jam_buka, d.deskripsi, d.fasilitas, d.foto,
                d.status_popularitas
            FROM destinasi d
            JOIN kategori k ON d.kategori_id = k.id
        ');
  
        $hasil = []; 
  
        foreach ($stmt->fetchAll() as $row) {
            $biaya      = (int) $row['estimasi_biaya'];
            $hargaTiket = (int) $row['harga_tiket'];
            $durasi     = (int) $row['durasi_menit'];
            $alasan     = [];
  
            // 1. Skor Minat / Kategori (maks. 45)
            $skorMinat = 0;
            if ($minat === $row['kategori']) {
                $skorMinat = 45;
                $alasan[]  = "Sesuai minat {$row['kategori']}";
            } elseif ($minat === 'Semua') {
                $skorMinat = 35; 
                $alasan[]  = "Pilihan lintas kategori ({$row['kategori']})"; 
            }
  
            // 2. Skor Anggaran (maks. 30)
            $skorAnggaran = 0;
            $masukBudget  = false;
            if ($anggaran === 0) { 
                if ($biaya === 0) {
                    $skorAnggaran = 30;
                    $masukBudget  = true;
                    $alasan[]     = 'Gratis, sesuai anggaran Rp0';
                } elseif ($hargaTiket === 0) {
                    $skorAnggaran = 25;
                    $masukBudget  = true;
                    $alasan[]     = 'Tiket masuk gratis (estimasi parkir/jajan ' . formatRp($biaya) . ')';
                } elseif ($biaya <= 10000) {
                    $skorAnggaran = 10;
                    $alasan[]     = 'Opsi hemat (' . formatRp($biaya) . ')';
                } else {
                    $alasan[]     = 'Di atas anggaran Rp0 (' . formatRp($biaya) . ')';
                }
            } elseif ($biaya <= $anggaran) {
                $skorAnggaran = 30;
                $masukBudget  = true;
                $alasan[]     = 'Masuk anggaran (estimasi ' . formatRp($biaya) . ')';
            } elseif ($biaya <= $anggaran * 1.2) {
                $skorAnggaran = 15; 
                $alasan[]     = 'Sedikit di atas anggaran (' . formatRp($biaya) . ')'; 
            } else {
                $alasan[]     = 'Melebihi anggaran (' . formatRp($biaya) . ')';
            }

            if ($strictBudget && !$masukBudget) {
                continue;
            } 
  
            // 3. Skor Durasi (maks. 25) 
            $skorDurasi = 0;
            if ($durasi <= $waktuMenit && $durasi >= 0.5 * $waktuMenit) { 
                $skorDurasi = 25;
                $alasan[]   = "Pas untuk waktu {$lamaKunjunganJam} jam ({$durasi} menit)";
            } elseif ($durasi < 0.5 * $waktuMenit) {
                $skorDurasi = 15;
                $alasan[]   = "Kunjungan singkat ({$durasi} menit)";
            } elseif ($durasi <= $waktuMenit + 30) {
                $skorDurasi = 10;
                $alasan[]   = "Sedikit melebihi waktu ({$durasi} menit)"; 
            } 
  
            // 4. Bonus Destinasi Alternatif (+5 jika aktif)
            $bonusAlternatif = ($prioritasAlternatif && $row['status_popularitas'] === 'alternatif') ? 5 : 0;
            if ($row['status_popularitas'] === 'alternatif') {
                $alasan[] = 'Destinasi alternatif yang lebih tenang';
            }
  
            $skorTotal = $skorMinat + $skorAnggaran + $skorDurasi + $bonusAlternatif;
  
            $hasil[] = [
                'id'                 => (int) $row['id'],
                'kategori'           => $row['kategori'],
                'nama'               => $row['nama'],
                'kabupaten_kota'     => $row['kabupaten_kota'],
                'kecamatan'          => $row['kecamatan'],
                'harga_tiket'        => $hargaTiket,
                'estimasi_biaya'     => $biaya,
                'durasi_menit'       => $durasi,
                'status_popularitas' => $row['status_popularitas'],
                'masuk_budget'       => $masukBudget,
                'skor_total'         => $skorTotal,
                'skor_persen'        => min(100, $skorTotal),
                'alasan'             => implode(' • ', $alasan),
            ];
        }

        usort($hasil, static function (array $a, array $b) use ($prioritasAlternatif): int {
            if ($b['skor_total'] !== $a['skor_total']) {
                return $b['skor_total'] <=> $a['skor_total'];
            }
            if ($prioritasAlternatif && $a['status_popularitas'] !== $b['status_popularitas']) {
                return $a['status_popularitas'] === 'alternatif' ? -1 : 1;
            }
            return $a['estimasi_biaya'] <=> $b['estimasi_biaya'];
        });

        sendJson([
            'preferensi' => [
                'minat'                => $minat,
                'anggaran'             => $anggaran,
                'lama_kunjungan_jam'   => $lamaKunjunganJam,
                'prioritas_alternatif' => $prioritasAlternatif,
            ],
            'total_ditemukan' => count($hasil),
            'rekomendasi'     => array_slice($hasil, 0, $limit),
        ]);
    } catch (Throwable $e) {
        sendJson([
            'error'   => 'Gagal menghitung rekomendasi.',
            'details' => $e->getMessage(),
        ], 500);
    }