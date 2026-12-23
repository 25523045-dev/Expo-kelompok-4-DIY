/**
 * Logika Halaman Detail Destinasi (detail.html)
 * Mencakup K-01, K-05 (saran alternatif hidden gem), K-07 (peta lokasi),
 * Galeri Banyak Foto + Lightbox ala Google Maps, dan K-08 (Ulasan & Rating).
 */

(async function initDetailPage() {
  AppUtils.initMobileNav();

  const dataset = await AppUtils.loadDataset();
  const destinations = dataset.destinasi || [];
  const destinationsById = new Map(destinations.map((d) => [Number(d.id), d]));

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
          destinationsById.set(Number(dest.id), dest);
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
            const isLastTile = idx === sidePreviewItems.length - 1 && extraCount > 0;
            return `
              <button type="button" class="gallery-thumb-btn" data-open-gallery="${realIndex}" aria-label="${tr('Lihat foto', 'View photo')} ${realIndex + 1} ${h(dest.nama)}">
                <img src="${item.src}" data-dest-id="${item.destId}" alt="${h(item.caption)}" loading="lazy" />
                ${
                  isLastTile
                    ? `<span class="gallery-more-overlay"><span>+${extraCount}</span><span style="font-size: 0.72rem; font-weight: 600;">${tr('Foto lainnya', 'More photos')}</span></span>`
                    : ''
                }
              </button>
            `;
          })
          .join('')}
      </div>`
      : '';

  const galleryIconSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>';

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
        ${galleryIconSvg}
        <span>${totalPhotos > 1 ? tr(`Lihat semua ${totalPhotos} foto`, `View all ${totalPhotos} photos`) : tr('Perbesar Foto', 'Expand Photo')}</span>
      </button>
    </div>
  `;

  const facilities = String(dest.fasilitas || '')
    .split(',')
    .map((f) => f.trim())
    .filter(Boolean);

  function formatFacilityLabel(raw) {
    const translated = String(AppUtils.tFacility(raw) || raw || '').trim();
    if (!translated) return '';
    const ACRONYMS = { wc: 'WC', wifi: 'WiFi', 'wi-fi': 'Wi-Fi', atm: 'ATM', vip: 'VIP', cctv: 'CCTV', led: 'LED', ac: 'AC', mck: 'MCK', p3k: 'P3K' };
    const LOWER_WORDS = new Set(['dan', 'di', 'ke', 'dari', 'untuk', 'yang', 'of', 'and', 'in', 'to', 'for']);
    return translated
      .split(/\s+/)
      .map((word, idx) => {
        const clean = word.toLowerCase();
        if (ACRONYMS[clean]) return ACRONYMS[clean];
        if (idx > 0 && LOWER_WORDS.has(clean)) return clean;
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(' ');
  }

  function getFacilityIcon() {
    return '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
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

  // Koordinat GPS presisi 25 destinasi Yogyakarta & Sleman (untuk Peta Udara Satelit/Atlas)
  const DEST_COORDS = {
    1: [-7.805284, 110.364203],  // Keraton Yogyakarta
    2: [-7.810067, 110.359417],  // Taman Sari
    3: [-7.802222, 110.363914],  // Museum Sonobudoyo
    4: [-7.800547, 110.367641],  // Taman Pintar
    5: [-7.787918, 110.371211],  // Museum Sandi
    6: [-7.801686, 110.374446],  // Museum Biologi UGM
    7: [-7.803999, 110.396782],  // Gembira Loka
    8: [-7.792576, 110.365843],  // Malioboro
    9: [-7.808764, 110.360785],  // Pasar Ngasem
    10: [-7.812600, 110.371900], // Kampung Dipowinatan
    11: [-7.803580, 110.361950], // Kampung Kauman
    12: [-7.781562, 110.504584], // Tebing Breksi
    13: [-7.575771, 110.455794], // Bukit Klangon
    14: [-7.664446, 110.422284], // Ledok Sambi
    15: [-7.706980, 110.445420], // Blue Lagoon
    16: [-7.752020, 110.491467], // Candi Prambanan
    17: [-7.783821, 110.511898], // Candi Ijo
    18: [-7.615860, 110.424420], // Museum Gunungapi Merapi
    19: [-7.767349, 110.354182], // Sindu Kusuma Edupark
    20: [-7.657990, 110.422820], // Bhumi Merapi
    21: [-7.727700, 110.359980], // Jogja Exotarium
    22: [-7.705210, 110.361200], // Jejamuran
    23: [-7.682040, 110.421680], // Warung Kopi Klotok
    24: [-7.638470, 110.429690], // Desa Pentingsari
    25: [-7.702680, 110.376520]  // Desa Brayut
  };

  function haversineKm(a, b) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(b[0] - a[0]);
    const dLng = toRad(b[1] - a[1]);
    const s =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
  }

  function formatDistance(km) {
    if (km < 1) {
      const m = Math.max(50, Math.round((km * 1000) / 50) * 50);
      return `~${m} m`;
    }
    const val = km.toFixed(1);
    return tr(`~${val.replace('.', ',')} km`, `~${val} km`);
  }

  const exactCoords = DEST_COORDS[Number(dest.id)] || null;
  const hasExactCoords = Boolean(exactCoords);
  const mainCoords = exactCoords || (dest.kabupaten_kota === 'Sleman' ? [-7.695, 110.425] : [-7.8015, 110.3695]);
  const mainCoordsLabel = `${mainCoords[0].toFixed(4)}, ${mainCoords[1].toFixed(4)}`;

  const nearbyMapSpots = destinations
    .filter((item) => item.id !== dest.id && DEST_COORDS[Number(item.id)])
    .map((item) => ({
      dest: item,
      coords: DEST_COORDS[Number(item.id)],
      distKm: haversineKm(mainCoords, DEST_COORDS[Number(item.id)])
    }))
    .sort((a, b) => a.distKm - b.distKm)
    .slice(0, 5);

  const nearbyAsideSpots = nearbyMapSpots.slice(0, 3);
  const nearbyMapCardsHtml =
    nearbyAsideSpots.length > 0
      ? `
        <div class="detail-map-nearby-wrap">
          <span class="detail-map-sublabel">${tr('Destinasi Terdekat', 'Nearest Places')}</span>
          <div class="detail-nearby-list">
            ${nearbyAsideSpots
              .map(
                (entry) => `
              <a href="detail.html?id=${entry.dest.id}" class="detail-nearby-card" data-nearby-pin="${entry.dest.id}">
                <img src="${AppUtils.resolveImagePath(entry.dest)}" data-dest-id="${entry.dest.id}" alt="${h(entry.dest.nama)}" class="detail-nearby-thumb" loading="lazy" />
                <div class="detail-nearby-info">
                  <strong>${h(entry.dest.nama)}</strong>
                  <span>${h(AppUtils.tCategory(entry.dest.kategori))} · ${formatDistance(entry.distKm)}</span>
                </div>
                <span class="detail-nearby-arrow" aria-hidden="true">→</span>
              </a>
            `
              )
              .join('')}
          </div>
        </div>
      `
      : '';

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
          <h3>${tr('Ingin suasana yang lebih tenang?', 'Looking for a quieter vibe?')}</h3>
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
          <h3>${tr('Pilihan Wisata Merata', 'Balanced Tourism Pick')}</h3>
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
            <span class="card-location">${tr('Kecamatan', 'District')} ${h(dest.kecamatan)}, ${h(AppUtils.tRegion(dest.kabupaten_kota))}</span>
            <span class="detail-open-pill">${tr('Buka', 'Open')} ${h(AppUtils.tHours(dest.jam_buka))}</span>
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
              <span class="quick-stat-lbl">${tr('Estimasi Biaya', 'Estimated Cost')}</span>
              <strong class="quick-stat-val">${AppUtils.formatEstimasi(dest.estimasi_biaya)}</strong>
            </div>
            <div class="quick-stat-tile">
              <span class="quick-stat-lbl">${tr('Durasi Ideal', 'Ideal Duration')}</span>
              <strong class="quick-stat-val">${AppUtils.formatDurasi(dest.durasi_menit)}</strong>
            </div>
            <div class="quick-stat-tile">
              <span class="quick-stat-lbl">${tr('Jam Buka', 'Opening Hours')}</span>
              <strong class="quick-stat-val">${h(AppUtils.tHours(dest.jam_buka))}</strong>
            </div>
            <div class="quick-stat-tile">
              <span class="quick-stat-lbl">${tr('Status', 'Type')}</span>
              <strong class="quick-stat-val">${AppUtils.tStatus(dest.status_popularitas)}</strong>
            </div>
          </div>

          <!-- Tentang Destinasi + Tips Lokal -->
          <section class="detail-story-box">
            <div class="detail-story-head">
              <h2 class="detail-section-title" style="margin: 0;">${tr('Tentang Destinasi', 'About This Place')}</h2>
              <span class="detail-story-tag">${h(AppUtils.tCategory(dest.kategori))} · ${h(AppUtils.tRegion(dest.kabupaten_kota))}</span>
            </div>
            <p class="detail-story-quote">${h(AppUtils.tDesc(dest))}</p>

            <div class="detail-tips-grid">
              <div class="detail-tip-item">
                <div class="detail-tip-title">${tr('Waktu Terbaik Berkunjung', 'Best Time to Visit')}</div>
                <p>${h(buildBestTimeTip(dest))}</p>
              </div>
              ${
                nearbyCompanion
                  ? `
                <div class="detail-tip-item">
                  <div class="detail-tip-title">${tr('Cocok Sekalian Mampir', 'Great Nearby Stop')}</div>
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

          <!-- Fasilitas Tersedia -->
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
                  <span class="facility-tile-label">${h(formatFacilityLabel(f))}</span>
                </div>
              `
                )
                .join('')}
            </div>
          </section>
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

    <!-- Peta Lokasi Satelit Udara & Atlas Interaktif (Penuh & Selaras Mode Gelap/Terang) -->
    <section class="detail-map-card" id="lokasiSection" aria-label="${tr('Lokasi dan destinasi sekitar', 'Location and nearby spots')}">
      <div class="detail-map-head">
        <div>
          <span class="detail-map-kicker">${tr('Peta Udara & Sekitar', 'Aerial Map & Nearby')}</span>
          <h2>${tr('Lokasi & Destinasi Sekitar', 'Location & Nearby Spots')}</h2>
        </div>
        <span class="detail-map-region-pill">${tr('Kecamatan', 'District')} ${h(dest.kecamatan)} · ${h(AppUtils.tRegion(dest.kabupaten_kota))}</span>
      </div>

      <div class="detail-map-layout">
        <div class="detail-map-stage">
          <div class="wt-map-style-switch" role="group" aria-label="${tr('Gaya peta', 'Map style')}">
            <button type="button" class="wt-map-style-btn active" data-detail-map-style="satellite">${tr('Satelit', 'Satellite')}</button>
            <button type="button" class="wt-map-style-btn" data-detail-map-style="atlas">${tr('Atlas', 'Atlas')}</button>
          </div>
          <div id="detailLeafletMap" class="wt-leaflet-map detail-leaflet-map" data-map-style="satellite" role="region" aria-label="${tr('Peta satelit lokasi', 'Satellite map for')} ${h(dest.nama)}"></div>
          <div class="wt-map-legend-bar detail-map-legend">
            <span class="wt-map-leg-item"><i class="wt-leg-dot is-main"></i> ${h(dest.nama)}</span>
            <span class="wt-map-leg-item"><i class="wt-leg-dot is-alt"></i> ${tr('Destinasi sekitar', 'Nearby places')}</span>
            <button type="button" class="detail-map-recenter" id="detailMapRecenterBtn">${tr('Pusatkan Lokasi', 'Recenter')}</button>
          </div>
        </div>

        <div class="detail-map-aside">
          <div class="detail-map-addr-block">
            <span class="detail-map-sublabel">${tr('Alamat & Koordinat', 'Address & Coordinates')}</span>
            <p class="detail-map-address">${h(dest.alamat)}</p>
            <div class="detail-map-coord-row">
              <code id="detailCoordsText">${mainCoordsLabel}</code>
              <button type="button" class="detail-copy-coord-btn" id="copyCoordsBtn">${tr('Salin GPS', 'Copy GPS')}</button>
            </div>
            ${!hasExactCoords ? `<small class="detail-coord-approx">${tr('Koordinat perkiraan pusat wilayah untuk destinasi tambahan.', 'Approximate region center for custom destination.')}</small>` : ''}
          </div>

          ${nearbyMapCardsHtml}

          <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary detail-route-btn">
            ${tr('Buka Rute Google Maps', 'Open Route in Google Maps')} ↗
          </a>
        </div>
      </div>
    </section>

    <!-- Ulasan & Komentar Pengunjung (K-08) -->
    <section class="reviews-card" id="ulasanSection" style="scroll-margin-top: 84px;"></section>
  `;

  AppUtils.attachImageFallback(detailContainer, destinationsById);

  // ---------- 1B. Inisialisasi Peta Udara Satelit / Atlas (Leaflet + Esri Bebas API Key) ----------
  (function initDetailLeafletMap() {
    const mapEl = document.getElementById('detailLeafletMap');
    const copyCoordsBtn = document.getElementById('copyCoordsBtn');
    const recenterBtn = document.getElementById('detailMapRecenterBtn');

    if (copyCoordsBtn) {
      copyCoordsBtn.addEventListener('click', async () => {
        const coordStr = `${mainCoords[0].toFixed(5)}, ${mainCoords[1].toFixed(5)}`;
        try {
          await navigator.clipboard.writeText(coordStr);
          AppUtils.showToast(tr(`Koordinat ${coordStr} disalin.`, `Coordinates ${coordStr} copied.`));
        } catch (_err) {
          AppUtils.showToast(coordStr);
        }
      });
    }

    if (!mapEl) return;
    if (!window.L) {
      mapEl.innerHTML = `<div class="wt-map-offline">${tr('Peta udara memerlukan koneksi internet. Gunakan tombol Buka Rute Google Maps di samping.', 'Aerial map requires internet connection. Use Open Route in Google Maps.')}</div>`;
      return;
    }

    let detailMapStyle = 'satellite';
    let baseLayer = null;
    let labelLayer = null;
    const defaultZoom = hasExactCoords ? 15 : 13;

    const detailMap = window.L.map(mapEl, {
      center: mainCoords,
      zoom: defaultZoom,
      scrollWheelZoom: false,
      zoomControl: true
    });

    function syncDetailMapTiles() {
      if (baseLayer) detailMap.removeLayer(baseLayer);
      if (labelLayer) {
        detailMap.removeLayer(labelLayer);
        labelLayer = null;
      }

      mapEl.dataset.mapStyle = detailMapStyle;
      document.querySelectorAll('[data-detail-map-style]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.detailMapStyle === detailMapStyle);
      });

      const satUrl = 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
      const satLabelsUrl = 'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
      const atlasUrl = 'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}';
      const atlasRefUrl = 'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}';
      const fallbackUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';

      const isSat = detailMapStyle === 'satellite';
      let fellBack = false;

      baseLayer = window.L.tileLayer(isSat ? satUrl : atlasUrl, {
        attribution: isSat ? '&copy; Esri World Imagery' : '&copy; Esri Atlas',
        maxZoom: isSat ? 18 : 16,
        zIndex: 1
      }).addTo(detailMap);

      labelLayer = window.L.tileLayer(isSat ? satLabelsUrl : atlasRefUrl, {
        opacity: isSat ? 0.78 : 0.88,
        maxZoom: isSat ? 18 : 16,
        zIndex: 2
      }).addTo(detailMap);

      baseLayer.on('tileerror', () => {
        if (fellBack) return;
        fellBack = true;
        detailMap.removeLayer(baseLayer);
        if (labelLayer) {
          detailMap.removeLayer(labelLayer);
          labelLayer = null;
        }
        baseLayer = window.L.tileLayer(fallbackUrl, {
          attribution: '&copy; Esri, OpenStreetMap',
          maxZoom: 18
        }).addTo(detailMap);
      });
    }

    function buildDetailPinIcon(d, mode) {
      const isMain = mode === 'main';
      const isFocused = mode === 'focused';
      const isAlt = d.status_popularitas === 'alternatif';
      const size = isMain ? 54 : isFocused ? 46 : 36;
      const initials = String(d.nama || 'JJ')
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0] || '')
        .join('')
        .toUpperCase();

      return window.L.divIcon({
        className: 'wt-photo-pin-icon',
        html: `
          <span class="wt-photo-pin ${isMain ? 'is-main-dest' : isAlt ? 'is-alt' : 'is-pop'} ${isFocused ? 'is-focused' : ''}">
            <img src="${AppUtils.resolveImagePath(d)}" alt="" loading="lazy" onerror="this.style.display='none'" />
            <span class="wt-photo-pin-fallback">${h(initials)}</span>
          </span>
        `,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2]
      });
    }

    syncDetailMapTiles();

    document.querySelectorAll('[data-detail-map-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.detailMapStyle;
        if (next && next !== detailMapStyle) {
          detailMapStyle = next;
          syncDetailMapTiles();
        }
      });
    });

    // Pin Utama (Destinasi Saat Ini)
    const mainPopupHtml = `
      <div class="wt-map-popup">
        <img src="${AppUtils.resolveImagePath(dest)}" alt="${h(dest.nama)}" class="wt-map-popup-img" onerror="this.style.display='none'" />
        <div class="wt-map-popup-body">
          <span class="wt-map-popup-badge ${isAltDest ? 'is-alt' : 'is-pop'}">${tr('Lokasi Saat Ini', 'Current Spot')}</span>
          <strong class="wt-map-popup-title">${h(dest.nama)}</strong>
          <div class="wt-map-popup-meta">${h(dest.kecamatan)} · ${AppUtils.formatEstimasi(dest.estimasi_biaya)}</div>
          <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" class="wt-map-popup-link">${tr('Petunjuk Arah Google Maps ↗', 'Google Maps Directions ↗')}</a>
        </div>
      </div>
    `;

    const mainMarker = window.L.marker(mainCoords, {
      icon: buildDetailPinIcon(dest, 'main'),
      zIndexOffset: 600
    }).addTo(detailMap);

    mainMarker.bindTooltip(dest.nama, {
      direction: 'top',
      offset: [0, -30],
      className: 'wt-map-tooltip'
    });
    mainMarker.bindPopup(mainPopupHtml, {
      maxWidth: 235,
      offset: [0, -24],
      className: 'wt-leaflet-popup-shell'
    });

    // Pin Destinasi Terdekat (bisa diklik langsung dari peta atau disorot dari daftar kanan)
    const nearbyMarkerMap = new Map();
    nearbyMapSpots.forEach((entry) => {
      const nd = entry.dest;
      const isAlt = nd.status_popularitas === 'alternatif';
      const marker = window.L.marker(entry.coords, {
        icon: buildDetailPinIcon(nd, 'nearby'),
        zIndexOffset: 200
      }).addTo(detailMap);

      marker.bindTooltip(`${nd.nama} · ${formatDistance(entry.distKm)}`, {
        direction: 'top',
        offset: [0, -20],
        className: 'wt-map-tooltip'
      });
      marker.bindPopup(
        `
        <div class="wt-map-popup">
          <img src="${AppUtils.resolveImagePath(nd)}" alt="${h(nd.nama)}" class="wt-map-popup-img" onerror="this.style.display='none'" />
          <div class="wt-map-popup-body">
            <span class="wt-map-popup-badge ${isAlt ? 'is-alt' : 'is-pop'}">${formatDistance(entry.distKm)} ${tr('dari sini', 'away')}</span>
            <strong class="wt-map-popup-title">${h(nd.nama)}</strong>
            <div class="wt-map-popup-meta">${h(nd.kecamatan)} · ${AppUtils.formatEstimasi(nd.estimasi_biaya)}</div>
            <a href="detail.html?id=${nd.id}" class="wt-map-popup-link">${tr('Buka Detail →', 'View Details →')}</a>
          </div>
        </div>
        `,
        {
          maxWidth: 235,
          offset: [0, -16],
          className: 'wt-leaflet-popup-shell'
        }
      );

      nearbyMarkerMap.set(Number(nd.id), { marker, entry });
    });

    detailContainer.querySelectorAll('[data-nearby-pin]').forEach((card) => {
      const idNum = Number(card.dataset.nearbyPin);
      const ref = nearbyMarkerMap.get(idNum);
      if (!ref) return;
      const highlight = () => {
        ref.marker.setIcon(buildDetailPinIcon(ref.entry.dest, 'focused'));
        ref.marker.setZIndexOffset(700);
        detailMap.panTo(ref.entry.coords, { animate: true, duration: 0.45 });
      };
      const restore = () => {
        ref.marker.setIcon(buildDetailPinIcon(ref.entry.dest, 'nearby'));
        ref.marker.setZIndexOffset(200);
      };
      card.addEventListener('mouseenter', highlight);
      card.addEventListener('focus', highlight);
      card.addEventListener('mouseleave', restore);
      card.addEventListener('blur', restore);
    });

    if (recenterBtn) {
      recenterBtn.addEventListener('click', () => {
        detailMap.setView(mainCoords, defaultZoom, { animate: true, duration: 0.5 });
      });
    }

    setTimeout(() => detailMap.invalidateSize(), 180);
  })();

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
      favBtn.textContent = saved ? tr('★ Favorit', '★ Saved') : tr('☆ Favorit', '☆ Save');
      favBtn.classList.toggle('is-saved', saved);
      if (AppUtils.refreshAccountBar) AppUtils.refreshAccountBar();
      AppUtils.showToast(saved ? tr('Disimpan ke Destinasi Favorit.', 'Saved to Favorites.') : tr('Dihapus dari Destinasi Favorit.', 'Removed from Favorites.'));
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
        AppUtils.showToast(tr('Link destinasi berhasil disalin.', 'Destination link copied.'));
      } catch (_err) {
        AppUtils.showToast(tr('Salin URL dari bilah alamat browser.', 'Copy the URL from the browser address bar.'));
      }
    });
  }

  // ---------- 4. Ulasan & Komentar Pengunjung (Polished Airbnb + Google Maps UX) ----------
  const ulasanSection = document.getElementById('ulasanSection');
  let activeReviewFilter = 'semua'; // 'semua' | 'foto' | '5' | '4' | '3' | '2' | '1' | 'low'
  let activeReviewSort = 'terbaru'; // 'terbaru' | 'membantu' | 'tertinggi' | 'terendah'
  let activeReviewSearch = '';
  let activeReviewTopic = '';
  let shownReviewLimit = 4;
  let isReviewFormOpen = false;
  let openReplyReviewId = null;
  let draftRating = 5;
  let draftTipe = 'Teman';
  let draftNama = (window.AuthStore && AuthStore.getUser()?.nama) || '';
  let draftKomentar = '';
  let draftTags = [];
  let draftFoto = '';

  const RATING_TEXT = {
    5: tr('Luar biasa! Sangat direkomendasikan', 'Amazing! Highly recommended'),
    4: tr('Bagus & menyenangkan', 'Great & enjoyable'),
    3: tr('Cukup oke untuk dikunjungi', 'Decent place to visit'),
    2: tr('Kurang sesuai ekspektasi', 'Below expectations'),
    1: tr('Perlu banyak perbaikan', 'Needs improvement')
  };

  const QUICK_EXP_TAGS = [
    { key: 'Spot Foto Bagus', id: 'Spot Foto Bagus', en: 'Great Photo Spots' },
    { key: 'Sepi & Adem', id: 'Sepi & Adem', en: 'Quiet & Breezy' },
    { key: 'Murah & Worth It', id: 'Murah & Worth It', en: 'Budget-Friendly' },
    { key: 'Ramah Keluarga', id: 'Ramah Keluarga', en: 'Family-Friendly' },
    { key: 'Parkir Mudah', id: 'Parkir Mudah', en: 'Easy Parking' },
    { key: 'View Keren', id: 'View Keren', en: 'Scenic View' }
  ];

  function openReviewPhotoModal(src, caption) {
    let modal = document.getElementById('revPhotoLightbox');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'revPhotoLightbox';
      modal.className = 'rev-photo-lightbox';
      modal.innerHTML = `
        <div class="rev-photo-lb-card" role="dialog" aria-modal="true" aria-label="Foto ulasan pengunjung">
          <button type="button" class="rev-photo-lb-close" id="closeRevPhotoLb" aria-label="Tutup">✕</button>
          <img id="revPhotoLbImg" src="" alt="" />
          <div class="rev-photo-lb-cap" id="revPhotoLbCap"></div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('open');
      });
      document.getElementById('closeRevPhotoLb').addEventListener('click', () => {
        modal.classList.remove('open');
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal.classList.contains('open')) {
          modal.classList.remove('open');
        }
      });
    }
    document.getElementById('revPhotoLbImg').src = src;
    document.getElementById('revPhotoLbImg').alt = caption || dest.nama;
    document.getElementById('revPhotoLbCap').textContent = caption || '';
    modal.classList.add('open');
  }

  function buildPositiveTags(d) {
    const tags = [];
    if (d.status_popularitas === 'alternatif') tags.push(tr('Suasana Tenang', 'Quiet Vibe'));
    else tags.push(tr('Ikonik Jogja', 'Jogja Icon'));
    if (Number(d.estimasi_biaya || 0) <= 35000) tags.push(tr('Terjangkau', 'Budget-Friendly'));
    if (d.kategori === 'Alam') tags.push(tr('Udara Sejuk', 'Fresh Air'));
    else if (d.kategori === 'Kuliner') tags.push(tr('Rasa Autentik', 'Authentic Taste'));
    else if (d.kategori === 'Kampung Wisata') tags.push(tr('Ramah Warga', 'Welcoming Locals'));
    else tags.push(tr('Spot Foto', 'Photo Spots'));
    return tags.slice(0, 3);
  }

  function renderAuthorAvatar(r) {
    const color = ReviewsStore.getAvatarColor(r.nama);
    const initials = ReviewsStore.getInitials(r.nama);
    if (r.avatar) {
      return `
        <div class="review-avatar review-avatar-img-wrap" style="background: ${color};" aria-hidden="true">
          <img src="${h(r.avatar)}" alt="${h(r.nama)}" referrerpolicy="no-referrer" onerror="this.remove()" />
          <span>${h(initials)}</span>
        </div>
      `;
    }
    return `<div class="review-avatar" style="background: ${color};" aria-hidden="true">${h(initials)}</div>`;
  }

  function renderAuthorBadge(badge) {
    const raw = String(badge || 'Wisatawan');
    const isGoogle = /google/i.test(raw);
    const isStaffBadge = /staf|admin|dinas/i.test(raw);
    const isVerified = isGoogle || isStaffBadge || /terverifikasi|local guide/i.test(raw);
    if (isGoogle) return `<span class="rev-badge-pill is-google">✓ ${h(raw)}</span>`;
    if (isStaffBadge) return `<span class="rev-badge-pill is-staff">${h(raw)}</span>`;
    if (isVerified) return `<span class="rev-badge-pill is-verified">✓ ${h(raw)}</span>`;
    return `<span>${h(raw)}</span>`;
  }

  const INSIGHT_TOPICS = [
    {
      id: 'foto',
      labelId: 'spot foto estetik',
      labelEn: 'great photo spots',
      pillId: 'Spot Foto',
      pillEn: 'Photo Spots',
      re: /\b(foto|estetik|instagramable|spot|pemandangan|view|panorama|sunset)\b/i
    },
    {
      id: 'hemat',
      labelId: 'harga yang ramah kantong',
      labelEn: 'budget-friendly pricing',
      pillId: 'Terjangkau',
      pillEn: 'Affordable',
      re: /\b(murah|terjangkau|hemat|gratis|worth|tiket|ramah kantong)\b/i
    },
    {
      id: 'tenang',
      labelId: 'suasana sejuk dan tenang',
      labelEn: 'calm, breezy atmosphere',
      pillId: 'Sejuk & Tenang',
      pillEn: 'Calm & Breezy',
      re: /\b(tenang|sepi|sejuk|adem|teduh|nyaman|asri|santai)\b/i
    },
    {
      id: 'budaya',
      labelId: 'nilai budaya dan sejarahnya',
      labelEn: 'rich heritage & history',
      pillId: 'Budaya & Sejarah',
      pillEn: 'Heritage',
      re: /\b(sejarah|budaya|arsitektur|klasik|pusaka|karawitan|tradisional|warisan|candi)\b/i
    },
    {
      id: 'pagi',
      labelId: 'akses & waktu kunjungan pagi',
      labelEn: 'easy access & morning visits',
      pillId: 'Cocok Pagi',
      pillEn: 'Morning Visit',
      re: /\b(pagi|akses|maps|parkir|ramah|bersih|keluarga)\b/i
    },
    {
      id: 'kuliner',
      labelId: 'cita rasa kuliner lokal',
      labelEn: 'authentic local culinary',
      pillId: 'Kuliner Lokal',
      pillEn: 'Local Food',
      re: /\b(enak|kuliner|jajan|makan|kopi|soto|gudeg|lezat)\b/i
    }
  ];

  function getFilteredAndSortedReviews(allReviews) {
    let list = allReviews.slice();
    if (activeReviewFilter === 'foto') {
      list = list.filter((r) => Boolean(r.foto));
    } else if (activeReviewFilter === 'low') {
      list = list.filter((r) => Number(r.rating) <= 3);
    } else if (['5', '4', '3', '2', '1'].includes(activeReviewFilter)) {
      const targetStar = Number(activeReviewFilter);
      list = list.filter((r) => Number(r.rating) === targetStar);
    }

    if (activeReviewTopic) {
      if (activeReviewTopic.startsWith('tag:')) {
        const targetTag = activeReviewTopic.slice(4).toLowerCase();
        list = list.filter((r) => (r.tags || []).some((tg) => String(tg).toLowerCase() === targetTag));
      } else {
        const topicObj = INSIGHT_TOPICS.find((t) => t.id === activeReviewTopic);
        if (topicObj) {
          list = list.filter((r) => topicObj.re.test(`${r.komentar || ''} ${(r.tags || []).join(' ')}`));
        }
      }
    }

    const q = activeReviewSearch.trim().toLowerCase();
    if (q) {
      list = list.filter((r) => {
        const hay = `${r.nama} ${r.komentar} ${r.tipe} ${(r.tags || []).join(' ')} ${r.staffReply || ''}`.toLowerCase();
        return hay.includes(q);
      });
    }

    if (activeReviewSort === 'membantu') {
      list.sort((a, b) => (b.helpfulCount || 0) - (a.helpfulCount || 0) || (b.rating || 0) - (a.rating || 0));
    } else if (activeReviewSort === 'tertinggi') {
      list.sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.helpfulCount || 0) - (a.helpfulCount || 0));
    } else if (activeReviewSort === 'terendah') {
      list.sort((a, b) => (a.rating || 0) - (b.rating || 0) || (b.helpfulCount || 0) - (a.helpfulCount || 0));
    }
    return list;
  }

  function buildReviewInsights(allReviews, d) {
    const scored = INSIGHT_TOPICS.map((tp) => {
      let count = 0;
      allReviews.forEach((r) => {
        const hay = `${r.komentar || ''} ${(r.tags || []).join(' ')}`;
        if (tp.re.test(hay)) count += 1;
      });
      return { ...tp, count };
    })
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count);

    const tagCounts = new Map();
    allReviews.forEach((r) => {
      (r.tags || []).forEach((tg) => {
        const k = String(tg || '').trim();
        if (k) tagCounts.set(k, (tagCounts.get(k) || 0) + 1);
      });
    });

    const topTopics = scored.slice(0, 3);
    if (topTopics.length === 0) {
      topTopics.push(
        {
          id: '',
          labelId: d.status_popularitas === 'alternatif' ? 'suasana yang lebih tenang' : 'daya tarik ikonik Jogja',
          labelEn: d.status_popularitas === 'alternatif' ? 'a calmer atmosphere' : 'iconic Jogja charm',
          pillId: d.status_popularitas === 'alternatif' ? 'Suasana Tenang' : 'Ikonik Jogja',
          pillEn: d.status_popularitas === 'alternatif' ? 'Calm Vibe' : 'Iconic',
          count: allReviews.length
        },
        {
          id: '',
          labelId: 'estimasi biaya yang jelas',
          labelEn: 'clear budget info',
          pillId: 'Terjangkau',
          pillEn: 'Budget-Friendly',
          count: allReviews.length
        }
      );
    }

    const phraseList = topTopics.map((tp) => `<strong>${h(tr(tp.labelId, tp.labelEn))}</strong>`);
    const summarySentence =
      phraseList.length === 1
        ? tr(`Pengunjung paling sering menyoroti ${phraseList[0]}.`, `Visitors frequently highlight ${phraseList[0]}.`)
        : phraseList.length === 2
          ? tr(
              `Pengunjung paling sering memuji ${phraseList[0]} dan ${phraseList[1]}.`,
              `Visitors frequently praise ${phraseList[0]} and ${phraseList[1]}.`
            )
          : tr(
              `Pengunjung paling sering memuji ${phraseList[0]}, ${phraseList[1]}, dan ${phraseList[2]}.`,
              `Visitors frequently praise ${phraseList[0]}, ${phraseList[1]}, and ${phraseList[2]}.`
            );

    const pills = [];
    Array.from(tagCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .forEach(([label, count]) => {
        pills.push({ label, count, topicKey: `tag:${label}` });
      });

    if (pills.length < 3) {
      topTopics.forEach((tp) => {
        if (pills.length >= 3) return;
        const lbl = tr(tp.pillId, tp.pillEn);
        if (!pills.some((p) => p.label === lbl)) {
          pills.push({ label: lbl, count: tp.count, topicKey: tp.id || '' });
        }
      });
    }

    return { summarySentence, pills };
  }

  function buildReviewCardsHtml(visibleReviews) {
    if (visibleReviews.length === 0) {
      return `<div class="empty-state rev-grid-full" style="padding: 28px 18px;">
        <p style="margin-bottom: 10px;">${tr('Belum ada ulasan yang cocok dengan filter ini.', 'No reviews match this filter yet.')}</p>
        <button type="button" class="btn btn-outline btn-sm" data-rfilter="reset">${tr('Tampilkan Semua Ulasan', 'Show All Reviews')}</button>
      </div>`;
    }

    const activeUser = window.AuthStore ? AuthStore.getUser() : null;
    const sliced = visibleReviews.slice(0, shownReviewLimit);
    const remaining = Math.max(0, visibleReviews.length - sliced.length);

    const cardsMarkup = sliced
      .map((r) => {
        const photoUrl = r.foto ? ReviewsStore.resolveReviewPhoto(r.foto) : '';
        const tagsHtml =
          Array.isArray(r.tags) && r.tags.length > 0
            ? `<div class="rev-card-tags">${r.tags.map((tg) => `<span class="rev-card-tag">${h(tg)}</span>`).join('')}</div>`
            : '';

        const photoHtml = photoUrl
          ? `<button type="button" class="rev-card-photo-btn" data-rev-photo="${h(photoUrl)}" data-rev-photo-cap="${h(r.nama)} · ${h(dest.nama)}" aria-label="${tr('Perbesar foto ulasan', 'Expand review photo')}">
              <img src="${h(photoUrl)}" alt="${tr('Foto kunjungan dari', 'Visit photo by')} ${h(r.nama)}" loading="lazy" />
              <span class="rev-card-photo-zoom">${tr('Perbesar', 'View')}</span>
            </button>`
          : '';

        const staffReplyHtml = r.staffReply
          ? `<div class="rev-staff-reply-box">
              <div class="rev-staff-reply-head">
                <span class="rev-staff-reply-title">${tr('Balasan Resmi', 'Official Reply')} · ${h(r.staffReplyBy || 'Staf Dinas Pariwisata')} <span class="rev-verified-check" title="Terverifikasi">✓</span></span>
                ${r.staffReplyAt ? `<span class="rev-staff-reply-date">${h(r.staffReplyAt)}</span>` : ''}
              </div>
              <p class="rev-staff-reply-text">${h(r.staffReply)}</p>
            </div>`
          : '';

        const inlineReplyFormHtml =
          isStaffUser && openReplyReviewId === String(r.id)
            ? `<form class="rev-inline-reply-form" data-reply-form="${h(r.id)}">
                <textarea class="textarea rev-reply-textarea" rows="2" maxlength="500" placeholder="${tr('Tulis tanggapan resmi Dinas Pariwisata...', 'Write an official Tourism Office response...')}">${h(r.staffReply || '')}</textarea>
                <div class="rev-inline-reply-actions">
                  ${r.staffReply ? `<button type="button" class="btn btn-danger-outline btn-sm" data-clear-reply="${h(r.id)}">${tr('Hapus Balasan', 'Remove Reply')}</button>` : ''}
                  <button type="button" class="btn btn-outline btn-sm" data-cancel-reply>${tr('Batal', 'Cancel')}</button>
                  <button type="submit" class="btn btn-primary btn-sm">${tr('Kirim Balasan', 'Post Reply')}</button>
                </div>
              </form>`
            : '';

        const thumbSvg = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>';

        return `
          <article class="review-item review-card-airbnb">
            <div>
              <div class="review-airbnb-head">
                <div class="review-user-row">
                  ${renderAuthorAvatar(r)}
                  <div>
                    <div class="review-author">${h(r.nama)}</div>
                    <div class="review-submeta">
                      ${renderAuthorBadge(r.badge)}
                      <span>·</span>
                      <span>${h(r.displayDate || r.tanggal)}</span>
                    </div>
                  </div>
                </div>
                <span class="review-visit-tag">${h(r.tipe)}</span>
              </div>

              <div class="review-rating-line">
                <span class="rating-stars-inline" aria-label="Rating ${r.rating} dari 5">${ReviewsStore.renderStars(r.rating)}</span>
                <span class="rev-score-pill">${Number(r.rating).toFixed(1)}</span>
              </div>

              ${tagsHtml}
              <p class="review-text">${h(r.komentar)}</p>
              ${photoHtml}
              ${staffReplyHtml}
              ${inlineReplyFormHtml}
            </div>

            <div class="review-actions-row review-airbnb-foot">
              <button
                type="button"
                class="review-helpful-btn ${r.liked ? 'liked' : ''}"
                data-helpful-id="${h(r.id)}"
              >
                ${thumbSvg} ${tr('Membantu', 'Helpful')} (${r.helpfulCount})
              </button>
              <div class="rev-staff-foot-btns">
                ${
                  isStaffUser
                    ? `<button type="button" class="rev-staff-reply-btn" data-open-reply="${h(r.id)}" data-staff-name="${h((activeUser && activeUser.nama) || 'Staf Dinas Pariwisata')}">${r.staffReply ? tr('Edit Balasan', 'Edit Reply') : tr('Balas Resmi', 'Official Reply')}</button>
                       <button type="button" class="review-mod-del-btn" data-staff-del-review="${h(r.id)}" title="${tr('Hapus ulasan ini (Khusus Staf Dinas)', 'Delete review (Staff only)')}">${tr('Hapus', 'Delete')}</button>`
                    : ''
                }
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    const loadMoreMarkup =
      remaining > 0
        ? `<div class="rev-load-more-wrap rev-grid-full">
            <button type="button" class="btn btn-outline rev-load-more-btn" id="revLoadMoreBtn">
              ${tr(`Tampilkan ${remaining} ulasan lainnya ↓`, `Show ${remaining} more reviews ↓`)}
            </button>
          </div>`
        : '';

    return cardsMarkup + loadMoreMarkup;
  }

  function bindReviewGridEvents() {
    const grid = document.getElementById('reviewGridContainer');
    if (!grid) return;

    grid.querySelectorAll('[data-rfilter="reset"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeReviewFilter = 'semua';
        activeReviewSearch = '';
        activeReviewTopic = '';
        shownReviewLimit = 4;
        renderReviewsSection();
      });
    });

    const loadMoreBtn = document.getElementById('revLoadMoreBtn');
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener('click', () => {
        shownReviewLimit += 4;
        grid.innerHTML = buildReviewCardsHtml(getFilteredAndSortedReviews(ReviewsStore.getReviews(dest)));
        bindReviewGridEvents();
      });
    }

    grid.querySelectorAll('[data-rev-photo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openReviewPhotoModal(btn.dataset.revPhoto, btn.dataset.revPhotoCap);
      });
    });

    grid.querySelectorAll('[data-helpful-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ReviewsStore.toggleHelpful(btn.dataset.helpfulId);
        renderReviewsSection();
      });
    });

    if (isStaffUser) {
      grid.querySelectorAll('[data-open-reply]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const rid = btn.dataset.openReply;
          openReplyReviewId = openReplyReviewId === rid ? null : rid;
          renderReviewsSection();
        });
      });

      grid.querySelectorAll('[data-cancel-reply]').forEach((btn) => {
        btn.addEventListener('click', () => {
          openReplyReviewId = null;
          renderReviewsSection();
        });
      });

      grid.querySelectorAll('[data-clear-reply]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const rid = btn.dataset.clearReply;
          ReviewsStore.replyReview(dest.id, rid, '');
          openReplyReviewId = null;
          renderReviewsSection();
          AppUtils.showToast(tr('Balasan resmi dihapus.', 'Official reply removed.'));
        });
      });

      grid.querySelectorAll('[data-reply-form]').forEach((form) => {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const rid = form.dataset.replyForm;
          const text = (form.querySelector('textarea')?.value || '').trim();
          if (!text) {
            AppUtils.showToast(tr('Tulis isi balasan terlebih dahulu.', 'Please write a reply first.'));
            return;
          }
          const staffUser = window.AuthStore ? AuthStore.getUser() : null;
          const staffName = (staffUser && staffUser.nama) || 'Staf Dinas Pariwisata';
          ReviewsStore.replyReview(dest.id, rid, text, staffName);
          openReplyReviewId = null;
          renderReviewsSection();
          AppUtils.showToast(tr('Balasan resmi Dinas Pariwisata diterbitkan.', 'Official staff reply posted.'));
        });
      });

      grid.querySelectorAll('[data-staff-del-review]').forEach((btn) => {
        btn.addEventListener('click', () => {
          ReviewsStore.deleteReview(dest.id, btn.dataset.staffDelReview);
          renderReviewsSection();
          AppUtils.showToast(tr('Ulasan dihapus oleh Staf Dinas.', 'Review deleted by staff.'));
        });
      });
    }
  }

  function renderReviewsSection(errorMsg = '') {
    if (!window.ReviewsStore || !ulasanSection) return;

    const summary = ReviewsStore.getSummary(dest);
    const allReviews = ReviewsStore.getReviews(dest);
    const photoReviews = allReviews.filter((r) => Boolean(r.foto));
    const photoCount = photoReviews.length;
    const lowCount = (summary.dist[1] || 0) + (summary.dist[2] || 0) + (summary.dist[3] || 0);
    const recCount = allReviews.filter((r) => Number(r.rating) >= 4).length;
    const recPct = summary.count ? Math.round((recCount / summary.count) * 100) : 0;
    const insights = buildReviewInsights(allReviews, dest);

    // Sinkronkan ringkasan bintang di atas judul
    const heroAvg = document.getElementById('heroRatingAvg');
    const heroStars = document.getElementById('heroRatingStars');
    const heroCount = document.getElementById('heroRatingCount');
    if (heroAvg) heroAvg.textContent = summary.avg.toFixed(1);
    if (heroStars) heroStars.textContent = ReviewsStore.renderStars(summary.avg);
    if (heroCount) heroCount.textContent = `(${summary.count} ${tr('ulasan pengunjung', 'visitor reviews')})`;

    const visibleReviews = getFilteredAndSortedReviews(allReviews);

    const barsHtml = [5, 4, 3, 2, 1]
      .map((star) => {
        const cnt = summary.dist[star] || 0;
        const pct = summary.count ? Math.round((cnt / summary.count) * 100) : 0;
        const isActive = activeReviewFilter === String(star);
        return `
          <button
            type="button"
            class="rating-bar-row rating-bar-btn ${isActive ? 'active' : ''}"
            data-bar-star="${star}"
            aria-pressed="${isActive ? 'true' : 'false'}"
            title="${tr(`Filter ulasan ${star} bintang`, `Filter ${star}-star reviews`)}"
          >
            <span>${star} ★</span>
            <span class="rating-bar-track"><span class="rating-bar-fill" style="width: ${pct}%;"></span></span>
            <span style="text-align: right;">${cnt}</span>
          </button>
        `;
      })
      .join('');

    const positiveTags = buildPositiveTags(dest);
    const activeUser = window.AuthStore ? AuthStore.getUser() : null;
    if (!draftNama && activeUser && activeUser.nama) {
      draftNama = activeUser.nama;
    }

    const composerUserBanner = activeUser
      ? `<div class="rev-composer-identity">
          ${renderAuthorAvatar({ nama: activeUser.nama, avatar: activeUser.avatar })}
          <div>
            <div class="rev-comp-id-name">${h(activeUser.nama)}</div>
            <div class="rev-comp-id-sub">${activeUser.provider === 'google' ? '✓ Akun Google Terhubung' : `✓ ${h(activeUser.roleLabel || 'Akun Terverifikasi')}`}</div>
          </div>
        </div>`
      : '';

    const composerHtml = isReviewFormOpen
      ? `
        <div class="rev-composer-panel" id="revComposerPanel">
          <div class="rev-composer-head">
            <div>
              <h3>${tr('Bagikan Pengalamanmu di', 'Share Your Experience at')} ${h(dest.nama)}</h3>
              <p>${tr('Ulasan dan fotomu langsung tersimpan untuk membantu wisatawan lain.', 'Your review and photo are saved to help fellow travelers.')}</p>
            </div>
            <button type="button" class="btn btn-outline btn-sm" id="closeRevFormBtn">${tr('Tutup', 'Close')}</button>
          </div>

          ${composerUserBanner}
          ${errorMsg ? `<div class="review-error" style="margin-bottom: 12px;">${h(errorMsg)}</div>` : ''}

          <form class="review-form" id="reviewForm" novalidate>
            <div class="rev-composer-top-grid">
              <div class="field">
                <label>${tr('Beri Rating Bintang', 'Star Rating')}</label>
                <div class="rev-star-btns" id="revStarGroup" role="radiogroup" aria-label="Pilih bintang 1 sampai 5">
                  ${[1, 2, 3, 4, 5]
                    .map(
                      (n) => `
                    <button type="button" class="rev-star-btn ${n <= draftRating ? 'lit' : ''}" data-pick-star="${n}" aria-label="${n} star">★</button>
                  `
                    )
                    .join('')}
                </div>
                <div class="rev-rating-caption" id="revRatingCaption">${RATING_TEXT[draftRating]}</div>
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

            <div class="field">
              <label>${tr('Sorotan Cepat (Opsional · pilih hingga 4)', 'Quick Highlights (Optional · up to 4)')}</label>
              <div class="rev-quick-tags">
                ${QUICK_EXP_TAGS.map((tg) => {
                  const lbl = tr(tg.id, tg.en);
                  const active = draftTags.includes(tg.id) || draftTags.includes(tg.key);
                  return `<button type="button" class="rev-quick-tag-btn ${active ? 'active' : ''}" data-pick-tag="${h(tg.id)}">${h(lbl)}</button>`;
                }).join('')}
              </div>
            </div>

            <div class="rev-composer-inputs">
              <div class="field">
                <label for="revNama">${tr('Nama Tampil', 'Display Name')}</label>
                <input type="text" id="revNama" class="input" maxlength="50" value="${h(draftNama)}" placeholder="${tr('Misal: Nasywan / Rina', 'e.g. Alex / Maya')}" required />
              </div>

              <div class="field">
                <div class="rev-label-counter-row">
                  <label for="revKomentar">${tr('Komentar & Tips', 'Comment & Tips')}</label>
                  <span class="rev-char-counter ${draftKomentar.length >= 8 ? 'is-ready' : ''} ${draftKomentar.length >= 360 ? 'is-near-max' : ''}" id="revCharCounter">${draftKomentar.length}/400</span>
                </div>
                <textarea id="revKomentar" class="textarea" rows="3" maxlength="400" placeholder="${tr('Ceritakan suasana, spot foto, harga, atau tips jam datang...', 'Share the vibe, photo spots, prices, or best time to go...')}" required>${h(draftKomentar)}</textarea>
              </div>
            </div>

            <div class="rev-photo-upload-row">
              <label class="rev-upload-trigger">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
                ${draftFoto ? tr('Ganti Foto Kunjungan', 'Change Visit Photo') : tr('Tambah Foto Kunjungan (Opsional)', 'Add Visit Photo (Optional)')}
                <input type="file" id="revFotoFile" accept="image/*" hidden />
              </label>
              ${
                draftFoto
                  ? `<div class="rev-upload-preview">
                      <img src="${h(draftFoto)}" alt="Preview foto ulasan" />
                      <button type="button" class="rev-upload-remove" id="removeRevFotoBtn" aria-label="Hapus foto">✕</button>
                    </div>`
                  : `<span class="rev-upload-hint">${tr('Otomatis dikompres ringan (JPG)', 'Auto-compressed (JPG)')}</span>`
              }
            </div>

            <div class="rev-composer-foot">
              <button type="submit" class="btn btn-primary">${tr('Kirim Ulasan', 'Post Review')}</button>
            </div>
          </form>
        </div>
      `
      : '';

    const activeStarPill =
      ['3', '2', '1'].includes(activeReviewFilter)
        ? `<button type="button" class="chip active" data-rfilter="semua">${activeReviewFilter} ★ ✕</button>`
        : '';

    const insightsHtml =
      allReviews.length > 0
        ? `<div class="rev-insights-banner">
            <div class="rev-insights-text">
              <div class="rev-insights-kicker">${tr('Ringkasan Kata Pengunjung', 'What Visitors Highlight')}</div>
              <p>${insights.summarySentence}</p>
            </div>
            <div class="rev-insights-pills">
              ${insights.pills
                .map(
                  (p) =>
                    `<button type="button" class="rev-insight-pill ${activeReviewTopic && activeReviewTopic === p.topicKey ? 'active' : ''}" data-insight-topic="${h(p.topicKey || '')}">${h(p.label)} <span class="rev-insight-cnt">(${p.count})</span></button>`
                )
                .join('')}
            </div>
          </div>`
        : '';

    const photoStripHtml =
      photoReviews.length > 0
        ? `<div class="rev-photo-strip-wrap">
            <div class="rev-photo-strip-head">
              <span>${tr('Foto Terbaru dari Pengunjung', 'Recent Visitor Photos')} (${photoReviews.length})</span>
              <small>${tr('Klik foto untuk perbesar', 'Click any photo to zoom')}</small>
            </div>
            <div class="rev-photo-strip">
              ${photoReviews
                .slice(0, 12)
                .map((r) => {
                  const pUrl = ReviewsStore.resolveReviewPhoto(r.foto);
                  const firstName = String(r.nama || 'Wisatawan').split(/\s+/)[0];
                  return `
                    <button type="button" class="rev-photo-strip-item" data-strip-photo="${h(pUrl)}" data-strip-cap="${h(r.nama)} · ${h(dest.nama)}" aria-label="${tr('Lihat foto dari', 'View photo by')} ${h(r.nama)}">
                      <img src="${h(pUrl)}" alt="${h(r.nama)}" loading="lazy" />
                      <span class="rev-photo-strip-author">${h(firstName)}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>`
        : '';

    ulasanSection.innerHTML = `
      <div class="reviews-top-header">
        <h2>${tr('Ulasan & Komentar Pengunjung', 'Visitor Reviews & Ratings')}</h2>
        <span class="rev-summary-meta-inline">${summary.count} ${tr('ulasan', 'reviews')} · ${tr('rata-rata', 'avg')} ${summary.avg.toFixed(1)}/5</span>
      </div>

      <!-- Ringkasan Skor Editorial + Bar Bintang Interaktif + Tombol Tulis Ulasan -->
      <div class="rev-airbnb-summary">
        <div class="rating-score-col rev-airbnb-score">
          <div class="rating-big-num">${summary.avg.toFixed(1)}</div>
          <div class="rating-stars">${ReviewsStore.renderStars(summary.avg)}</div>
          <div class="rating-count-text">${tr('Dari', 'From')} ${summary.count} ${tr('ulasan', 'reviews')}</div>
          ${summary.count > 0 ? `<div class="rev-recommend-pill">${recPct}% ${tr('merekomendasikan', 'recommend')}</div>` : ''}
        </div>

        <div class="rating-bars" role="group" aria-label="${tr('Filter berdasarkan rating bintang', 'Filter by star rating')}">
          ${barsHtml}
          <div class="rev-bars-hint">${tr('Klik batang bintang untuk memfilter ulasan', 'Click any star bar to filter')}</div>
        </div>

        <div class="rev-airbnb-cta-col">
          <div class="rev-pos-tags">
            ${positiveTags.map((t) => `<span class="rev-pos-tag">${h(t)}</span>`).join('')}
          </div>
          <button type="button" id="toggleRevFormBtn" class="btn btn-primary" style="width: 100%;">
            ${isReviewFormOpen ? tr('Tutup Form Ulasan', 'Close Review Form') : tr('Tulis Pengalamanmu', 'Write a Review')}
          </button>
        </div>
      </div>

      ${insightsHtml}
      ${photoStripHtml}
      ${composerHtml}

      <div class="rev-airbnb-toolbar">
        <div class="review-filters" style="margin-bottom: 0;" role="group" aria-label="Filter komentar">
          <button type="button" class="chip ${activeReviewFilter === 'semua' ? 'active' : ''}" data-rfilter="semua">${tr('Semua', 'All')} (${allReviews.length})</button>
          <button type="button" class="chip ${activeReviewFilter === 'foto' ? 'active' : ''}" data-rfilter="foto">${tr('Dengan Foto', 'With Photo')} (${photoCount})</button>
          <button type="button" class="chip ${activeReviewFilter === '5' ? 'active' : ''}" data-rfilter="5">5 ★ (${summary.dist[5]})</button>
          <button type="button" class="chip ${activeReviewFilter === '4' ? 'active' : ''}" data-rfilter="4">4 ★ (${summary.dist[4]})</button>
          ${lowCount > 0 ? `<button type="button" class="chip ${activeReviewFilter === 'low' ? 'active' : ''}" data-rfilter="low">1–3 ★ (${lowCount})</button>` : ''}
          ${activeStarPill}
        </div>

        <div class="rev-toolbar-right">
          <input
            type="search"
            id="revSearchBox"
            class="input rev-search-input"
            value="${h(activeReviewSearch)}"
            placeholder="${tr('Cari kata di ulasan...', 'Search reviews...')}"
            aria-label="${tr('Cari ulasan', 'Search reviews')}"
          />
          <select id="revSortSelect" class="select rev-sort-select" aria-label="${tr('Urutkan ulasan', 'Sort reviews')}">
            <option value="terbaru" ${activeReviewSort === 'terbaru' ? 'selected' : ''}>${tr('Terbaru', 'Newest')}</option>
            <option value="membantu" ${activeReviewSort === 'membantu' ? 'selected' : ''}>${tr('Paling Membantu', 'Most Helpful')}</option>
            <option value="tertinggi" ${activeReviewSort === 'tertinggi' ? 'selected' : ''}>${tr('Rating Tertinggi', 'Highest Rated')}</option>
            <option value="terendah" ${activeReviewSort === 'terendah' ? 'selected' : ''}>${tr('Rating Terendah', 'Lowest Rated')}</option>
          </select>
        </div>
      </div>

      <div class="review-grid-2col" id="reviewGridContainer">${buildReviewCardsHtml(visibleReviews)}</div>
    `;

    // Klik bar bintang 5..1 untuk toggle filter
    ulasanSection.querySelectorAll('[data-bar-star]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const star = btn.dataset.barStar;
        activeReviewFilter = activeReviewFilter === star ? 'semua' : star;
        shownReviewLimit = 4;
        renderReviewsSection();
      });
    });

    // Klik pill ringkasan kata pengunjung untuk filter cepat akurat per topik/tag
    ulasanSection.querySelectorAll('[data-insight-topic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.insightTopic || '';
        if (!key) return;
        activeReviewTopic = activeReviewTopic === key ? '' : key;
        shownReviewLimit = 4;
        renderReviewsSection();
      });
    });

    // Klik foto di strip galeri pengunjung untuk zoom lightbox
    ulasanSection.querySelectorAll('[data-strip-photo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openReviewPhotoModal(btn.dataset.stripPhoto, btn.dataset.stripCap);
      });
    });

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

    // Simpan draft + live counter tanpa kehilangan fokus
    const revNamaEl = document.getElementById('revNama');
    const revKomentarEl = document.getElementById('revKomentar');
    const revCounterEl = document.getElementById('revCharCounter');
    if (revNamaEl) revNamaEl.addEventListener('input', () => (draftNama = revNamaEl.value));
    if (revKomentarEl) {
      revKomentarEl.addEventListener('input', () => {
        draftKomentar = revKomentarEl.value;
        if (revCounterEl) {
          revCounterEl.textContent = `${draftKomentar.length}/400`;
          revCounterEl.classList.toggle('is-ready', draftKomentar.length >= 8);
          revCounterEl.classList.toggle('is-near-max', draftKomentar.length >= 360);
        }
      });
    }

    // Pilih bintang interaktif + hover preview halus
    const starGroup = document.getElementById('revStarGroup');
    const starCaption = document.getElementById('revRatingCaption');
    if (starGroup) {
      const starBtns = Array.from(starGroup.querySelectorAll('[data-pick-star]'));
      const paintStars = (level) => {
        starBtns.forEach((b) => {
          b.classList.toggle('lit', Number(b.dataset.pickStar) <= level);
        });
        if (starCaption) starCaption.textContent = RATING_TEXT[level] || '';
      };
      starBtns.forEach((btn) => {
        const val = Number(btn.dataset.pickStar) || 5;
        btn.addEventListener('mouseenter', () => paintStars(val));
        btn.addEventListener('click', () => {
          draftRating = val;
          paintStars(draftRating);
        });
      });
      starGroup.addEventListener('mouseleave', () => paintStars(draftRating));
    }

    // Pilih tipe kunjungan 1 klik
    ulasanSection.querySelectorAll('[data-pick-tipe]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draftTipe = btn.dataset.pickTipe;
        ulasanSection.querySelectorAll('[data-pick-tipe]').forEach((b) => {
          b.classList.toggle('active', b.dataset.pickTipe === draftTipe);
        });
      });
    });

    // Pilih tag pengalaman 1 klik (maks 4)
    ulasanSection.querySelectorAll('[data-pick-tag]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.pickTag;
        if (draftTags.includes(val)) {
          draftTags = draftTags.filter((t) => t !== val);
          btn.classList.remove('active');
        } else {
          if (draftTags.length >= 4) {
            AppUtils.showToast(tr('Maksimal pilih 4 sorotan cepat.', 'Maximum 4 quick highlights.'));
            return;
          }
          draftTags.push(val);
          btn.classList.add('active');
        }
      });
    });

    // Upload foto kunjungan di ulasan (kompres JPG otomatis)
    const revFotoFile = document.getElementById('revFotoFile');
    if (revFotoFile) {
      revFotoFile.addEventListener('change', () => {
        const file = revFotoFile.files && revFotoFile.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const maxW = 900;
            const scale = Math.min(1, maxW / img.width);
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            draftFoto = canvas.toDataURL('image/jpeg', 0.82);
            renderReviewsSection();
            AppUtils.showToast(tr('Foto kunjungan siap dilampirkan.', 'Visit photo attached.'));
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    }

    const removeFotoBtn = document.getElementById('removeRevFotoBtn');
    if (removeFotoBtn) {
      removeFotoBtn.addEventListener('click', () => {
        draftFoto = '';
        renderReviewsSection();
      });
    }

    // Filter chips
    ulasanSection.querySelectorAll('[data-rfilter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.rfilter;
        activeReviewFilter = next === 'reset' ? 'semua' : next;
        if (next === 'reset' || next === 'semua') {
          activeReviewTopic = '';
          if (next === 'reset') activeReviewSearch = '';
        }
        shownReviewLimit = 4;
        renderReviewsSection();
      });
    });

    // Search komentar (update grid saja agar input tidak kehilangan fokus!)
    const revSearchBox = document.getElementById('revSearchBox');
    if (revSearchBox) {
      revSearchBox.addEventListener('input', () => {
        activeReviewSearch = revSearchBox.value;
        shownReviewLimit = 4;
        const grid = document.getElementById('reviewGridContainer');
        if (grid) {
          grid.innerHTML = buildReviewCardsHtml(getFilteredAndSortedReviews(ReviewsStore.getReviews(dest)));
          bindReviewGridEvents();
        }
      });
    }

    // Sort ulasan
    const revSortSelect = document.getElementById('revSortSelect');
    if (revSortSelect) {
      revSortSelect.addEventListener('change', () => {
        activeReviewSort = revSortSelect.value;
        shownReviewLimit = 4;
        const grid = document.getElementById('reviewGridContainer');
        if (grid) {
          grid.innerHTML = buildReviewCardsHtml(getFilteredAndSortedReviews(ReviewsStore.getReviews(dest)));
          bindReviewGridEvents();
        }
      });
    }

    bindReviewGridEvents();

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
          renderReviewsSection(tr('Mohon isi namamu terlebih dahulu.', 'Please enter your name first.'));
          return;
        }
        if (komentar.length < 8) {
          renderReviewsSection(
            tr('Tulis komentar minimal 8 karakter agar informatif bagi pengunjung lain.', 'Please write at least 8 characters to help other travelers.')
          );
          return;
        }

        ReviewsStore.addReview(dest.id, {
          nama,
          tipe: draftTipe,
          rating: draftRating,
          tags: draftTags.slice(),
          foto: draftFoto,
          komentar
        });
        draftKomentar = '';
        draftTags = [];
        draftFoto = '';
        draftRating = 5;
        isReviewFormOpen = false;
        activeReviewFilter = 'semua';
        activeReviewSearch = '';
        activeReviewTopic = '';
        shownReviewLimit = 4;
        renderReviewsSection();
        AppUtils.showToast(tr('Terima kasih, ulasanmu sudah tayang.', 'Thanks, your review is now live.'));
      });
    }
  }

  renderReviewsSection();

  // Sinkronkan ulang daftar ulasan saat data terbaru selesai ditarik dari MySQL
  window.addEventListener('jj:reviews-synced', () => {
    if (isReviewFormOpen || openReplyReviewId) return;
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
