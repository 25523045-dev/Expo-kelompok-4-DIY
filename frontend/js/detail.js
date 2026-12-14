/**
 * Logika Halaman Detail Destinasi (detail.html)
 * Mencakup K-01, K-05 (saran alternatif hidden gem), K-07 (peta lokasi),
 * Galeri Banyak Foto + Lightbox ala Google Maps, dan K-08 (Ulasan & Rating).
 */

(async function initDetailPage() {
  AppUtils.initMobileNav();

  const dataset = await AppUtils.loadDataset();
  const destinations = dataset.destinasi || [];
  const destinationsById = new Map(destinations.map((d) => [d.id, d]));

  const params = new URLSearchParams(window.location.search);
  const id = Number(params.get('id')) || 1;

  // Utamakan ambil detail terbaru langsung dari Backend API MySQL jika XAMPP aktif
  // (kecuali ada perubahan langsung dari Dashboard Staf di perangkat ini)
  let dest = destinationsById.get(id);
  const hasLocalEdits = typeof AppUtils.hasCustomDestinationChanges === 'function' && AppUtils.hasCustomDestinationChanges();
  if (!hasLocalEdits) {
    try {
      const res = await fetch(`../backend/api/detail.php?id=${id}`, { cache: 'no-store' });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const json = await res.json();
        if (json && json.destinasi) {
          dest = json.destinasi;
          destinationsById.set(dest.id, dest);
        }
      }
    } catch (_err) {}
  }

  const isStaffUser = window.AuthStore ? AuthStore.isStaff() : false;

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

  const h = AppUtils.escapeHtml;
  document.title = `${dest.nama} — JogjaJelajah`;

  breadcrumb.innerHTML = `
    <a href="index.html">Beranda</a>
    <span>/</span>
    <span>${h(dest.kategori)}</span>
    <span>/</span>
    <strong>${h(dest.nama)}</strong>
  `;

  // ---------- 1. Susun Galeri Foto Asli Khusus Tempat Ini Saja ----------
  function buildGalleryItems(current) {
    const items = [
      {
        src: AppUtils.resolveImagePath(current),
        destId: current.id,
        caption: `${current.nama} — Foto Utama`
      }
    ];

    // Foto galeri tambahan dari manifest khusus destinasi ini (assets/images/gallery/)
    const rawManifest = window.GALLERY_MANIFEST && window.GALLERY_MANIFEST[current.id];
    const manifestList = Array.isArray(rawManifest) ? rawManifest : rawManifest ? [rawManifest] : [];
    manifestList.forEach((entry, idx) => {
      const path = typeof entry === 'string' ? entry : entry.foto;
      const caption =
        typeof entry === 'string'
          ? `${current.nama} — Sudut Pandang ${idx + 2}`
          : entry.caption || `${current.nama} — Sudut Pandang ${idx + 2}`;
      items.push({
        src: `../${path}`,
        destId: current.id,
        caption
      });
    });

    // Dukungan tambahan jika ada field galeri langsung di destinations.json
    if (Array.isArray(current.galeri)) {
      current.galeri.forEach((entry, idx) => {
        const path = typeof entry === 'string' ? entry : entry.foto;
        const caption =
          typeof entry === 'string'
            ? `${current.nama} — Foto ${items.length + idx + 1}`
            : entry.caption || current.nama;
        items.push({ src: `../${path}`, destId: current.id, caption });
      });
    }

    return items;
  }

  const galleryItems = buildGalleryItems(dest);
  const totalPhotos = galleryItems.length;
  const sidePreviewItems = galleryItems.slice(1, 5);
  const extraCount = Math.max(0, totalPhotos - 5);
  const layoutClass =
    totalPhotos <= 1
      ? 'gallery-count-1'
      : totalPhotos === 2
        ? 'gallery-count-2'
        : totalPhotos === 3
          ? 'gallery-count-3'
          : totalPhotos === 4
            ? 'gallery-count-4'
            : 'gallery-count-5';

  const sideGridHtml =
    sidePreviewItems.length > 0
      ? `
      <div class="gallery-side-grid">
        ${sidePreviewItems
          .map((item, idx) => {
            const realIndex = idx + 1;
            const isLastTile = idx === sidePreviewItems.length - 1 && totalPhotos > 4;
            return `
              <button type="button" class="gallery-thumb-btn" data-open-gallery="${realIndex}" aria-label="Lihat foto ${realIndex + 1} ${h(dest.nama)}">
                <img src="${item.src}" data-dest-id="${item.destId}" alt="${h(item.caption)}" loading="lazy" />
                ${
                  isLastTile
                    ? `<span class="gallery-more-overlay"><span>📷 ${extraCount > 0 ? `+${extraCount}` : `${totalPhotos} Foto`}</span><span style="font-size: 0.72rem; font-weight: 600;">Lihat Semua</span></span>`
                    : ''
                }
              </button>
            `;
          })
          .join('')}
      </div>`
      : '';

  const galleryHtml = `
    <div class="gmaps-gallery ${layoutClass}" aria-label="Galeri foto ${h(dest.nama)}">
      <div class="card-badges-top">
        ${AppUtils.renderStatusBadge(dest.status_popularitas)}
        <span class="badge badge-kategori">${h(dest.kategori)}</span>
      </div>

      <button type="button" class="gallery-main-btn" data-open-gallery="0" aria-label="Perbesar foto utama ${h(dest.nama)}">
        <img src="${galleryItems[0].src}" data-dest-id="${galleryItems[0].destId}" alt="${h(dest.nama)}" />
      </button>

      ${sideGridHtml}

      <button type="button" class="gallery-count-pill" data-open-gallery="0">
        📷 ${totalPhotos > 1 ? `${totalPhotos} Foto` : 'Perbesar Foto'}
      </button>
    </div>
  `;

  const facilities = String(dest.fasilitas || '')
    .split(',')
    .map((f) => f.trim())
    .filter(Boolean);

  const mapsQuery = encodeURIComponent(`${dest.nama}, ${dest.alamat}`);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;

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
            <strong>${h(dest.nama)}</strong> termasuk destinasi populer yang sering ramai saat akhir pekan.
            Coba alternatif Hidden Gem serupa: <strong>${h(altSuggestion.nama)}</strong>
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

  const initialSummary = window.ReviewsStore ? ReviewsStore.getSummary(dest) : { avg: 4.8, count: 0 };

  detailContainer.innerHTML = `
    <div class="detail-grid">
      <article class="detail-hero-card">
        ${galleryHtml}

        <div class="detail-main-body">
          <div class="card-location">📍 Kecamatan ${h(dest.kecamatan)}, ${h(dest.kabupaten_kota)}</div>
          <h1>${h(dest.nama)}</h1>
          <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; font-size: 0.9rem;">
            <strong id="heroRatingAvg">${initialSummary.avg.toFixed(1)}</strong>
            <span class="rating-stars-inline" id="heroRatingStars">${window.ReviewsStore ? ReviewsStore.renderStars(initialSummary.avg) : '★★★★★'}</span>
            <a href="#ulasanSection" id="heroRatingCount" style="color: var(--primary); font-weight: 700; text-decoration: underline;">
              (${initialSummary.count} ulasan pengunjung)
            </a>
          </div>
          <p class="detail-address">${h(dest.alamat)}</p>

          <h2 class="detail-section-title">Tentang Destinasi</h2>
          <p>${h(dest.deskripsi)}</p>

          <h2 class="detail-section-title">Fasilitas Tersedia</h2>
          <div class="facility-chips">
            ${facilities.map((f) => `<span class="facility-chip">✓ ${h(f)}</span>`).join('')}
          </div>

          <h2 class="detail-section-title">Peta Lokasi</h2>
          <iframe
            class="map-embed"
            title="Peta lokasi ${h(dest.nama)}"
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
              <span class="spec-val">${h(dest.jam_buka)}</span>
            </div>
            <div class="spec-row">
              <span class="spec-label">Wilayah</span>
              <span class="spec-val">${h(dest.kabupaten_kota)}</span>
            </div>
          </div>

          <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 20px;">
            <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
              🗺️ Buka Lokasi di Google Maps
            </a>
            <a href="rekomendasi.html?minat=${encodeURIComponent(dest.kategori)}" class="btn btn-outline">
              ✨ Cari Rekomendasi Kategori ${h(dest.kategori)}
            </a>
            <button type="button" id="favDestBtn" class="btn btn-outline">
              ${window.AuthStore && AuthStore.isFavorite(dest.id) ? '★ Tersimpan di Favorit' : '☆ Simpan ke Favorit'}
            </button>
            <button type="button" id="shareDestBtn" class="btn btn-outline">
              🔗 Salin Link Destinasi
            </button>
            ${
              isStaffUser
                ? `<a href="admin.html?edit=${dest.id}" class="btn btn-accent">🏛️ Mode Staf: Edit Destinasi</a>`
                : ''
            }
          </div>
        </div>

        ${altCalloutHtml}
      </aside>
    </div>

    <!-- Ulasan & Komentar ala Google Maps (K-08) -->
    <section class="reviews-card" id="ulasanSection" style="scroll-margin-top: 84px;"></section>
  `;

  AppUtils.attachImageFallback(detailContainer, destinationsById);

  // ---------- 2. Lightbox Penampil Foto Layar Penuh ----------
  const lightbox = document.createElement('div');
  lightbox.className = 'lightbox-modal';
  lightbox.id = 'galleryLightbox';
  lightbox.setAttribute('role', 'dialog');
  lightbox.setAttribute('aria-modal', 'true');
  lightbox.setAttribute('aria-hidden', 'true');
  lightbox.innerHTML = `
    <div class="lightbox-topbar">
      <div>
        <div class="lightbox-meta">${h(dest.nama)}</div>
        <div class="lightbox-counter" id="lbCounter">1 / ${galleryItems.length}</div>
      </div>
      <button type="button" class="lightbox-close" id="lbClose" aria-label="Tutup galeri">✕</button>
    </div>
    <div class="lightbox-stage">
      <button type="button" class="lightbox-nav prev" id="lbPrev" aria-label="Foto sebelumnya">‹</button>
      <img id="lbImage" src="${galleryItems[0].src}" alt="${h(dest.nama)}" />
      <button type="button" class="lightbox-nav next" id="lbNext" aria-label="Foto berikutnya">›</button>
    </div>
    <div>
      <div class="lightbox-caption" id="lbCaption"></div>
      <div class="lightbox-thumbs" id="lbThumbs">
        ${galleryItems
          .map(
            (item, idx) => `
          <button type="button" class="lightbox-thumb" data-lb-idx="${idx}" aria-label="Pilih foto ${idx + 1}">
            <img src="${item.src}" data-dest-id="${item.destId}" alt="Thumbnail ${idx + 1}" />
          </button>
        `
          )
          .join('')}
      </div>
    </div>
  `;
  document.body.appendChild(lightbox);
  AppUtils.attachImageFallback(lightbox, destinationsById);

  const lbImage = document.getElementById('lbImage');
  const lbCaption = document.getElementById('lbCaption');
  const lbCounter = document.getElementById('lbCounter');
  const lbThumbBtns = lightbox.querySelectorAll('.lightbox-thumb');
  let activePhotoIdx = 0;

  function showLightboxPhoto(idx) {
    activePhotoIdx = (idx + galleryItems.length) % galleryItems.length;
    const item = galleryItems[activePhotoIdx];
    lbImage.src = item.src;
    lbImage.alt = item.caption;
    lbCaption.textContent = item.caption;
    lbCounter.textContent = `${activePhotoIdx + 1} / ${galleryItems.length}`;
    lbThumbBtns.forEach((btn, i) => btn.classList.toggle('active', i === activePhotoIdx));
  }

  function openLightbox(idx) {
    showLightboxPhoto(idx);
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  detailContainer.querySelectorAll('[data-open-gallery]').forEach((btn) => {
    btn.addEventListener('click', () => openLightbox(Number(btn.dataset.openGallery) || 0));
  });

  document.getElementById('lbClose').addEventListener('click', closeLightbox);
  document.getElementById('lbPrev').addEventListener('click', () => showLightboxPhoto(activePhotoIdx - 1));
  document.getElementById('lbNext').addEventListener('click', () => showLightboxPhoto(activePhotoIdx + 1));
  lbThumbBtns.forEach((btn) => {
    btn.addEventListener('click', () => showLightboxPhoto(Number(btn.dataset.lbIdx)));
  });

  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox || e.target.classList.contains('lightbox-stage')) {
      closeLightbox();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (!lightbox.classList.contains('open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') showLightboxPhoto(activePhotoIdx - 1);
    if (e.key === 'ArrowRight') showLightboxPhoto(activePhotoIdx + 1);
  });

  // Dukung geser jari (swipe) di layar HP
  let touchStartX = 0;
  lightbox.addEventListener(
    'touchstart',
    (e) => {
      touchStartX = e.changedTouches[0].clientX;
    },
    { passive: true }
  );
  lightbox.addEventListener(
    'touchend',
    (e) => {
      const dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 45) {
        showLightboxPhoto(dx < 0 ? activePhotoIdx + 1 : activePhotoIdx - 1);
      }
    },
    { passive: true }
  );

  // ---------- 3. Tombol Favorit & Salin Link Destinasi ----------
  const favBtn = document.getElementById('favDestBtn');
  if (favBtn && window.AuthStore) {
    favBtn.addEventListener('click', () => {
      const saved = AuthStore.toggleFavorite(dest.id);
      favBtn.textContent = saved ? '★ Tersimpan di Favorit' : '☆ Simpan ke Favorit';
      if (AppUtils.refreshAccountBar) AppUtils.refreshAccountBar();
      AppUtils.showToast(saved ? '⭐ Disimpan ke Destinasi Favorit!' : 'Dihapus dari Destinasi Favorit.');
    });
  }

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

  // ---------- 4. Ulasan & Komentar Pengunjung ala Google Maps ----------
  const ulasanSection = document.getElementById('ulasanSection');
  let activeReviewFilter = 'semua';

  function renderReviewsSection(errorMsg = '') {
    if (!window.ReviewsStore || !ulasanSection) return;

    const summary = ReviewsStore.getSummary(dest);
    const allReviews = ReviewsStore.getReviews(dest);

    // Sinkronkan ringkasan bintang di atas judul
    const heroAvg = document.getElementById('heroRatingAvg');
    const heroStars = document.getElementById('heroRatingStars');
    const heroCount = document.getElementById('heroRatingCount');
    if (heroAvg) heroAvg.textContent = summary.avg.toFixed(1);
    if (heroStars) heroStars.textContent = ReviewsStore.renderStars(summary.avg);
    if (heroCount) heroCount.textContent = `(${summary.count} ulasan pengunjung)`;

    let visibleReviews = allReviews.slice();
    if (activeReviewFilter === '5') visibleReviews = visibleReviews.filter((r) => r.rating === 5);
    else if (activeReviewFilter === '4') visibleReviews = visibleReviews.filter((r) => r.rating === 4);
    else if (activeReviewFilter === 'tertinggi') visibleReviews.sort((a, b) => b.rating - a.rating || b.helpfulCount - a.helpfulCount);

    const barsHtml = [5, 4, 3, 2, 1]
      .map((star) => {
        const cnt = summary.dist[star] || 0;
        const pct = summary.count ? Math.round((cnt / summary.count) * 100) : 0;
        return `
          <div class="rating-bar-row">
            <span>${star} ★</span>
            <div class="rating-bar-track"><div class="rating-bar-fill" style="width: ${pct}%;"></div></div>
            <span style="text-align: right;">${cnt}</span>
          </div>
        `;
      })
      .join('');

    const reviewCardsHtml =
      visibleReviews.length === 0
        ? `<div class="empty-state" style="padding: 28px 18px;">
            <p style="margin-bottom: 10px;">Belum ada ulasan dengan filter ini.</p>
            <button type="button" class="btn btn-outline btn-sm" data-rfilter="semua">Tampilkan Semua Ulasan</button>
          </div>`
        : visibleReviews
            .map((r) => {
              const color = ReviewsStore.getAvatarColor(r.nama);
              const initials = ReviewsStore.getInitials(r.nama);
              return `
                <article class="review-item">
                  <div class="review-user-row">
                    <div class="review-avatar" style="background: ${color};" aria-hidden="true">${h(initials)}</div>
                    <div>
                      <div class="review-author">${h(r.nama)}</div>
                      <div class="review-submeta">
                        <span>${h(r.badge)}</span>
                        <span>•</span>
                        <span>${h(r.tanggal)}</span>
                      </div>
                    </div>
                  </div>
                  <div class="review-rating-line">
                    <span class="rating-stars-inline" aria-label="Rating ${r.rating} dari 5">${ReviewsStore.renderStars(r.rating)}</span>
                    <span class="review-visit-tag">${h(r.tipe)}</span>
                  </div>
                  <p class="review-text">${h(r.komentar)}</p>
                  <div class="review-actions-row">
                    <button
                      type="button"
                      class="review-helpful-btn ${r.liked ? 'liked' : ''}"
                      data-helpful-id="${h(r.id)}"
                    >
                      👍 Membantu (${r.helpfulCount})
                    </button>
                    ${
                      isStaffUser
                        ? `<button type="button" class="review-mod-del-btn" data-staff-del-review="${h(r.id)}" title="Hapus ulasan ini (Khusus Staf Dinas)">🗑️ Hapus (Staf)</button>`
                        : ''
                    }
                  </div>
                </article>
              `;
            })
            .join('');

    ulasanSection.innerHTML = `
      <div class="reviews-top-header">
        <h2>⭐ Ulasan &amp; Komentar Pengunjung</h2>
        <span class="badge badge-alternatif">${summary.count} Ulasan • Rata-rata ${summary.avg.toFixed(1)}/5</span>
      </div>

      <div class="reviews-overview">
        <div class="rating-score-col">
          <div class="rating-big-num">${summary.avg.toFixed(1)}</div>
          <div class="rating-stars">${ReviewsStore.renderStars(summary.avg)}</div>
          <div class="rating-count-text">${summary.count} ulasan</div>
        </div>
        <div class="rating-bars">${barsHtml}</div>
      </div>

      <div class="reviews-body-grid">
        <div>
          <div class="review-filters" role="group" aria-label="Filter komentar">
            <button type="button" class="chip ${activeReviewFilter === 'semua' ? 'active' : ''}" data-rfilter="semua">Semua (${allReviews.length})</button>
            <button type="button" class="chip ${activeReviewFilter === '5' ? 'active' : ''}" data-rfilter="5">5 ★ (${summary.dist[5]})</button>
            <button type="button" class="chip ${activeReviewFilter === '4' ? 'active' : ''}" data-rfilter="4">4 ★ (${summary.dist[4]})</button>
            <button type="button" class="chip ${activeReviewFilter === 'tertinggi' ? 'active' : ''}" data-rfilter="tertinggi">Rating Tertinggi</button>
          </div>
          <div class="review-list">${reviewCardsHtml}</div>
        </div>

        <div class="review-form-box">
          <h3>✍️ Tulis Ulasan &amp; Pengalamanmu</h3>
          <p class="form-sub">Bagikan kesan kunjunganmu di ${h(dest.nama)} untuk membantu wisatawan lain.</p>
          ${errorMsg ? `<div class="review-error" style="margin-bottom: 12px;">${h(errorMsg)}</div>` : ''}
          <form class="review-form" id="reviewForm" novalidate>
            <div class="field">
              <label for="revNama">Nama Kamu</label>
              <input type="text" id="revNama" class="input" maxlength="50" value="${h((window.AuthStore && AuthStore.getUser()?.nama) || '')}" placeholder="Misal: Nasywan / Rina" required />
            </div>

            <div class="field">
              <label for="revTipe">Berkunjung Bersama</label>
              <select id="revTipe" class="select">
                <option value="Teman">Teman</option>
                <option value="Keluarga">Keluarga</option>
                <option value="Pasangan">Pasangan</option>
                <option value="Solo">Solo Traveling</option>
              </select>
            </div>

            <div class="field">
              <label>Beri Rating Bintang</label>
              <div class="star-picker" role="radiogroup" aria-label="Pilih bintang 1 sampai 5">
                ${[5, 4, 3, 2, 1]
                  .map(
                    (n) => `
                  <input type="radio" name="revRating" id="revStar${n}" value="${n}" ${n === 5 ? 'checked' : ''} />
                  <label for="revStar${n}" title="${n} bintang">★</label>
                `
                  )
                  .join('')}
              </div>
            </div>

            <div class="field">
              <label for="revKomentar">Komentar</label>
              <textarea id="revKomentar" class="textarea" maxlength="400" placeholder="Ceritakan suasana, spot foto, harga, atau tips berkunjung..." required></textarea>
            </div>

            <button type="submit" class="btn btn-primary" style="width: 100%;">
              💬 Kirim Komentar
            </button>
          </form>
        </div>
      </div>
    `;

    // Filter chips
    ulasanSection.querySelectorAll('[data-rfilter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeReviewFilter = btn.dataset.rfilter;
        renderReviewsSection();
      });
    });

    // Tombol Membantu
    ulasanSection.querySelectorAll('[data-helpful-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ReviewsStore.toggleHelpful(btn.dataset.helpfulId);
        renderReviewsSection();
      });
    });

    // Moderasi Ulasan (Hanya aktif bagi Staf Dinas / Admin)
    if (isStaffUser) {
      ulasanSection.querySelectorAll('[data-staff-del-review]').forEach((btn) => {
        btn.addEventListener('click', () => {
          ReviewsStore.deleteReview(dest.id, btn.dataset.staffDelReview);
          renderReviewsSection();
          AppUtils.showToast('🗑️ Ulasan dihapus oleh Staf Dinas.');
        });
      });
    }

    // Submit ulasan baru
    const reviewForm = document.getElementById('reviewForm');
    if (reviewForm) {
      reviewForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const nama = document.getElementById('revNama').value.trim();
        const tipe = document.getElementById('revTipe').value;
        const komentar = document.getElementById('revKomentar').value.trim();
        const ratingRadio = ulasanSection.querySelector('input[name="revRating"]:checked');

        if (!nama) {
          renderReviewsSection('Mohon isi namamu terlebih dahulu.');
          return;
        }
        if (komentar.length < 8) {
          renderReviewsSection('Tulis komentar minimal 8 karakter agar informatif bagi pengunjung lain.');
          return;
        }

        ReviewsStore.addReview(dest.id, {
          nama,
          tipe,
          rating: ratingRadio ? Number(ratingRadio.value) : 5,
          komentar
        });
        activeReviewFilter = 'semua';
        renderReviewsSection();
        AppUtils.showToast('✅ Terima kasih! Komentarmu sudah tampil.');
      });
    }
  }

  renderReviewsSection();

  // ---------- 5. Destinasi Serupa & Alternatif ----------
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
