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
  const tr = AppUtils.t;
  document.title = `${dest.nama} — JogjaJelajah`;

  breadcrumb.innerHTML = `
    <a href="index.html">${tr('Beranda', 'Home')}</a>
    <span>/</span>
    <span>${h(AppUtils.tCategory(dest.kategori))}</span>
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
        <span class="badge badge-kategori">${h(AppUtils.tCategory(dest.kategori))}</span>
      </div>

      <button type="button" class="gallery-main-btn" data-open-gallery="0" aria-label="${tr('Perbesar foto utama', 'Expand main photo')} ${h(dest.nama)}">
        <img src="${galleryItems[0].src}" data-dest-id="${galleryItems[0].destId}" alt="${h(dest.nama)}" />
      </button>

      ${sideGridHtml}

      <button type="button" class="gallery-count-pill" data-open-gallery="0">
        📷 ${totalPhotos > 1 ? `${totalPhotos} ${tr('Foto', 'Photos')}` : tr('Perbesar Foto', 'Expand Photo')}
      </button>
    </div>
  `;

  const facilities = String(dest.fasilitas || '')
    .split(',')
    .map((f) => f.trim())
    .filter(Boolean);

  function getFacilityIcon(label) {
    const t = String(label || '').toLowerCase();
    if (/parkir/.test(t)) return '🅿️';
    if (/mushola|masjid/.test(t)) return '🕌';
    if (/toilet|wc/.test(t)) return '🚻';
    if (/warung|kafe|kuliner|makan|resto|kopi|jajanan/.test(t)) return '🍽️';
    if (/pemandu|tour|guide|rute/.test(t)) return '🧭';
    if (/spot|foto|gardu|pandang/.test(t)) return '📸';
    if (/museum|pendopo|sanggar|workshop|galeri|batik|seni/.test(t)) return '🏛️';
    if (/kolam|sungai|air|piknik|taman|kebun/.test(t)) return '🌿';
    if (/tikar|camp|tenda|homestay|saung/.test(t)) return '⛺';
    if (/wahana|anak|outbound|panggung|satwa|zoo/.test(t)) return '🎡';
    if (/wifi|internet/.test(t)) return '📶';
    return '✓';
  }

  function buildCostBreakdownNote(d) {
    const tiket = Number(d.harga_tiket || 0);
    const est = Number(d.estimasi_biaya || 0);
    if (tiket === 0 && est === 0) return tr('Gratis masuk', 'Free entry');
    if (tiket === 0) {
      return tr(
        `Gratis masuk · parkir & jajan sekitar ${AppUtils.formatEstimasi(est)}`,
        `Free entry · parking & snacks around ${AppUtils.formatEstimasi(est)}`
      );
    }
    if (est > tiket) {
      return tr(
        `Tiket ${AppUtils.formatRupiah(tiket)} · sisanya buat parkir & jajan`,
        `Ticket ${AppUtils.formatRupiah(tiket)} · rest for parking & snacks`
      );
    }
    return tr(
      `Sudah termasuk tiket ${AppUtils.formatRupiah(tiket)}`,
      `Includes entry ticket (${AppUtils.formatRupiah(tiket)})`
    );
  }

  function buildBestTimeTip(d) {
    const jam = String(d.jam_buka || '');
    const isAlt = d.status_popularitas === 'alternatif';
    if (/^0[56]:/.test(jam)) {
      return tr(
        'Datang pagi sekitar pukul 06:00–08:30 saat udara paling sejuk, cahaya bagus untuk foto, dan belum ramai.',
        'Arrive early around 06:00–08:30 AM for cool air, soft morning light for photos, and fewer crowds.'
      );
    }
    if (d.kategori === 'Kuliner') {
      return tr(
        'Datang lebih awal di jam sarapan atau sebelum jam makan siang agar tidak antre panjang di akhir pekan.',
        'Come early for breakfast or before peak lunch hours to avoid long weekend queues.'
      );
    }
    if (d.kategori === 'Alam') {
      return isAlt
        ? tr(
            'Suasananya cenderung tenang — pagi hari atau sore menjelang senja adalah waktu paling nyaman untuk bersantai.',
            'Generally peaceful — morning or late afternoon before sunset is the most comfortable time to unwind.'
          )
        : tr(
            'Datang pagi atau sore menjelang sunset agar cuaca lebih teduh dan pemandangan lebih maksimal.',
            'Visit in the morning or late afternoon near sunset for cooler weather and the best views.'
          );
    }
    if (!isAlt) {
      return tr(
        `Datang lebih awal di jam buka (${jam}) pada hari kerja atau pagi akhir pekan agar lebih leluasa menikmati lokasi.`,
        `Visit near opening time (${AppUtils.tHours(jam)}) on weekdays or early weekends for a more relaxed experience.`
      );
    }
    return tr(
      `Termasuk alternatif yang lebih tenang — nyaman dikunjungi kapan saja di jam operasional (${jam}).`,
      `A calmer off-the-beaten-path spot — comfortable to visit anytime during opening hours (${AppUtils.tHours(jam)}).`
    );
  }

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

  const nearbyCompanion =
    destinations.find((item) => item.id !== dest.id && item.kecamatan === dest.kecamatan) ||
    destinations.find((item) => item.id !== dest.id && item.kabupaten_kota === dest.kabupaten_kota) ||
    relatedList[0];

  const altSuggestion = relatedList.find((r) => r.status_popularitas === 'alternatif');

  const altCalloutHtml =
    dest.status_popularitas === 'populer' && altSuggestion
      ? `
        <div class="alt-callout">
          <h3>✨ ${tr('Ingin suasana yang lebih tenang?', 'Looking for a quieter vibe?')}</h3>
          <p>
            ${tr(
              `<strong>${h(dest.nama)}</strong> termasuk destinasi populer yang sering ramai saat akhir pekan. Coba tempat tersembunyi serupa: <strong>${h(altSuggestion.nama)}</strong> (${AppUtils.formatEstimasi(altSuggestion.estimasi_biaya)}, ${AppUtils.formatDurasi(altSuggestion.durasi_menit)}).`,
              `<strong>${h(dest.nama)}</strong> is a popular spot that gets busy on weekends. Try a quieter hidden spot nearby: <strong>${h(altSuggestion.nama)}</strong> (${AppUtils.formatEstimasi(altSuggestion.estimasi_biaya)}, ${AppUtils.formatDurasi(altSuggestion.durasi_menit)}).`
            )}
          </p>
          <a href="detail.html?id=${altSuggestion.id}" class="btn btn-primary btn-sm">${tr('Lihat Alternatif Ini →', 'Explore This Alternative →')}</a>
        </div>
      `
      : `
        <div class="alt-callout">
          <h3>🌿 ${tr('Pilihan Wisata Merata', 'Balanced Tourism Pick')}</h3>
          <p>
            ${tr(
              'Dengan mengunjungi destinasi alternatif atau kampung wisata, kamu ikut mendukung ekonomi warga lokal dan mengurangi penumpukan wisatawan di pusat kota.',
              'By visiting hidden spots and local villages, you directly support local communities and help reduce overcrowding in the city center.'
            )}
          </p>
          <a href="rekomendasi.html?minat=${encodeURIComponent(dest.kategori)}" class="btn btn-primary btn-sm">
            ${tr('Hitung Skor Kecocokan →', 'Calculate Match Score →')}
          </a>
        </div>
      `;

  const initialSummary = window.ReviewsStore ? ReviewsStore.getSummary(dest) : { avg: 4.8, count: 0 };
  const isAltDest = dest.status_popularitas === 'alternatif';
  const isFavInitial = window.AuthStore && AuthStore.isFavorite(dest.id);

  detailContainer.innerHTML = `
    <div class="detail-grid">
      <article class="detail-hero-card">
        ${galleryHtml}

        <div class="detail-main-body">
          <div class="detail-top-meta">
            <span class="card-location">📍 ${tr('Kecamatan', 'District')} ${h(dest.kecamatan)}, ${h(AppUtils.tRegion(dest.kabupaten_kota))}</span>
            <span class="detail-open-pill">● ${tr('Buka', 'Open')} ${h(AppUtils.tHours(dest.jam_buka))}</span>
          </div>
          <h1>${h(dest.nama)}</h1>
          <div class="detail-rating-row">
            <strong id="heroRatingAvg">${initialSummary.avg.toFixed(1)}</strong>
            <span class="rating-stars-inline" id="heroRatingStars">${window.ReviewsStore ? ReviewsStore.renderStars(initialSummary.avg) : '★★★★★'}</span>
            <a href="#ulasanSection" id="heroRatingCount" class="detail-rating-link">
              (${initialSummary.count} ${tr('ulasan pengunjung', 'visitor reviews')})
            </a>
          </div>
          <p class="detail-address">${h(dest.alamat)}</p>

          <!-- 4 Highlight Pilar Cepat -->
          <div class="detail-quick-strip">
            <div class="quick-stat-tile">
              <span class="quick-stat-lbl">💰 ${tr('Estimasi Biaya', 'Estimated Cost')}</span>
              <strong class="quick-stat-val">${AppUtils.formatEstimasi(dest.estimasi_biaya)}</strong>
            </div>
            <div class="quick-stat-tile">
              <span class="quick-stat-lbl">⏱️ ${tr('Durasi Ideal', 'Ideal Duration')}</span>
              <strong class="quick-stat-val">${AppUtils.formatDurasi(dest.durasi_menit)}</strong>
            </div>
            <div class="quick-stat-tile">
              <span class="quick-stat-lbl">🕒 ${tr('Jam Buka', 'Opening Hours')}</span>
              <strong class="quick-stat-val">${h(AppUtils.tHours(dest.jam_buka))}</strong>
            </div>
            <div class="quick-stat-tile">
              <span class="quick-stat-lbl">🏷️ ${tr('Status', 'Type')}</span>
              <strong class="quick-stat-val">${AppUtils.tStatus(dest.status_popularitas)}</strong>
            </div>
          </div>

          <!-- Tentang Destinasi + Tips Lokal -->
          <section class="detail-story-box">
            <div class="detail-story-head">
              <h2 class="detail-section-title" style="margin: 0;">${tr('Tentang Destinasi', 'About This Place')}</h2>
              <span class="detail-story-tag">${h(AppUtils.tCategory(dest.kategori))} • ${h(AppUtils.tRegion(dest.kabupaten_kota))}</span>
            </div>
            <p class="detail-story-quote">${h(AppUtils.tDesc(dest))}</p>

            <div class="detail-tips-grid">
              <div class="detail-tip-item">
                <div class="detail-tip-title">☀️ ${tr('Waktu Terbaik Berkunjung', 'Best Time to Visit')}</div>
                <p>${h(buildBestTimeTip(dest))}</p>
              </div>
              ${
                nearbyCompanion
                  ? `
                <div class="detail-tip-item">
                  <div class="detail-tip-title">🚶 ${tr('Cocok Sekalian Mampir', 'Great Nearby Stop')}</div>
                  <p>
                    ${tr('Satu wilayah di', 'In the same area:')} <strong>${h(AppUtils.tRegion(nearbyCompanion.kabupaten_kota))}</strong>:
                    <a href="detail.html?id=${nearbyCompanion.id}" class="detail-tip-link">${h(nearbyCompanion.nama)}</a>
                    (${AppUtils.formatEstimasi(nearbyCompanion.estimasi_biaya)} • ${AppUtils.formatDurasi(nearbyCompanion.durasi_menit)}).
                  </p>
                </div>
              `
                  : ''
              }
            </div>
          </section>

          <!-- Fasilitas Tersedia Berikon -->
          <section class="detail-facilities-box">
            <div class="detail-story-head" style="margin-bottom: 12px;">
              <h2 class="detail-section-title" style="margin: 0;">${tr('Fasilitas Tersedia', 'Available Facilities')}</h2>
              <span class="detail-story-tag">${facilities.length} ${tr('fasilitas', 'amenities')}</span>
            </div>
            <div class="facility-grid-rich">
              ${facilities
                .map(
                  (f) => `
                <div class="facility-tile">
                  <span class="facility-tile-icon" aria-hidden="true">${getFacilityIcon(f)}</span>
                  <span class="facility-tile-label">${h(AppUtils.tFacility(f))}</span>
                </div>
              `
                )
                .join('')}
            </div>
          </section>

          <h2 class="detail-section-title">${tr('Peta Lokasi', 'Location Map')}</h2>
          <iframe
            class="map-embed"
            title="${tr('Peta lokasi', 'Location map')} ${h(dest.nama)}"
            src="https://maps.google.com/maps?q=${mapsQuery}&z=14&output=embed"
            loading="lazy"
            referrerpolicy="no-referrer-when-downgrade"
          ></iframe>
        </div>
      </article>

      <aside class="detail-sidebar">
        <div class="info-card info-card-luxe">
          <div class="info-luxe-head">
            <div class="info-luxe-top">
              <span>${tr('Kisaran biaya', 'Estimated cost')}</span>
            </div>
            <div class="info-luxe-price">
              ${AppUtils.formatEstimasi(dest.estimasi_biaya)}
              <span class="info-luxe-unit">${tr('/ orang', '/ person')}</span>
            </div>
            <div class="info-luxe-sub">${h(buildCostBreakdownNote(dest))}</div>
          </div>

          <div class="info-luxe-body">
            <div class="info-luxe-grid">
              <div class="info-luxe-cell">
                <span>${tr('Durasi', 'Duration')}</span>
                <strong>${AppUtils.formatDurasi(dest.durasi_menit)}</strong>
              </div>
              <div class="info-luxe-cell">
                <span>${tr('Jam Buka', 'Hours')}</span>
                <strong>${h(AppUtils.tHours(dest.jam_buka))}</strong>
              </div>
              <div class="info-luxe-cell">
                <span>${tr('Wilayah', 'Region')}</span>
                <strong>${h(AppUtils.tRegion(dest.kabupaten_kota))}</strong>
              </div>
              <div class="info-luxe-cell">
                <span>${tr('Kategori', 'Category')}</span>
                <strong>${h(AppUtils.tCategory(dest.kategori))}</strong>
              </div>
            </div>

            <div class="info-luxe-actions">
              <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary" style="width: 100%;">
                ${tr('Buka di Google Maps', 'Open in Google Maps')}
              </a>
              <div class="info-luxe-pair">
                <button type="button" id="favDestBtn" data-detail-fav="${dest.id}" class="btn btn-outline btn-sm ${isFavInitial ? 'is-saved' : ''}">
                  ${isFavInitial ? tr('★ Favorit', '★ Saved') : tr('☆ Favorit', '☆ Save')}
                </button>
                <button type="button" id="shareDestBtn" class="btn btn-outline btn-sm">
                  ${tr('Bagikan', 'Share')}
                </button>
              </div>
              <a href="rekomendasi.html?minat=${encodeURIComponent(dest.kategori)}" class="btn btn-outline" style="width: 100%;">
                ${tr(`Cari wisata ${h(dest.kategori)} lainnya`, `Find more ${h(AppUtils.tCategory(dest.kategori))} places`)}
              </a>
              ${
                isStaffUser
                  ? `<a href="admin.html?edit=${dest.id}" class="btn btn-accent" style="width: 100%;">${tr('Edit Data Destinasi (Staf)', 'Edit Destination (Staff)')}</a>`
                  : ''
              }
            </div>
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
      favBtn.textContent = saved ? '★ Favorit' : '☆ Favorit';
      favBtn.classList.toggle('is-saved', saved);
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

  // ---------- 4. Ulasan & Komentar Pengunjung (Gaya 1 · Grid 2 Kolom ala Airbnb) ----------
  const ulasanSection = document.getElementById('ulasanSection');
  let activeReviewFilter = 'semua';
  let isReviewFormOpen = false;
  let draftRating = 5;
  let draftTipe = 'Teman';
  let draftNama = (window.AuthStore && AuthStore.getUser()?.nama) || '';
  let draftKomentar = '';

  const RATING_TEXT = {
    5: tr('Luar biasa! Sangat direkomendasikan', 'Amazing! Highly recommended'),
    4: tr('Bagus & menyenangkan', 'Great & enjoyable'),
    3: tr('Cukup oke untuk dikunjungi', 'Decent place to visit'),
    2: tr('Kurang sesuai ekspektasi', 'Below expectations'),
    1: tr('Perlu banyak perbaikan', 'Needs improvement')
  };

  function buildPositiveTags(d) {
    const tags = [];
    if (d.status_popularitas === 'alternatif') tags.push(tr('✨ Suasana Tenang', '✨ Quiet Vibe'));
    else tags.push(tr('🏛️ Ikonik Jogja', '🏛️ Jogja Icon'));
    if (Number(d.estimasi_biaya || 0) <= 35000) tags.push(tr('💰 Terjangkau', '💰 Budget-Friendly'));
    if (d.kategori === 'Alam') tags.push(tr('🌿 Udara Sejuk', '🌿 Fresh Air'));
    else if (d.kategori === 'Kuliner') tags.push(tr('🍜 Rasa Autentik', '🍜 Authentic Taste'));
    else if (d.kategori === 'Kampung Wisata') tags.push(tr('🤝 Ramah Warga', '🤝 Welcoming Locals'));
    else tags.push(tr('📸 Spot Foto', '📸 Photo Spots'));
    return tags.slice(0, 3);
  }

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
    if (heroCount) heroCount.textContent = `(${summary.count} ${tr('ulasan pengunjung', 'visitor reviews')})`;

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

    const positiveTags = buildPositiveTags(dest);

    const reviewCardsHtml =
      visibleReviews.length === 0
        ? `<div class="empty-state rev-grid-full" style="padding: 28px 18px;">
            <p style="margin-bottom: 10px;">Belum ada ulasan dengan filter ini.</p>
            <button type="button" class="btn btn-outline btn-sm" data-rfilter="semua">Tampilkan Semua Ulasan</button>
          </div>`
        : visibleReviews
            .map((r) => {
              const color = ReviewsStore.getAvatarColor(r.nama);
              const initials = ReviewsStore.getInitials(r.nama);
              return `
                <article class="review-item review-card-airbnb">
                  <div>
                    <div class="review-airbnb-head">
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
                      <span class="review-visit-tag">${h(r.tipe)}</span>
                    </div>
                    <div class="review-rating-line">
                      <span class="rating-stars-inline" aria-label="Rating ${r.rating} dari 5">${ReviewsStore.renderStars(r.rating)}</span>
                    </div>
                    <p class="review-text">${h(r.komentar)}</p>
                  </div>
                  <div class="review-actions-row review-airbnb-foot">
                    <button
                      type="button"
                      class="review-helpful-btn ${r.liked ? 'liked' : ''}"
                      data-helpful-id="${h(r.id)}"
                    >
                      👍 ${tr('Membantu', 'Helpful')} (${r.helpfulCount})
                    </button>
                    ${
                      isStaffUser
                        ? `<button type="button" class="review-mod-del-btn" data-staff-del-review="${h(r.id)}" title="${tr('Hapus ulasan ini (Khusus Staf Dinas)', 'Delete review (Staff only)')}">🗑️ ${tr('Hapus (Staf)', 'Delete (Staff)')}</button>`
                        : ''
                    }
                  </div>
                </article>
              `;
            })
            .join('');

    const composerHtml = isReviewFormOpen
      ? `
        <div class="rev-composer-panel" id="revComposerPanel">
          <div class="rev-composer-head">
            <div>
              <h3>✍️ ${tr('Bagikan Pengalamanmu di', 'Share Your Experience at')} ${h(dest.nama)}</h3>
              <p>${tr('Ulasanmu langsung tampil dan membantu wisatawan lain memilih tempat terbaik.', 'Your review appears immediately and helps other travelers decide.')}</p>
            </div>
            <button type="button" class="btn btn-outline btn-sm" id="closeRevFormBtn">✕ ${tr('Tutup', 'Close')}</button>
          </div>

          ${errorMsg ? `<div class="review-error" style="margin-bottom: 12px;">${h(errorMsg)}</div>` : ''}

          <form class="review-form" id="reviewForm" novalidate>
            <div class="rev-composer-top-grid">
              <div class="field">
                <label>${tr('Beri Rating Bintang', 'Star Rating')}</label>
                <div class="rev-star-btns" role="radiogroup" aria-label="Pilih bintang 1 sampai 5">
                  ${[1, 2, 3, 4, 5]
                    .map(
                      (n) => `
                    <button type="button" class="rev-star-btn ${n <= draftRating ? 'lit' : ''}" data-pick-star="${n}" aria-label="${n} star">★</button>
                  `
                    )
                    .join('')}
                </div>
                <div class="rev-rating-caption">${RATING_TEXT[draftRating]}</div>
              </div>

              <div class="field">
                <label>${tr('Berkunjung Bersama', 'Visited With')}</label>
                <div class="rev-tipe-pills">
                  ${[
                    ['Teman', tr('Teman', 'Friends')],
                    ['Keluarga', tr('Keluarga', 'Family')],
                    ['Pasangan', tr('Pasangan', 'Couple')],
                    ['Solo', 'Solo']
                  ]
                    .map(
                      ([val, lbl]) => `
                    <button type="button" class="rev-tipe-pill ${draftTipe === val ? 'active' : ''}" data-pick-tipe="${val}">${lbl}</button>
                  `
                    )
                    .join('')}
                </div>
              </div>
            </div>

            <div class="rev-composer-inputs">
              <div class="field">
                <label for="revNama">${tr('Nama Kamu', 'Your Name')}</label>
                <input type="text" id="revNama" class="input" maxlength="50" value="${h(draftNama)}" placeholder="${tr('Misal: Nasywan / Rina', 'e.g. Alex / Maya')}" required />
              </div>

              <div class="field">
                <label for="revKomentar">${tr('Komentar & Tips', 'Comment & Tips')}</label>
                <textarea id="revKomentar" class="textarea" rows="2" maxlength="400" placeholder="${tr('Ceritakan suasana, spot foto, harga, atau tips jam datang...', 'Share the vibe, photo spots, prices, or best time to go...')}" required>${h(draftKomentar)}</textarea>
              </div>
            </div>

            <div class="rev-composer-foot">
              <button type="submit" class="btn btn-primary">💬 ${tr('Kirim Ulasan Sekarang', 'Post Review')}</button>
            </div>
          </form>
        </div>
      `
      : '';

    ulasanSection.innerHTML = `
      <div class="reviews-top-header">
        <h2>⭐ ${tr('Ulasan & Komentar Pengunjung', 'Visitor Reviews & Ratings')}</h2>
        <span class="badge badge-alternatif">${summary.count} ${tr('Ulasan', 'Reviews')} • ${tr('Rata-rata', 'Avg')} ${summary.avg.toFixed(1)}/5</span>
      </div>

      <!-- Ringkasan Skor 3-Kolom + Tag Positif + Tombol Tulis Ulasan -->
      <div class="rev-airbnb-summary">
        <div class="rating-score-col rev-airbnb-score">
          <div class="rating-big-num">${summary.avg.toFixed(1)}</div>
          <div class="rating-stars">${ReviewsStore.renderStars(summary.avg)}</div>
          <div class="rating-count-text">${tr('Dari', 'From')} ${summary.count} ${tr('ulasan', 'reviews')}</div>
        </div>

        <div class="rating-bars">${barsHtml}</div>

        <div class="rev-airbnb-cta-col">
          <div class="rev-pos-tags">
            ${positiveTags.map((t) => `<span class="rev-pos-tag">${h(t)}</span>`).join('')}
          </div>
          <button type="button" id="toggleRevFormBtn" class="btn btn-primary" style="width: 100%;">
            ${isReviewFormOpen ? tr('✕ Tutup Form Ulasan', '✕ Close Review Form') : tr('✍️ Tulis Pengalamanmu', '✍️ Write a Review')}
          </button>
        </div>
      </div>

      ${composerHtml}

      <div class="rev-airbnb-toolbar">
        <div class="review-filters" style="margin-bottom: 0;" role="group" aria-label="Filter komentar">
          <button type="button" class="chip ${activeReviewFilter === 'semua' ? 'active' : ''}" data-rfilter="semua">${tr('Semua', 'All')} (${allReviews.length})</button>
          <button type="button" class="chip ${activeReviewFilter === '5' ? 'active' : ''}" data-rfilter="5">5 ★ (${summary.dist[5]})</button>
          <button type="button" class="chip ${activeReviewFilter === '4' ? 'active' : ''}" data-rfilter="4">4 ★ (${summary.dist[4]})</button>
          <button type="button" class="chip ${activeReviewFilter === 'tertinggi' ? 'active' : ''}" data-rfilter="tertinggi">${tr('Rating Tertinggi', 'Highest Rated')}</button>
        </div>
      </div>

      <div class="review-grid-2col">${reviewCardsHtml}</div>
    `;

    // Toggle form tulis ulasan
    const toggleBtn = document.getElementById('toggleRevFormBtn');
    const closeFormBtn = document.getElementById('closeRevFormBtn');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        isReviewFormOpen = !isReviewFormOpen;
        renderReviewsSection();
        if (isReviewFormOpen) {
          const panel = document.getElementById('revComposerPanel');
          if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    }
    if (closeFormBtn) {
      closeFormBtn.addEventListener('click', () => {
        isReviewFormOpen = false;
        renderReviewsSection();
      });
    }

    // Simpan draft sementara saat user mengetik
    const revNamaEl = document.getElementById('revNama');
    const revKomentarEl = document.getElementById('revKomentar');
    if (revNamaEl) revNamaEl.addEventListener('input', () => (draftNama = revNamaEl.value));
    if (revKomentarEl) revKomentarEl.addEventListener('input', () => (draftKomentar = revKomentarEl.value));

    // Pilih bintang interaktif
    ulasanSection.querySelectorAll('[data-pick-star]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draftRating = Number(btn.dataset.pickStar) || 5;
        renderReviewsSection();
      });
    });

    // Pilih tipe kunjungan 1 klik
    ulasanSection.querySelectorAll('[data-pick-tipe]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draftTipe = btn.dataset.pickTipe;
        renderReviewsSection();
      });
    });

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
        const nama = (document.getElementById('revNama')?.value || '').trim();
        const komentar = (document.getElementById('revKomentar')?.value || '').trim();
        draftNama = nama;
        draftKomentar = komentar;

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
          tipe: draftTipe,
          rating: draftRating,
          komentar
        });
        draftKomentar = '';
        draftRating = 5;
        isReviewFormOpen = false;
        activeReviewFilter = 'semua';
        renderReviewsSection();
        AppUtils.showToast('✅ Terima kasih! Komentarmu sudah tampil.');
      });
    }
  }

  renderReviewsSection();

  // Sinkronkan ulang daftar ulasan saat data terbaru selesai ditarik dari MySQL
  window.addEventListener('jj:reviews-synced', () => {
    renderReviewsSection();
  });

  // ---------- 5. Destinasi Serupa & Alternatif ----------
  if (relatedList.length > 0) {
    relatedSection.hidden = false;
    relatedTitle.textContent =
      dest.status_popularitas === 'populer'
        ? tr(
            `Tempat Tersembunyi & Serupa untuk ${dest.kategori}`,
            `Hidden Spots & Similar ${AppUtils.tCategory(dest.kategori)} Places`
          )
        : tr('Destinasi Serupa Lainnya', 'More Similar Destinations');
    relatedGrid.innerHTML = relatedList.map((item) => AppUtils.renderDestinationCard(item)).join('');
    AppUtils.attachImageFallback(relatedGrid, destinationsById);
  }

  // Muat ulang detail bersih saat bahasa diganti (ID <-> EN)
  window.addEventListener('jj:langchange', () => {
    window.location.reload();
  });
})();
