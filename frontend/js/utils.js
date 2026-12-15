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
      return '<span class="badge badge-alternatif">Tempat Tersembunyi</span>';
    }
    return '<span class="badge badge-populer">Populer</span>';
  }

  function renderDestinationCard(d) {
    const ratingText = window.ReviewsStore
      ? (() => {
          const s = ReviewsStore.getSummary(d);
          return `<span class="cine-rating" title="Rating dari ${s.count} ulasan"><span class="cine-star">★</span> ${s.avg.toFixed(1)}</span>`;
        })()
      : "";

    const isFav = window.AuthStore ? AuthStore.isFavorite(d.id) : false;
    const isAlt = d.status_popularitas === "alternatif";
    const topPill = isAlt
      ? '<span class="cine-pill cine-pill-alt">Tempat Tersembunyi</span>'
      : `<span class="cine-pill cine-pill-cat">${escapeHtml(d.kategori)}</span>`;
    const subTag = isAlt
      ? `<span class="cine-pill cine-pill-sub">${escapeHtml(d.kategori)}</span>`
      : '<span class="cine-pill cine-pill-sub">Populer</span>';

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
            aria-label="${isFav ? "Hapus dari favorit" : "Simpan ke favorit"}"
            aria-pressed="${isFav ? "true" : "false"}"
            title="${isFav ? "Tersimpan di Favorit" : "Simpan ke Favorit"}"
          >
            ${isFav ? "★" : "☆"}
          </button>
        </div>

        <div class="cine-bottom">
          <div class="cine-meta-row">
            <span class="cine-loc">📍 ${escapeHtml(d.kecamatan)}, ${escapeHtml(d.kabupaten_kota)}</span>
            ${ratingText}
          </div>
          <h3 class="cine-title">
            <a href="detail.html?id=${d.id}">${escapeHtml(d.nama)}</a>
          </h3>
          <div class="cine-price-row">
            <span class="cine-price">
              <strong>${formatEstimasi(d.estimasi_biaya)}</strong>
              <span class="cine-dur">• ${formatDurasi(d.durasi_menit)}</span>
            </span>
            <a href="detail.html?id=${d.id}" class="cine-cta">Buka <span class="cine-cta-arrow" aria-hidden="true">→</span></a>
          </div>
          <div class="cine-reveal">
            <p class="cine-desc">${escapeHtml(d.deskripsi)}</p>
            <span class="cine-hours">🕒 ${escapeHtml(d.jam_buka)}</span>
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
            <h3>⭐ Destinasi Favorit Saya</h3>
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

    const body = document.getElementById("favModalBody");
    const dataset = await loadDataset();
    const byId = new Map((dataset.destinasi || []).map((d) => [d.id, d]));

    function drawFavs() {
      const ids = AuthStore.getFavorites();
      if (ids.length === 0) {
        body.innerHTML = `
          <div style="text-align:center; padding: 24px 10px; color: var(--text-muted); font-size: 0.9rem;">
            <div style="font-size: 2rem; margin-bottom: 8px;">⭐</div>
            Belum ada destinasi yang disimpan.<br />Buka halaman detail destinasi lalu klik <strong>Simpan ke Favorit</strong>!
          </div>
        `;
        return;
      }
      body.innerHTML = ids
        .map((id) => byId.get(id))
        .filter(Boolean)
        .map(
          (d) => `
          <div class="fav-item-row">
            <a href="detail.html?id=${d.id}" class="fav-item-link">
              <div class="fav-item-title">${escapeHtml(d.nama)}</div>
              <div class="fav-item-sub">📍 ${escapeHtml(d.kecamatan)}, ${escapeHtml(d.kabupaten_kota)} • ${formatEstimasi(d.estimasi_biaya)}</div>
            </a>
            <button type="button" class="btn btn-outline btn-sm" data-unfav="${d.id}" title="Hapus dari favorit">Hapus</button>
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
          showToast("Dihapus dari daftar favorit.");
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
      bar.innerHTML = `<a href="login.html?next=${nextUrl}" class="nav-login-pill">👤 Masuk</a>`;
      return;
    }

    const favCount = AuthStore.getFavorites().length;
    const isStaff = AuthStore.isStaff(user);
    const initials = escapeHtml(AuthStore.getInitials(user.nama));
    const avatarInner = user.avatar
      ? `<img src="${user.avatar}" alt="${escapeHtml(user.nama)}" referrerpolicy="no-referrer" />`
      : `<span>${initials}</span>`;

    bar.innerHTML = `
      <button type="button" class="nav-fav-btn" id="navFavBtn" title="Destinasi Favorit (${favCount})" aria-label="Destinasi Favorit">
        <span>${favCount > 0 ? "★" : "☆"}</span>
        ${favCount > 0 ? `<span class="nav-fav-count">${favCount}</span>` : ""}
      </button>

      <button type="button" class="profile-avatar-btn ${isStaff ? "is-staff" : ""}" id="profileAvatarBtn" aria-label="Menu akun ${escapeHtml(user.nama)}" aria-expanded="false" title="${escapeHtml(user.nama)}${isStaff ? " • Staf Dinas" : ""}">
        ${avatarInner}
        <span class="profile-online-dot" aria-hidden="true"></span>
      </button>

      <div class="profile-dropdown" id="profileDropdown" role="menu">
        <div class="profile-drop-head">
          <div class="profile-drop-avatar">${avatarInner}</div>
          <div style="min-width:0;">
            <div class="profile-drop-name">${escapeHtml(user.nama)}</div>
            <div class="profile-drop-email">${escapeHtml(user.email || user.username)}</div>
            <span class="badge ${isStaff ? "badge-staff" : "badge-alternatif"}" style="margin-top:4px; font-size:0.68rem;">${isStaff ? "🏛️ " : ""}${escapeHtml(user.roleLabel || "Wisatawan")}</span>
          </div>
        </div>
        <div class="profile-menu-list">
          ${isStaff ? '<a href="admin.html" class="profile-menu-item staff-highlight">🏛️ Dashboard Staf Dinas</a>' : ""}
          <button type="button" class="profile-menu-item" id="changeAvatarBtn">📷 Ganti Foto Profil</button>
          <input type="file" id="avatarFileInput" accept="image/*" hidden />
          <button type="button" class="profile-menu-item" id="openFavMenuBtn">⭐ Destinasi Favorit (${favCount})</button>
          <a href="rekomendasi.html" class="profile-menu-item">✨ Cari Rekomendasi Personal</a>
          ${isStaff ? '<a href="qr-expo.html" class="profile-menu-item">📱 QR Code Stand Expo</a>' : ""}
          <button type="button" class="profile-menu-item danger" id="logoutAccountBtn">🚪 Keluar dari Akun</button>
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
        showToast("✅ Foto profil berhasil diperbarui!");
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
      btn.textContent = isFav ? "★ Favorit" : "☆ Favorit";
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

  function initGlobalEnhancements() {
    injectBrandPolishAndFavicon();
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
                ? "⭐ Disimpan ke daftar favorit!"
                : "⭐ Disimpan! Masuk akun untuk melihat daftar favoritmu.",
            );
          } else {
            showToast("Dihapus dari daftar favorit.");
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
