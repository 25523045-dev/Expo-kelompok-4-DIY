/**
 * Logika Halaman Form Preferensi + Hasil Rekomendasi (rekomendasi.html — Gaya 1 Filter Bar Atas)
 * Mencakup K-03, K-04, dan K-05.
 */

(async function initRekomendasiPage() {
  AppUtils.initMobileNav();

  const dataset = await AppUtils.loadDataset();
  const destinations = dataset.destinasi || [];
  const destinationsById = new Map(destinations.map((d) => [d.id, d]));

  const form = document.getElementById('prefForm');
  const inputAnggaran = document.getElementById('inputAnggaran');
  const budgetValueLabel = document.getElementById('budgetValueLabel');
  const inputPrioritasAlt = document.getElementById('inputPrioritasAlt');
  const recoHeading = document.getElementById('recoHeading');
  const recoSubheading = document.getElementById('recoSubheading');
  const recoList = document.getElementById('recoList');
  const recoResultsEl = document.getElementById('recoResults');

  const minatBtns = Array.from(document.querySelectorAll('#minatPills [data-minat]'));
  const durasiBtns = Array.from(document.querySelectorAll('#durasiPills [data-durasi]'));
  const budgetPresetBtns = Array.from(document.querySelectorAll('.preset-btn[data-budget]'));
  const scenarioButtons = Array.from(document.querySelectorAll('.scenario-chip[data-scenario]'));

  const SCENARIOS = {
    alam: { minat: 'Alam', anggaran: 35000, durasi: '2', alt: true },
    edukasi: { minat: 'Edukasi', anggaran: 20000, durasi: '1.5', alt: true },
    kampung: { minat: 'Kampung Wisata', anggaran: 40000, durasi: '2.5', alt: true },
    keluarga: { minat: 'Keluarga', anggaran: 60000, durasi: '2.5', alt: true }
  };

  let selectedMinat = 'Alam';
  let selectedDurasi = '2';

  const RECOMMEND_API_URL = '../backend/api/recommend.php';
  let renderToken = 0;

  function syncControlsUI() {
    minatBtns.forEach((btn) => btn.classList.toggle('active', btn.dataset.minat === selectedMinat));
    durasiBtns.forEach((btn) => btn.classList.toggle('active', btn.dataset.durasi === selectedDurasi));

    const val = Number(inputAnggaran.value) || 0;
    if (budgetValueLabel) {
      budgetValueLabel.textContent = val === 0 ? AppUtils.t('Gratis (Rp0)', 'Free (Rp0)') : AppUtils.formatEstimasi(val);
    }
    budgetPresetBtns.forEach((btn) => btn.classList.toggle('active', Number(btn.dataset.budget) === val));
  }

  function clearActiveScenario() {
    scenarioButtons.forEach((b) => b.classList.remove('active'));
  }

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
          !AppUtils.isEn() && typeof row.alasan === 'string' && row.alasan.trim()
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
    syncControlsUI();
    const token = ++renderToken;
    const preferensi = {
      minat: selectedMinat,
      anggaran: Math.max(0, Number(inputAnggaran.value) || 0),
      lama_kunjungan_jam: Number(selectedDurasi) || 2,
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

    const h = AppUtils.escapeHtml;
    const isEn = AppUtils.isEn();
    recoHeading.textContent = AppUtils.t(
      `Top ${topResults.length} Rekomendasi Untukmu`,
      `Top ${topResults.length} Picks for You`
    );
    const durTxt = isEn
      ? `${preferensi.lama_kunjungan_jam} hr${preferensi.lama_kunjungan_jam > 1 ? 's' : ''}`
      : `${String(preferensi.lama_kunjungan_jam).replace('.', ',')} jam`;
    const budTxt =
      preferensi.anggaran === 0 ? AppUtils.t('Gratis', 'Free') : AppUtils.formatEstimasi(preferensi.anggaran);
    recoSubheading.textContent =
      (isEn
        ? `Interest: ${AppUtils.tCategory(preferensi.minat)} · Budget: ${budTxt} · Time: ${durTxt}`
        : `Minat: ${preferensi.minat} · Budget: ${budTxt} · Waktu: ${durTxt}`) +
      (preferensi.prioritas_alternatif
        ? AppUtils.t(' · Utamakan tempat tersembunyi', ' · Prioritize hidden spots')
        : '') +
      (usingBackend ? ' · 🟢 Live MySQL API' : '');

    recoList.innerHTML = topResults
      .map((item, idx) => {
        const d = item.destinasi;
        const rank = idx + 1;
        const isAlt = d.status_popularitas === 'alternatif';
        const alasanKalimat =
          item.alasan.length > 0
            ? item.alasan.join(' · ')
            : AppUtils.t(
                'Opsi terdekat berdasarkan preferensi yang dipilih.',
                'Closest option based on your selected preferences.'
              );

        const rincianParts = [
          `${AppUtils.t('Minat', 'Interest')} ${item.skorMinat}/45`,
          `${AppUtils.t('Biaya', 'Cost')} ${item.skorAnggaran}/30`,
          `${AppUtils.t('Durasi', 'Time')} ${item.skorDurasi}/25`
        ];
        if (item.bonusAlternatif > 0) rincianParts.push(`Bonus +${item.bonusAlternatif}`);

        return `
          <article class="reco-clean-card ${rank === 1 ? 'is-top' : ''}" data-href="detail.html?id=${d.id}">
            <a href="detail.html?id=${d.id}" class="reco-clean-media" aria-label="${AppUtils.t('Lihat detail', 'View details')} ${h(d.nama)}">
              <img src="${AppUtils.resolveImagePath(d)}" data-dest-id="${d.id}" alt="${h(d.nama)}" loading="lazy" />
              <span class="rank-pill ${rank === 1 ? 'rank-pill-top' : ''}">#${rank}${rank === 1 ? AppUtils.t(' Terbaik', ' Best') : ''}</span>
            </a>

            <div class="reco-clean-body">
              <div>
                <div class="reco-clean-meta">
                  <span class="reco-status-txt ${isAlt ? 'is-alt' : 'is-pop'}">${AppUtils.tStatus(d.status_popularitas)}</span>
                  <span>·</span>
                  <span>${h(AppUtils.tCategory(d.kategori))}</span>
                  <span>·</span>
                  <span>${h(d.kecamatan)}, ${h(AppUtils.tRegion(d.kabupaten_kota))}</span>
                </div>

                <h3 class="reco-clean-title">
                  <a href="detail.html?id=${d.id}">${h(d.nama)}</a>
                </h3>

                <p class="reco-clean-reason">${h(alasanKalimat)}</p>
              </div>

              <div class="reco-clean-foot">
                <div class="reco-clean-specs">
                  <strong>${AppUtils.formatEstimasi(d.estimasi_biaya)}</strong>
                  <span>·</span>
                  <span>${AppUtils.formatDurasi(d.durasi_menit)}</span>
                  <span>·</span>
                  <span>${h(AppUtils.tHours(d.jam_buka))}</span>
                </div>
                <div class="reco-clean-breakdown">${rincianParts.join(' · ')}</div>
              </div>
            </div>

            <div class="reco-clean-score-col">
              <div class="reco-clean-score-wrap" title="${AppUtils.t('Skor mentah:', 'Raw score:')} ${item.skorTotal}">
                <div class="reco-clean-pct">${item.skorPersen}%</div>
                <div class="reco-clean-pct-lbl">${AppUtils.t('Cocok', 'Match')}</div>
              </div>
              <a href="detail.html?id=${d.id}" class="btn btn-primary btn-sm reco-clean-btn">${AppUtils.t('Lihat →', 'View →')}</a>
            </div>
          </article>
        `;
      })
      .join('');

    AppUtils.attachImageFallback(recoList, destinationsById);
  }

  // Klik di bagian mana saja pada kartu rekomendasi langsung membuka halaman detail
  recoList.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    if (window.getSelection && window.getSelection().toString().trim()) return;
    const card = e.target.closest('.reco-clean-card[data-href]');
    if (card) {
      window.location.href = card.dataset.href;
    }
  });

  // Pil kategori
  minatBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      clearActiveScenario();
      selectedMinat = btn.dataset.minat;
      window.addEventListener('jj:langchange', () => {
    renderResults();
  });

  renderResults();
    });
  });

  // Pil durasi
  durasiBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      clearActiveScenario();
      selectedDurasi = btn.dataset.durasi;
      window.addEventListener('jj:langchange', () => {
    renderResults();
  });

  renderResults();
    });
  });

  // Slider budget
  inputAnggaran.addEventListener('input', () => {
    clearActiveScenario();
    window.addEventListener('jj:langchange', () => {
    renderResults();
  });

  renderResults();
  });

  // Preset budget cepat
  budgetPresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      clearActiveScenario();
      inputAnggaran.value = btn.dataset.budget;
      window.addEventListener('jj:langchange', () => {
    renderResults();
  });

  renderResults();
    });
  });

  // Toggle Hidden Gem
  inputPrioritasAlt.addEventListener('change', () => {
    clearActiveScenario();
    window.addEventListener('jj:langchange', () => {
    renderResults();
  });

  renderResults();
  });

  // Skenario cepat demo Expo
  scenarioButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const sc = SCENARIOS[btn.dataset.scenario];
      if (!sc) return;
      clearActiveScenario();
      btn.classList.add('active');
      selectedMinat = sc.minat;
      inputAnggaran.value = String(sc.anggaran);
      selectedDurasi = sc.durasi;
      inputPrioritasAlt.checked = sc.alt;
      window.addEventListener('jj:langchange', () => {
    renderResults();
  });

  renderResults();
      if (window.innerWidth <= 760 && recoResultsEl) {
        recoResultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    window.addEventListener('jj:langchange', () => {
    renderResults();
  });

  renderResults();
  });

  // Cek query string dari halaman Detail atau JogjaAI
  const params = new URLSearchParams(window.location.search);
  if (params.get('minat')) {
    const minatParam = params.get('minat');
    if (minatBtns.some((b) => b.dataset.minat === minatParam)) {
      selectedMinat = minatParam;
    }
  }
  if (params.get('anggaran') !== null && !Number.isNaN(Number(params.get('anggaran')))) {
    const numBudget = Math.min(150000, Math.max(0, Number(params.get('anggaran'))));
    inputAnggaran.value = String(Math.round(numBudget / 5000) * 5000);
  }
  if (params.get('durasi')) {
    const targetDurasi = Number(params.get('durasi'));
    const bestBtn = durasiBtns.reduce((prev, curr) =>
      Math.abs(Number(curr.dataset.durasi) - targetDurasi) < Math.abs(Number(prev.dataset.durasi) - targetDurasi)
        ? curr
        : prev
    );
    if (bestBtn) selectedDurasi = bestBtn.dataset.durasi;
  }

  window.addEventListener('jj:langchange', () => {
    renderResults();
  });

  renderResults();
})();
