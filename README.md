# Sistem Rekomendasi Destinasi Wisata Yogyakarta & Sleman

Proyek aplikasi web oleh **Kelompok 4 (Haswa Kost) — Kelas B** untuk membantu wisatawan menemukan destinasi wisata di **Kota Yogyakarta** dan **Kabupaten Sleman** sesuai **minat, anggaran, dan waktu kunjungan**, sekaligus memperkenalkan destinasi alternatif/kampung wisata.

---

## Latar Belakang & Masalah
- Informasi destinasi wisata di Yogyakarta masih tersebar di berbagai platform sehingga wisatawan kesulitan mencari dan membandingkan tempat yang cocok secara cepat.
- Kunjungan wisata cenderung menumpuk di destinasi populer saja (Malioboro, Keraton, Taman Pintar, Museum Sonobudoyo, Gembira Loka), sementara banyak destinasi alternatif dan kampung wisata yang belum banyak dikenal.

## Pengguna & Ruang Lingkup MVP Expo
- **Pengguna Utama:** Wisatawan nusantara dan mancanegara.
- **3 Fitur Wajib Expo:**
  1. **Daftar & Detail Destinasi:** Menampilkan deskripsi, lokasi, harga tiket, estimasi biaya, jam buka, durasi, fasilitas, dan foto.
  2. **Pencarian & Filter:** Menyaring destinasi berdasarkan kata kunci, kategori, dan wilayah (`Kota Yogyakarta` / `Sleman`).
  3. **Rekomendasi Personalisasi (Inti):** Mengisi 3 preferensi (**minat, anggaran, lama kunjungan**) + opsi prioritas destinasi alternatif → menampilkan minimal 3 destinasi terurut beserta skor dan alasan singkatnya.

---

## Anggota Kelompok 4 (Haswa Kost)
| NIM | Nama | Peran Awal (P14) |
| :--- | :--- | :--- |
| `25523184` | Fathin Dhaifullah | Project Manager |
| `25523059` | Syahla Nadia Khoirunnisa | Frontend |
| `25523045` | Nasywan Musyaffa' Kuswanto Putra | Backend |
| `25523187` | Dhaffa Arya Wiguna | Backend |

---

## Struktur Folder Proyek

```text
Aplikasi web/
├── README.md                    # Dokumentasi utama proyek & panduan setup
├── .gitignore                   # Daftar file/folder yang diabaikan Git
├── data/
│   └── destinations.json        # Dataset 25 destinasi wisata (Kota Yogyakarta & Sleman)
├── database/
│   ├── schema.sql               # Struktur database & tabel MySQL (kategori, destinasi)
│   └── seed.sql                 # Data awal 6 kategori & 25 destinasi untuk di-import
├── docs/
│   └── rumus-rekomendasi.md     # Detail rumus skor kecocokan & contoh simulasi
├── frontend/                    # Kode antarmuka web (HTML/CSS/JS)
├── backend/                     # Kode API & logika rekomendasi
└── assets/
    └── images/                  # Foto destinasi (mengacu pada kolom `foto` di data)
```

---

## Ringkasan Aturan Skor Rekomendasi

Sistem menggunakan **Weighted Scoring (skala 0–100)** berdasarkan 3 preferensi pengguna:
1. **Kecocokan Minat / Kategori (maks. 45 poin):** Cocok kategori = `+45`, pilih "Semua" = `+35`, tidak cocok = `0`.
2. **Kecocokan Anggaran (maks. 30 poin):** `estimasi_biaya <= anggaran` = `+30`, melebihi maks. 20% = `+15`, selebihnya = `0`.
3. **Kecocokan Durasi (maks. 25 poin):** `durasi_menit` pas dengan waktu tersedia (`50%–100%` waktu user) = `+25`, terlalu singkat = `+15`, melebihi ≤ 30 menit = `+10`, selebihnya = `0`.
4. **Fitur Pembeda (Prioritas Destinasi Alternatif):** Jika diaktifkan, destinasi berstatus `alternatif` mendapat bonus `+5` poin (skor tampilan dibatasi maks. `100%`) agar destinasi non-mainstream lebih terekspos.

Detail lengkap rumus dan contoh perhitungannya ada di [docs/rumus-rekomendasi.md](docs/rumus-rekomendasi.md).

---

## Cara Import Database ke MySQL (XAMPP)

1. Buka **XAMPP Control Panel**, lalu klik **Start** pada modul **Apache** dan **MySQL**.
2. Buka browser dan masuk ke **phpMyAdmin**: `http://localhost/phpmyadmin`.
3. Klik tab **Import** (atau buat database bernama `wisata_jogja_db` terlebih dahulu).
4. Pilih file `database/schema.sql`, lalu klik **Import / Go** untuk membuat tabel `kategori` dan `destinasi`.
5. Setelah berhasil, masuk ke database `wisata_jogja_db`, buka tab **Import** lagi, pilih `database/seed.sql`, lalu klik **Import / Go** untuk mengisi 6 kategori dan 25 data destinasi.
6. Cek tabel `destinasi` untuk memastikan seluruh 25 data sudah masuk.

