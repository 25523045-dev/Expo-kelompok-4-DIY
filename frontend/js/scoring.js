/**
 * Mesin Skor Rekomendasi Destinasi Wisata (Weighted Scoring 0–100)
 * Mengacu penuh pada docs/rumus-rekomendasi.md
 */

window.RecommendationEngine = (() => {
  function hitungSkorDestinasi(destinasi, preferensi) {
    const {
      minat = 'Semua',
      anggaran = 35000,
      lama_kunjungan_jam = 2,
      prioritas_alternatif = true
    } = preferensi;

    const waktuMenit = Number(lama_kunjungan_jam) * 60;
    const budget = Number(anggaran);
    const biaya = Number(destinasi.estimasi_biaya);
    const durasi = Number(destinasi.durasi_menit);

    const alasan = [];
    const isEn = window.AppUtils && typeof AppUtils.isEn === 'function' && AppUtils.isEn();
    const catLabel = isEn && AppUtils.tCategory ? AppUtils.tCategory(destinasi.kategori) : destinasi.kategori;

    // 1. Skor Minat / Kategori (maks. 45)
    let skorMinat = 0;
    if (minat === destinasi.kategori) {
      skorMinat = 45;
      alasan.push(isEn ? `Matches ${catLabel} interest` : `Sesuai minat ${destinasi.kategori}`);
    } else if (minat === 'Semua') {
      skorMinat = 35;
      alasan.push(isEn ? `Cross-category pick (${catLabel})` : `Pilihan lintas kategori (${destinasi.kategori})`);
    }

    // 2. Skor Anggaran (maks. 30)
    const hargaTiket = Number(destinasi.harga_tiket || 0);
    let skorAnggaran = 0;
    let masukBudget = false;
    if (budget === 0) {
      if (biaya === 0) {
        skorAnggaran = 30;
        masukBudget = true;
        alasan.push(isEn ? 'Free entry, fits Rp0 budget' : 'Gratis, sesuai anggaran Rp0');
      } else if (hargaTiket === 0) {
        skorAnggaran = 25;
        masukBudget = true;
        alasan.push(
          isEn
            ? `Free entry ticket (est. parking/snacks ${AppUtils.formatEstimasi(biaya)})`
            : `Tiket masuk gratis (estimasi parkir/jajan ${AppUtils.formatEstimasi(biaya)})`
        );
      } else if (biaya <= 10000) {
        skorAnggaran = 10;
        alasan.push(isEn ? `Low-cost option (${AppUtils.formatEstimasi(biaya)})` : `Opsi hemat (${AppUtils.formatEstimasi(biaya)})`);
      } else {
        alasan.push(isEn ? `Above Rp0 budget (${AppUtils.formatEstimasi(biaya)})` : `Di atas anggaran Rp0 (${AppUtils.formatEstimasi(biaya)})`);
      }
    } else {
      if (biaya <= budget) {
        skorAnggaran = 30;
        masukBudget = true;
        alasan.push(isEn ? `Within budget (est. ${AppUtils.formatEstimasi(biaya)})` : `Masuk anggaran (estimasi ${AppUtils.formatEstimasi(biaya)})`);
      } else if (biaya <= budget * 1.2) {
        skorAnggaran = 15;
        alasan.push(isEn ? `Slightly above budget (${AppUtils.formatEstimasi(biaya)})` : `Sedikit di atas anggaran (${AppUtils.formatEstimasi(biaya)})`);
      } else {
        alasan.push(isEn ? `Above budget (${AppUtils.formatEstimasi(biaya)})` : `Melebihi anggaran (${AppUtils.formatEstimasi(biaya)})`);
      }
    }

    // 3. Skor Durasi / Lama Kunjungan (maks. 25)
    let skorDurasi = 0;
    if (durasi <= waktuMenit && durasi >= 0.5 * waktuMenit) {
      skorDurasi = 25;
      alasan.push(isEn ? `Great fit for ${lama_kunjungan_jam} hr visit (${durasi} min)` : `Pas untuk waktu ${lama_kunjungan_jam} jam (${durasi} menit)`);
    } else if (durasi < 0.5 * waktuMenit) {
      skorDurasi = 15;
      alasan.push(isEn ? `Quick visit (${durasi} min)` : `Kunjungan singkat (${durasi} menit)`);
    } else if (durasi > waktuMenit && durasi <= waktuMenit + 30) {
      skorDurasi = 10;
      alasan.push(isEn ? `Slightly longer visit (${durasi} min)` : `Durasi sedikit melebihi waktu (${durasi} menit)`);
    }

    // 4. Fitur Pembeda: Bonus Pemerataan Destinasi Alternatif (+5)
    const isAlternatif = destinasi.status_popularitas === 'alternatif';
    const bonusAlternatif = prioritas_alternatif && isAlternatif ? 5 : 0;

    if (isAlternatif) {
      alasan.push(
        isEn
          ? 'Quieter hidden spot away from crowds'
          : 'Tempat tersembunyi yang lebih tenang dan belum terlalu ramai'
      );
    }

    const skorDasar = skorMinat + skorAnggaran + skorDurasi;
    const skorTotal = skorDasar + bonusAlternatif;
    const skorPersen = Math.min(100, skorTotal);

    return {
      destinasi,
      skorMinat,
      skorAnggaran,
      skorDurasi,
      bonusAlternatif,
      skorDasar,
      skorTotal,
      skorPersen,
      masukBudget,
      alasan
    };
  }

  function getRekomendasi(daftarDestinasi, preferensi, limit = 6) {
    let hasil = daftarDestinasi.map((d) => hitungSkorDestinasi(d, preferensi));
    if (preferensi && preferensi.strict_budget) {
      hasil = hasil.filter((item) => item.masukBudget);
    }

    // Pengurutan sesuai tie-breaker docs/rumus-rekomendasi.md
    hasil.sort((a, b) => {
      if (b.skorTotal !== a.skorTotal) return b.skorTotal - a.skorTotal;

      if (preferensi.prioritas_alternatif) {
        const aAlt = a.destinasi.status_popularitas === 'alternatif' ? 1 : 0;
        const bAlt = b.destinasi.status_popularitas === 'alternatif' ? 1 : 0;
        if (bAlt !== aAlt) return bAlt - aAlt;
      }

      if (a.destinasi.estimasi_biaya !== b.destinasi.estimasi_biaya) {
        return a.destinasi.estimasi_biaya - b.destinasi.estimasi_biaya;
      }

      return a.destinasi.nama.localeCompare(b.destinasi.nama, 'id');
    });

    return hasil.slice(0, limit);
  }

  return {
    hitungSkorDestinasi,
    getRekomendasi
  };
})();
