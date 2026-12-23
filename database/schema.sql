-- =============================================================================
-- Skema Database: Sistem Rekomendasi Destinasi Wisata (Yogyakarta & Sleman)
-- Kelompok 4 - Haswa Kost
-- Kompatibel dengan MySQL / MariaDB (XAMPP)
-- =============================================================================

CREATE DATABASE IF NOT EXISTS wisata_jogja_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE wisata_jogja_db;

-- 1. Tabel Kategori Destinasi
CREATE TABLE IF NOT EXISTS kategori (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nama_kategori VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Tabel Destinasi Wisata
CREATE TABLE IF NOT EXISTS destinasi (
  id INT AUTO_INCREMENT PRIMARY KEY,
  kategori_id INT NOT NULL,
  nama VARCHAR(150) NOT NULL,
  kabupaten_kota ENUM('Kota Yogyakarta', 'Sleman') NOT NULL,
  kecamatan VARCHAR(80) NOT NULL,
  alamat TEXT NOT NULL,
  harga_tiket INT NOT NULL DEFAULT 0 COMMENT 'Dalam Rupiah (IDR), 0 berarti gratis',
  estimasi_biaya INT NOT NULL DEFAULT 0 COMMENT 'Perkiraan total biaya kunjungan dalam IDR',
  durasi_menit INT NOT NULL COMMENT 'Rata-rata lama kunjungan dalam menit',
  jam_buka VARCHAR(50) NOT NULL,
  deskripsi TEXT NOT NULL,
  fasilitas VARCHAR(255) NOT NULL,
  foto VARCHAR(255) NOT NULL,
  status_popularitas ENUM('populer', 'alternatif') NOT NULL DEFAULT 'alternatif',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_destinasi_kategori
    FOREIGN KEY (kategori_id) REFERENCES kategori(id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  INDEX idx_destinasi_wilayah (kabupaten_kota, kecamatan),
  INDEX idx_destinasi_filter (kategori_id, estimasi_biaya, durasi_menit),
  INDEX idx_destinasi_popularitas (status_popularitas)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ulasan (
      id INT AUTO_INCREMENT PRIMARY KEY,
      destinasi_id INT NOT NULL,
      nama VARCHAR(100) NOT NULL,
      badge VARCHAR(80) NOT NULL DEFAULT 'Wisatawan',
      avatar LONGTEXT NULL,
      rating TINYINT NOT NULL,
      tipe VARCHAR(30) NOT NULL DEFAULT 'Solo',
      tags VARCHAR(255) NOT NULL DEFAULT '',
      komentar TEXT NOT NULL,
      foto VARCHAR(255) NOT NULL DEFAULT '',
      helpful INT NOT NULL DEFAULT 0,
      staff_reply TEXT NULL,
      staff_reply_by VARCHAR(100) NULL,
      staff_reply_at TIMESTAMP NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_ulasan_destinasi
        FOREIGN KEY (destinasi_id) REFERENCES destinasi(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
      INDEX idx_ulasan_destinasi (destinasi_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Tabel Pengguna (K-09 & K-14)
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(60) NOT NULL UNIQUE,
      email VARCHAR(120) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL DEFAULT '',
      nama VARCHAR(100) NOT NULL,
      role ENUM('wisatawan', 'staf', 'admin') NOT NULL DEFAULT 'wisatawan',
      role_label VARCHAR(60) NOT NULL DEFAULT 'Wisatawan',
      provider VARCHAR(20) NOT NULL DEFAULT 'local',
      avatar LONGTEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    -- 5. Tabel Destinasi Favorit Pengguna
    CREATE TABLE IF NOT EXISTS favorit (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      destinasi_id INT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_user_destinasi (user_id, destinasi_id),
      CONSTRAINT fk_favorit_user
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
      CONSTRAINT fk_favorit_destinasi
        FOREIGN KEY (destinasi_id) REFERENCES destinasi(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;