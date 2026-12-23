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

  const QUICK_PROMPTS_ID = [
    { label: 'Alam sepi 35rb', text: 'Cari wisata alam yang sepi di Sleman budget 35rb untuk 2 jam' },
    { label: 'Tempat tersembunyi', text: 'Rekomendasikan tempat tersembunyi dan kampung wisata yang tenang' },
    { label: 'Kuliner hemat', text: 'Cari tempat kuliner khas Jogja atau Sleman yang hemat' },
    { label: 'Itinerary 4 jam', text: 'Buatkan itinerary wisata 4 jam dengan budget 70rb' },
    { label: 'Alternatif Malioboro', text: 'Ada alternatif wisata selain Malioboro yang tidak terlalu ramai?' }
  ];

  const QUICK_PROMPTS_EN = [
    { label: 'Quiet nature 35k', text: 'Find quiet nature spots in Sleman under 35k for 2 hours' },
    { label: 'Hidden spots', text: 'Recommend hidden spots and calm tourism villages' },
    { label: 'Budget food', text: 'Find affordable local culinary spots in Jogja or Sleman' },
    { label: '4-hr itinerary', text: 'Plan a 4 hour itinerary with a 70k budget' },
    { label: 'Instead of Malioboro', text: 'Any quieter alternatives besides Malioboro?' }
  ];

  function getQuickPrompts() {
    return AppUtils.isEn() ? QUICK_PROMPTS_EN : QUICK_PROMPTS_ID;
  }

  const CATEGORY_KEYWORDS = [
    { kategori: 'Kampung Wisata', words: ['kampung', 'desa wisata', 'desa', 'batik', 'gamelan', 'sawah', 'warga lokal', 'tradisional', 'village', 'rural'] },
    { kategori: 'Alam', words: ['alam', 'gunung', 'merapi', 'sungai', 'air', 'piknik', 'sunset', 'pemandangan', 'sejuk', 'adem', 'berenang', 'bukit', 'tebing', 'outdoor', 'nature', 'hill', 'mountain', 'river', 'cliff', 'spring'] },
    { kategori: 'Budaya & Sejarah', words: ['budaya', 'sejarah', 'candi', 'keraton', 'heritage', 'kerajaan', 'wayang', 'pusaka', 'situs', 'klasik', 'culture', 'history', 'temple', 'palace'] },
    { kategori: 'Edukasi', words: ['edukasi', 'museum', 'belajar', 'sains', 'pelajar', 'sekolah', 'ilmu', 'pengetahuan', 'vulkanologi', 'sandi', 'biologi', 'education', 'science', 'learn'] },
    { kategori: 'Keluarga', words: ['keluarga', 'anak', 'bocil', 'kebun binatang', 'zoo', 'satwa', 'wahana', 'bianglala', 'waterpark', 'outbound', 'family', 'kids', 'children'] },
    { kategori: 'Kuliner', words: ['kuliner', 'makan', 'jajan', 'kopi', 'lapar', 'sarapan', 'jajanan', 'resto', 'warung', 'gudeg', 'jamur', 'pasar', 'food', 'culinary', 'eat', 'coffee', 'snack', 'market'] }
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
      } else if (/\b(murah|hemat|terjangkau|low budget|irit|cheap|affordable)\b/.test(text)) {
        anggaran = 25000;
      }
    }

    // 3. Deteksi durasi
    let durasiJam = null;
    const jamMatch = text.match(/(\d+(?:[.,]\d+)?)\s*(?:jam|hr|hrs|hour|hours)\b/);
    const menitMatch = text.match(/(\d+)\s*(?:menit|mnt|min|mins|minutes)\b/);
    if (jamMatch) {
      durasiJam = parseFloat(jamMatch[1].replace(',', '.'));
    } else if (menitMatch) {
      durasiJam = Math.max(0.5, Math.round((parseInt(menitMatch[1], 10) / 60) * 2) / 2);
    } else if (/\b(setengah hari|seharian|full day|half day)\b/.test(text)) {
      durasiJam = 4;
    } else if (/\b(singkat|sebentar|cepat|kilat|short|quick)\b/.test(text)) {
      durasiJam = 1;
    }

    // 4. Deteksi wilayah / kecamatan
    let wilayah = null;
    if (/\b(sleman|pakem|kaliurang|cangkringan|prambanan|mlati|ngemplak)\b/.test(text)) {
      wilayah = 'Sleman';
    } else if (/\b(kota yogyakarta|kota jogja|yogyakarta city|city center|dalam kota|pusat kota|kraton|gondomanan|mergangsan|kotagede|kotabaru|gedongtengen)\b/.test(text)) {
      wilayah = 'Kota Yogyakarta';
    }

    // 5. Deteksi preferensi tempat tersembunyi / sepi
    const wantsHiddenGem = /\b(hidden gem|hiddengem|hidden|tempat tersembunyi|tersembunyi|alternatif|sepi|tenang|quiet|calm|peaceful|less crowded|tidak ramai|gak rame|nggak rame|anti macet|non mainstream|jarang diketahui)\b/.test(text);
    const wantsPopular = /\b(populer|popular|famous|iconic|terkenal|ikonik|wajib|hits|mainstream)\b/.test(text) && !wantsHiddenGem;

    // 6. Deteksi destinasi spesifik yang disebut
    let mentionedDest = null;
    for (const item of DEST_ALIASES) {
      if (item.keys.some((k) => text.includes(k))) {
        mentionedDest = destinations.find((d) => d.id === item.id) || null;
        if (mentionedDest) break;
      }
    }

    const isItinerary = /\b(itinerary|rute|jadwal|rencana|jalan-jalan|trip|keliling|plan|route|schedule)\b/.test(text);
    const isAlternativeRequest = /\b(alternatif|alternative|alternatives|instead|besides|selain|pengganti|mirip|ganti)\b/.test(text);
    const isGreeting = /^(halo|hai|hi|hello|hey|p|permisi|pagi|siang|sore|malam|assalamualaikum)\b/.test(text) && text.length < 32;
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
                ? `<span class="ai-mini-score">${item.skorPersen}% ${AppUtils.t('cocok', 'match')}</span>`
                : `<span class="ai-mini-score">${AppUtils.tStatus(d.status_popularitas)}</span>`;
            const reason = item.alasan && item.alasan.length ? item.alasan.slice(0, 2).join(' • ') : AppUtils.tDesc(d);

            return `
              <a href="detail.html?id=${d.id}" class="ai-mini-card">
                <div class="ai-mini-head">
                  <span class="ai-mini-title">${h(d.nama)}</span>
                  ${scoreBadge}
                </div>
                <div class="ai-mini-meta">
                  📍 ${h(d.kecamatan)}, ${h(AppUtils.tRegion(d.kabupaten_kota))} • 💰 ${AppUtils.formatEstimasi(d.estimasi_biaya)} • ⏱️ ${AppUtils.formatDurasi(d.durasi_menit)}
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
    const en = AppUtils.isEn();

    // 1. Sapaan / Bantuan
    if (q.isGreeting || q.isHelp) {
      if (en) {
        return `
          Hello! I'm <strong>JogjaAI</strong>, your smart travel guide for <strong>Yogyakarta City &amp; Sleman</strong>.
          <br /><br />
          Ask me naturally, for example:
          <ul style="margin: 6px 0 0 18px; font-size: 0.83rem;">
            <li><em>"Find quiet nature spots in Sleman under 35k for 2 hours"</em></li>
            <li><em>"Ticket price and hours for Candi Ijo?"</em></li>
            <li><em>"Quieter alternatives besides Malioboro"</em></li>
            <li><em>"Plan a 4-hour itinerary with a 70k budget"</em></li>
          </ul>
        `;
      }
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

      return en
        ? `To avoid crowds at <strong>${h(target.nama)}</strong>, here are 3 quieter <strong>Hidden Spots</strong> with a similar vibe (${h(AppUtils.tCategory(target.kategori))}): ${renderMiniCards(alts)}`
        : `Supaya terhindar dari keramaian di <strong>${h(target.nama)}</strong>, ini 3 <strong>Tempat Tersembunyi</strong> yang lebih tenang dengan nuansa serupa (${h(target.kategori)}): ${renderMiniCards(alts)}`;
    }

    // 3. Tanya detail destinasi spesifik
    if (q.mentionedDest && !q.isItinerary) {
      const d = q.mentionedDest;
      const statusTxt = d.status_popularitas === 'alternatif'
        ? AppUtils.t('Tempat Tersembunyi (lebih tenang)', 'Hidden Spot (quieter)')
        : AppUtils.t('Destinasi Populer', 'Popular Spot');
      return `
        ${AppUtils.t('Ini informasi lengkap', 'Here are the details for')} <strong>${h(d.nama)}</strong>:
        <div class="ai-parsed-tags">
          <span class="ai-tag">${h(AppUtils.tCategory(d.kategori))}</span>
          <span class="ai-tag">${statusTxt}</span>
        </div>
        <div style="font-size: 0.83rem; display: flex; flex-direction: column; gap: 4px; margin-top: 6px;">
          <div>📍 <strong>${AppUtils.t('Lokasi:', 'Address:')}</strong> ${h(d.alamat)}</div>
          <div>🎟️ <strong>${AppUtils.t('Tiket Masuk:', 'Ticket:')}</strong> ${AppUtils.formatRupiah(d.harga_tiket)} (${AppUtils.t('estimasi total', 'est. total')} <strong>${AppUtils.formatEstimasi(d.estimasi_biaya)}</strong>)</div>
          <div>🕒 <strong>${AppUtils.t('Jam Buka:', 'Hours:')}</strong> ${h(AppUtils.tHours(d.jam_buka))} • ⏱️ <strong>${AppUtils.t('Durasi ideal:', 'Ideal stay:')}</strong> ${AppUtils.formatDurasi(d.durasi_menit)}</div>
          <div>🛎️ <strong>${AppUtils.t('Fasilitas:', 'Facilities:')}</strong> ${h(d.fasilitas)}</div>
        </div>
        <a href="detail.html?id=${d.id}" class="ai-action-link">${AppUtils.t('Buka Detail & Peta Lokasi →', 'Open Details & Map →')}</a>
      `;
    }

    // 4. Susun Itinerary Singkat
    if (q.isItinerary) {
      const totalBudget = q.anggaran !== null ? q.anggaran : 80000;
      const totalHours = q.durasiJam !== null ? Math.max(2, q.durasiJam) : 4;
      const maxMinutes = totalHours * 60;

      let pool = destinations.slice();
      if (q.wilayah) pool = pool.filter((d) => d.kabupaten_kota === q.wilayah);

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
        return en
          ? `A budget of <strong>${AppUtils.formatEstimasi(totalBudget)}</strong> or <strong>${totalHours} hrs</strong> is a bit tight for a multi-stop route. Try raising your budget to at least <strong>Rp40.000</strong> or <strong>3 hrs</strong>!`
          : `Anggaran <strong>${AppUtils.formatEstimasi(totalBudget)}</strong> atau waktu <strong>${totalHours} jam</strong> agak terlalu ketat untuk rute beberapa tempat. Coba naikkan anggaran jadi minimal <strong>Rp40.000</strong> atau waktu <strong>3 jam</strong> ya!`;
      }

      return `
        ${en ? `Here's a suggested <strong>${chosen.length}-Stop Itinerary</strong>` : `Berikut usulan <strong>Itinerary ${chosen.length} Destinasi</strong>`}${q.wilayah ? ` ${en ? 'in' : 'di'} <strong>${h(AppUtils.tRegion(q.wilayah))}</strong>` : ''}:
        <div class="ai-parsed-tags">
          <span class="ai-tag">💰 Total ${AppUtils.formatEstimasi(usedCost)} / ${AppUtils.formatEstimasi(totalBudget)}</span>
          <span class="ai-tag">⏱️ ±${AppUtils.formatDurasi(usedMin)} (${en ? 'incl. travel' : 'termasuk perjalanan'})</span>
        </div>
        ${renderMiniCards(chosen)}
        <a href="rekomendasi.html" class="ai-action-link">${en ? 'Adjust Full Match Scores →' : 'Atur Skor Lengkap di Halaman Rekomendasi →'}</a>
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
      `${en ? 'Interest' : 'Minat'}: ${AppUtils.tCategory(preferensi.minat)}`,
      `Budget: ≤ ${AppUtils.formatEstimasi(preferensi.anggaran)}`,
      `${en ? 'Time' : 'Waktu'}: ${preferensi.lama_kunjungan_jam} ${en ? 'hrs' : 'jam'}`
    ];
    if (q.wilayah) tags.push(`${en ? 'Region' : 'Wilayah'}: ${AppUtils.tRegion(q.wilayah)}`);
    if (preferensi.prioritas_alternatif) tags.push(en ? 'Prioritize Hidden Spots' : 'Prioritas Tempat Tersembunyi');

    const recoParams = new URLSearchParams({
      minat: preferensi.minat,
      anggaran: String(preferensi.anggaran),
      durasi: String(preferensi.lama_kunjungan_jam)
    });

    return `
      ${en ? 'I analyzed your preferences and scored all 25 destinations across Yogyakarta &amp; Sleman:' : 'Saya sudah analisis preferensimu dan menghitung <strong>Skor Kecocokan</strong> dari 25 destinasi Jogja &amp; Sleman:'}
      <div class="ai-parsed-tags">
        ${tags.map((t) => `<span class="ai-tag">${h(t)}</span>`).join('')}
      </div>
      ${renderMiniCards(top3)}
      <a href="rekomendasi.html?${recoParams.toString()}" class="ai-action-link">${en ? 'View Full Score Breakdown →' : 'Lihat Rincian Skor Lengkap →'}</a>
    `;
  }

  // ---------- Render Floating Widget ----------
  function createAiLogoSvg(gradId, size = 20) {
    return `
      <svg class="ai-logo-svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="${gradId}" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#fff8e8" />
            <stop offset="100%" stop-color="#f3c57b" />
          </linearGradient>
        </defs>
        <path d="M5.5 4.5h13A2.5 2.5 0 0 1 21 7v8.2a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.1c-.45.33-1.05.01-1.05-.55V17.7A2.5 2.5 0 0 1 3 15.2V7a2.5 2.5 0 0 1 2.5-2.5Z" stroke="url(#${gradId})" stroke-width="1.9" stroke-linejoin="round" fill="rgba(255, 244, 218, 0.1)" />
        <path class="ai-star-mini" d="M12 7.8c.26 1.75 1.35 2.84 3.1 3.1-1.75.26-2.84 1.35-3.1 3.1-.26-1.75-1.35-2.84-3.1-3.1 1.75-.26 2.84-1.35 3.1-3.1Z" fill="url(#${gradId})" />
      </svg>
    `;
  }

  const widgetRoot = document.createElement('div');
  widgetRoot.innerHTML = `
    <div class="ai-backdrop" id="aiBackdrop"></div>

    <button type="button" class="ai-fab" id="aiFab" aria-label="Buka panduan wisata Jogja" aria-expanded="false">
      <span class="ai-fab-emblem" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>
      </span>
      <span class="ai-fab-copy">
        <span class="ai-fab-label" id="aiFabLabel">${AppUtils.t('Panduan', 'Guide')}</span>
        <span class="ai-fab-sub" id="aiFabSub">${AppUtils.t('Tanya Wisata', 'Ask Travel')}</span>
      </span>
    </button>

    <section class="ai-panel" id="aiPanel" role="dialog" aria-label="Panduan Wisata Jogja" aria-hidden="true">
      <header class="ai-header">
        <div class="ai-header-info">
          <div class="ai-avatar" aria-hidden="true">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>
          </div>
          <div>
            <div class="ai-title">Panduan Jogja</div>
            <div class="ai-subtitle" id="aiSubtitle">${AppUtils.t('Rekomendasi & Rute · Jogja & Sleman', 'Picks & Routes · Jogja & Sleman')}</div>
          </div>
        </div>
        <div class="ai-header-actions">
          <button type="button" class="ai-icon-btn" id="aiResetBtn" title="Reset" aria-label="Reset">↻</button>
          <button type="button" class="ai-icon-btn" id="aiCloseBtn" title="Close" aria-label="Close JogjaAI">✕</button>
        </div>
      </header>

      <div class="ai-messages" id="aiMessages"></div>

      <div class="ai-prompts" id="aiPrompts" aria-label="Quick prompts">
        ${getQuickPrompts().map(
          (p) => `<button type="button" class="ai-prompt-chip" data-prompt="${h(p.text)}">${h(p.label)}</button>`
        ).join('')}
      </div>

      <form class="ai-form" id="aiForm">
        <input
          type="text"
          id="aiInput"
          class="ai-input"
          placeholder="${AppUtils.t('Tanya wisata, budget, atau tempat sepi...', 'Ask about places, budget, or hidden spots...')}"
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

  function syncAiLanguage() {
    const lbl = document.getElementById('aiFabLabel');
    const sub = document.getElementById('aiFabSub');
    const hdrSub = document.getElementById('aiSubtitle');
    const promptsEl = document.getElementById('aiPrompts');
    if (lbl) lbl.textContent = AppUtils.t('Panduan', 'Guide');
    if (sub) sub.textContent = AppUtils.t('Tanya Wisata', 'Ask Travel');
    if (hdrSub) hdrSub.textContent = AppUtils.t('Rekomendasi & Rute · Jogja & Sleman', 'Picks & Routes · Jogja & Sleman');
    if (input) input.placeholder = AppUtils.t('Tanya wisata, budget, atau tempat sepi...', 'Ask about places, budget, or hidden spots...');
    if (promptsEl) {
      promptsEl.innerHTML = getQuickPrompts()
        .map((p) => `<button type="button" class="ai-prompt-chip" data-prompt="${h(p.text)}">${h(p.label)}</button>`)
        .join('');
    }
    showWelcome();
  }

  function showWelcome() {
    messagesBox.innerHTML = '';
    appendMessage(
      'bot',
      AppUtils.isEn()
        ? `Hello! Looking for places to visit in Yogyakarta or Sleman?<br /><br />Tell me your interest, budget, and available time — or tap one of the quick ideas below.`
        : `Halo! Lagi bingung mau jalan ke mana di Jogja atau Sleman?<br /><br />Tulis saja minat, budget, dan waktumu — atau pilih salah satu contoh di bawah.`
    );
  }

  window.addEventListener('jj:langchange', syncAiLanguage);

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

  const promptsBox = document.getElementById('aiPrompts');
  if (promptsBox) {
    promptsBox.addEventListener('click', (e) => {
      const chip = e.target.closest('.ai-prompt-chip');
      if (chip) handleUserMessage(chip.dataset.prompt);
    });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    handleUserMessage(input.value);
  });

  showWelcome();
})();
