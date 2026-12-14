/**
 * Logika Halaman Form Preferensi + Hasil Rekomendasi (rekomendasi.html)
 * Mencakup K-03, K-04, dan K-05.
 */

(async function initRekomendasiPage() {
  AppUtils.initMobileNav();

  const dataset = await AppUtils.loadDataset();
  const destinations = dataset.destinasi || [];
  const destinationsById = new Map(destinations.map((d) => [d.id, d]));

  const form = document.getElementById('prefForm');
  const inputMinat = document.getElementById('inputMinat');
  const inputAnggaran = document.getElementById('inputAnggaran');
  const inputDurasi = document.getElementById('inputDurasi');
  const inputPrioritasAlt = document.getElementById('inputPrioritasAlt');
  const recoHeading = document.getElementById('recoHeading');
  const recoSubheading = document.getElementById('recoSubheading');
  const recoList = document.getElementById('recoList');

  const SCENARIOS = {
    alam: { minat: 'Alam', anggaran: 35000, durasi: '2', alt: true },
    edukasi: { minat: 'Edukasi', anggaran: 20000, durasi: '1.5', alt: true },
    kampung: { minat: 'Kampung Wisata', anggaran: 40000, durasi: '2.5', alt: true },
    keluarga: { minat: 'Keluarga', anggaran: 60000, durasi: '2.5', alt: true }
  };

  const RECOMMEND_API_URL = '../backend/api/recommend.php';
  let renderToken = 0;

  async function fetchBackendRekomendasi(preferensi) {
    try {
      const res = await fetch(RECOMMEND_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...preferensi, limit: 5 }),
        cache: 'no-store'
      });
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('application/json')) return null;
      const json = await res.json();
      if (!json || !Array.isArray(json.rekomendasi) || json.rekomendasi.length === 0) return null;

      return json.rekomendasi.map((row) => {
        const fullDest = destinationsById.get(Number(row.id)) || row;
        const localBreakdown = RecommendationEngine.hitungSkorDestinasi(fullDest, preferensi);
        const alasanArr =
          typeof row.alasan === 'string' && row.alasan.trim()
            ? row.alasan.split(' • ').filter(Boolean)
            : localBreakdown.alasan;

        return {
          destinasi: fullDest,
          skorMinat: localBreakdown.skorMinat,
          skorAnggaran: localBreakdown.skorAnggaran,
          skorDurasi: localBreakdown.skorDurasi,
          bonusAlternatif: localBreakdown.bonusAlternatif,
          skorTotal: Number(row.skor_total ?? localBreakdown.skorTotal),
          skorPersen: Number(row.skor_persen ?? localBreakdown.skorPersen),
          alasan: alasanArr
        };
      });
    } catch (_err) {
      return null;
    }
  }

  async function renderResults() {
    const token = ++renderToken;
    const preferensi = {
      minat: inputMinat.value,
      anggaran: Math.max(0, Number(inputAnggaran.value) || 0),
      lama_kunjungan_jam: Number(inputDurasi.value) || 2,
      prioritas_alternatif: inputPrioritasAlt.checked
    };

    const hasLocalStaffEdits =
      typeof AppUtils.hasCustomDestinationChanges === 'function' && AppUtils.hasCustomDestinationChanges();
    const apiResults = hasLocalStaffEdits ? null : await fetchBackendRekomendasi(preferensi);
    if (token !== renderToken) return;

    const usingBackend = Array.isArray(apiResults) && apiResults.length > 0;
    const topResults = usingBackend
      ? apiResults
      : RecommendationEngine.getRekomendasi(destinations, preferensi, 5);

    recoHeading.textContent = `Top ${topResults.length} Rekomendasi Untukmu`;
    recoSubheading.textContent =
      `Minat: ${preferensi.minat} • Anggaran: ${AppUtils.formatEstimasi(preferensi.anggaran)} • Waktu: ${preferensi.lama_kunjungan_jam} jam` +
      (preferensi.prioritas_alternatif ? ' • Mode Alternatif Aktif' : '') +
      (usingBackend ? ' • 🟢 Live MySQL API' : '');

    recoList.innerHTML = topResults
      .map((item, idx) => {
        const d = item.destinasi;
        const rank = idx + 1;
        const alasanItems =
          item.alasan.length > 0
            ? item.alasan.map((text) => `<li><span>✓</span><span>${AppUtils.escapeHtml(text)}</span></li>`).join('')
            : '<li><span>•</span><span>Opsi terdekat berdasarkan data destinasi tersedia</span></li>';

        return `
          <article class="reco-card ${rank === 1 ? 'rank-top' : ''}" data-href="detail.html?id=${d.id}">
            <a href="detail.html?id=${d.id}" class="reco-media" aria-label="Lihat detail ${AppUtils.escapeHtml(d.nama)}">
              <img src="${AppUtils.resolveImagePath(d)}" data-dest-id="${d.id}" alt="${AppUtils.escapeHtml(d.nama)}" loading="lazy" />
              <span class="rank-pill">#${rank} ${rank === 1 ? 'Paling Cocok' : ''}</span>
            </a>

            <div class="reco-content">
              <div class="reco-header">
                <div>
                  <div class="card-meta-row">
                    ${AppUtils.renderStatusBadge(d.status_popularitas)}
                    <span class="badge badge-kategori">${AppUtils.escapeHtml(d.kategori)}</span>
                  </div>
                  <h3 class="card-title" style="margin-bottom: 2px;">
                    <a href="detail.html?id=${d.id}">${AppUtils.escapeHtml(d.nama)}</a>
                  </h3>
                  <div class="card-location">📍 ${AppUtils.escapeHtml(d.kecamatan)}, ${AppUtils.escapeHtml(d.kabupaten_kota)}</div>
                </div>

                <div class="score-badge-box" title="Skor total mentah: ${item.skorTotal} poin">
                  <div class="score-percent">${item.skorPersen}%</div>
                  <div class="score-caption">Kecocokan</div>
                </div>
              </div>

              <div class="score-bar-track" aria-label="Skor kecocokan ${item.skorPersen} persen">
                <div class="score-bar-fill" style="width: ${item.skorPersen}%;"></div>
              </div>

              <div class="reason-box">
                <div class="reason-box-title">Kenapa destinasi ini direkomendasikan?</div>
                <ul class="reason-list">${alasanItems}</ul>
              </div>

              <div class="breakdown-pills" aria-label="Rincian skor transparan">
                <span class="breakdown-pill ${item.skorMinat > 0 ? 'hit' : ''}">Minat +${item.skorMinat}/45</span>
                <span class="breakdown-pill ${item.skorAnggaran > 0 ? 'hit' : ''}">Anggaran +${item.skorAnggaran}/30</span>
                <span class="breakdown-pill ${item.skorDurasi > 0 ? 'hit' : ''}">Durasi +${item.skorDurasi}/25</span>
                ${
                  item.bonusAlternatif > 0
                    ? `<span class="breakdown-pill bonus">Bonus Alternatif +${item.bonusAlternatif}</span>`
                    : ''
                }
              </div>

              <div class="reco-footer">
                <div class="reco-quick-meta">
                  <span>💰 Estimasi ${AppUtils.formatEstimasi(d.estimasi_biaya)}</span>
                  <span>⏱️ ${AppUtils.formatDurasi(d.durasi_menit)}</span>
                  <span>🕒 ${AppUtils.escapeHtml(d.jam_buka)}</span>
                </div>
                <a href="detail.html?id=${d.id}" class="btn btn-primary btn-sm">Lihat Detail →</a>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    AppUtils.attachImageFallback(recoList, destinationsById);
  }

  const scenarioButtons = document.querySelectorAll('.scenario-btn[data-scenario]');
  const recoResultsEl = document.getElementById('recoResults');

  // Klik di bagian mana saja pada kartu rekomendasi langsung membuka halaman detail
  recoList.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    if (window.getSelection && window.getSelection().toString().trim()) return;
    const card = e.target.closest('.reco-card[data-href]');
    if (card) {
      window.location.href = card.dataset.href;
    }
  });

  function clearActiveScenario() {
    scenarioButtons.forEach((b) => b.classList.remove('active'));
  }

  function scrollToResultsOnMobile() {
    if (window.innerWidth <= 1024 && recoResultsEl) {
      recoResultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // Preset anggaran cepat
  document.querySelectorAll('.preset-btn[data-budget]').forEach((btn) => {
    btn.addEventListener('click', () => {
      clearActiveScenario();
      inputAnggaran.value = btn.dataset.budget;
      renderResults();
    });
  });

  // Preset skenario demo Expo
  scenarioButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const sc = SCENARIOS[btn.dataset.scenario];
      if (!sc) return;
      clearActiveScenario();
      btn.classList.add('active');
      inputMinat.value = sc.minat;
      inputAnggaran.value = sc.anggaran;
      inputDurasi.value = sc.durasi;
      inputPrioritasAlt.checked = sc.alt;
      renderResults();
      scrollToResultsOnMobile();
    });
  });

  // Auto-update saat form diubah atau disubmit
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    renderResults();
    scrollToResultsOnMobile();
  });
  inputMinat.addEventListener('change', () => {
    clearActiveScenario();
    renderResults();
  });
  inputAnggaran.addEventListener('input', () => {
    clearActiveScenario();
    renderResults();
  });
  inputDurasi.addEventListener('change', () => {
    clearActiveScenario();
    renderResults();
  });
  inputPrioritasAlt.addEventListener('change', () => {
    clearActiveScenario();
    renderResults();
  });

  // Cek jika ada query string dari halaman Detail atau JogjaAI
  const params = new URLSearchParams(window.location.search);
  if (params.get('minat')) {
    const minatParam = params.get('minat');
    const exists = Array.from(inputMinat.options).some((opt) => opt.value === minatParam);
    if (exists) inputMinat.value = minatParam;
  }
  if (params.get('anggaran') !== null && !Number.isNaN(Number(params.get('anggaran')))) {
    inputAnggaran.value = Math.max(0, Number(params.get('anggaran')));
  }
  if (params.get('durasi')) {
    const targetDurasi = Number(params.get('durasi'));
    const bestOption = Array.from(inputDurasi.options).reduce((prev, curr) =>
      Math.abs(Number(curr.value) - targetDurasi) < Math.abs(Number(prev.value) - targetDurasi) ? curr : prev
    );
    if (bestOption) inputDurasi.value = bestOption.value;
  }

  renderResults();
})();
