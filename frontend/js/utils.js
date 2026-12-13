/**
 * Shared UI & Data Utilities — JogjaJelajah (Kelompok 4)
 */

window.AppUtils = (() => {
  const DATA_SOURCES = [
    "../backend/api/destinations.php",
    "../data/destinations.json",
  ];

  async function loadDataset() {
    for (const url of DATA_SOURCES) {
      try {
        const response = await fetch(url, { cache: "no-store" });
        if (!response.ok) continue;
        const json = await response.json();
        if (json && Array.isArray(json.destinasi)) {
          return json;
        }
      } catch (_err) {}
    }
    return window.FALLBACK_DATASET;
  }

  function formatRupiah(amount) {
    if (amount === 0) return "Gratis";
    return "Rp" + Number(amount).toLocaleString("id-ID");
  }

  function formatEstimasi(amount) {
    return "Rp" + Number(amount).toLocaleString("id-ID");
  }

  function formatDurasi(menit) {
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
    if (!destinasi.foto) return createFallbackImage(destinasi);
    return `../${destinasi.foto}`;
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
      return '<span class="badge badge-alternatif">✨ Alternatif Hidden Gem</span>';
    }
    return '<span class="badge badge-populer">🔥 Populer</span>';
  }

  function renderDestinationCard(d) {
    const ratingChip = window.ReviewsStore
      ? (() => {
          const s = ReviewsStore.getSummary(d);
          return `<span class="card-location" title="Rating dari ${s.count} ulasan"><span class="rating-stars-inline">★ ${s.avg.toFixed(1)}</span> (${s.count})</span>`;
        })()
      : '';

    return `
      <article class="card">
        <a href="detail.html?id=${d.id}" class="card-media" aria-label="Lihat detail ${escapeHtml(d.nama)}">
          <img src="${resolveImagePath(d)}" data-dest-id="${d.id}" alt="${escapeHtml(d.nama)}" loading="lazy" />
          <div class="card-badges-top">
            ${renderStatusBadge(d.status_popularitas)}
            <span class="badge badge-kategori">${escapeHtml(d.kategori)}</span>
          </div>
        </a>
        <div class="card-body">
          <div class="card-meta-row" style="justify-content: space-between;">
            <span class="card-location">📍 ${escapeHtml(d.kecamatan)}, ${escapeHtml(d.kabupaten_kota)}</span>
            ${ratingChip}
          </div>
          <h3 class="card-title">
            <a href="detail.html?id=${d.id}">${escapeHtml(d.nama)}</a>
          </h3>
          <p class="card-desc">${escapeHtml(d.deskripsi)}</p>
          <div class="card-info-pills">
            <div>
              <span class="info-pill-label">Estimasi Biaya</span>
              <span class="info-pill-value">${formatEstimasi(d.estimasi_biaya)}</span>
            </div>
            <div>
              <span class="info-pill-label">Durasi Kunjungan</span>
              <span class="info-pill-value">${formatDurasi(d.durasi_menit)}</span>
            </div>
          </div>
          <div class="card-footer">
            <span class="card-hours">🕒 ${escapeHtml(d.jam_buka)}</span>
            <a href="detail.html?id=${d.id}" class="btn btn-outline btn-sm">Lihat Detail →</a>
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
      btn.innerHTML = isDark
        ? '<span aria-hidden="true">☀️</span><span class="theme-toggle-label">Terang</span>'
        : '<span aria-hidden="true">🌙</span><span class="theme-toggle-label">Gelap</span>';
      btn.setAttribute("aria-label", isDark ? "Ganti ke mode terang" : "Ganti ke mode gelap");
      btn.title = isDark ? "Ganti ke mode terang" : "Ganti ke mode gelap";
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
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "themeToggleBtn";
      btn.className = "theme-toggle-btn";
      btn.addEventListener("click", () => {
        const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        applyTheme(next);
        showToast(next === "dark" ? "🌙 Mode Gelap aktif" : "☀️ Mode Terang aktif");
      });

      const rightWrap = document.createElement("div");
      rightWrap.className = "navbar-right";
      const navEl = navbarInner.querySelector("nav");
      if (navEl) rightWrap.appendChild(navEl);
      rightWrap.appendChild(btn);
      if (navToggle) rightWrap.appendChild(navToggle);
      navbarInner.appendChild(rightWrap);
    }

    applyTheme(initial);
  }

  function initGlobalEnhancements() {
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
  }

  function initMobileNav() {
    initGlobalEnhancements();
    const toggle = document.getElementById("navToggle");
    const links = document.getElementById("navLinks");
    if (!toggle || !links) return;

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
    loadDataset,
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
    initMobileNav,
  };
})();