---

## Tugas Besar SJK — Deployment Docker Container & Monitoring Nagios

Proyek **JogjaJelajah** juga dikonfigurasi dalam arsitektur **4 Docker Container terpisah (3 wajib + 1 Bonus DNS Resolver)** pada satu custom bridge network (`jogjajelajah-sjk-net`, subnet `172.28.0.0/24`) untuk memenuhi spesifikasi Tugas Besar mata kuliah **Sistem dan Jaringan Komputer (SJK)**:

### Arsitektur Container

| Service | Container Name | Image / Build | IP Internal (`sjk-net`) | Port Host → Container | Keterangan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`web`** | `jogjajelajah-web` | `docker/web/Dockerfile` (`php:8.2-apache` + `pdo_mysql`) | `172.28.0.10` | `8090:80` | Web server aplikasi PABW; terhubung ke DB lewat nama service `DB_HOST=db` |
| **`db`** | `jogjajelajah-db` | `mysql:8.0` | `172.28.0.20` | *(Internal `3306` saja)* | Database persisten via named volume `db_data`; port `3306` **tidak** dibuka ke host |
| **`nagios`** | `jogjajelajah-nagios` | `docker/nagios/Dockerfile` (`jasonrivers/nagios:latest`) | `172.28.0.30` | `8091:80` | Monitoring `web-server`, `db-server`, dan `dns-server` |
| **`dns`** | `jogjajelajah-dns` | `docker/dns/Dockerfile` (`alpine:3.20` + `dnsmasq`) | `172.28.0.40` | `53:53` (UDP/TCP) | **Bonus:** DNS Resolver lokal untuk domain `kelompok4.sjk.local` |

### Cara Menjalankan di Docker Desktop

1. **Siapkan file environment (`.env`):**
   Salin `.env.example` menjadi `.env`, lalu isi password yang kuat (file `.env` otomatis diabaikan Git lewat `.gitignore`):
   ```powershell
   Copy-Item .env.example .env
   ```
2. **Build & jalankan seluruh container:**
   ```powershell
   docker compose up -d --build
   ```
3. **Pastikan ke-3 container berstatus `Up` / `healthy`:**
   ```powershell
   docker compose ps
   ```
4. **Akses dari browser laptop host OS:**
   - **Aplikasi Web JogjaJelajah:** `http://localhost:8090`
   - **API Live MySQL Check:** `http://localhost:8090/backend/api/destinations.php`
   - **Dashboard Monitoring Nagios:** `http://localhost:8091` (login menggunakan `NAGIOS_USER` & `NAGIOS_PASS` dari `.env`, lalu buka menu **Hosts** atau **Services** di sidebar kiri).

### Panduan Pengujian (Untuk Bukti Screenshot Laporan SJK)

1. **Uji Persistensi Data Database (Volume):**
   - Daftar akun baru atau kirim ulasan di `http://localhost:8090`.
   - Restart container database: `docker compose restart db`
   - Refresh website — akun/ulasan yang tadi dibuat tetap tersimpan (tidak hilang).
2. **Uji Deteksi Status `CRITICAL` di Nagios:**
   - Matikan salah satu service, misalnya database atau web:
     ```powershell
     docker compose stop db
     ```
     *(atau `docker compose stop web`)*
   - Tunggu ±30–45 detik (atau klik **Re-schedule the next check of this service** di halaman detail service Nagios), lalu lihat status di Nagios berubah dari hijau **`OK`** menjadi merah **`CRITICAL`** / **`DOWN`**.
   - Nyalakan kembali setelah mengambil screenshot bukti:
     ```powershell
     docker compose start db
     ```
3. **Uji Bonus DNS Resolver (`kelompok4.sjk.local`) dari Host Windows:**
   - Uji resolusi DNS langsung ke container `jogjajelajah-dns`:
     ```powershell
     nslookup kelompok4.sjk.local 127.0.0.1
     ```
   - Atur DNS adapter jaringan Windows (Wi-Fi / Ethernet → *IPv4 DNS server assignment* → **Manual**) menjadi:
     - **Preferred DNS:** `127.0.0.1`
     - **Alternate DNS:** `8.8.8.8`
   - Bersihkan cache DNS Windows (`ipconfig /flushdns`), lalu buka langsung di browser host:
     - **Website JogjaJelajah:** `http://kelompok4.sjk.local:8090`
     - **Dashboard Nagios:** `http://nagios.kelompok4.sjk.local:8091`
   - Cek log query DNS di container sebagai bukti host benar-benar memakai resolver Docker:
     ```powershell
     docker logs jogjajelajah-dns --tail 20
     ```
4. **Menghentikan seluruh stack:**
   - Hentikan container tanpa menghapus data database: `docker compose down`
   - *(Hati-hati: jangan pakai `-v` jika ingin data volume tetap tersimpan.)*
