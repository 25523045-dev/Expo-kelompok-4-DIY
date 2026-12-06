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
