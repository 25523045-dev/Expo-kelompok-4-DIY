/**
 * Logika Halaman Beranda + Pencarian & Filter (index.html)
 * Mencakup K-01, K-02, dan K-05.
 */

(async function initHomePage() {
  AppUtils.initMobileNav();

  const dataset = await AppUtils.loadDataset();
  const destinations = dataset.destinasi || [];
  const categories = dataset.kategori || [];
  const destinationsById = new Map(destinations.map((d) => [Number(d.id), d]));

  // Elemen DOM
  const searchInput = document.getElementById('searchInput');
  const filterWilayah = document.getElementById('filterWilayah');
  const filterHarga = document.getElementById('filterHarga');
  const filterStatus = document.getElementById('filterStatus');
  const sortSelect = document.getElementById('sortSelect');
  const resetFilterBtn = document.getElementById('resetFilterBtn');
  const emptyResetBtn = document.getElementById('emptyResetBtn');
  const categoryChips = document.getElementById('categoryChips');
  const destinationsGrid = document.getElementById('destinationsGrid');
  const catalogSplitView = document.getElementById('catalogSplitView');
  const catalogPhotoList = document.getElementById('catalogPhotoList');
  const catalogMapEl = document.getElementById('catalogLeafletMap');
  const catalogListHint = document.getElementById('catalogListHint');
  const catMapCountEl = document.getElementById('catMapCount');
  const catMapFitBtn = document.getElementById('catMapFitBtn');
  const resultsCount = document.getElementById('resultsCount');
  const emptyState = document.getElementById('emptyState');

  let catalogView = 'split';
  let lastFilteredList = [];
  let catalogMap = null;
  let catalogTileLayer = null;
  let catalogLabelLayer = null;
  let catalogMapStyle = 'satellite';
  let catalogMarkersMap = new Map();
  let activeCatalogFocusId = null;

  // Update Hero Stats
  document.getElementById('statTotal').textContent = destinations.length;
  document.getElementById('statAlternatif').textContent = destinations.filter(
    (d) => d.status_popularitas === 'alternatif'
  ).length;
  document.getElementById('statKategori').textContent = categories.length;

  let activeKategori = 'Semua';

  // Render Category Chips
  function renderCategoryChips() {
    const list = ['Semua', ...categories.map((c) => c.nama_kategori)];
    categoryChips.innerHTML = list
      .map(
        (kat) => `
        <button
          type="button"
          class="chip ${kat === activeKategori ? 'active' : ''}"
          data-kategori="${AppUtils.escapeHtml(kat)}"
        >
          ${AppUtils.escapeHtml(AppUtils.tCategory(kat))}
        </button>
      `
      )
      .join('');

    categoryChips.querySelectorAll('.chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeKategori = btn.dataset.kategori;
        renderCategoryChips();
        applyFilters();
      });
    });
  }

  function applyFilters() {
    const query = searchInput.value.trim().toLowerCase();
    const wilayah = filterWilayah.value;
    const harga = filterHarga.value;
    const status = filterStatus.value;

    const filtered = destinations.filter((d) => {
      if (activeKategori !== 'Semua' && d.kategori !== activeKategori) return false;
      if (wilayah !== 'Semua' && d.kabupaten_kota !== wilayah) return false;
      if (status !== 'Semua' && d.status_popularitas !== status) return false;

      if (harga !== 'Semua') {
        const limit = Number(harga);
        if (limit === 60001) {
          if (d.estimasi_biaya <= 60000) return false;
        } else {
          if (d.estimasi_biaya > limit) return false;
        }
      }

      if (query) {
        const haystack = `${d.nama} ${d.kecamatan} ${d.kabupaten_kota} ${d.kategori} ${d.deskripsi} ${d.fasilitas}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });

    const sortBy = sortSelect ? sortSelect.value : 'default';
    if (sortBy === 'alternatif') {
      filtered.sort((a, b) => {
        const aAlt = a.status_popularitas === 'alternatif' ? 1 : 0;
        const bAlt = b.status_popularitas === 'alternatif' ? 1 : 0;
        return bAlt - aAlt || a.estimasi_biaya - b.estimasi_biaya;
      });
    } else if (sortBy === 'harga-asc') {
      filtered.sort((a, b) => a.estimasi_biaya - b.estimasi_biaya || a.nama.localeCompare(b.nama, 'id'));
    } else if (sortBy === 'durasi-asc') {
      filtered.sort((a, b) => a.durasi_menit - b.durasi_menit || a.estimasi_biaya - b.estimasi_biaya);
    } else if (sortBy === 'nama-asc') {
      filtered.sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    }

    resultsCount.textContent = AppUtils.t(
      `Menampilkan ${filtered.length} dari ${destinations.length} destinasi`,
      `Showing ${filtered.length} of ${destinations.length} destinations`
    );

    lastFilteredList = filtered;

    if (filtered.length === 0) {
      destinationsGrid.innerHTML = '';
      if (catalogPhotoList) catalogPhotoList.innerHTML = '';
      if (catalogSplitView) catalogSplitView.hidden = true;
      destinationsGrid.hidden = true;
      emptyState.hidden = false;
      syncCatalogMap([], false);
      return;
    }

    emptyState.hidden = true;
    const isSplit = catalogView === 'split' && Boolean(catalogSplitView);
    if (catalogSplitView) catalogSplitView.hidden = !isSplit;
    destinationsGrid.hidden = isSplit;

    destinationsGrid.innerHTML = filtered.map((d) => AppUtils.renderDestinationCard(d)).join('');
    AppUtils.attachImageFallback(destinationsGrid, destinationsById);

    renderCatalogSplitList(filtered);
    syncCatalogMap(filtered, true);
  }

  function resetAllFilters() {
    searchInput.value = '';
    filterWilayah.value = 'Semua';
    filterHarga.value = 'Semua';
    filterStatus.value = 'Semua';
    if (sortSelect) sortSelect.value = 'default';
    activeKategori = 'Semua';
    renderCategoryChips();
    applyFilters();
  }

  // Event listeners
  searchInput.addEventListener('input', applyFilters);
  filterWilayah.addEventListener('change', applyFilters);
  filterHarga.addEventListener('change', applyFilters);
  filterStatus.addEventListener('change', applyFilters);
  if (sortSelect) sortSelect.addEventListener('change', applyFilters);
  resetFilterBtn.addEventListener('click', resetAllFilters);
  emptyResetBtn.addEventListener('click', resetAllFilters);

  // ==========================================================================
  // Bagian 1: Hero Full-Bleed 1 Video Sinematik (Auto-loop + Fallback Foto)
  // ==========================================================================
  const heroShowcase = document.getElementById('heroShowcase');
  const heroVideoLayer = document.getElementById('heroVideoLayer');
  const heroBgVideo = document.getElementById('heroBgVideo');
  const heroMotionBtn = document.getElementById('heroMotionBtn');
  const heroMotionLabel = document.getElementById('heroMotionLabel');

  let heroPaused = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let heroVideoReady = false;
  let heroVideoRotated = false;
  const HERO_VIDEO_URL = '../assets/video/hero-jogja.mp4?v=20261224s';

  function fitHeroVideo() {
    if (!heroBgVideo || !heroShowcase) return;
    if (!heroVideoRotated) {
      heroBgVideo.classList.remove('is-rotated-ccw');
      heroBgVideo.style.width = '';
      heroBgVideo.style.height = '';
      return;
    }
    const rect = heroShowcase.getBoundingClientRect();
    heroBgVideo.classList.add('is-rotated-ccw');
    heroBgVideo.style.width = `${Math.ceil(rect.height) + 4}px`;
    heroBgVideo.style.height = `${Math.ceil(rect.width) + 4}px`;
  }

  function syncHeroVideoState() {
    if (!heroVideoLayer || !heroBgVideo) return;
    heroVideoLayer.classList.toggle('is-active', heroVideoReady);
    if (heroVideoReady && !heroPaused) {
      const p = heroBgVideo.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Jika iPhone Low Power Mode memblokir autoplay, tampilkan foto HD fallback agar tidak layar hitam
          heroVideoLayer.classList.remove('is-active');
        });
      }
    } else {
      try {
        heroBgVideo.pause();
      } catch (_e) {}
    }
  }

  function syncMotionButton() {
    if (!heroMotionBtn || !heroShowcase) return;
    heroShowcase.classList.toggle('is-paused', heroPaused);
    heroMotionBtn.setAttribute('aria-pressed', String(heroPaused));
    if (heroMotionLabel) {
      heroMotionLabel.textContent = heroPaused
        ? AppUtils.t('Putar Video', 'Play Video')
        : AppUtils.t('Jeda Video', 'Pause Video');
    }
    syncHeroVideoState();
  }

  function initHeroCinematicVideo() {
    if (!heroBgVideo || !heroVideoLayer) return;
    heroBgVideo.muted = true;
    heroBgVideo.loop = true;
    heroBgVideo.playsInline = true;
    heroBgVideo.setAttribute('muted', '');
    heroBgVideo.setAttribute('loop', '');
    heroBgVideo.setAttribute('playsinline', '');
    heroBgVideo.setAttribute('webkit-playsinline', '');

    heroBgVideo.addEventListener('loadedmetadata', () => {
      heroVideoRotated = heroBgVideo.videoHeight > heroBgVideo.videoWidth;
      fitHeroVideo();
    });

    heroBgVideo.addEventListener('canplay', () => {
      heroVideoReady = true;
      fitHeroVideo();
      syncHeroVideoState();
    });

    heroBgVideo.addEventListener('error', () => {
      heroVideoReady = false;
      heroVideoLayer.classList.remove('is-active');
    });

    window.addEventListener('resize', fitHeroVideo, { passive: true });
    if (window.ResizeObserver && heroShowcase) {
      new ResizeObserver(fitHeroVideo).observe(heroShowcase);
    }

    heroBgVideo.src = HERO_VIDEO_URL;
    heroBgVideo.load();
  }

  if (heroMotionBtn) {
    heroMotionBtn.addEventListener('click', () => {
      heroPaused = !heroPaused;
      syncMotionButton();
    });
  }

  // ==========================================================================
  // Bagian 2: Peta GPS Interaktif Asli "Kunjungi Yogyakarta & Sleman" (Leaflet)
  // ==========================================================================
  let activeMapRegion = 'Sleman';
  const regionDetailCard = document.getElementById('regionDetailCard');
  const diyMapEl = document.getElementById('diyLeafletMap');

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

  let diyMap = null;
  let diyTileLayer = null;
  let diyLabelLayer = null;
  let diyMarkers = [];
  let activeMapStyle = 'satellite';

  function syncLeafletTheme() {
    if (!diyMap || !window.L) return;
    if (diyTileLayer) diyMap.removeLayer(diyTileLayer);
    if (diyLabelLayer) {
      diyMap.removeLayer(diyLabelLayer);
      diyLabelLayer = null;
    }

    if (diyMapEl) diyMapEl.dataset.mapStyle = activeMapStyle;
    document.querySelectorAll('[data-map-style]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mapStyle === activeMapStyle);
    });

    const satUrl = 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
    const satLabelsUrl = 'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
    const atlasUrl = 'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}';
    const atlasRefUrl = 'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}';
    const fallbackUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';

    const isSat = activeMapStyle === 'satellite';
    let fellBack = false;

    diyTileLayer = window.L.tileLayer(isSat ? satUrl : atlasUrl, {
      attribution: isSat ? '&copy; Esri World Imagery' : '&copy; Esri Atlas',
      maxZoom: isSat ? 18 : 16,
      zIndex: 1
    }).addTo(diyMap);

    diyLabelLayer = window.L.tileLayer(isSat ? satLabelsUrl : atlasRefUrl, {
      opacity: isSat ? 0.78 : 0.88,
      maxZoom: isSat ? 18 : 16,
      zIndex: 2
    }).addTo(diyMap);

    diyTileLayer.on('tileerror', () => {
      if (fellBack || !diyMap) return;
      fellBack = true;
      diyMap.removeLayer(diyTileLayer);
      if (diyLabelLayer) {
        diyMap.removeLayer(diyLabelLayer);
        diyLabelLayer = null;
      }
      diyTileLayer = window.L.tileLayer(fallbackUrl, {
        attribution: '&copy; Esri, OpenStreetMap',
        maxZoom: 18
      }).addTo(diyMap);
    });
  }

  function buildPhotoPinIcon(d, state = 'active') {
    const h = AppUtils.escapeHtml;
    const isAlt = d.status_popularitas === 'alternatif';
    if (state === 'muted') {
      return window.L.divIcon({
        className: 'wt-photo-pin-icon',
        html: `<span class="wt-photo-pin is-muted ${isAlt ? 'is-alt' : 'is-pop'}"></span>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7]
      });
    }

    const isFocused = state === 'focused';
    const size = isFocused ? 48 : 38;
    const initials = String(d.nama || 'JJ')
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] || '')
      .join('')
      .toUpperCase();

    return window.L.divIcon({
      className: 'wt-photo-pin-icon',
      html: `
        <span class="wt-photo-pin ${isAlt ? 'is-alt' : 'is-pop'} ${isFocused ? 'is-focused' : ''}">
          <img src="${AppUtils.resolveImagePath(d)}" alt="" loading="lazy" onerror="this.style.display='none'" />
          <span class="wt-photo-pin-fallback">${h(initials)}</span>
        </span>
      `,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2]
    });
  }

  function buildMarkerPopup(d) {
    const h = AppUtils.escapeHtml;
    const isAlt = d.status_popularitas === 'alternatif';
    return `
      <div class="wt-map-popup">
        <img src="${AppUtils.resolveImagePath(d)}" alt="${h(d.nama)}" class="wt-map-popup-img" onerror="this.style.display='none'" />
        <div class="wt-map-popup-body">
          <span class="wt-map-popup-badge ${isAlt ? 'is-alt' : 'is-pop'}">${h(AppUtils.tStatus(d.status_popularitas))}</span>
          <strong class="wt-map-popup-title">${h(d.nama)}</strong>
          <div class="wt-map-popup-meta">${h(d.kecamatan)} · ${AppUtils.formatEstimasi(d.estimasi_biaya)} · ${AppUtils.formatDurasi(d.durasi_menit)}</div>
          <a href="detail.html?id=${d.id}" class="wt-map-popup-link">${AppUtils.t('Buka Detail →', 'View Details →')}</a>
        </div>
      </div>
    `;
  }

  function getDestCoords(d) {
    const exact = DEST_COORDS[Number(d.id)];
    if (exact) return exact;
    const seed = (Number(d.id) || 26) % 9;
    const base = d.kabupaten_kota === 'Sleman' ? [-7.695, 110.425] : [-7.8015, 110.3695];
    return [base[0] + (seed - 4) * 0.004, base[1] + ((seed % 3) - 1) * 0.004];
  }

  // ==========================================================================
  // Bagian 4B: Peta Satelit Interaktif + Daftar Elegan Katalog (#jelajah)
  // ==========================================================================
  function syncCatalogMapLabels() {
    const viewSplitBtn = document.getElementById('viewSplitBtn');
    const viewGridBtn = document.getElementById('viewGridBtn');
    const satBtn = document.getElementById('catMapStyleSat');
    const atlasBtn = document.getElementById('catMapStyleAtlas');
    const legAlt = document.getElementById('catMapLegAlt');
    const legPop = document.getElementById('catMapLegPop');
    if (viewSplitBtn) viewSplitBtn.textContent = AppUtils.t('Peta & Daftar', 'Map & List');
    if (viewGridBtn) viewGridBtn.textContent = AppUtils.t('Grid Kartu', 'Card Grid');
    if (satBtn) satBtn.textContent = AppUtils.t('Satelit', 'Satellite');
    if (atlasBtn) atlasBtn.textContent = 'Atlas';
    if (legAlt) legAlt.textContent = AppUtils.t('Tempat Tersembunyi', 'Hidden Spot');
    if (legPop) legPop.textContent = AppUtils.t('Populer', 'Popular');
    if (catMapFitBtn) catMapFitBtn.textContent = AppUtils.t('Lihat Semua', 'Fit All');
    if (catalogListHint) {
      const canHover = !window.matchMedia || window.matchMedia('(hover: hover)').matches;
      catalogListHint.textContent = canHover
        ? AppUtils.t(
            'Arahkan kursor ke destinasi untuk menyorot lokasinya langsung di peta',
            'Hover any destination to highlight its pin live on the map'
          )
        : AppUtils.t(
            'Ketuk ikon pin pada kartu untuk melihat lokasinya langsung di peta',
            'Tap the pin icon on any card to locate it live on the map'
          );
    }
  }

  function syncCatalogMapTiles() {
    if (!catalogMap || !window.L) return;
    if (catalogTileLayer) catalogMap.removeLayer(catalogTileLayer);
    if (catalogLabelLayer) {
      catalogMap.removeLayer(catalogLabelLayer);
      catalogLabelLayer = null;
    }

    if (catalogMapEl) catalogMapEl.dataset.mapStyle = catalogMapStyle;
    document.querySelectorAll('[data-catalog-map-style]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.catalogMapStyle === catalogMapStyle);
    });

    const satUrl = 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
    const satLabelsUrl = 'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
    const atlasUrl = 'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}';
    const atlasRefUrl = 'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}';
    const fallbackUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';

    const isSat = catalogMapStyle === 'satellite';
    let fellBack = false;

    catalogTileLayer = window.L.tileLayer(isSat ? satUrl : atlasUrl, {
      attribution: isSat ? '&copy; Esri World Imagery' : '&copy; Esri Atlas',
      maxZoom: isSat ? 18 : 16,
      zIndex: 1
    }).addTo(catalogMap);

    catalogLabelLayer = window.L.tileLayer(isSat ? satLabelsUrl : atlasRefUrl, {
      opacity: isSat ? 0.78 : 0.88,
      maxZoom: isSat ? 18 : 16,
      zIndex: 2
    }).addTo(catalogMap);

    catalogTileLayer.on('tileerror', () => {
      if (fellBack || !catalogMap) return;
      fellBack = true;
      catalogMap.removeLayer(catalogTileLayer);
      if (catalogLabelLayer) {
        catalogMap.removeLayer(catalogLabelLayer);
        catalogLabelLayer = null;
      }
      catalogTileLayer = window.L.tileLayer(fallbackUrl, {
        attribution: '&copy; Esri, OpenStreetMap',
        maxZoom: 18
      }).addTo(catalogMap);
    });
  }

  function initCatalogLeafletMap() {
    if (!catalogMapEl) return;
    if (!window.L) {
      catalogMapEl.innerHTML = `<div class="wt-map-offline">${AppUtils.t('Peta satelit memerlukan koneksi internet. Gunakan daftar destinasi di samping.', 'Satellite map requires internet. Browse destinations in the list.')}</div>`;
      return;
    }

    catalogMap = window.L.map(catalogMapEl, {
      center: [-7.745, 110.405],
      zoom: 11,
      scrollWheelZoom: false,
      zoomControl: true
    });

    syncCatalogMapTiles();

    document.querySelectorAll('[data-catalog-map-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextStyle = btn.dataset.catalogMapStyle;
        if (nextStyle && nextStyle !== catalogMapStyle) {
          catalogMapStyle = nextStyle;
          syncCatalogMapTiles();
        }
      });
    });

    if (catMapFitBtn) {
      catMapFitBtn.addEventListener('click', () => {
        clearCatalogPinFocus();
        if (catalogMap) catalogMap.closePopup();
        fitCatalogMapBounds(true);
      });
    }

    setTimeout(() => {
      if (catalogMap && catalogView === 'split') {
        catalogMap.invalidateSize();
      }
    }, 250);
  }

  function fitCatalogMapBounds(animate = true) {
    if (!catalogMap || !window.L) return;
    const latLngs = [];
    catalogMarkersMap.forEach((m) => latLngs.push(m.getLatLng()));
    if (latLngs.length === 0) return;
    if (latLngs.length === 1) {
      catalogMap.setView(latLngs[0], 15, { animate });
      return;
    }
    const bounds = window.L.latLngBounds(latLngs);
    catalogMap.fitBounds(bounds, {
      padding: [42, 42],
      maxZoom: 14,
      animate
    });
  }

  function highlightCatalogCard(destId, scrollIntoList = false) {
    if (!catalogPhotoList) return;
    const idStr = destId !== null && destId !== undefined ? String(destId) : '';
    catalogPhotoList.querySelectorAll('.cat-split-card').forEach((card) => {
      const match = idStr && card.dataset.catDestId === idStr;
      card.classList.toggle('is-active-pin', Boolean(match));
      if (match && scrollIntoList && window.innerWidth > 1024) {
        const listRect = catalogPhotoList.getBoundingClientRect();
        const cardRect = card.getBoundingClientRect();
        if (cardRect.top < listRect.top || cardRect.bottom > listRect.bottom) {
          const targetTop =
            catalogPhotoList.scrollTop +
            (cardRect.top - listRect.top) -
            (listRect.height - cardRect.height) / 2;
          catalogPhotoList.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
        }
      }
    });
  }

  function clearCatalogPinFocus() {
    activeCatalogFocusId = null;
    highlightCatalogCard(null, false);
    if (!catalogMap || !window.L) return;
    catalogMarkersMap.forEach((marker) => {
      const d = marker._jjDest;
      if (!d) return;
      marker.setIcon(buildPhotoPinIcon(d, 'active'));
      marker.setZIndexOffset(120);
      marker.closeTooltip();
    });
  }

  function highlightCatalogDestination(destId, panMap = true, openPopup = false) {
    const idNum = Number(destId);
    activeCatalogFocusId = idNum;
    highlightCatalogCard(idNum, false);
    if (!catalogMap || !window.L) return;
    const target = catalogMarkersMap.get(idNum);
    if (!target) return;

    catalogMarkersMap.forEach((marker, mId) => {
      const d = marker._jjDest;
      if (!d) return;
      const isFocused = mId === idNum;
      marker.setIcon(buildPhotoPinIcon(d, isFocused ? 'focused' : 'active'));
      marker.setZIndexOffset(isFocused ? 600 : 120);
      if (!isFocused) marker.closeTooltip();
    });

    if (openPopup) {
      target.openPopup();
    } else {
      target.openTooltip();
    }

    if (panMap) {
      catalogMap.panTo(target.getLatLng(), { animate: true, duration: 0.45 });
    }
  }

  function syncCatalogMap(filtered, shouldFit = true) {
    if (catMapCountEl) {
      catMapCountEl.textContent = AppUtils.t(
        `${filtered.length} pin tampil`,
        `${filtered.length} pins shown`
      );
    }
    if (!catalogMap || !window.L) return;

    catalogMarkersMap.forEach((marker) => catalogMap.removeLayer(marker));
    catalogMarkersMap.clear();
    activeCatalogFocusId = null;

    filtered.forEach((d) => {
      const coords = getDestCoords(d);
      const marker = window.L.marker(coords, {
        icon: buildPhotoPinIcon(d, 'active'),
        zIndexOffset: 120
      }).addTo(catalogMap);

      marker.bindTooltip(`${d.nama} · ${AppUtils.formatEstimasi(d.estimasi_biaya)}`, {
        direction: 'top',
        offset: [0, -22],
        className: 'wt-map-tooltip'
      });
      marker.bindPopup(buildMarkerPopup(d), {
        maxWidth: 240,
        offset: [0, -16],
        className: 'wt-leaflet-popup-shell'
      });

      marker.on('mouseover', () => {
        highlightCatalogCard(d.id, false);
      });
      marker.on('click', () => {
        highlightCatalogCard(d.id, true);
      });

      marker._jjDest = d;
      catalogMarkersMap.set(Number(d.id), marker);
    });

    if (shouldFit && filtered.length > 0 && catalogView === 'split') {
      fitCatalogMapBounds(false);
    }
  }

  function renderCatalogSplitList(filtered) {
    if (!catalogPhotoList) return;
    const h = AppUtils.escapeHtml;
    const pinIco = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';

    catalogPhotoList.innerHTML = filtered
      .map((d) => {
        const isAlt = d.status_popularitas === 'alternatif';
        const isFav = window.AuthStore ? AuthStore.isFavorite(d.id) : false;
        const ratingHtml = window.ReviewsStore
          ? (() => {
              const s = ReviewsStore.getSummary(d);
              return `<span class="cat-split-rating">★ ${s.avg.toFixed(1)}</span>`;
            })()
          : '';
        return `
          <article class="cat-split-card" data-href="detail.html?id=${d.id}" data-cat-dest-id="${d.id}" role="listitem" tabindex="0">
            <img src="${AppUtils.resolveImagePath(d)}" data-dest-id="${d.id}" alt="${h(d.nama)}" class="cat-split-thumb" loading="lazy" />
            <div class="cat-split-info">
              <div class="cat-split-topline">
                <span class="cat-split-badge ${isAlt ? 'is-alt' : 'is-pop'}">${h(AppUtils.tStatus(d.status_popularitas))}</span>
                ${ratingHtml}
              </div>
              <h3 class="cat-split-title"><a href="detail.html?id=${d.id}">${h(d.nama)}</a></h3>
              <div class="cat-split-meta">${h(d.kecamatan)}, ${h(AppUtils.tRegion(d.kabupaten_kota))} · ${h(AppUtils.tCategory(d.kategori))} · ${AppUtils.formatDurasi(d.durasi_menit)}</div>
            </div>
            <div class="cat-split-right">
              <strong class="cat-split-price">${AppUtils.formatEstimasi(d.estimasi_biaya)}</strong>
              <div class="cat-split-actions">
                <button type="button" class="cat-split-icon-btn" data-cat-locate="${d.id}" title="${AppUtils.t('Lihat di Peta', 'Show on Map')}" aria-label="${AppUtils.t('Lihat di Peta', 'Show on Map')} ${h(d.nama)}">${pinIco}</button>
                <button type="button" class="cat-split-icon-btn cat-split-fav-btn ${isFav ? 'active' : ''}" data-card-fav="${d.id}" aria-pressed="${isFav ? 'true' : 'false'}" title="${isFav ? AppUtils.t('Tersimpan di Favorit', 'Saved in Favorites') : AppUtils.t('Simpan ke Favorit', 'Save to Favorites')}" aria-label="${isFav ? AppUtils.t('Hapus dari favorit', 'Remove from favorites') : AppUtils.t('Simpan ke favorit', 'Save to favorites')}">${isFav ? '★' : '☆'}</button>
                <a href="detail.html?id=${d.id}" class="cat-split-go" aria-label="${AppUtils.t('Buka detail', 'View details')} ${h(d.nama)}">→</a>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    AppUtils.attachImageFallback(catalogPhotoList, destinationsById);
  }

  if (catalogPhotoList) {
    catalogPhotoList.addEventListener('mouseover', (e) => {
      if (window.matchMedia && !window.matchMedia('(hover: hover)').matches) return;
      const card = e.target.closest('.cat-split-card[data-cat-dest-id]');
      if (!card) return;
      const idNum = Number(card.dataset.catDestId);
      if (idNum && idNum !== activeCatalogFocusId) {
        highlightCatalogDestination(idNum, true, false);
      }
    });

    catalogPhotoList.addEventListener('focusin', (e) => {
      const card = e.target.closest('.cat-split-card[data-cat-dest-id]');
      if (!card) return;
      const idNum = Number(card.dataset.catDestId);
      if (idNum && idNum !== activeCatalogFocusId) {
        highlightCatalogDestination(idNum, true, false);
      }
    });

    catalogPhotoList.addEventListener('mouseleave', () => {
      if (catalogMap && catalogMap._popup && catalogMap._popup.isOpen()) return;
      clearCatalogPinFocus();
    });

    catalogPhotoList.addEventListener('click', (e) => {
      const locateBtn = e.target.closest('[data-cat-locate]');
      if (locateBtn) {
        e.preventDefault();
        e.stopPropagation();
        const idNum = Number(locateBtn.dataset.catLocate);
        highlightCatalogDestination(idNum, true, true);
        if (window.innerWidth <= 1024 && catalogSplitView) {
          catalogSplitView.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        return;
      }
      if (e.target.closest('a, button')) return;
      if (window.getSelection && window.getSelection().toString().trim()) return;
      const card = e.target.closest('.cat-split-card[data-href]');
      if (card) {
        window.location.href = card.dataset.href;
      }
    });

    catalogPhotoList.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const card = e.target.closest('.cat-split-card[data-href]');
      if (card && e.target === card) {
        window.location.href = card.dataset.href;
      }
    });
  }

  document.querySelectorAll('[data-catalog-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextView = btn.dataset.catalogView;
      if (!nextView || nextView === catalogView) return;
      catalogView = nextView;
      document.querySelectorAll('[data-catalog-view]').forEach((b) => {
        const active = b.dataset.catalogView === catalogView;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      const isSplit = catalogView === 'split';
      if (catalogSplitView) catalogSplitView.hidden = !isSplit || lastFilteredList.length === 0;
      if (destinationsGrid) destinationsGrid.hidden = isSplit || lastFilteredList.length === 0;
      if (isSplit && catalogMap) {
        setTimeout(() => {
          catalogMap.invalidateSize();
          fitCatalogMapBounds(false);
        }, 60);
      }
    });
  });

  function initDiyLeafletMap() {
    if (!diyMapEl) return;
    if (!window.L) {
      diyMapEl.innerHTML = `<div class="wt-map-offline">${AppUtils.t('Peta interaktif memerlukan koneksi internet. Gunakan tombol wilayah di atas untuk memfilter destinasi.', 'Interactive map requires internet. Use the region buttons above to filter.')}</div>`;
      return;
    }

    diyMap = window.L.map(diyMapEl, {
      center: [-7.695, 110.425],
      zoom: 11,
      scrollWheelZoom: false,
      zoomControl: true
    });

    syncLeafletTheme();

    document.querySelectorAll('[data-map-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextStyle = btn.dataset.mapStyle;
        if (nextStyle && nextStyle !== activeMapStyle) {
          activeMapStyle = nextStyle;
          syncLeafletTheme();
        }
      });
    });

    destinations.forEach((d) => {
      const coords = DEST_COORDS[Number(d.id)];
      if (!coords) return;
      const inRegion = d.kabupaten_kota === activeMapRegion;
      const marker = window.L.marker(coords, {
        icon: buildPhotoPinIcon(d, inRegion ? 'active' : 'muted'),
        zIndexOffset: inRegion ? 120 : 10
      }).addTo(diyMap);

      marker.bindTooltip(`${d.nama} · ${AppUtils.formatEstimasi(d.estimasi_biaya)}`, {
        direction: 'top',
        offset: [0, -22],
        className: 'wt-map-tooltip'
      });
      marker.bindPopup(buildMarkerPopup(d), {
        maxWidth: 240,
        offset: [0, -16],
        className: 'wt-leaflet-popup-shell'
      });
      marker._jjDest = d;
      diyMarkers.push(marker);
    });
  }

  function highlightMapDestination(destId) {
    if (!diyMap || !window.L) return;
    const target = diyMarkers.find((m) => m._jjDest && Number(m._jjDest.id) === Number(destId));
    if (!target) return;
    diyMarkers.forEach((m) => {
      const d = m._jjDest;
      if (!d) return;
      const inRegion = d.kabupaten_kota === activeMapRegion;
      const isFocused = Number(d.id) === Number(destId);
      const nextState = isFocused ? 'focused' : inRegion ? 'active' : 'muted';
      m.setIcon(buildPhotoPinIcon(d, nextState));
      m.setZIndexOffset(isFocused ? 500 : inRegion ? 120 : 10);
      if (!isFocused) m.closeTooltip();
    });
    target.openTooltip();
    diyMap.panTo(target.getLatLng(), { animate: true, duration: 0.45 });
  }

  function focusMapRegion(region, animate = true) {
    if (!diyMap || !window.L) return;
    diyMap.closePopup();
    const isSleman = region === 'Sleman';
    const regionLatLngs = [];

    diyMarkers.forEach((m) => {
      const d = m._jjDest;
      if (!d) return;
      const inRegion = d.kabupaten_kota === region;
      m.closeTooltip();
      m.setIcon(buildPhotoPinIcon(d, inRegion ? 'active' : 'muted'));
      m.setZIndexOffset(inRegion ? 120 : 10);
      if (inRegion) {
        regionLatLngs.push(m.getLatLng());
      }
      m.setPopupContent(buildMarkerPopup(d));
    });

    if (regionLatLngs.length >= 2) {
      const bounds = window.L.latLngBounds(regionLatLngs);
      diyMap.fitBounds(bounds, {
        padding: [42, 42],
        maxZoom: isSleman ? 12 : 14,
        animate
      });
      return;
    }

    const targetCenter = isSleman ? [-7.695, 110.425] : [-7.8015, 110.3695];
    const targetZoom = isSleman ? 11 : 13;
    if (animate) {
      diyMap.flyTo(targetCenter, targetZoom, { duration: 0.8 });
    } else {
      diyMap.setView(targetCenter, targetZoom);
    }
  }

  function scrollToCatalogWithFilter(opts = {}) {
    searchInput.value = '';
    filterWilayah.value = opts.wilayah || 'Semua';
    filterHarga.value = opts.harga || 'Semua';
    filterStatus.value = opts.status || 'Semua';
    activeKategori = opts.kategori || 'Semua';
    renderCategoryChips();
    applyFilters();
    const jelajah = document.getElementById('jelajah');
    if (jelajah) jelajah.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderRegionSection(animateMap = false) {
    if (!regionDetailCard) return;
    const h = AppUtils.escapeHtml;
    const isEn = AppUtils.isEn();

    const slemanList = destinations.filter((d) => d.kabupaten_kota === 'Sleman');
    const jogjaList = destinations.filter((d) => d.kabupaten_kota === 'Kota Yogyakarta');

    const regKicker = document.getElementById('regionKicker');
    const regTitle = document.getElementById('regionSectionTitle');
    const mapCap = document.getElementById('mapCaption');
    const mapLegAlt = document.getElementById('mapLegAlt');
    const mapLegPop = document.getElementById('mapLegPop');
    const tabSl = document.getElementById('tabRegSleman');
    const tabJg = document.getElementById('tabRegJogja');
    const satBtn = document.getElementById('mapStyleSat');
    const atlasBtn = document.getElementById('mapStyleAtlas');
    if (regKicker) regKicker.textContent = AppUtils.t('Temukan destinasi terbaik', 'Discover the best spots');
    if (regTitle) regTitle.textContent = AppUtils.t('Kunjungi Yogyakarta & Sleman', 'Visit Yogyakarta & Sleman');
    if (mapCap) mapCap.textContent = AppUtils.t('Klik pin foto di peta untuk melihat detail', 'Click any photo pin for details');
    if (mapLegAlt) mapLegAlt.textContent = AppUtils.t('Tempat Tersembunyi', 'Hidden Spot');
    if (mapLegPop) mapLegPop.textContent = AppUtils.t('Populer', 'Popular');
    if (satBtn) satBtn.textContent = AppUtils.t('Satelit', 'Satellite');
    if (atlasBtn) atlasBtn.textContent = 'Atlas';
    if (tabSl) tabSl.textContent = isEn ? `Sleman Regency (${slemanList.length})` : `Kabupaten Sleman (${slemanList.length})`;
    if (tabJg) tabJg.textContent = isEn ? `Yogyakarta City (${jogjaList.length})` : `Kota Yogyakarta (${jogjaList.length})`;

    document.querySelectorAll('[data-region-pick]').forEach((el) => {
      const active = el.dataset.regionPick === activeMapRegion;
      el.classList.toggle('active', active);
      el.classList.toggle('is-active', active);
      if (el.getAttribute('role') === 'tab') {
        el.setAttribute('aria-selected', String(active));
      }
    });

    focusMapRegion(activeMapRegion, animateMap);

    const list = activeMapRegion === 'Sleman' ? slemanList : jogjaList;
    const altCount = list.filter((d) => d.status_popularitas === 'alternatif').length;
    const avgCost = list.length
      ? Math.round(list.reduce((sum, d) => sum + Number(d.estimasi_biaya || 0), 0) / list.length)
      : 0;
    const highlights = list
      .slice()
      .sort((a, b) => (b.status_popularitas === 'alternatif' ? 1 : 0) - (a.status_popularitas === 'alternatif' ? 1 : 0))
      .slice(0, 3);

    const copy =
      activeMapRegion === 'Sleman'
        ? {
            title: isEn ? 'Sleman Regency' : 'Kabupaten Sleman',
            desc: isEn
              ? 'Cool volcanic slopes of Mount Merapi, hilltop Prambanan temples, natural springs, and quiet tourism villages away from downtown traffic.'
              : 'Lereng sejuk Gunung Merapi, candi di perbukitan Prambanan, pemandian mata air alami, hingga desa wisata yang jauh dari kemacetan pusat kota.'
          }
        : {
            title: isEn ? 'Yogyakarta City' : 'Kota Yogyakarta',
            desc: isEn
              ? 'The cultural heart of Java: royal Keraton heritage, Tamansari water castle, free-entry thematic museums, morning markets, and historic kampongs.'
              : 'Jantung budaya Jawa: warisan Keraton, Taman Sari, museum tematik gratis, pasar jajanan pagi tradisional, hingga kampung wisata bersejarah.'
          };

    regionDetailCard.innerHTML = `
      <div class="wt-reg-meta-line">
        <span>${list.length} ${AppUtils.t('Destinasi', 'Places')}</span>
        <span>·</span>
        <span>${altCount} ${AppUtils.t('Tempat Tersembunyi', 'Hidden Spots')}</span>
        <span>·</span>
        <span>${AppUtils.t('Rata-rata', 'Avg.')} ${AppUtils.formatEstimasi(avgCost)}</span>
      </div>
      <h3>${h(copy.title)}</h3>
      <p class="wt-reg-desc">${h(copy.desc)}</p>
      <div class="wt-reg-photo-list" aria-label="${AppUtils.t('Destinasi pilihan wilayah ini', 'Highlighted places in this region')}">
        ${highlights
          .map(
            (d, i) => `
          <a href="detail.html?id=${d.id}" class="wt-reg-photo-card wt-anim-stagger" style="--stagger:${i * 65}ms" data-map-focus-id="${d.id}">
            <img src="${AppUtils.resolveImagePath(d)}" data-dest-id="${d.id}" alt="${h(d.nama)}" class="wt-reg-photo-thumb" loading="lazy" />
            <div class="wt-reg-photo-info">
              <strong>${h(d.nama)}</strong>
              <span>${h(d.kecamatan)} · ${h(AppUtils.tCategory(d.kategori))} · ${AppUtils.formatDurasi(d.durasi_menit)}</span>
            </div>
            <div class="wt-reg-photo-price">
              <strong>${AppUtils.formatEstimasi(d.estimasi_biaya)}</strong>
              <span>→</span>
            </div>
          </a>
        `
          )
          .join('')}
      </div>
      <div class="wt-reg-actions">
        <button type="button" class="btn btn-primary" id="regionFilterApplyBtn">
          ${AppUtils.t(`Jelajahi ${copy.title} →`, `Explore ${copy.title} →`)}
        </button>
        <a href="rekomendasi.html" class="btn btn-outline">${AppUtils.t('Hitung Skor Cocok', 'Match Finder')}</a>
      </div>
    `;

    AppUtils.attachImageFallback(regionDetailCard, destinationsById);

    regionDetailCard.querySelectorAll('[data-map-focus-id]').forEach((card) => {
      card.addEventListener('mouseenter', () => {
        highlightMapDestination(card.dataset.mapFocusId);
      });
      card.addEventListener('focus', () => {
        highlightMapDestination(card.dataset.mapFocusId);
      });
    });

    const applyBtn = document.getElementById('regionFilterApplyBtn');
    if (applyBtn) {
      applyBtn.addEventListener('click', () => {
        scrollToCatalogWithFilter({ wilayah: activeMapRegion });
      });
    }
  }

  document.querySelectorAll('[data-region-pick]').forEach((el) => {
    el.addEventListener('click', () => {
      activeMapRegion = el.dataset.regionPick;
      renderRegionSection(true);
    });
  });

  // ==========================================================================
  // Bagian 3: Carousel 3-Kartu Fokus Tengah — Geser Mulus 60fps + 2 Jari Touchpad
  // ==========================================================================
  const ciriSectionEl = document.getElementById('ciriKhasSection');
  const ciriFocusStage = document.getElementById('ciriFocusStage');
  const ciriBackdropA = document.getElementById('ciriBackdropA');
  const ciriBackdropB = document.getElementById('ciriBackdropB');
  const ciriDots = document.getElementById('ciriDots');
  const ciriGestureHint = document.getElementById('ciriGestureHint');
  let ciriBgUseA = true;
  let ciriLastBgSrc = '';
  const ciriCounter = document.getElementById('ciriCounter');
  const ciriBarFill = document.getElementById('ciriBarFill');
  const ciriPrevBtn = document.getElementById('ciriPrevBtn');
  const ciriNextBtn = document.getElementById('ciriNextBtn');
  const ciriToCatalogBtn = document.getElementById('ciriToCatalogBtn');

  let activeCiriTheme = 'semua';
  let activeDomIndex = 0;
  let currentCiriList = [];
  let mountedCiriCards = [];
  let suppressCardClickUntil = 0;

  function getCiriDestinations(theme) {
    let pool = destinations.slice();
    if (theme === 'alternatif') {
      pool = pool.filter((d) => d.status_popularitas === 'alternatif');
    } else if (theme === 'hemat') {
      pool = pool.filter((d) => Number(d.estimasi_biaya || 0) <= 25000);
    } else if (theme === 'kampung') {
      pool = pool.filter((d) => d.kategori === 'Kampung Wisata');
    } else {
      const topIds = [16, 13, 17, 2, 14, 15, 9, 24];
      const ordered = [];
      topIds.forEach((id) => {
        const found = destinationsById.get(id);
        if (found) ordered.push(found);
      });
      pool.forEach((d) => {
        if (ordered.length < 8 && !ordered.some((o) => o.id === d.id)) ordered.push(d);
      });
      return ordered.slice(0, 8);
    }
    return pool.slice(0, 8);
  }

  function getActiveRealIndex() {
    const n = currentCiriList.length;
    if (n === 0) return 0;
    return ((activeDomIndex % n) + n) % n;
  }

  function updateCiriProgress() {
    const total = Math.max(1, currentCiriList.length);
    const idx = getActiveRealIndex();
    const pad = (n) => (n < 10 ? `0${n}` : String(n));
    if (ciriCounter) {
      ciriCounter.innerHTML = `<strong>${pad(idx + 1)}</strong><span> / ${pad(total)}</span>`;
    }
    if (ciriBarFill) {
      ciriBarFill.style.width = `${Math.round(((idx + 1) / total) * 100)}%`;
    }
    if (ciriDots) {
      const existingDots = ciriDots.querySelectorAll('[data-focus-dot]');
      if (existingDots.length === total) {
        existingDots.forEach((dot, i) => {
          dot.classList.toggle('is-active', i === idx);
          dot.setAttribute('aria-selected', String(i === idx));
        });
      } else {
        ciriDots.innerHTML = currentCiriList
          .map(
            (_, i) =>
              `<button type="button" class="wt-focus-dot ${i === idx ? 'is-active' : ''}" data-focus-dot="${i}" role="tab" aria-selected="${i === idx ? 'true' : 'false'}" aria-label="Slide ${i + 1}"></button>`
          )
          .join('');
        ciriDots.querySelectorAll('[data-focus-dot]').forEach((dot) => {
          dot.addEventListener('click', () => {
            goToRealSlide(Number(dot.dataset.focusDot));
          });
        });
      }
    }
  }

  function crossfadeCiriBackdrop(src) {
    if (!ciriBackdropA || !ciriBackdropB || !src || src === ciriLastBgSrc) return;
    ciriLastBgSrc = src;
    const incoming = ciriBgUseA ? ciriBackdropB : ciriBackdropA;
    const outgoing = ciriBgUseA ? ciriBackdropA : ciriBackdropB;
    incoming.onerror = () => {
      incoming.onerror = null;
      incoming.src = '../assets/images/hero-jogja.jpg';
    };
    incoming.src = src;
    incoming.classList.add('is-active');
    outgoing.classList.remove('is-active');
    ciriBgUseA = !ciriBgUseA;
  }

  function computeSlotOffset(domIdx, centerIdx, totalCards) {
    if (totalCards <= 1) return 0;
    let d = (domIdx - centerIdx) % totalCards;
    if (d > totalCards / 2) d -= totalCards;
    if (d <= -totalCards / 2) d += totalCards;
    return d;
  }

  function applyFocusPositions(instantAll = false) {
    const m = mountedCiriCards.length;
    if (m === 0) return;

    activeDomIndex = ((activeDomIndex % m) + m) % m;
    const realIdx = getActiveRealIndex();
    const curr = currentCiriList[realIdx];
    if (curr) {
      crossfadeCiriBackdrop(AppUtils.resolveImagePath(curr));
    }

    const posClasses = ['is-pos--2', 'is-pos--1', 'is-pos-0', 'is-pos-1', 'is-pos-2', 'is-hidden'];
    const snappedCards = [];

    mountedCiriCards.forEach((card, i) => {
      const oldSlot = card.dataset.slot || 'hidden';
      const d = computeSlotOffset(i, activeDomIndex, m);
      const newSlot = d >= -2 && d <= 2 ? String(d) : 'hidden';

      const oldNum = oldSlot === 'hidden' ? null : Number(oldSlot);
      const newNum = newSlot === 'hidden' ? null : Number(newSlot);
      const needsSnap =
        instantAll ||
        (oldNum === null && newNum !== null && Math.abs(newNum) === 2) ||
        (oldNum !== null && newNum !== null && Math.abs(newNum - oldNum) > 2);

      if (needsSnap) {
        card.classList.add('is-snap');
        snappedCards.push(card);
      }

      card.classList.remove(...posClasses);
      card.classList.add(newSlot === 'hidden' ? 'is-hidden' : `is-pos-${newSlot}`);
      card.dataset.slot = newSlot;
      card.setAttribute('aria-hidden', String(newSlot !== '0' && newSlot !== '-1' && newSlot !== '1'));
    });

    if (snappedCards.length > 0 && ciriFocusStage) {
      void ciriFocusStage.offsetWidth;
      snappedCards.forEach((c) => c.classList.remove('is-snap'));
    }

    updateCiriProgress();
  }

  function stepFocusSlide(delta) {
    if (mountedCiriCards.length <= 1) return;
    activeDomIndex += delta;
    applyFocusPositions(false);
  }

  function goToRealSlide(targetRealIdx) {
    const n = currentCiriList.length;
    if (n <= 1) return;
    const currReal = getActiveRealIndex();
    let diff = (targetRealIdx - currReal) % n;
    if (diff > n / 2) diff -= n;
    if (diff < -n / 2) diff += n;
    if (diff === 0) return;
    activeDomIndex += diff;
    applyFocusPositions(false);
  }

  function mountCiriFocusCards() {
    if (!ciriFocusStage) return;
    const h = AppUtils.escapeHtml;
    const n = currentCiriList.length;
    if (n === 0) {
      ciriFocusStage.innerHTML = '';
      mountedCiriCards = [];
      return;
    }

    // Duplikasi ringkas jika jumlah destinasi < 6 agar animasi loop kiri-kanan selalu punya buffer offscreen mulus
    let renderPool = currentCiriList.slice();
    if (n >= 2 && n < 6) {
      while (renderPool.length < 6) {
        renderPool = renderPool.concat(currentCiriList);
      }
    }

    const pinSvg =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';

    ciriFocusStage.innerHTML = renderPool
      .map((d, domIdx) => {
        const badgeTxt =
          d.status_popularitas === 'alternatif'
            ? AppUtils.t('Tempat Tersembunyi', 'Hidden Spot')
            : AppUtils.tCategory(d.kategori);
        return `
          <article class="wt-focus-card is-hidden" data-dom-idx="${domIdx}" data-slot="hidden">
            <img src="${AppUtils.resolveImagePath(d)}" data-dest-id="${d.id}" alt="${h(d.nama)}" draggable="false" />
            <div class="wt-focus-scrim"></div>
            <div class="wt-focus-main-top">
              <span class="wt-ciri-tag">${h(badgeTxt)}</span>
              <span class="wt-focus-price-pill">${AppUtils.formatEstimasi(d.estimasi_biaya)}</span>
            </div>
            <div class="wt-focus-main-bottom">
              <h3>${h(d.nama)}</h3>
              <div class="wt-focus-extra">
                <div class="wt-focus-loc">
                  ${pinSvg}
                  <span>${h(d.kecamatan)}, ${h(AppUtils.tRegion(d.kabupaten_kota))} · ${AppUtils.formatDurasi(d.durasi_menit)}</span>
                </div>
                <a href="detail.html?id=${d.id}" class="wt-focus-more-btn" draggable="false">
                  ${AppUtils.t('Pelajari lebih lanjut', 'Learn more')}
                </a>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    AppUtils.attachImageFallback(ciriFocusStage, destinationsById);
    mountedCiriCards = Array.from(ciriFocusStage.querySelectorAll('.wt-focus-card'));

    mountedCiriCards.forEach((card) => {
      card.addEventListener('click', (e) => {
        if (Date.now() < suppressCardClickUntil) {
          e.preventDefault();
          return;
        }
        const slot = card.dataset.slot;
        if (slot === '-1') {
          e.preventDefault();
          stepFocusSlide(-1);
        } else if (slot === '1') {
          e.preventDefault();
          stepFocusSlide(1);
        }
      });
    });

    activeDomIndex = 0;
    applyFocusPositions(true);
  }

  function renderCiriKhasSection() {
    if (!ciriFocusStage) return;
    const isEn = AppUtils.isEn();

    const ciriKicker = document.getElementById('ciriKicker');
    const ciriTitle = document.getElementById('ciriKhasTitle');
    if (ciriKicker) ciriKicker.textContent = AppUtils.t('Kurasi Editorial · Kelompok 4', 'Editorial Picks · Group 4');
    if (ciriTitle) ciriTitle.textContent = AppUtils.t('Destinasi Pilihan Jogja', 'Top Destinations in Jogja');
    if (ciriToCatalogBtn) ciriToCatalogBtn.textContent = AppUtils.t('Lihat di Katalog →', 'Filter in Catalog →');
    if (ciriGestureHint) {
      ciriGestureHint.textContent = AppUtils.t(
        'Geser 2 jari di touchpad atau tarik kartu',
        'Swipe 2 fingers on touchpad or drag cards'
      );
    }

    const pillLabels = {
      semua: isEn ? 'All Picks' : 'Semua Pilihan',
      alternatif: isEn ? 'Hidden Spots' : 'Tempat Tersembunyi',
      hemat: isEn ? 'Budget ≤ Rp25k' : 'Hemat ≤ Rp25rb',
      kampung: isEn ? 'Tourism Villages' : 'Kampung Wisata'
    };
    document.querySelectorAll('[data-ciri-theme]').forEach((btn) => {
      const key = btn.dataset.ciriTheme;
      const active = key === activeCiriTheme;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
      if (pillLabels[key]) btn.textContent = pillLabels[key];
    });

    currentCiriList = getCiriDestinations(activeCiriTheme);
    mountCiriFocusCards();
  }

  document.querySelectorAll('[data-ciri-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCiriTheme = btn.dataset.ciriTheme;
      renderCiriKhasSection();
    });
  });

  if (ciriPrevBtn) {
    ciriPrevBtn.addEventListener('click', () => stepFocusSlide(-1));
  }
  if (ciriNextBtn) {
    ciriNextBtn.addEventListener('click', () => stepFocusSlide(1));
  }
  if (ciriToCatalogBtn) {
    ciriToCatalogBtn.addEventListener('click', () => {
      if (activeCiriTheme === 'alternatif') {
        scrollToCatalogWithFilter({ status: 'alternatif' });
      } else if (activeCiriTheme === 'hemat') {
        scrollToCatalogWithFilter({ harga: '25000' });
      } else if (activeCiriTheme === 'kampung') {
        scrollToCatalogWithFilter({ kategori: 'Kampung Wisata' });
      } else {
        scrollToCatalogWithFilter({});
      }
    });
  }

  // Gesture 2 jari touchpad (horizontal wheel) + Tarik kursor mouse / swipe HP 1-to-1
  if (ciriFocusStage) {
    let wheelAccum = 0;
    let wheelLockUntil = 0;
    let wheelResetTimer = null;

    ciriFocusStage.addEventListener(
      'wheel',
      (e) => {
        const absX = Math.abs(e.deltaX);
        const absY = Math.abs(e.deltaY);
        // Hanya tangkap geser horizontal (2 jari touchpad kiri/kanan atau Shift+scroll)
        const horizontalDelta = absX > absY && absX > 2 ? e.deltaX : e.shiftKey && absY > 2 ? e.deltaY : 0;
        if (!horizontalDelta) return;

        e.preventDefault();
        const now = Date.now();
        if (now < wheelLockUntil) return;

        wheelAccum += horizontalDelta;
        if (wheelResetTimer) clearTimeout(wheelResetTimer);
        wheelResetTimer = setTimeout(() => {
          wheelAccum = 0;
        }, 180);

        if (Math.abs(wheelAccum) >= 36) {
          stepFocusSlide(wheelAccum > 0 ? 1 : -1);
          wheelAccum = 0;
          wheelLockUntil = now + 420;
        }
      },
      { passive: false }
    );

    // Drag kursor mouse & geser sentuh HP dengan efek ikuti jari real-time
    let dragActive = false;
    let dragPointerId = null;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragDx = 0;
    let dragLockedHoriz = false;

    ciriFocusStage.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target.closest('a.wt-focus-more-btn')) return;
      dragActive = true;
      dragPointerId = e.pointerId;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragDx = 0;
      dragLockedHoriz = false;
    });

    ciriFocusStage.addEventListener('pointermove', (e) => {
      if (!dragActive || e.pointerId !== dragPointerId) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (!dragLockedHoriz) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dy) > Math.abs(dx) * 1.15) {
          dragActive = false;
          ciriFocusStage.classList.remove('is-dragging');
          ciriFocusStage.style.setProperty('--drag-x', '0px');
          return;
        }
        dragLockedHoriz = true;
        ciriFocusStage.classList.add('is-dragging');
        if (e.pointerType === 'mouse') {
          try {
            ciriFocusStage.setPointerCapture(e.pointerId);
          } catch (_err) {}
        }
      }
      dragDx = Math.max(-220, Math.min(220, dx));
      ciriFocusStage.style.setProperty('--drag-x', `${dragDx}px`);
    });

    const finishDrag = (e) => {
      if (!dragActive || e.pointerId !== dragPointerId) return;
      dragActive = false;
      ciriFocusStage.classList.remove('is-dragging');
      ciriFocusStage.style.setProperty('--drag-x', '0px');
      try {
        ciriFocusStage.releasePointerCapture(e.pointerId);
      } catch (_err) {}

      if (dragLockedHoriz && Math.abs(dragDx) >= 48) {
        suppressCardClickUntil = Date.now() + 260;
        stepFocusSlide(dragDx < 0 ? 1 : -1);
      } else if (dragLockedHoriz && Math.abs(dragDx) > 10) {
        suppressCardClickUntil = Date.now() + 180;
      }
      dragDx = 0;
      dragLockedHoriz = false;
    };

    ciriFocusStage.addEventListener('pointerup', finishDrag);
    ciriFocusStage.addEventListener('pointercancel', finishDrag);
  }

  // Dukungan tombol panah keyboard kiri/kanan saat fokus di section ini
  if (ciriSectionEl) {
    ciriSectionEl.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepFocusSlide(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepFocusSlide(1);
      }
    });
  }

  function initScrollReveal() {
    const targets = document.querySelectorAll('#wilayahSection, #ciriKhasSection');
    if (!targets.length) return;
    if (!('IntersectionObserver' in window) || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      targets.forEach((el) => el.classList.add('is-revealed'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: '80px 0px 80px 0px' }
    );

    targets.forEach((el) => {
      el.classList.add('wt-scroll-reveal');
      observer.observe(el);
    });

    // Pengaman: pastikan section yang sudah dekat/melewati viewport di layar HP pendek selalu tampil
    setTimeout(() => {
      targets.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight + 120) {
          el.classList.add('is-revealed');
        }
      });
    }, 1000);
  }

  window.addEventListener('jj:langchange', () => {
    syncCatalogMapLabels();
    renderCategoryChips();
    applyFilters();
    syncMotionButton();
    renderRegionSection(false);
    renderCiriKhasSection();
  });

  // Render awal seluruh bagian
  syncCatalogMapLabels();
  renderCategoryChips();
  syncMotionButton();
  initHeroCinematicVideo();
  initDiyLeafletMap();
  initCatalogLeafletMap();
  applyFilters();
  renderRegionSection(false);
  renderCiriKhasSection();
  initScrollReveal();
})();
