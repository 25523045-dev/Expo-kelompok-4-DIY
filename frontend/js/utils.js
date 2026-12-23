/**
 * Shared UI & Data Utilities — JogjaJelajah (Kelompok 4)
 */

window.AppUtils = (() => {
  const DATA_SOURCES = [
    "../backend/api/destinations.php",
    "../data/destinations.json",
  ];
  const OVERRIDES_KEY = "jj_admin_dest_overrides_v1";

  function readOverrides() {
    try {
      const raw = localStorage.getItem(OVERRIDES_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === "object") {
        return {
          added: Array.isArray(parsed.added) ? parsed.added : [],
          updated: parsed.updated && typeof parsed.updated === "object" ? parsed.updated : {},
          deleted: Array.isArray(parsed.deleted) ? parsed.deleted.map(Number) : [],
        };
      }
    } catch (_e) {}
    return { added: [], updated: {}, deleted: [] };
  }

  function writeOverrides(ov) {
    try {
      localStorage.setItem(OVERRIDES_KEY, JSON.stringify(ov));
    } catch (_e) {}
  }

  function applyOverrides(baseDataset) {
    const ov = readOverrides();
    const deletedSet = new Set(ov.deleted);
    const baseList = Array.isArray(baseDataset?.destinasi) ? baseDataset.destinasi : [];
    const merged = baseList
      .filter((d) => !deletedSet.has(Number(d.id)))
      .map((d) => {
        const patch = ov.updated[String(d.id)];
        return patch ? { ...d, ...patch, id: Number(d.id) } : d;
      });
    const addedFiltered = ov.added.filter((d) => !deletedSet.has(Number(d.id)));
    return {
      ...baseDataset,
      destinasi: [...addedFiltered, ...merged],
    };
  }

  function saveCustomDestination(destData, existingList = []) {
    const ov = readOverrides();
    const clean = {
      id: Number(destData.id) || 0,
      kategori_id: Number(destData.kategori_id) || 1,
      kategori: String(destData.kategori || "Alam").trim(),
      nama: String(destData.nama || "").trim(),
      kabupaten_kota: String(destData.kabupaten_kota || "Kota Yogyakarta").trim(),
      kecamatan: String(destData.kecamatan || "").trim(),
      alamat: String(destData.alamat || "").trim(),
      harga_tiket: Math.max(0, Number(destData.harga_tiket) || 0),
      estimasi_biaya: Math.max(0, Number(destData.estimasi_biaya) || 0),
      durasi_menit: Math.max(15, Number(destData.durasi_menit) || 90),
      jam_buka: String(destData.jam_buka || "08:00 - 17:00").trim(),
      deskripsi: String(destData.deskripsi || "").trim(),
      fasilitas: String(destData.fasilitas || "Area parkir, toilet, mushola").trim(),
      foto: String(destData.foto || "").trim(),
      status_popularitas: destData.status_popularitas === "populer" ? "populer" : "alternatif",
    };

    if (clean.id > 0) {
      const addedIdx = ov.added.findIndex((d) => Number(d.id) === clean.id);
      if (addedIdx !== -1) {
        ov.added[addedIdx] = { ...ov.added[addedIdx], ...clean };
      } else {
        ov.updated[String(clean.id)] = { ...(ov.updated[String(clean.id)] || {}), ...clean };
      }
      ov.deleted = ov.deleted.filter((x) => x !== clean.id);
    } else {
      const maxExisting = existingList.reduce((m, d) => Math.max(m, Number(d.id) || 0), 25);
      const maxAdded = ov.added.reduce((m, d) => Math.max(m, Number(d.id) || 0), 25);
      clean.id = Math.max(maxExisting, maxAdded) + 1;
      ov.added.unshift(clean);
    }

    writeOverrides(ov);
    return clean;
  }

  function deleteCustomDestination(id) {
    const numId = Number(id);
    const ov = readOverrides();
    ov.added = ov.added.filter((d) => Number(d.id) !== numId);
    delete ov.updated[String(numId)];
    if (!ov.deleted.includes(numId)) ov.deleted.push(numId);
    writeOverrides(ov);
    return true;
  }

  function toggleDestinationStatus(dest) {
    const nextStatus = dest.status_popularitas === "alternatif" ? "populer" : "alternatif";
    return saveCustomDestination({ ...dest, status_popularitas: nextStatus });
  }

  function hasCustomDestinationChanges() {
    const ov = readOverrides();
    return ov.added.length > 0 || Object.keys(ov.updated).length > 0 || ov.deleted.length > 0;
  }

  function resetCustomDestinations() {
    try {
      localStorage.removeItem(OVERRIDES_KEY);
    } catch (_e) {}
  }

  async function loadDataset() {
    for (const url of DATA_SOURCES) {
      try {
        const response = await fetch(url, { cache: "no-store" });
        if (!response.ok) continue;
        const json = await response.json();
        if (json && Array.isArray(json.destinasi)) {
          return applyOverrides(json);
        }
      } catch (_err) {}
    }
    return applyOverrides(window.FALLBACK_DATASET);
  }

  const LANG_KEY = "jj_lang";

  const CATEGORY_EN = {
    Semua: "All",
    Alam: "Nature",
    "Budaya & Sejarah": "Culture & Heritage",
    Edukasi: "Education",
    Keluarga: "Family",
    Kuliner: "Culinary",
    "Kampung Wisata": "Tourism Village",
  };

  const REGION_EN = {
    "Kota Yogyakarta": "Yogyakarta City",
    Sleman: "Sleman Regency",
  };

  const EN_DEST_DESC = {
    1: "The official royal palace of the Yogyakarta Sultanate, home to historic heirlooms, Javanese architecture, and traditional cultural performances.",
    2: "The historic royal water castle and gardens of the Yogyakarta Palace, famed for its bathing pools, underground passages, and iconic Sumur Gumuling.",
    3: "A Javanese history and culture museum showcasing shadow puppets, keris daggers, batik, traditional masks, and evening wayang kulit performances.",
    4: "An interactive science and technology education park for students and families, featuring hands-on experiment zones and a planetarium.",
    5: "A unique museum dedicated to Indonesian cryptography and secret codes, displaying historic cipher machines from the independence era.",
    6: "A biological education museum housing hundreds of preserved flora and fauna specimens alongside animal skeletons from across the archipelago.",
    7: "Yogyakarta's largest zoological park with hundreds of animal species, a reptile zone, bird park, boat rides, and a sightseeing train.",
    8: "Yogyakarta's iconic shopping and street-food corridor lined with angkringan stalls, gudeg, bakpia pastries, and local souvenir markets.",
    9: "A traditional morning market near Taman Sari renowned for classic Javanese snacks like apem, jenang, carang gesing, and local soto.",
    10: "A lively urban cultural village offering hands-on batik workshops, gamelan lessons, traditional Javanese homes, and local home-cooked treats.",
    11: "A historic neighborhood west of the North Square featuring heritage alleys, the Great Mosque of Kauman, and traditional treats like kipo and sate kere.",
    12: "A former breccia limestone quarry transformed into a dramatic carved-cliff geo-park with sweeping sunset views over Yogyakarta.",
    13: "A natural hilltop viewpoint on the slopes of Mount Merapi offering one of the closest, unobstructed views of the volcano's summit.",
    14: "A lush green riverside valley with clear shallow streams, ideal for relaxed picnics, wading in the river, and dining by the water.",
    15: "A refreshing turquoise-blue natural spring pool surrounded by quiet village trees in Sleman, perfect for swimming and unwinding.",
    16: "Indonesia's largest Hindu temple compound and a UNESCO World Heritage Site featuring towering 9th-century stone architecture.",
    17: "A tranquil 9th-century temple perched on the highest hill in the Prambanan area, beloved for peaceful vibes and golden sunset panoramas.",
    18: "A volcanology museum in Kaliurang presenting scale models of Mount Merapi, eruption archives, and volcano-monitoring exhibits.",
    19: "A family amusement park in Sleman featuring the giant Cakra Manggilingan Ferris wheel, waterpark, and rides for all ages.",
    20: "An educational farm and hydroponic park paired with the themed Langlang Buana photo area, great for families and kids.",
    21: "An interactive mini zoo where visitors can feed friendly animals, try horseback riding, fish, and enjoy family outbound activities.",
    22: "A beloved Sleman culinary destination serving creative mushroom-based dishes including mushroom satay, rendang, and tongseng.",
    23: "A legendary rural eatery overlooking rice fields and Mount Merapi, famous for Javanese buffet dishes, hot fried bananas, and traditional klotok coffee.",
    24: "An award-winning sustainable tourism village on Merapi's slopes offering rice-field plowing, fishing, gamelan, and local coffee roasting.",
    25: "An agrarian tourism village preserving historic limasan and joglo houses, offering rice-planting experiences, batik making, and rural cuisine.",
  };

  function getLang() {
    try {
      return localStorage.getItem(LANG_KEY) === "en" ? "en" : "id";
    } catch (_e) {
      return "id";
    }
  }

  function isEn() {
    return getLang() === "en";
  }

  function t(idText, enText) {
    return isEn() ? enText : idText;
  }

  function tCategory(kat) {
    if (!isEn()) return kat;
    return CATEGORY_EN[kat] || kat;
  }

  function tRegion(wil) {
    if (!isEn()) return wil;
    return REGION_EN[wil] || wil;
  }

  function tStatus(status) {
    return status === "alternatif"
      ? t("Tempat Tersembunyi", "Hidden Spot")
      : t("Populer", "Popular");
  }

  function tHours(jam) {
    if (!isEn()) return String(jam || "");
    return String(jam || "").replace(/\b24\s*Jam\b/i, "24 Hours");
  }

  function tDesc(dest) {
    if (!dest) return "";
    if (isEn() && EN_DEST_DESC[Number(dest.id)]) return EN_DEST_DESC[Number(dest.id)];
    return dest.deskripsi || "";
  }

  function tFacility(fac) {
    const raw = String(fac || "").trim();
    if (!isEn() || !raw) return raw;
    const lower = raw.toLowerCase();
    const map = [
      ["pemandu wisata", "Tour guide"],
      ["pemandu lokal", "Local guide"],
      ["pemandu museum", "Museum guide"],
      ["ruang pamer ber-ac", "Air-conditioned galleries"],
      ["ruang interaktif", "Interactive hall"],
      ["zona peraga sains", "Science exhibits"],
      ["planetarium", "Planetarium"],
      ["food court", "Food court"],
      ["toilet umum", "Public restrooms"],
      ["toilet", "Restrooms"],
      ["mushola", "Prayer room"],
      ["parkir gratis", "Free parking"],
      ["parkir luas", "Spacious parking"],
      ["parkir motor dan mobil", "Car & bike parking"],
      ["parkir kendaraan", "Vehicle parking"],
      ["area parkir", "Parking area"],
      ["parkir", "Parking"],
      ["spot foto tematik", "Themed photo spots"],
      ["spot foto", "Photo spots"],
      ["museum prambanan", "Prambanan Museum"],
      ["museum", "Museum"],
      ["ruang koleksi flora dan fauna", "Flora & fauna collection hall"],
      ["transportasi internal", "Internal shuttle"],
      ["area makan", "Dining area"],
      ["ruang laktasi", "Nursing room"],
      ["jalur pedestrian", "Pedestrian walkway"],
      ["pusat kuliner", "Culinary center"],
      ["halte transjogja", "TransJogja bus stop"],
      ["area kuliner", "Food stalls"],
      ["sanggar seni", "Art studio"],
      ["sanggar budaya", "Cultural studio"],
      ["workshop batik", "Batik workshop"],
      ["homestay", "Homestay"],
      ["masjid gedhe", "Great Mosque"],
      ["rute walking tour", "Walking tour route"],
      ["jajanan tradisional", "Traditional snacks"],
      ["panggung terbuka", "Open-air stage"],
      ["warung makan", "Local eateries"],
      ["warung kopi", "Coffee stalls"],
      ["warung lokal", "Local stalls"],
      ["gardu pandang", "Viewing deck"],
      ["camping ground", "Camping ground"],
      ["area piknik", "Picnic area"],
      ["sewa tikar/tenda", "Mat & tent rental"],
      ["kafe tepi sungai", "Riverside café"],
      ["kafe", "Café"],
      ["kamar bilas", "Shower rooms"],
      ["sewa ban/pelampung", "Floatie rental"],
      ["gazebo", "Gazebos"],
      ["shuttle/kereta wisata", "Shuttle train"],
      ["mini teater", "Mini theater"],
      ["peraga gunung api", "Volcano exhibits"],
      ["wahana permainan", "Amusement rides"],
      ["waterpark", "Waterpark"],
      ["area satwa jinak", "Petting zoo area"],
      ["area interaksi satwa", "Animal feeding area"],
      ["kolam renang anak", "Kids pool"],
      ["pendopo makan", "Dining pavilion"],
      ["pendopo joglo", "Joglo pavilion"],
      ["kebun edukasi jamur", "Mushroom garden"],
      ["toko oleh-oleh", "Souvenir shop"],
      ["area saung sawah", "Rice-field gazebos"],
      ["joglo pertemuan", "Meeting joglo"],
      ["jalur trekking", "Trekking trail"],
      ["rumah limasan", "Traditional limasan houses"],
      ["area persawahan", "Rice fields"],
    ];
    for (const [k, v] of map) {
      if (lower === k) return v;
    }
    return raw;
  }

  function trEl(sel, enVal, mode = "text") {
    const el = typeof sel === "string" ? document.querySelector(sel) : sel;
    if (!el) return;
    const key = mode === "html" ? "i18nOrigHtml" : mode === "placeholder" ? "i18nOrigPh" : "i18nOrigTxt";
    if (el.dataset[key] === undefined) {
      el.dataset[key] = mode === "html" ? el.innerHTML : mode === "placeholder" ? el.placeholder : el.textContent;
    }
    const val = isEn() ? enVal : el.dataset[key];
    if (mode === "html") el.innerHTML = val;
    else if (mode === "placeholder") el.placeholder = val;
    else el.textContent = val;
  }

  function applyStaticTranslations() {
    document.documentElement.lang = getLang();

    // Sync tombol switch bahasa
    document.querySelectorAll("[data-set-lang]").forEach((btn) => {
      const active = btn.dataset.setLang === getLang();
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    // Navbar links
    document.querySelectorAll("#navLinks a").forEach((a) => {
      const href = (a.getAttribute("href") || "").toLowerCase();
      const titleEl = a.querySelector(".nav-item-title");
      const subEl = a.querySelector(".nav-item-sub");
      if (href.includes("index.html")) {
        trEl(titleEl, "Home");
        trEl(subEl, "Explore 25 destinations");
      } else if (href.includes("rekomendasi.html")) {
        trEl(titleEl, "Recommend");
        trEl(subEl, "Match score finder");
      } else if (href.includes("admin.html")) {
        trEl(titleEl, "Dashboard");
        trEl(subEl, "Manage data & reviews");
      } else if (href.includes("qr-expo.html")) {
        trEl(titleEl, "Expo QR Code");
        trEl(subEl, "Scan & print booth poster");
      }
    });

    // Footer multi-kolom (semua halaman)
    renderGlobalFooter();

    // Halaman Beranda (index.html)
    if (document.getElementById("destinationsGrid")) {
      trEl(".hero-eyebrow", "Yogyakarta City & Sleman · Group 4");
      trEl(".hero h1", "Jogja is bigger than<br /><em>just Malioboro.</em>", "html");
      trEl(
        ".hero p",
        "Compare curated places across Yogyakarta City and Sleman—from cultural landmarks to <strong>hidden spots</strong> &amp; local villages—with clear budgets and visit durations.",
        "html",
      );
      trEl('.hero-actions a[href="rekomendasi.html"]', "Find Matching Places →");
      trEl('.hero-actions a[href="#jelajah"]', "Browse All Destinations ↓");

      const statLbls = document.querySelectorAll(".hero-stats .stat-label");
      if (statLbls[0]) trEl(statLbls[0], "curated places");
      if (statLbls[1]) trEl(statLbls[1], "hidden spots");
      if (statLbls[2]) trEl(statLbls[2], "categories");
      if (statLbls[3]) trEl(statLbls[3], "regions · Jogja & Sleman");

      trEl('label[for="searchInput"]', "Search Destination");
      trEl("#searchInput", "Place name, district, or activity...", "placeholder");
      trEl('label[for="filterWilayah"]', "Region / Area");
      trEl('#filterWilayah option[value="Semua"]', "All Regions");
      trEl('#filterWilayah option[value="Kota Yogyakarta"]', "Yogyakarta City");
      trEl('#filterWilayah option[value="Sleman"]', "Sleman Regency");
      trEl('label[for="filterHarga"]', "Estimated Cost");
      trEl('#filterHarga option[value="Semua"]', "All Budgets");
      trEl('#filterHarga option[value="25000"]', "Budget (≤ Rp25,000)");
      trEl('#filterHarga option[value="40000"]', "Moderate (≤ Rp40,000)");
      trEl('#filterHarga option[value="60000"]', "≤ Rp60,000");
      trEl('#filterHarga option[value="60001"]', "> Rp60,000");
      trEl('label[for="filterStatus"]', "Place Type");
      trEl('#filterStatus option[value="Semua"]', "All (Popular & Hidden)");
      trEl('#filterStatus option[value="alternatif"]', "Hidden Spots");
      trEl('#filterStatus option[value="populer"]', "Popular Spots");
      trEl("#resetFilterBtn", "Reset");

      trEl(".results-header h2", "Explore Destinations");
      trEl('#sortSelect option[value="default"]', "Sort: Default");
      trEl('#sortSelect option[value="alternatif"]', "Hidden Spots First");
      trEl('#sortSelect option[value="harga-asc"]', "Lowest Cost");
      trEl('#sortSelect option[value="durasi-asc"]', "Shortest Time");
      trEl('#sortSelect option[value="nama-asc"]', "Name A–Z");
      trEl('.results-actions a[href="rekomendasi.html"]', "Match Score Finder →");

      trEl("#emptyState h3", "No destinations found");
      trEl(
        "#emptyState p",
        "No destinations match your current search or filters. Try loosening the budget, region, or keyword.",
      );
      trEl("#emptyResetBtn", "Show All Destinations");
    }

    // Halaman Rekomendasi (rekomendasi.html)
    if (document.getElementById("prefForm")) {
      trEl(".page-header h1", "Find Destinations That Fit You");
      trEl(
        ".page-header p",
        "Pick an interest, slide your budget limit, and choose your available time. We rank the <strong>top 5 matching places</strong> with clear scores and reasons.",
        "html",
      );
      document.querySelectorAll("#minatPills [data-minat]").forEach((btn) => {
        trEl(btn, tCategory(btn.dataset.minat));
      });
      trEl(".reco-alt-switch span", "Prioritize hidden spots (+5)");
      trEl(".reco-strict-toggle span", "Within budget only");
      trEl('label[for="inputAnggaran"]', "Budget Limit");
      document.querySelectorAll(".reco-mini-presets [data-budget]").forEach((btn) => {
        const b = Number(btn.dataset.budget);
        trEl(btn, b === 0 ? "Free" : `${Math.round(b / 1000)}k`);
      });
      const durHead = document.querySelector(".reco-dur-col .reco-col-head");
      if (durHead) {
        const spans = durHead.querySelectorAll("span");
        if (spans[0]) trEl(spans[0], "Available Visit Time");
        if (spans[1]) trEl(spans[1], "Click to switch");
      }
      document.querySelectorAll("#durasiPills [data-durasi]").forEach((btn) => {
        const d = btn.dataset.durasi;
        trEl(btn, d === "1" ? "1 Hr" : `${d} Hrs`);
      });
      trEl(".reco-sc-label", "Quick try:");
      trEl('[data-scenario="alam"]', "Nature · Rp35k · 2 Hrs");
      trEl('[data-scenario="edukasi"]', "Education · Rp20k · 1.5 Hrs");
      trEl('[data-scenario="kampung"]', "Tourism Village · Rp40k · 2.5 Hrs");
      trEl('[data-scenario="keluarga"]', "Family · Rp60k · 2.5 Hrs");
      trEl(".reco-clean-bar .badge", "Weights: Interest 45 · Cost 30 · Time 25");
    }

    // Halaman Detail (detail.html)
    if (document.getElementById("detailContainer")) {
      trEl('#relatedSection a[href="index.html"]', "← Back to Home");
    }

    // Halaman Login (login.html)
    if (document.getElementById("loginForm")) {
      trEl(".auth-visual .hero-eyebrow", "Yogyakarta & Sleman · Group 4");
      trEl(".auth-visual h1", "Explore Jogja & Sleman More Personally");
      trEl(
        ".auth-visual p",
        "Sign in to save your favorite places, write reviews under your profile, and get personalized picks matched to your interest, budget, and time.",
      );
      const authStats = document.querySelectorAll(".auth-mini-stats .stat-label");
      if (authStats[0]) trEl(authStats[0], "Curated Destinations");
      if (authStats[1]) trEl(authStats[1], "Hidden Spots");
      trEl(
        ".auth-visual-note span:last-child",
        "Connected directly to <strong>Travel Guide</strong> &amp; <strong>Transparent Match Scoring</strong>",
        "html",
      );
      trEl("#tabWisatawan", "Traveler");
      trEl("#tabStaf", "Tourism Staff / Admin");
      trEl('label[for="loginPass"]', "Password");
      trEl("#loginPass", "Enter password", "placeholder");
      trEl(".auth-remember span", "Remember me on this device");
      trEl('label[for="regNama"]', "Full Name");
      trEl("#regNama", "e.g. Alex Pratama", "placeholder");
      trEl('label[for="regPass"]', "Create Password (min. 6 chars)");
      trEl("#regPass", "Minimum 6 characters", "placeholder");
      trEl('#registerForm button[type="submit"]', "Create Account & Sign In");
      trEl("#demoBox > span", "Quick demo:");
      trEl('[data-quick-role="wisatawan"]', "Traveler");
      trEl('[data-quick-role="staf"]', "Tourism Staff");
      trEl("#googleDivider span", "or");
      trEl("#googleLoginBtn span", "Continue with Google");
      trEl('.auth-form-inner a[href="index.html"]', "Continue as Guest");
    }

    // Halaman Dashboard Staf (admin.html)
    if (document.getElementById("adminDashboard")) {
      trEl("#staffGuard h1", "Tourism Staff & Admin Only");
      trEl('#staffGuard a[href*="login.html"]', "Sign in as Tourism Staff");
      trEl("#quickStaffDemoBtn", "Quick Staff Demo");
      trEl('#staffGuard a[href="index.html"]', "← Back to Home");

      trEl(".admin-hero h1", "DIY Tourism Management Dashboard");
      trEl(
        "#staffWelcomeSub",
        "Manage destinations, set Hidden Spot priorities to distribute visitor flow, and moderate visitor reviews.",
      );
      trEl("#openAddDestBtn", "+ Add Destination");
      trEl('.admin-hero-actions a[href="qr-expo.html"]', "Expo Booth Poster");
      trEl("#resetDataBtn", "Reset 25 Default Items");

      trEl('#adminSearchInput', "Search destination or district...", "placeholder");
      trEl('#adminFilterKat option[value="Semua"]', "All Categories");
      trEl('#adminFilterKat option[value="Alam"]', "Nature");
      trEl('#adminFilterKat option[value="Budaya & Sejarah"]', "Culture & Heritage");
      trEl('#adminFilterKat option[value="Edukasi"]', "Education");
      trEl('#adminFilterKat option[value="Keluarga"]', "Family");
      trEl('#adminFilterKat option[value="Kuliner"]', "Culinary");
      trEl('#adminFilterKat option[value="Kampung Wisata"]', "Tourism Village");
      trEl('#adminFilterWilayah option[value="Semua"]', "All Regions");
      trEl('#adminFilterWilayah option[value="Kota Yogyakarta"]', "Yogyakarta City");
      trEl('#adminFilterStatus option[value="Semua"]', "Popular & Hidden Spots");
      trEl('#adminFilterStatus option[value="alternatif"]', "Hidden Spot");
      trEl('#adminFilterStatus option[value="populer"]', "Popular");
      trEl(
        ".admin-table-hint > span:first-child",
        "Click the <strong>Hidden Spot / Popular</strong> pill to toggle a destination's balance status instantly.",
        "html",
      );
      const ths = document.querySelectorAll(".admin-table th");
      if (ths[0]) trEl(ths[0], "Destination");
      if (ths[1]) trEl(ths[1], "Category");
      if (ths[2]) trEl(ths[2], "Cost & Time");
      if (ths[3]) trEl(ths[3], "Status");
      if (ths[4]) trEl(ths[4], "Actions");

      trEl("#revSearchInput", "Search destination, reviewer, or comment keyword...", "placeholder");
      trEl('[data-rev-filter="all"]', "All");
      trEl('[data-rev-filter="low"]', "Rating 1–3");
      trEl('[data-rev-filter="user"]', "New Reviews");
      trEl(".mod-side-head > span:first-child", "Destinations");
      trEl("#revPaneDetailLink", "Open page →");
    }
  }

  function setLang(nextLang, silent = false) {
    const clean = nextLang === "en" ? "en" : "id";
    try {
      localStorage.setItem(LANG_KEY, clean);
    } catch (_e) {}
    applyStaticTranslations();
    applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
    renderAccountBar();
    window.dispatchEvent(new CustomEvent("jj:langchange", { detail: { lang: clean } }));
    if (!silent) {
      showToast(clean === "en" ? "Switched to English" : "Bahasa diubah ke Indonesia");
    }
  }

  function formatRupiah(amount) {
    if (amount === 0) return t("Gratis", "Free");
    return "Rp" + Number(amount).toLocaleString("id-ID");
  }

  function formatEstimasi(amount) {
    return "Rp" + Number(amount).toLocaleString("id-ID");
  }

  function formatDurasi(menit) {
    if (isEn()) {
      if (menit < 60) return `${menit} min`;
      const jam = Math.floor(menit / 60);
      const sisa = menit % 60;
      return sisa === 0 ? `${jam} hr${jam > 1 ? "s" : ""}` : `${jam}h ${sisa}m`;
    }
    if (menit < 60) return `${menit} menit`;
    const jam = Math.floor(menit / 60);
    const sisa = menit % 60;
    return sisa === 0 ? `${jam} jam` : `${jam} jam ${sisa} mnt`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  const CATEGORY_THEMES = {
    Alam: { bg1: "#0f5132", bg2: "#2d8a68", icon: "🌿" },
    "Budaya & Sejarah": { bg1: "#7c3a1d", bg2: "#c86d2d", icon: "🏛️" },
    Edukasi: { bg1: "#1d4e89", bg2: "#3a7ca5", icon: "🔬" },
    Keluarga: { bg1: "#9c4a1a", bg2: "#e08e45", icon: "🎡" },
    Kuliner: { bg1: "#8b2635", bg2: "#c8553d", icon: "🍜" },
    "Kampung Wisata": { bg1: "#3d5a2b", bg2: "#6b8e4e", icon: "🏡" },
  };

  function createFallbackImage(destinasi) {
    const theme = CATEGORY_THEMES[destinasi.kategori] || {
      bg1: "#5c3a21",
      bg2: "#8a5630",
      icon: "📍",
    };
    const rawTitle = destinasi.nama || "Destinasi Jogja";
    const titleFontSize =
      rawTitle.length > 30 ? 20 : rawTitle.length > 22 ? 23 : 26;
    const title = rawTitle.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const loc = `${destinasi.kecamatan}, ${destinasi.kabupaten_kota}`.replace(
      /&/g,
      "&amp;",
    );
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${theme.bg1}"/>
            <stop offset="100%" stop-color="${theme.bg2}"/>
          </linearGradient>
        </defs>
        <rect width="800" height="500" fill="url(#g)"/>
        <circle cx="690" cy="90" r="140" fill="rgba(255,255,255,0.08)"/>
        <circle cx="110" cy="430" r="170" fill="rgba(255,255,255,0.06)"/>
        <text x="400" y="210" text-anchor="middle" font-size="68">${theme.icon}</text>
        <text x="400" y="285" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Arial, sans-serif" font-size="${titleFontSize}" font-weight="700">${title}</text>
        <text x="400" y="325" text-anchor="middle" fill="rgba(255,255,255,0.82)" font-family="Segoe UI, Arial, sans-serif" font-size="18">${loc}</text>
      </svg>
    `.trim();
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  }

  function resolveImagePath(destinasi) {
    if (!destinasi || !destinasi.foto) return createFallbackImage(destinasi || {});
    const f = String(destinasi.foto).trim();
    if (/^(https?:|data:image\/|\.\.\/|\/)/i.test(f)) return f;
    return `../${f}`;
  }

  function attachImageFallback(container, destinationsById) {
    container.querySelectorAll("img[data-dest-id]").forEach((img) => {
      img.addEventListener("error", () => {
        if (img.dataset.fallbackApplied) return;
        img.dataset.fallbackApplied = "1";
        const dest = destinationsById.get(Number(img.dataset.destId));
        if (dest) img.src = createFallbackImage(dest);
      });
    });
  }

  function renderStatusBadge(status) {
    if (status === "alternatif") {
      return `<span class="badge badge-alternatif">${t("Tempat Tersembunyi", "Hidden Spot")}</span>`;
    }
    return `<span class="badge badge-populer">${t("Populer", "Popular")}</span>`;
  }

  function renderDestinationCard(d) {
    const ratingText = window.ReviewsStore
      ? (() => {
          const s = ReviewsStore.getSummary(d);
          return `<span class="cine-rating" title="${t(`Rating dari ${s.count} ulasan`, `Rated from ${s.count} reviews`)}"><span class="cine-star">★</span> ${s.avg.toFixed(1)}</span>`;
        })()
      : "";

    const isFav = window.AuthStore ? AuthStore.isFavorite(d.id) : false;
    const isAlt = d.status_popularitas === "alternatif";
    const catLabel = escapeHtml(tCategory(d.kategori));
    const topPill = isAlt
      ? `<span class="cine-pill cine-pill-alt">${t("Tempat Tersembunyi", "Hidden Spot")}</span>`
      : `<span class="cine-pill cine-pill-cat">${catLabel}</span>`;
    const subTag = isAlt
      ? `<span class="cine-pill cine-pill-sub">${catLabel}</span>`
      : `<span class="cine-pill cine-pill-sub">${t("Populer", "Popular")}</span>`;

    return `
      <article class="card card-cine" data-href="detail.html?id=${d.id}">
        <img class="cine-bg-img" src="${resolveImagePath(d)}" data-dest-id="${d.id}" alt="${escapeHtml(d.nama)}" loading="lazy" />
        <div class="cine-scrim" aria-hidden="true"></div>

        <div class="cine-top">
          <div class="cine-pills-group">
            ${topPill}
            ${subTag}
          </div>
          <button
            type="button"
            class="card-fav-btn cine-fav-btn ${isFav ? "active" : ""}"
            data-card-fav="${d.id}"
            aria-label="${isFav ? t("Hapus dari favorit", "Remove from favorites") : t("Simpan ke favorit", "Save to favorites")}"
            aria-pressed="${isFav ? "true" : "false"}"
            title="${isFav ? t("Tersimpan di Favorit", "Saved in Favorites") : t("Simpan ke Favorit", "Save to Favorites")}"
          >
            ${isFav ? "★" : "☆"}
          </button>
        </div>

        <div class="cine-bottom">
          <div class="cine-meta-row">
            <span class="cine-loc">${escapeHtml(d.kecamatan)}, ${escapeHtml(tRegion(d.kabupaten_kota))}</span>
            ${ratingText}
          </div>
          <h3 class="cine-title">
            <a href="detail.html?id=${d.id}">${escapeHtml(d.nama)}</a>
          </h3>
          <div class="cine-price-row">
            <span class="cine-price">
              <strong>${formatEstimasi(d.estimasi_biaya)}</strong>
              <span class="cine-dur">· ${formatDurasi(d.durasi_menit)}</span>
            </span>
            <a href="detail.html?id=${d.id}" class="cine-cta">${t("Buka", "View")} <span class="cine-cta-arrow" aria-hidden="true">→</span></a>
          </div>
          <div class="cine-reveal">
            <p class="cine-desc">${escapeHtml(tDesc(d))}</p>
            <span class="cine-hours">${t("Buka", "Open")} ${escapeHtml(tHours(d.jam_buka))}</span>
          </div>
        </div>
      </article>
    `;
  }

  function showToast(message) {
    let toast = document.getElementById("appToast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "appToast";
      toast.className = "app-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove("show"), 2600);
  }

  const THEME_KEY = "jj_theme";

  function applyTheme(theme) {
    const isDark = theme === "dark";
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    try {
      localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
    } catch (_e) {}

    const btn = document.getElementById("themeToggleBtn");
    if (btn) {
      const sunSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
      const moonSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
      btn.innerHTML = isDark
        ? `${sunSvg}<span class="theme-toggle-label">${t("Terang", "Light")}</span>`
        : `${moonSvg}<span class="theme-toggle-label">${t("Gelap", "Dark")}</span>`;
      btn.setAttribute("aria-label", isDark ? t("Ganti ke mode terang", "Switch to light mode") : t("Ganti ke mode gelap", "Switch to dark mode"));
      btn.title = isDark ? t("Ganti ke mode terang", "Switch to light mode") : t("Ganti ke mode gelap", "Switch to dark mode");
    }
  }

  function initThemeToggle() {
    let saved = null;
    try {
      saved = localStorage.getItem(THEME_KEY);
    } catch (_e) {}
    const initial = saved === "dark" ? "dark" : "light";

    const navbarInner = document.querySelector(".navbar-inner");
    const navToggle = document.getElementById("navToggle");
    if (navbarInner && !document.getElementById("themeToggleBtn")) {
      const langWrap = document.createElement("div");
      langWrap.id = "langSwitch";
      langWrap.className = "lang-switch";
      langWrap.setAttribute("role", "group");
      langWrap.setAttribute("aria-label", "Pilih bahasa / Switch language");
      langWrap.innerHTML = `
        <button type="button" class="lang-btn ${!isEn() ? "active" : ""}" data-set-lang="id" aria-pressed="${!isEn()}">ID</button>
        <button type="button" class="lang-btn ${isEn() ? "active" : ""}" data-set-lang="en" aria-pressed="${isEn()}">EN</button>
      `;
      langWrap.querySelectorAll("[data-set-lang]").forEach((lb) => {
        lb.addEventListener("click", () => {
          if (lb.dataset.setLang !== getLang()) setLang(lb.dataset.setLang);
        });
      });

      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "themeToggleBtn";
      btn.className = "theme-toggle-btn";
      btn.addEventListener("click", () => {
        const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        applyTheme(next);
        showToast(next === "dark" ? t("Mode Gelap aktif", "Dark mode on") : t("Mode Terang aktif", "Light mode on"));
      });

      const rightWrap = document.createElement("div");
      rightWrap.className = "navbar-right";
      const navEl = navbarInner.querySelector("nav");
      if (navEl) rightWrap.appendChild(navEl);
      rightWrap.appendChild(langWrap);
      rightWrap.appendChild(btn);

      const accountBar = document.createElement("div");
      accountBar.id = "navAccountBar";
      accountBar.className = "nav-account-bar";
      rightWrap.appendChild(accountBar);

      if (navToggle) rightWrap.appendChild(navToggle);
      navbarInner.appendChild(rightWrap);
    }

    applyTheme(initial);
    renderAccountBar();
  }

  async function openFavoritesModal() {
    if (!window.AuthStore) return;
    let backdrop = document.getElementById("favModalBackdrop");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = "favModalBackdrop";
      backdrop.className = "fav-modal-backdrop";
      backdrop.innerHTML = `
        <div class="fav-modal-card" role="dialog" aria-modal="true" aria-label="Destinasi Favorit">
          <div class="fav-modal-head">
            <h3 id="favModalTitle">Destinasi Favorit Saya</h3>
            <button type="button" class="btn btn-outline btn-sm" id="closeFavModal">✕</button>
          </div>
          <div class="fav-modal-body" id="favModalBody"></div>
        </div>
      `;
      document.body.appendChild(backdrop);
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) backdrop.classList.remove("open");
      });
      document.getElementById("closeFavModal").addEventListener("click", () => {
        backdrop.classList.remove("open");
      });
    }

    const titleEl = document.getElementById("favModalTitle");
    if (titleEl) titleEl.textContent = t("Destinasi Favorit Saya", "My Saved Places");

    const body = document.getElementById("favModalBody");
    const dataset = await loadDataset();
    const byId = new Map((dataset.destinasi || []).map((d) => [Number(d.id), d]));

    function drawFavs() {
      const ids = AuthStore.getFavorites();
      if (ids.length === 0) {
        body.innerHTML = `
          <div style="text-align:center; padding: 24px 10px; color: var(--text-muted); font-size: 0.9rem;">
            ${t(
              "Belum ada destinasi yang disimpan.<br />Buka halaman detail destinasi lalu klik <strong>Favorit</strong>.",
              "No saved destinations yet.<br />Tap the star on any place to save it here.",
            )}
          </div>
        `;
        return;
      }
      body.innerHTML = ids
        .map((id) => byId.get(Number(id)))
        .filter(Boolean)
        .map(
          (d) => `
          <div class="fav-item-row">
            <a href="detail.html?id=${d.id}" class="fav-item-link">
              <div class="fav-item-title">${escapeHtml(d.nama)}</div>
              <div class="fav-item-sub">${escapeHtml(d.kecamatan)}, ${escapeHtml(tRegion(d.kabupaten_kota))} · ${formatEstimasi(d.estimasi_biaya)}</div>
            </a>
            <button type="button" class="btn btn-outline btn-sm" data-unfav="${d.id}" title="${t("Hapus dari favorit", "Remove from favorites")}">${t("Hapus", "Remove")}</button>
          </div>
        `,
        )
        .join("");

      body.querySelectorAll("[data-unfav]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = Number(btn.dataset.unfav);
          AuthStore.toggleFavorite(id);
          syncCardFavButtons(id, false);
          drawFavs();
          renderAccountBar();
          showToast(t("Dihapus dari daftar favorit.", "Removed from favorites."));
        });
      });
    }

    drawFavs();
    backdrop.classList.add("open");
  }

  function resizeImageFileToAvatar(file, cb) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 180;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        cb(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function renderAccountBar() {
    const bar = document.getElementById("navAccountBar");
    if (!bar || !window.AuthStore) return;

    const user = AuthStore.getUser();
    const isLoginPage = window.location.pathname.toLowerCase().endsWith("login.html");

    if (!user) {
      if (isLoginPage) {
        bar.innerHTML = "";
        return;
      }
      const nextUrl = encodeURIComponent(
        (window.location.pathname.split("/").pop() || "index.html") + window.location.search,
      );
      const userSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 1 0-16 0"/></svg>';
      bar.innerHTML = `<a href="login.html?next=${nextUrl}" class="nav-login-pill">${userSvg} ${t("Masuk", "Sign In")}</a>`;
      return;
    }

    const favCount = AuthStore.getFavorites().length;
    const isStaff = AuthStore.isStaff(user);
    const initials = escapeHtml(AuthStore.getInitials(user.nama));
    const avatarInner = user.avatar
      ? `<img src="${user.avatar}" alt="${escapeHtml(user.nama)}" referrerpolicy="no-referrer" />`
      : `<span>${initials}</span>`;

    bar.innerHTML = `
      <button type="button" class="nav-fav-btn" id="navFavBtn" title="${t("Destinasi Favorit", "Saved Places")} (${favCount})" aria-label="${t("Destinasi Favorit", "Saved Places")}">
        <span>${favCount > 0 ? "★" : "☆"}</span>
        ${favCount > 0 ? `<span class="nav-fav-count">${favCount}</span>` : ""}
      </button>

      <button type="button" class="profile-avatar-btn ${isStaff ? "is-staff" : ""}" id="profileAvatarBtn" aria-label="${t("Menu akun", "Account menu")} ${escapeHtml(user.nama)}" aria-expanded="false" title="${escapeHtml(user.nama)}${isStaff ? t(" • Staf Dinas", " • Tourism Staff") : ""}">
        ${avatarInner}
        <span class="profile-online-dot" aria-hidden="true"></span>
      </button>

      <div class="profile-dropdown" id="profileDropdown" role="menu">
        <div class="profile-drop-head">
          <div class="profile-drop-avatar">${avatarInner}</div>
          <div style="min-width:0;">
            <div class="profile-drop-name">${escapeHtml(user.nama)}</div>
            <div class="profile-drop-email">${escapeHtml(user.email || user.username)}</div>
            <span class="badge ${isStaff ? "badge-staff" : "badge-alternatif"}" style="margin-top:4px; font-size:0.68rem;">${escapeHtml(user.roleLabel || t("Wisatawan", "Traveler"))}</span>
          </div>
        </div>
        <div class="profile-menu-list">
          ${isStaff ? `<a href="admin.html" class="profile-menu-item staff-highlight">${t("Dashboard Staf Dinas", "Tourism Staff Dashboard")}</a>` : ""}
          <button type="button" class="profile-menu-item" id="changeAvatarBtn">${t("Ganti Foto Profil", "Change Profile Photo")}</button>
          <input type="file" id="avatarFileInput" accept="image/*" hidden />
          <button type="button" class="profile-menu-item" id="openFavMenuBtn">${t("Destinasi Favorit", "Saved Places")} (${favCount})</button>
          <a href="rekomendasi.html" class="profile-menu-item">${t("Cari Rekomendasi Personal", "Personalized Finder")}</a>
          ${isStaff ? `<a href="qr-expo.html" class="profile-menu-item">${t("Poster QR Stand Expo", "Expo Booth Poster")}</a>` : ""}
          <button type="button" class="profile-menu-item danger" id="logoutAccountBtn">${t("Keluar dari Akun", "Sign Out")}</button>
        </div>
      </div>
    `;

    const avatarBtn = document.getElementById("profileAvatarBtn");
    const dropdown = document.getElementById("profileDropdown");
    const navFavBtn = document.getElementById("navFavBtn");
    const fileInput = document.getElementById("avatarFileInput");

    const closeDropdown = () => {
      dropdown.classList.remove("open");
      avatarBtn.setAttribute("aria-expanded", "false");
    };

    avatarBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !dropdown.classList.contains("open");
      dropdown.classList.toggle("open", willOpen);
      avatarBtn.setAttribute("aria-expanded", String(willOpen));
    });

    navFavBtn.addEventListener("click", () => {
      closeDropdown();
      openFavoritesModal();
    });

    document.getElementById("openFavMenuBtn").addEventListener("click", () => {
      closeDropdown();
      openFavoritesModal();
    });

    document.getElementById("changeAvatarBtn").addEventListener("click", () => {
      fileInput.click();
    });

    fileInput.addEventListener("change", () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      resizeImageFileToAvatar(file, (dataUrl) => {
        AuthStore.updateAvatar(dataUrl);
        renderAccountBar();
        showToast("Foto profil berhasil diperbarui.");
      });
    });

    document.getElementById("logoutAccountBtn").addEventListener("click", () => {
      AuthStore.logout();
      window.location.href = "login.html?logged_out=1";
    });

    if (!window._jjProfileOutsideBound) {
      window._jjProfileOutsideBound = true;
      document.addEventListener("click", (e) => {
        const dd = document.getElementById("profileDropdown");
        const ab = document.getElementById("profileAvatarBtn");
        if (dd && dd.classList.contains("open") && !dd.contains(e.target) && ab && !ab.contains(e.target)) {
          dd.classList.remove("open");
          ab.setAttribute("aria-expanded", "false");
        }
      });
    }
  }

  function syncCardFavButtons(destId, isFav) {
    document.querySelectorAll(`[data-card-fav="${destId}"]`).forEach((btn) => {
      btn.classList.toggle("active", isFav);
      btn.textContent = isFav ? "★" : "☆";
      btn.setAttribute("aria-pressed", String(isFav));
      btn.setAttribute("aria-label", isFav ? "Hapus dari favorit" : "Simpan ke favorit");
      btn.title = isFav ? "Tersimpan di Favorit" : "Simpan ke Favorit";
    });
    document.querySelectorAll(`[data-detail-fav="${destId}"]`).forEach((btn) => {
      btn.classList.toggle("is-saved", isFav);
      btn.textContent = isFav ? t("★ Favorit", "★ Saved") : t("☆ Favorit", "☆ Save");
    });
  }

  function injectBrandPolishAndFavicon() {
    const logoSvgInner =
      '<path d="M5 28L14.5 13L23.5 28" stroke="#163d2d" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M17.5 28L26 11.5L35 28" stroke="#538b3b" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14.5" cy="23.5" r="2.3" fill="#163d2d"/><circle cx="26" cy="20.5" r="2.3" fill="#538b3b"/>';

    const existingFav = document.querySelector('link[rel="icon"]');
    const favSvg =
      "data:image/svg+xml," +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="10" fill="#eef5ef"/>${logoSvgInner}</svg>`,
      );
    if (existingFav) {
      existingFav.href = favSvg;
    } else {
      const link = document.createElement("link");
      link.rel = "icon";
      link.type = "image/svg+xml";
      link.href = favSvg;
      document.head.appendChild(link);
    }

    document.querySelectorAll(".brand-icon").forEach((el) => {
      el.dataset.svgBrand = "1";
      el.innerHTML = `<svg width="26" height="26" viewBox="0 0 40 40" fill="none" aria-hidden="true">${logoSvgInner}</svg>`;
    });
  }

  function renderGlobalFooter() {
    const footer = document.querySelector("footer.footer");
    if (!footer) return;
    const en = isEn();
    const logoSvg =
      '<svg width="26" height="26" viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M5 28L14.5 13L23.5 28" stroke="#163d2d" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M17.5 28L26 11.5L35 28" stroke="#538b3b" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14.5" cy="23.5" r="2.3" fill="#163d2d"/><circle cx="26" cy="20.5" r="2.3" fill="#538b3b"/></svg>';

    footer.classList.add("footer-editorial");
    footer.innerHTML = `
      <div class="container">
        <div class="footer-ed-grid">
          <div class="footer-ed-brand">
            <a href="index.html" class="footer-ed-logo">
              <span class="footer-ed-emblem">${logoSvg}</span>
              <span>
                <strong>JogjaJelajah</strong>
                <small>Yogyakarta &amp; Sleman</small>
              </span>
            </a>
            <p class="footer-ed-tagline">
              ${
                en
                  ? "Curated tourism recommendation portal across Yogyakarta City &amp; Sleman Regency—highlighting hidden spots, transparent budgets, and interactive maps."
                  : "Portal rekomendasi wisata terkurasi di Kota Yogyakarta &amp; Kabupaten Sleman—mengangkat tempat tersembunyi, estimasi biaya transparan, dan peta interaktif."
              }
            </p>
            <div class="footer-ed-meta-tag">
              ${en ? "Group 4 (Haswa Kost) · Class B · Informatics UII" : "Kelompok 4 (Haswa Kost) · Kelas B · Informatika UII"}
            </div>
          </div>

          <div class="footer-ed-col">
            <h4>${en ? "Explore" : "Situs Web Kami"}</h4>
            <ul>
              <li><a href="index.html">${en ? "Home" : "Beranda"}</a></li>
              <li><a href="rekomendasi.html">${en ? "Match Score Finder" : "Cari Rekomendasi"}</a></li>
              <li><a href="index.html#wilayahSection">${en ? "Yogyakarta &amp; Sleman Map" : "Peta Jogja &amp; Sleman"}</a></li>
              <li><a href="index.html#ciriKhasSection">${en ? "Top Destinations" : "Destinasi Pilihan Jogja"}</a></li>
            </ul>
          </div>

          <div class="footer-ed-col">
            <h4>${en ? "Information" : "Informasi"}</h4>
            <ul>
              <li><a href="login.html">${en ? "Sign In / Google Account" : "Masuk / Akun Google"}</a></li>
              <li><a href="admin.html">${en ? "Tourism Staff Portal" : "Dashboard Staf Dinas"}</a></li>
              <li><a href="qr-expo.html">${en ? "Expo QR Code Poster" : "Poster QR Code Expo"}</a></li>
              <li><a href="mailto:25523045@students.uii.ac.id">${en ? "Contact Team" : "Hubungi Kami"}</a></li>
            </ul>
          </div>

          <div class="footer-ed-col">
            <h4>${en ? "Social &amp; Links" : "Media Sosial"}</h4>
            <ul class="footer-ed-socials">
              <li>
                <a href="https://www.instagram.com/" target="_blank" rel="noopener">
                  <span class="footer-soc-ico" aria-hidden="true"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg></span>
                  Instagram
                </a>
              </li>
              <li>
                <a href="https://www.youtube.com/" target="_blank" rel="noopener">
                  <span class="footer-soc-ico" aria-hidden="true"><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M21.8 8s-.2-1.4-.8-2c-.8-.8-1.6-.8-2-.9C16.2 5 12 5 12 5s-4.2 0-7 .1c-.4.1-1.2.1-2 .9-.6.6-.8 2-.8 2S2 9.6 2 11.2v1.5c0 1.6.2 3.2.2 3.2s.2 1.4.8 2c.8.8 1.8.8 2.2.9 1.6.1 6.8.2 6.8.2s4.2 0 7-.2c.4-.1 1.2-.1 2-.9.6-.6.8-2 .8-2s.2-1.6.2-3.2v-1.5C22 9.6 21.8 8 21.8 8ZM10 14.6V9.2l5.2 2.7-5.2 2.7Z"/></svg></span>
                  YouTube
                </a>
              </li>
              <li>
                <a href="https://www.tiktok.com/" target="_blank" rel="noopener">
                  <span class="footer-soc-ico" aria-hidden="true"><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M16.6 5.8A4.8 4.8 0 0 1 15 2.5h-3v13.2a2.6 2.6 0 1 1-1.8-2.5V10a5.6 5.6 0 1 0 4.8 5.6V8.9a7.7 7.7 0 0 0 4.5 1.4V7.4a4.8 4.8 0 0 1-2.9-1.6Z"/></svg></span>
                  TikTok
                </a>
              </li>
              <li>
                <a href="https://github.com/25523045-dev/Expo-kelompok-4-DIY" target="_blank" rel="noopener">
                  <span class="footer-soc-ico" aria-hidden="true"><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.15-1.11-1.46-1.11-1.46-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.36 1.09 2.94.83.09-.65.35-1.09.63-1.34-2.22-.25-4.56-1.11-4.56-4.95 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.56 9.56 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.85-2.34 4.7-4.57 4.95.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"/></svg></span>
                  GitHub Proyek
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div class="footer-ed-bottom">
          ${
            en
              ? "Copyright &copy; 2026 JogjaJelajah &middot; Group 4 (Haswa Kost) &mdash; Informatics UII"
              : "Hak Cipta &copy; 2026 JogjaJelajah &middot; Kelompok 4 (Haswa Kost) &mdash; Informatika UII"
          }
        </div>
      </div>
    `;
  }

  function initGlobalEnhancements() {
    injectBrandPolishAndFavicon();
    renderGlobalFooter();
    initThemeToggle();
    const navbar = document.querySelector(".navbar");
    let topBtn = document.getElementById("backToTopBtn");
    if (!topBtn) {
      topBtn = document.createElement("button");
      topBtn.id = "backToTopBtn";
      topBtn.type = "button";
      topBtn.className = "back-to-top";
      topBtn.setAttribute("aria-label", "Kembali ke atas");
      topBtn.title = "Kembali ke atas";
      topBtn.textContent = "↑";
      topBtn.addEventListener("click", () =>
        window.scrollTo({ top: 0, behavior: "smooth" }),
      );
      document.body.appendChild(topBtn);
    }

    const onScroll = () => {
      const y = window.scrollY || window.pageYOffset;
      if (navbar) navbar.classList.toggle("scrolled", y > 16);
      topBtn.classList.toggle("visible", y > 360);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    // Klik tombol Favorit di kartu & klik area kartu destinasi
    if (!document.body.dataset.cardClickReady) {
      document.body.dataset.cardClickReady = "1";
      window.addEventListener("jj:favorites-synced", () => {
        if (!window.AuthStore) return;
        renderAccountBar();
        document.querySelectorAll("[data-card-fav]").forEach((el) => {
          const id = Number(el.dataset.cardFav);
          syncCardFavButtons(id, AuthStore.isFavorite(id));
        });
        document.querySelectorAll("[data-detail-fav]").forEach((el) => {
          const id = Number(el.dataset.detailFav);
          syncCardFavButtons(id, AuthStore.isFavorite(id));
        });
      });
      document.addEventListener("click", (e) => {
        const favBtn = e.target.closest("[data-card-fav]");
        if (favBtn && window.AuthStore) {
          e.preventDefault();
          e.stopPropagation();
          const id = Number(favBtn.dataset.cardFav);
          const nowFav = AuthStore.toggleFavorite(id);
          syncCardFavButtons(id, nowFav);
          renderAccountBar();
          if (nowFav) {
            showToast(
              AuthStore.getUser()
                ? t("Disimpan ke daftar favorit.", "Saved to favorites.")
                : t("Disimpan! Masuk akun untuk melihat daftar favoritmu.", "Saved! Sign in to view your favorites."),
            );
          } else {
            showToast(t("Dihapus dari daftar favorit.", "Removed from favorites."));
          }
          return;
        }

        if (e.target.closest("a, button, input, select, textarea, label")) return;
        if (window.getSelection && window.getSelection().toString().trim()) return;
        const card = e.target.closest(".card[data-href]");
        if (card) {
          window.location.href = card.dataset.href;
        }
      });
    }
  }

  function syncStaffNavLink() {
    const links = document.getElementById("navLinks");
    if (!links || !window.AuthStore) return;
    const isStaff = AuthStore.isStaff();
    const existing = links.querySelector('li[data-staff-nav="1"]');

    if (!isStaff) {
      if (existing) existing.remove();
      return;
    }

    if (links.querySelector('a[href="admin.html"]')) return;

    const isAdminPage = window.location.pathname.toLowerCase().endsWith("admin.html");
    const li = document.createElement("li");
    li.dataset.staffNav = "1";
    li.innerHTML = `
      <a href="admin.html" class="${isAdminPage ? "active" : ""}">
        <span class="nav-item-icon" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg></span>
        <span class="nav-item-text">
          <span class="nav-item-title">Dashboard</span>
          <span class="nav-item-sub">Kelola data &amp; ulasan</span>
        </span>
      </a>
    `;

    const mobileOnly = links.querySelector(".nav-mobile-only");
    if (mobileOnly) {
      links.insertBefore(li, mobileOnly);
    } else {
      links.appendChild(li);
    }
  }

  function initMobileNav() {
    initGlobalEnhancements();
    const toggle = document.getElementById("navToggle");
    const links = document.getElementById("navLinks");
    if (!toggle || !links) return;

    // Ganti emoji dengan ikon SVG vektor tipis + subjudul rapi untuk Web & Mobile
    if (!links.dataset.mobileEnhanced) {
      links.dataset.mobileEnhanced = "1";
      const ICONS = {
        home: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/></svg>',
        spark: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.3L19 10l-5.1 1.7L12 17l-1.9-5.3L5 10l5.1-1.7L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/></svg>',
        shield: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
        qr: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v3h-3M14 20h7"/></svg>'
      };

      links.querySelectorAll("a").forEach((a) => {
        const href = (a.getAttribute("href") || "").toLowerCase();
        if (href.includes("index.html")) {
          a.innerHTML = `
            <span class="nav-item-icon" aria-hidden="true">${ICONS.home}</span>
            <span class="nav-item-text">
              <span class="nav-item-title">Beranda</span>
              <span class="nav-item-sub">Jelajahi 25 destinasi</span>
            </span>
          `;
        } else if (href.includes("rekomendasi.html")) {
          a.innerHTML = `
            <span class="nav-item-icon" aria-hidden="true">${ICONS.spark}</span>
            <span class="nav-item-text">
              <span class="nav-item-title">Rekomendasi</span>
              <span class="nav-item-sub">Hitung skor kecocokan</span>
            </span>
          `;
        } else if (href.includes("admin.html")) {
          a.innerHTML = `
            <span class="nav-item-icon" aria-hidden="true">${ICONS.shield}</span>
            <span class="nav-item-text">
              <span class="nav-item-title">Dashboard</span>
              <span class="nav-item-sub">Kelola data &amp; ulasan</span>
            </span>
          `;
        }
      });

      const qrItem = document.createElement("li");
      qrItem.className = "nav-mobile-only";
      qrItem.innerHTML = `
        <a href="qr-expo.html">
          <span class="nav-item-icon" aria-hidden="true">${ICONS.qr}</span>
          <span class="nav-item-text">
            <span class="nav-item-title">QR Code Expo</span>
            <span class="nav-item-sub">Scan &amp; cetak poster stand</span>
          </span>
        </a>
      `;
      links.appendChild(qrItem);
    }

    syncStaffNavLink();
    applyStaticTranslations();

    function setOpen(open) {
      links.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.textContent = open ? "✕" : "☰";
    }

    toggle.addEventListener("click", (e) => {
      e.stopPropagation();
      setOpen(!links.classList.contains("open"));
    });

    links.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setOpen(false));
    });

    document.addEventListener("click", (e) => {
      if (
        links.classList.contains("open") &&
        !links.contains(e.target) &&
        e.target !== toggle
      ) {
        setOpen(false);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && links.classList.contains("open")) {
        setOpen(false);
      }
    });
  }

    return {
    getLang,
    isEn,
    setLang,
    t,
    tCategory,
    tRegion,
    tStatus,
    tHours,
    tDesc,
    tFacility,
    applyStaticTranslations,
    loadDataset,
    saveCustomDestination,
    deleteCustomDestination,
    toggleDestinationStatus,
    hasCustomDestinationChanges,
    resetCustomDestinations,
    formatRupiah,
    formatEstimasi,
    formatDurasi,
    escapeHtml,
    createFallbackImage,
    resolveImagePath,
    attachImageFallback,
    renderStatusBadge,
    renderDestinationCard,
    showToast,
    refreshAccountBar: renderAccountBar,
    initMobileNav,
  };
})();
