/**
 * Logika Halaman Detail Destinasi (detail.html)
 * Mencakup K-01, K-05 (saran alternatif hidden gem), dan K-07 (tautan peta lokasi).
 */

(async function initDetailPage() {
  AppUtils.initMobileNav();

  const dataset = await AppUtils.loadDataset();
  const destinations = dataset.destinasi || [];
  const destinationsById = new Map(destinations.map((d) => [d.id, d]));

  const params = new URLSearchParams(window.location.search);
  const id = Number(params.get('id')) || 1;
  const dest = destinationsById.get(id);

  const breadcrumb = document.getElementById('breadcrumb');
  const detailContainer = document.getElementById('detailContainer');
  const relatedSection = document.getElementById('relatedSection');
  const relatedTitle = document.getElementById('relatedTitle');
  const relatedGrid = document.getElementById('relatedGrid');

  if (!dest) {
    breadcrumb.innerHTML = `<a href="index.html">Beranda</a> <span>/</span> <span>Tidak ditemukan</span>`;
    detailContainer.innerHTML = `
      <div class="empty-state" style="margin: 24px 0 60px;">
        <div class="empty-state-icon">🧭</div>
        <h3>Destinasi tidak ditemukan</h3>
        <p>ID destinasi tidak tersedia di dataset. Silakan kembali ke beranda untuk memilih destinasi.</p>
        <a href="index.html" class="btn btn-primary">Kembali ke Beranda</a>
      </div>
    `;
    return;
  }

  document.title = `${dest.nama} — JogjaJelajah`;

  breadcrumb.innerHTML = `
    <a href="index.html">Beranda</a>
    <span>/</span>
    <span>${AppUtils.escapeHtml(dest.kategori)}</span>
    <span>/</span>
    <strong>${AppUtils.escapeHtml(dest.nama)}</strong>
  `;

  const facilities = String(dest.fasilitas || '')
    .split(',')
    .map((f) => f.trim())
    .filter(Boolean);

  const mapsQuery = encodeURIComponent(`${dest.nama}, ${dest.alamat}`);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;

  // Cari destinasi alternatif serupa untuk callout pemerataan wisata (K-05)
  const relatedList = destinations
    .filter((item) => item.id !== dest.id)
    .sort((a, b) => {
      const aSameCat = a.kategori === dest.kategori ? 2 : 0;
      const bSameCat = b.kategori === dest.kategori ? 2 : 0;
      const aAlt = a.status_popularitas === 'alternatif' ? 1 : 0;
      const bAlt = b.status_popularitas === 'alternatif' ? 1 : 0;
      return bSameCat + bAlt - (aSameCat + aAlt);
    })
    .slice(0, 3);

  const altSuggestion = relatedList.find((r) => r.status_popularitas === 'alternatif');

  const altCalloutHtml =
    dest.status_popularitas === 'populer' && altSuggestion
      ? `
        <div class="alt-callout">
          <h3>✨ Ingin suasana yang lebih tenang?</h3>
          <p>
            <strong>${AppUtils.escapeHtml(dest.nama)}</strong> termasuk destinasi populer yang sering ramai saat akhir pekan.
            Coba alternatif Hidden Gem serupa: <strong>${AppUtils.escapeHtml(altSuggestion.nama)}</strong>
            (${AppUtils.formatEstimasi(altSuggestion.estimasi_biaya)}, ${AppUtils.formatDurasi(altSuggestion.durasi_menit)}).
          </p>
          <a href="detail.html?id=${altSuggestion.id}" class="btn btn-primary btn-sm">Lihat Alternatif Ini →</a>
        </div>
      `
      : `
        <div class="alt-callout">
          <h3>🌿 Pilihan Wisata Merata</h3>
          <p>
            Dengan mengunjungi destinasi alternatif atau kampung wisata, kamu ikut mendukung ekonomi warga lokal dan
            mengurangi penumpukan wisatawan di pusat kota.
          </p>
          <a href="rekomendasi.html?minat=${encodeURIComponent(dest.kategori)}" class="btn btn-primary btn-sm">
            Hitung Skor Kecocokan →
          </a>
        </div>
      `;

  detailContainer.innerHTML = `
    <div class="detail-grid">
      <article class="detail-hero-card">
        <div class="detail-image-wrap">
          <img src="${AppUtils.resolveImagePath(dest)}" data-dest-id="${dest.id}" alt="${AppUtils.escapeHtml(dest.nama)}" />
          <div class="card-badges-top">
            ${AppUtils.renderStatusBadge(dest.status_popularitas)}
            <span class="badge badge-kategori">${AppUtils.escapeHtml(dest.kategori)}</span>
          </div>
        </div>

        <div class="detail-main-body">
          <div class="card-location">📍 Kecamatan ${AppUtils.escapeHtml(dest.kecamatan)}, ${AppUtils.escapeHtml(dest.kabupaten_kota)}</div>
          <h1>${AppUtils.escapeHtml(dest.nama)}</h1>
          <p class="detail-address">${AppUtils.escapeHtml(dest.alamat)}</p>

          <h2 class="detail-section-title">Tentang Destinasi</h2>
          <p>${AppUtils.escapeHtml(dest.deskripsi)}</p>

          <h2 class="detail-section-title">Fasilitas Tersedia</h2>
          <div class="facility-chips">
            ${facilities.map((f) => `<span class="facility-chip">✓ ${AppUtils.escapeHtml(f)}</span>`).join('')}
          </div>

          <h2 class="detail-section-title">Peta Lokasi</h2>
          <iframe
            class="map-embed"
            title="Peta lokasi ${AppUtils.escapeHtml(dest.nama)}"
            src="https://maps.google.com/maps?q=${mapsQuery}&z=14&output=embed"
            loading="lazy"
            referrerpolicy="no-referrer-when-downgrade"
          ></iframe>
        </div>
      </article>

      <aside class="detail-sidebar">
        <div class="info-card">
          <h2>Informasi Kunjungan</h2>
          <div class="spec-list">
            <div class="spec-row">
              <span class="spec-label">Harga Tiket Masuk</span>
              <span class="spec-val">${AppUtils.formatRupiah(dest.harga_tiket)}</span>
            </div>
            <div class="spec-row">
              <span class="spec-label">Estimasi Biaya Total</span>
              <span class="spec-val">${AppUtils.formatEstimasi(dest.estimasi_biaya)}</span>
            </div>
            <div class="spec-row">
              <span class="spec-label">Durasi Ideal</span>
              <span class="spec-val">${AppUtils.formatDurasi(dest.durasi_menit)}</span>
            </div>
            <div class="spec-row">
              <span class="spec-label">Jam Operasional</span>
              <span class="spec-val">${AppUtils.escapeHtml(dest.jam_buka)}</span>
            </div>
            <div class="spec-row">
              <span class="spec-label">Wilayah</span>
              <span class="spec-val">${AppUtils.escapeHtml(dest.kabupaten_kota)}</span>
            </div>
          </div>

          <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 20px;">
            <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
              🗺️ Buka Lokasi di Google Maps
            </a>
            <a href="rekomendasi.html?minat=${encodeURIComponent(dest.kategori)}" class="btn btn-outline">
              ✨ Cari Rekomendasi Kategori ${AppUtils.escapeHtml(dest.kategori)}
            </a>
            <button type="button" id="shareDestBtn" class="btn btn-outline">
              🔗 Salin Link Destinasi
            </button>
          </div>
        </div>

        ${altCalloutHtml}
      </aside>
    </div>
  `;

  AppUtils.attachImageFallback(detailContainer, destinationsById);

  const shareBtn = document.getElementById('shareDestBtn');
  if (shareBtn) {
    shareBtn.addEventListener('click', async () => {
      const shareUrl = window.location.href;
      try {
        if (navigator.share) {
          await navigator.share({ title: `${dest.nama} — JogjaJelajah`, text: dest.deskripsi, url: shareUrl });
          return;
        }
        await navigator.clipboard.writeText(shareUrl);
        AppUtils.showToast('✅ Link destinasi berhasil disalin!');
      } catch (_err) {
        AppUtils.showToast('ℹ️ Salin URL dari bilah alamat browser.');
      }
    });
  }

  if (relatedList.length > 0) {
    relatedSection.hidden = false;
    relatedTitle.textContent =
      dest.status_popularitas === 'populer'
        ? `✨ Alternatif Hidden Gem & Serupa untuk ${dest.kategori}`
        : `Destinasi Serupa Lainnya`;
    relatedGrid.innerHTML = relatedList.map((item) => AppUtils.renderDestinationCard(item)).join('');
    AppUtils.attachImageFallback(relatedGrid, destinationsById);
  }
})();
