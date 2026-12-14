/**
 * JogjaAI — Asisten Wisata Pintar (Web & Mobile)
 * Memahami pertanyaan bahasa sehari-hari wisatawan Indonesia, terhubung langsung
 * dengan 25 data destinasi + mesin skor RecommendationEngine (scoring.js).
 * Berjalan 100% cepat & aman secara lokal (tetap aktif meski WiFi Expo offline).
 */

(async function initJogjaAI() {
  if (!window.AppUtils || !window.RecommendationEngine) return;

  const dataset = await AppUtils.loadDataset();
  const destinations = dataset.destinasi || [];
  const h = AppUtils.escapeHtml;

  const QUICK_PROMPTS = [
    { label: '🌿 Alam sepi 35rb', text: 'Cari wisata alam yang sepi di Sleman budget 35rb untuk 2 jam' },
    { label: '🏡 Hidden gem Jogja', text: 'Rekomendasikan destinasi hidden gem dan kampung wisata yang tenang' },
    { label: '🍜 Kuliner hemat', text: 'Cari tempat kuliner khas Jogja atau Sleman yang hemat' },
    { label: '🗺️ Itinerary 4 jam', text: 'Buatkan itinerary wisata 4 jam dengan budget 70rb' },
    { label: '🏛️ Alternatif Malioboro', text: 'Ada alternatif wisata selain Malioboro yang tidak terlalu ramai?' }
  ];

  const CATEGORY_KEYWORDS = [
    { kategori: 'Kampung Wisata', words: ['kampung', 'desa wisata', 'desa', 'batik', 'gamelan', 'sawah', 'warga lokal', 'tradisional'] },
    { kategori: 'Alam', words: ['alam', 'gunung', 'merapi', 'sungai', 'air', 'piknik', 'sunset', 'pemandangan', 'sejuk', 'adem', 'berenang', 'bukit', 'tebing', 'outdoor'] },
    { kategori: 'Budaya & Sejarah', words: ['budaya', 'sejarah', 'candi', 'keraton', 'heritage', 'kerajaan', 'wayang', 'pusaka', 'situs', 'klasik'] },
    { kategori: 'Edukasi', words: ['edukasi', 'museum', 'belajar', 'sains', 'pelajar', 'sekolah', 'ilmu', 'pengetahuan', 'vulkanologi', 'sandi', 'biologi'] },
    { kategori: 'Keluarga', words: ['keluarga', 'anak', 'bocil', 'kebun binatang', 'zoo', 'satwa', 'wahana', 'bianglala', 'waterpark', 'outbound', 'family'] },
    { kategori: 'Kuliner', words: ['kuliner', 'makan', 'jajan', 'kopi', 'lapar', 'sarapan', 'jajanan', 'resto', 'warung', 'gudeg', 'jamur', 'pasar'] }
  ];

  const DEST_ALIASES = [
    { id: 1, keys: ['keraton', 'kraton', 'ngayogyakarta'] },
    { id: 2, keys: ['taman sari', 'tamansari', 'sumur gumuling'] },
    { id: 3, keys: ['sonobudoyo'] },
    { id: 4, keys: ['taman pintar'] },
    { id: 5, keys: ['museum sandi', 'sandi'] },
    { id: 6, keys: ['biologi', 'museum biologi'] },
    { id: 7, keys: ['gembira loka', 'gembiraloka', 'kebun binatang'] },
    { id: 8, keys: ['malioboro', 'teras malioboro'] },
    { id: 9, keys: ['pasar ngasem', 'ngasem'] },
    { id: 10, keys: ['dipowinatan'] },
    { id: 11, keys: ['kauman'] },
    { id: 12, keys: ['tebing breksi', 'breksi'] },
    { id: 13, keys: ['bukit klangon', 'klangon'] },
    { id: 14, keys: ['ledok sambi', 'sambi'] },
    { id: 15, keys: ['blue lagoon', 'lagoon'] },
    { id: 16, keys: ['prambanan', 'candi prambanan'] },
    { id: 17, keys: ['candi ijo', 'ijo'] },
    { id: 18, keys: ['gunungapi merapi', 'museum merapi', 'museum gunungapi'] },
    { id: 19, keys: ['sindu kusuma', 'ske', 'bianglala'] },
    { id: 20, keys: ['bhumi merapi', 'langlang buana'] },
    { id: 21, keys: ['exotarium', 'mini zoo'] },
    { id: 22, keys: ['jejamuran', 'wisata jamur'] },
    { id: 23, keys: ['kopi klotok', 'klotok'] },
    { id: 24, keys: ['pentingsari'] },
    { id: 25, keys: ['brayut'] }
  ];

  // ---------- NLU Parser Bahasa Indonesia ----------
  function parseQuery(rawText) {
    const text = rawText.toLowerCase().trim();

    // 1. Deteksi kategori / minat
    let minat = 'Semua';
    for (const group of CATEGORY_KEYWORDS) {
      if (group.words.some((w) => text.includes(w))) {
        minat = group.kategori;
        break;
      }
    }

    // 2. Deteksi anggaran
    let anggaran = null;
    if (/\b(gratis|free|0\s*rp|tanpa biaya|nol rupiah)\b/.test(text)) {
      anggaran = 0;
    } else {
      const rbMatch = text.match(/(\d+(?:[.,]\d+)?)\s*(rb|ribu|k)\b/);
      const rpMatch = text.match(/(?:rp\.?\s*|budget\s+|anggaran\s+|biaya\s+|uang\s+)(\d{1,3}(?:[.,]\d{3})+|\d{4,6})/);
      const plainNum = text.match(/\b(\d{4,6})\b/);
      if (rbMatch) {
        anggaran = Math.round(parseFloat(rbMatch[1].replace(',', '.')) * 1000);
      } else if (rpMatch) {
        anggaran = parseInt(rpMatch[1].replace(/[.,]/g, ''), 10);
      } else if (plainNum) {
        anggaran = parseInt(plainNum[1], 10);
      } else if (/\b(murah|hemat|terjangkau|low budget|irit)\b/.test(text)) {
        anggaran = 25000;
      }
    }

    // 3. Deteksi durasi
    let durasiJam = null;
    const jamMatch = text.match(/(\d+(?:[.,]\d+)?)\s*jam\b/);
    const menitMatch = text.match(/(\d+)\s*(?:menit|mnt)\b/);
    if (jamMatch) {
      durasiJam = parseFloat(jamMatch[1].replace(',', '.'));
    } else if (menitMatch) {
      durasiJam = Math.max(0.5, Math.round((parseInt(menitMatch[1], 10) / 60) * 2) / 2);
    } else if (/\b(setengah hari|seharian|full day)\b/.test(text)) {
      durasiJam = 4;
    } else if (/\b(singkat|sebentar|cepat|kilat)\b/.test(text)) {
      durasiJam = 1;
    }

    // 4. Deteksi wilayah / kecamatan
    let wilayah = null;
    if (/\b(sleman|pakem|kaliurang|cangkringan|prambanan|mlati|ngemplak)\b/.test(text)) {
      wilayah = 'Sleman';
    } else if (/\b(kota yogyakarta|kota jogja|dalam kota|pusat kota|kraton|gondomanan|mergangsan|kotagede|kotabaru|gedongtengen)\b/.test(text)) {
      wilayah = 'Kota Yogyakarta';
    }

    // 5. Deteksi preferensi hidden gem / sepi
    const wantsHiddenGem = /\b(hidden gem|hiddengem|alternatif|sepi|tenang|tidak ramai|gak rame|nggak rame|anti macet|non mainstream|jarang diketahui)\b/.test(text);
    const wantsPopular = /\b(populer|terkenal|ikonik|wajib|hits|mainstream)\b/.test(text) && !wantsHiddenGem;

    // 6. Deteksi destinasi spesifik yang disebut
    let mentionedDest = null;
    for (const item of DEST_ALIASES) {
      if (item.keys.some((k) => text.includes(k))) {
        mentionedDest = destinations.find((d) => d.id === item.id) || null;
        if (mentionedDest) break;
      }
    }

    const isItinerary = /\b(itinerary|rute|jadwal|rencana|jalan-jalan|trip|keliling)\b/.test(text);
    const isAlternativeRequest = /\b(alternatif|selain|pengganti|mirip|ganti)\b/.test(text);
    const isGreeting = /^(halo|hai|hi|hello|p|permisi|pagi|siang|sore|malam|assalamualaikum)\b/.test(text) && text.length < 32;
    const isHelp = /\b(bisa apa|cara pakai|bantuan|help|kamu siapa|fitur)\b/.test(text);

    return {
      text,
      minat,
      anggaran,
      durasiJam,
      wilayah,
      wantsHiddenGem,
      wantsPopular,
      mentionedDest,
      isItinerary,
      isAlternativeRequest,
      isGreeting,
      isHelp
    };
  }

  function renderMiniCards(items) {
    return `
      <div class="ai-mini-list">
        ${items
          .map((item) => {
            const d = item.destinasi || item;
            const scoreBadge =
              typeof item.skorPersen === 'number'
                ? `<span class="ai-mini-score">${item.skorPersen}% cocok</span>`
                : `<span class="ai-mini-score">${d.status_popularitas === 'alternatif' ? '✨ Hidden Gem' : '🔥 Populer'}</span>`;
            const reason = item.alasan && item.alasan.length ? item.alasan.slice(0, 2).join(' • ') : d.deskripsi;

            return `
              <a href="detail.html?id=${d.id}" class="ai-mini-card">
                <div class="ai-mini-head">
                  <span class="ai-mini-title">${h(d.nama)}</span>
                  ${scoreBadge}
                </div>
                <div class="ai-mini-meta">
                  📍 ${h(d.kecamatan)}, ${h(d.kabupaten_kota)} • 💰 ${AppUtils.formatEstimasi(d.estimasi_biaya)} • ⏱️ ${AppUtils.formatDurasi(d.durasi_menit)}
                </div>
                <div class="ai-mini-reason">${h(reason)}</div>
              </a>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function generateAIReply(userText) {
    const q = parseQuery(userText);

    // 1. Sapaan / Bantuan
    if (q.isGreeting || q.isHelp) {
      return `
        Halo! Saya <strong>JogjaAI</strong>, asisten wisata pintar untuk <strong>Kota Yogyakarta &amp; Sleman</strong>.
        <br /><br />
        Kamu bisa tanya langsung pakai bahasa santai, misalnya:
        <ul style="margin: 6px 0 0 18px; font-size: 0.83rem;">
          <li><em>"Cari wisata alam sepi di Sleman budget 35rb 2 jam"</em></li>
          <li><em>"Tiket masuk dan jam buka Candi Ijo berapa?"</em></li>
          <li><em>"Alternatif wisata selain Malioboro"</em></li>
          <li><em>"Buatkan itinerary 4 jam budget 70rb"</em></li>
        </ul>
      `;
    }

    // 2. Permintaan Alternatif selain destinasi populer tertentu
    if (q.isAlternativeRequest && q.mentionedDest) {
      const target = q.mentionedDest;
      const alts = destinations
        .filter((d) => d.id !== target.id && d.status_popularitas === 'alternatif')
        .sort((a, b) => {
          const aSame = a.kategori === target.kategori ? 2 : 0;
          const bSame = b.kategori === target.kategori ? 2 : 0;
          const aWil = a.kabupaten_kota === target.kabupaten_kota ? 1 : 0;
          const bWil = b.kabupaten_kota === target.kabupaten_kota ? 1 : 0;
          return bSame + bWil - (aSame + aWil) || a.estimasi_biaya - b.estimasi_biaya;
        })
        .slice(0, 3);

      return `
        Supaya terhindar dari keramaian di <strong>${h(target.nama)}</strong>, ini 3 <strong>Alternatif Hidden Gem</strong> yang lebih tenang dengan nuansa serupa (${h(target.kategori)}):
        ${renderMiniCards(alts)}
      `;
    }

    // 3. Tanya detail destinasi spesifik
    if (q.mentionedDest && !q.isItinerary) {
      const d = q.mentionedDest;
      const statusTxt = d.status_popularitas === 'alternatif' ? '✨ Alternatif Hidden Gem (lebih tenang)' : '🔥 Destinasi Populer';
      return `
        Ini informasi lengkap <strong>${h(d.nama)}</strong>:
        <div class="ai-parsed-tags">
          <span class="ai-tag">${h(d.kategori)}</span>
          <span class="ai-tag">${statusTxt}</span>
        </div>
        <div style="font-size: 0.83rem; display: flex; flex-direction: column; gap: 4px; margin-top: 6px;">
          <div>📍 <strong>Lokasi:</strong> ${h(d.alamat)}</div>
          <div>🎟️ <strong>Tiket Masuk:</strong> ${AppUtils.formatRupiah(d.harga_tiket)} (estimasi total <strong>${AppUtils.formatEstimasi(d.estimasi_biaya)}</strong>)</div>
          <div>🕒 <strong>Jam Buka:</strong> ${h(d.jam_buka)} • ⏱️ <strong>Durasi ideal:</strong> ${AppUtils.formatDurasi(d.durasi_menit)}</div>
          <div>🛎️ <strong>Fasilitas:</strong> ${h(d.fasilitas)}</div>
        </div>
        <a href="detail.html?id=${d.id}" class="ai-action-link">Buka Detail &amp; Peta Lokasi →</a>
      `;
    }

    // 4. Susun Itinerary Singkat
    if (q.isItinerary) {
      const totalBudget = q.anggaran !== null ? q.anggaran : 80000;
      const totalHours = q.durasiJam !== null ? Math.max(2, q.durasiJam) : 4;
      const maxMinutes = totalHours * 60;

      let pool = destinations.slice();
      if (q.wilayah) pool = pool.filter((d) => d.kabupaten_kota === q.wilayah);

      // Urutkan: utamakan sesuai minat & alternatif, lalu hemat
      pool.sort((a, b) => {
        const aCat = q.minat !== 'Semua' && a.kategori === q.minat ? 2 : 0;
        const bCat = q.minat !== 'Semua' && b.kategori === q.minat ? 2 : 0;
        const aAlt = a.status_popularitas === 'alternatif' ? 1 : 0;
        const bAlt = b.status_popularitas === 'alternatif' ? 1 : 0;
        return bCat + bAlt - (aCat + aAlt) || a.estimasi_biaya - b.estimasi_biaya;
      });

      const chosen = [];
      let usedCost = 0;
      let usedMin = 0;

      for (const d of pool) {
        if (chosen.length >= 3) break;
        const travel = chosen.length === 0 ? 0 : 25;
        if (usedCost + d.estimasi_biaya <= totalBudget && usedMin + travel + d.durasi_menit <= maxMinutes) {
          chosen.push(d);
          usedCost += d.estimasi_biaya;
          usedMin += travel + d.durasi_menit;
        }
      }

      if (chosen.length === 0) {
        return `
          Anggaran <strong>${AppUtils.formatEstimasi(totalBudget)}</strong> atau waktu <strong>${totalHours} jam</strong> agak terlalu ketat untuk rute beberapa tempat.
          Coba naikkan anggaran jadi minimal <strong>Rp40.000</strong> atau waktu <strong>3 jam</strong> ya!
        `;
      }

      return `
        Berikut usulan <strong>Itinerary ${chosen.length} Destinasi</strong>${q.wilayah ? ` di <strong>${h(q.wilayah)}</strong>` : ''} sesuai kebutuhanmu:
        <div class="ai-parsed-tags">
          <span class="ai-tag">💰 Total ${AppUtils.formatEstimasi(usedCost)} / ${AppUtils.formatEstimasi(totalBudget)}</span>
          <span class="ai-tag">⏱️ ±${AppUtils.formatDurasi(usedMin)} (termasuk perjalanan)</span>
        </div>
        ${renderMiniCards(chosen)}
        <a href="rekomendasi.html" class="ai-action-link">Atur Skor Lengkap di Halaman Rekomendasi →</a>
      `;
    }

    // 5. Rekomendasi Personalisasi via RecommendationEngine (scoring.js)
    const preferensi = {
      minat: q.minat,
      anggaran: q.anggaran !== null ? q.anggaran : 40000,
      lama_kunjungan_jam: q.durasiJam !== null ? q.durasiJam : 2,
      prioritas_alternatif: !q.wantsPopular
    };

    let pool = destinations.slice();
    if (q.wilayah) {
      pool = pool.filter((d) => d.kabupaten_kota === q.wilayah);
    }
    if (q.wantsHiddenGem) {
      const onlyAlt = pool.filter((d) => d.status_popularitas === 'alternatif');
      if (onlyAlt.length >= 3) pool = onlyAlt;
    }

    const top3 = RecommendationEngine.getRekomendasi(pool, preferensi, 3);

    const tags = [
      `Minat: ${preferensi.minat}`,
      `Budget: ≤ ${AppUtils.formatEstimasi(preferensi.anggaran)}`,
      `Waktu: ${preferensi.lama_kunjungan_jam} jam`
    ];
    if (q.wilayah) tags.push(`Wilayah: ${q.wilayah}`);
    if (preferensi.prioritas_alternatif) tags.push('✨ Prioritas Hidden Gem');

    const recoParams = new URLSearchParams({
      minat: preferensi.minat,
      anggaran: String(preferensi.anggaran),
      durasi: String(preferensi.lama_kunjungan_jam)
    });

    return `
      Saya sudah analisis preferensimu dan menghitung <strong>Skor Kecocokan</strong> dari 25 destinasi Jogja &amp; Sleman:
      <div class="ai-parsed-tags">
        ${tags.map((t) => `<span class="ai-tag">${h(t)}</span>`).join('')}
      </div>
      ${renderMiniCards(top3)}
      <a href="rekomendasi.html?${recoParams.toString()}" class="ai-action-link">Lihat Rincian Skor Lengkap →</a>
    `;
  }

  // ---------- Render Floating Widget ----------
  function createAiLogoSvg(gradId, size = 22) {
    return `
      <svg class="ai-logo-svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="${gradId}" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#fff9eb" />
            <stop offset="52%" stop-color="#ffd98a" />
            <stop offset="100%" stop-color="#f2a649" />
          </linearGradient>
        </defs>
        <path class="ai-star-main" d="M12 2.2C12.45 7.85 16.15 11.55 21.8 12C16.15 12.45 12.45 16.15 12 21.8C11.55 16.15 7.85 12.45 2.2 12C7.85 11.55 11.55 7.85 12 2.2Z" fill="url(#${gradId})" />
        <circle cx="12" cy="12" r="2.2" fill="#462611" />
        <circle cx="12" cy="12" r="1.05" fill="#fff7e2" />
        <path class="ai-star-mini" d="M18.6 3.1L19.25 4.95L21.1 5.6L19.25 6.25L18.6 8.1L17.95 6.25L16.1 5.6L17.95 4.95L18.6 3.1Z" fill="#fff4d2" />
        <circle cx="5.4" cy="18.3" r="1.15" fill="#ffe19e" opacity="0.9" />
      </svg>
    `;
  }

  const widgetRoot = document.createElement('div');
  widgetRoot.innerHTML = `
    <div class="ai-backdrop" id="aiBackdrop"></div>

    <button type="button" class="ai-fab" id="aiFab" aria-label="Buka asisten wisata JogjaAI" aria-expanded="false">
      <span class="ai-fab-emblem" aria-hidden="true">
        ${createAiLogoSvg('jjAiFabGrad', 21)}
        <span class="ai-fab-dot"></span>
      </span>
      <span class="ai-fab-copy">
        <span class="ai-fab-label">JogjaAI</span>
        <span class="ai-fab-sub">Asisten Wisata</span>
      </span>
    </button>

    <section class="ai-panel" id="aiPanel" role="dialog" aria-label="Asisten Wisata JogjaAI" aria-hidden="true">
      <header class="ai-header">
        <div class="ai-header-info">
          <div class="ai-avatar" aria-hidden="true">
            ${createAiLogoSvg('jjAiHdrGrad', 24)}
            <span class="ai-avatar-online"></span>
          </div>
          <div>
            <div class="ai-title">JogjaAI <span class="ai-badge-pill">AI</span></div>
            <div class="ai-subtitle">Asisten Wisata Pintar • Jogja &amp; Sleman</div>
          </div>
        </div>
        <div class="ai-header-actions">
          <button type="button" class="ai-icon-btn" id="aiResetBtn" title="Mulai chat baru" aria-label="Reset percakapan">↻</button>
          <button type="button" class="ai-icon-btn" id="aiCloseBtn" title="Tutup" aria-label="Tutup JogjaAI">✕</button>
        </div>
      </header>

      <div class="ai-messages" id="aiMessages"></div>

      <div class="ai-prompts" id="aiPrompts" aria-label="Pertanyaan cepat">
        ${QUICK_PROMPTS.map(
          (p) => `<button type="button" class="ai-prompt-chip" data-prompt="${h(p.text)}">${h(p.label)}</button>`
        ).join('')}
      </div>

      <form class="ai-form" id="aiForm">
        <input
          type="text"
          id="aiInput"
          class="ai-input"
          placeholder="Tanya wisata, budget, atau hidden gem..."
          autocomplete="off"
          maxlength="200"
        />
        <button type="submit" class="ai-send" aria-label="Kirim pesan">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13"/><path d="m22 2-7 20-4-9-9-4 20-7Z"/></svg>
        </button>
      </form>
    </section>
  `;
  document.body.appendChild(widgetRoot);

  const fab = document.getElementById('aiFab');
  const backdrop = document.getElementById('aiBackdrop');
  const panel = document.getElementById('aiPanel');
  const closeBtn = document.getElementById('aiCloseBtn');
  const resetBtn = document.getElementById('aiResetBtn');
  const messagesBox = document.getElementById('aiMessages');
  const form = document.getElementById('aiForm');
  const input = document.getElementById('aiInput');

  function appendMessage(role, htmlContent) {
    const div = document.createElement('div');
    div.className = `ai-msg ${role}`;
    div.innerHTML = htmlContent;
    messagesBox.appendChild(div);
    messagesBox.scrollTop = messagesBox.scrollHeight;
    return div;
  }

  function showWelcome() {
    messagesBox.innerHTML = '';
    appendMessage(
      'bot',
      `Halo! 👋 Saya <strong>JogjaAI</strong>. Bingung mau liburan ke mana di Jogja atau Sleman?<br /><br />Tulis saja minat, budget, dan waktumu — atau klik salah satu pertanyaan cepat di bawah!`
    );
  }

  function setPanelOpen(open) {
    panel.classList.toggle('open', open);
    backdrop.classList.toggle('open', open);
    fab.setAttribute('aria-expanded', String(open));
    panel.setAttribute('aria-hidden', String(!open));
    if (open) {
      setTimeout(() => input.focus(), 180);
    }
  }

  function handleUserMessage(text) {
    const clean = text.trim();
    if (!clean) return;

    appendMessage('user', h(clean));
    input.value = '';

    const typingEl = appendMessage('bot', '<div class="ai-typing"><span></span><span></span><span></span></div>');

    setTimeout(() => {
      typingEl.remove();
      const replyHtml = generateAIReply(clean);
      appendMessage('bot', replyHtml);
    }, 360);
  }

  fab.addEventListener('click', () => setPanelOpen(!panel.classList.contains('open')));
  closeBtn.addEventListener('click', () => setPanelOpen(false));
  backdrop.addEventListener('click', () => setPanelOpen(false));
  resetBtn.addEventListener('click', showWelcome);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel.classList.contains('open')) {
      setPanelOpen(false);
    }
  });

  document.querySelectorAll('.ai-prompt-chip').forEach((chip) => {
    chip.addEventListener('click', () => handleUserMessage(chip.dataset.prompt));
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    handleUserMessage(input.value);
  });

  showWelcome();
})();
