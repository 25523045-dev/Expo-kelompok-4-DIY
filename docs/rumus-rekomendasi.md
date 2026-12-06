# Aturan Skor Rekomendasi Destinasi Wisata

Dokumen ini menjadi acuan bersama untuk **Backend** dan **Frontend** dalam menghitung skor kecocokan destinasi wisata berdasarkan 3 input preferensi wisatawan (**Minat**, **Anggaran**, dan **Lama Kunjungan**), ditambah **Fitur Pembeda** berupa mode prioritas destinasi alternatif untuk mendukung pemerataan wisata di Yogyakarta dan Sleman.

---

## 1. Input Pengguna

| Parameter | Tipe | Contoh Input | Keterangan |
| :--- | :--- | :--- | :--- |
| `minat` | String | `"Alam"` atau `"Semua"` | Pilihan kategori: `Alam`, `Budaya & Sejarah`, `Edukasi`, `Keluarga`, `Kuliner`, `Kampung Wisata`, atau `Semua`. |
| `anggaran` | Integer (IDR) | `35000` | Batas anggaran wisatawan per kunjungan dalam Rupiah. |
| `lama_kunjungan_jam` | Float / Integer | `2` | Waktu tersedia dalam jam (dikonversi ke menit: `waktu_menit = lama_kunjungan_jam * 60`). |
| `prioritas_alternatif` | Boolean | `true` / `false` | *(Fitur Pembeda)* Jika `true`, destinasi berstatus `alternatif` mendapat prioritas/bonus agar wisatawan mengenal destinasi non-mainstream. |

---

## 2. Rumus Skor Berbobot (Skala 0 – 100)

Total skor dasar dihitung dari 3 komponen utama:

$$\text{Skor Dasar} = \text{Skor Minat} + \text{Skor Anggaran} + \text{Skor Durasi}$$

### A. Skor Minat / Kategori (Maksimal 45 Poin)
Membandingkan input `minat` dengan kolom `kategori` destinasi:
- `minat == destinasi.kategori` → **`+45`** poin
- `minat == "Semua"` → **`+35`** poin
- Tidak cocok → **`0`** poin

### B. Skor Anggaran (Maksimal 30 Poin)
Membandingkan `anggaran` pengguna dengan kolom `estimasi_biaya` destinasi:
- `estimasi_biaya <= anggaran` (masuk anggaran) → **`+30`** poin
- `estimasi_biaya <= anggaran * 1.2` (lebih mahal maksimal 20% dari anggaran) → **`+15`** poin
- `estimasi_biaya > anggaran * 1.2` (jauh melebihi anggaran) → **`0`** poin

> **Catatan:** Untuk input `anggaran = 0` (wisata gratis), hanya destinasi dengan `estimasi_biaya == 0` yang mendapat `+30`, atau destinasi dengan `estimasi_biaya <= 10000` dapat diberi `+10` sebagai opsi hemat.

### C. Skor Durasi / Lama Kunjungan (Maksimal 25 Poin)
Konversi input jam ke menit: `waktu_menit = lama_kunjungan_jam * 60`. Bandingkan dengan kolom `durasi_menit`:
- `durasi_menit <= waktu_menit` **dan** `durasi_menit >= 0.5 * waktu_menit` (waktu cukup & pas) → **`+25`** poin
- `durasi_menit < 0.5 * waktu_menit` (waktu cukup, tapi durasi tempat relatif singkat) → **`+15`** poin
- `durasi_menit > waktu_menit` **dan** `durasi_menit <= waktu_menit + 30` (kelebihan maksimal 30 menit) → **`+10`** poin
- `durasi_menit > waktu_menit + 30` (waktu tidak mencukupi) → **`0`** poin

---

## 3. Fitur Pembeda: Bonus Pemerataan & Pengurutan

Untuk menjawab kebutuhan pemerataan kunjungan wisata (agar wisatawan tidak hanya menumpuk di destinasi mainstream seperti Malioboro/Keraton/Taman Pintar):
1. Jika `prioritas_alternatif == true` dan `destinasi.status_popularitas == "alternatif"` → tambahkan **bonus `+5` poin** (nilai akhir dibatasi maksimal `100` untuk tampilan persentase kecocokan, atau pakai `skor_total` untuk pengurutan).
2. **Aturan Tie-Breaker (jika skor sama):**
   - Utamakan destinasi dengan `status_popularitas == "alternatif"` (jika mode alternatif aktif).
   - Berikutnya, urutkan dari `estimasi_biaya` yang lebih hemat.
3. **Output Minimal:** Tampilkan **minimal 3 destinasi teratas** (disarankan top 3–5) beserta **persentase kecocokan** dan **alasan singkat otomatis**.

---

## 4. Template Generator Alasan Singkat

Agar pengguna langsung paham alasan suatu destinasi direkomendasikan (syarat uji sukses Expo), rangkai alasan dari komponen skornya:

- **Minat:** `"Sesuai minat {kategori}"` (jika +45) atau `"Pilihan lintas kategori"` (jika Semua).
- **Anggaran:** `"Masuk anggaran (estimasi Rp{estimasi_biaya})"` (jika +30) atau `"Sedikit di atas anggaran (Rp{estimasi_biaya})"` (jika +15).
- **Durasi:** `"Pas untuk waktu {lama_kunjungan_jam} jam ({durasi_menit} menit)"` (jika +25) atau `"Kunjungan singkat ({durasi_menit} menit)"` (jika +15).
- **Tag Pembeda:** Tambahkan `"Destinasi alternatif yang lebih tenang"` jika `status_popularitas == "alternatif"`.

---

## 5. Contoh Simulasi Perhitungan

**Skenario Input:**
- `minat = "Alam"`
- `anggaran = 35000`
- `lama_kunjungan_jam = 2` (`120` menit)
- `prioritas_alternatif = true`

| Destinasi | Kategori | Estimasi Biaya | Durasi | Status | Hitungan Skor | Skor Akhir |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Ledok Sambi Ecopark** | Alam | Rp35.000 | 120 mnt | alternatif | 45 + 30 + 25 + 5 = 105 → **100%** | **#1** |
| **Blue Lagoon Jogja** | Alam | Rp30.000 | 120 mnt | alternatif | 45 + 30 + 25 + 5 = 105 → **100%** | **#2** |
| **Bukit Klangon** | Alam | Rp25.000 | 90 mnt | alternatif | 45 + 30 + 25 + 5 = 105 → **100%** | **#3** |
| **Tebing Breksi** | Alam | Rp25.000 | 90 mnt | populer | 45 + 30 + 25 + 0 = **100%** | **#4** |
| **Keraton Yogyakarta** | Budaya & Sejarah | Rp25.000 | 120 mnt | populer | 0 + 30 + 25 + 0 = **55%** | — |

> Jika user mengganti input ke `minat = "Edukasi"`, `anggaran = 20000`, `lama_kunjungan_jam = 1.5` (`90` menit), maka **Museum Gunungapi Merapi** (`90` mnt, `Rp20.000`), **Museum Sandi** (`60` mnt, `Rp10.000`), dan **Museum Biologi UGM** (`60` mnt, `Rp15.000`) akan naik ke posisi teratas.
