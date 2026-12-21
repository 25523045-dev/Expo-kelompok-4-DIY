/**
 * Logika Halaman Dashboard Staf Dinas & Admin (admin.html)
 * Mencakup K-09 (Kunci Akses Peran) & K-10 (Kelola Destinasi, Status Hidden Gem, Moderasi Ulasan).
 */

(async function initAdminPage() {
  AppUtils.initMobileNav();

  const staffGuard = document.getElementById("staffGuard");
  const guardMessage = document.getElementById("guardMessage");
  const quickStaffDemoBtn = document.getElementById("quickStaffDemoBtn");
  const adminDashboard = document.getElementById("adminDashboard");

  const currentUser = window.AuthStore ? AuthStore.getUser() : null;
  const isStaff = window.AuthStore ? AuthStore.isStaff(currentUser) : false;

  if (!isStaff) {
    staffGuard.hidden = false;
    adminDashboard.hidden = true;
    if (currentUser) {
      guardMessage.innerHTML = `Kamu sedang masuk sebagai <strong>${AppUtils.escapeHtml(currentUser.nama)}</strong> (${AppUtils.escapeHtml(currentUser.roleLabel || "Wisatawan")}). Dashboard pengelolaan data hanya terbuka untuk akun <strong>Staf Dinas</strong> atau <strong>Administrator</strong>.`;
    }
    if (quickStaffDemoBtn) {
      quickStaffDemoBtn.addEventListener("click", async () => {
        quickStaffDemoBtn.disabled = true;
        try {
          const res = await AuthStore.loginAsync("staf_dinpar", "staf123", "staf");
          if (res.ok) {
            window.location.reload();
          }
        } finally {
          quickStaffDemoBtn.disabled = false;
        }
      });
    }
    return;
  }

  staffGuard.hidden = true;
  adminDashboard.hidden = false;

  const h = AppUtils.escapeHtml;
  const KATEGORI_ID_MAP = {
    Alam: 1,
    "Budaya & Sejarah": 2,
    Edukasi: 3,
    Keluarga: 4,
    Kuliner: 5,
    "Kampung Wisata": 6,
  };

  document.getElementById("staffRoleEyebrow").textContent =
    `🏛️ ${currentUser.roleLabel || "Staf Dinas Pariwisata"} • ${currentUser.nama}`;

  let destinations = [];
  let activeTab = "destinasi";

  const kpiGrid = document.getElementById("adminKpiGrid");
  const tabCountDest = document.getElementById("tabCountDest");
  const tabCountRev = document.getElementById("tabCountRev");
  const resetDataBtn = document.getElementById("resetDataBtn");

  const searchInput = document.getElementById("adminSearchInput");
  const filterKat = document.getElementById("adminFilterKat");
  const filterWilayah = document.getElementById("adminFilterWilayah");
  const filterStatus = document.getElementById("adminFilterStatus");
  const tableCount = document.getElementById("adminTableCount");
  const tbody = document.getElementById("adminDestTbody");

  const revSearchInput = document.getElementById("revSearchInput");
  const revDestSidebar = document.getElementById("revDestSidebar");
  const revSideCount = document.getElementById("revSideCount");
  const revPaneTitle = document.getElementById("revPaneTitle");
  const revPaneSub = document.getElementById("revPaneSub");
  const revPaneCount = document.getElementById("revPaneCount");
  const revPaneDetailLink = document.getElementById("revPaneDetailLink");
  const revFilterChips = Array.from(
    document.querySelectorAll("#revFilterChips [data-rev-filter]"),
  );
  const restoreReviewsBtn = document.getElementById("restoreReviewsBtn");
  const deletedRevCount = document.getElementById("deletedRevCount");
  const adminReviewsList = document.getElementById("adminReviewsList");

  let modSelectedDestId = "Semua";
  let modQuickFilter = "all";

  const adminChartsGrid = document.getElementById("adminChartsGrid");

  const modalBackdrop = document.getElementById("destModalBackdrop");
  const destModalTitle = document.getElementById("destModalTitle");
  const destForm = document.getElementById("destForm");
  const fDestId = document.getElementById("fDestId");
  const fNama = document.getElementById("fNama");
  const fKategori = document.getElementById("fKategori");
  const fStatus = document.getElementById("fStatus");
  const fWilayah = document.getElementById("fWilayah");
  const fKecamatan = document.getElementById("fKecamatan");
  const fAlamat = document.getElementById("fAlamat");
  const fHargaTiket = document.getElementById("fHargaTiket");
  const fEstimasi = document.getElementById("fEstimasi");
  const fDurasi = document.getElementById("fDurasi");
  const fJamBuka = document.getElementById("fJamBuka");
  const fFasilitas = document.getElementById("fFasilitas");
  const fFoto = document.getElementById("fFoto");
  const fFotoFile = document.getElementById("fFotoFile");
  const fDeskripsi = document.getElementById("fDeskripsi");

  async function reloadData() {
    const dataset = await AppUtils.loadDataset();
    destinations = dataset.destinasi || [];
    resetDataBtn.hidden = !AppUtils.hasCustomDestinationChanges();
    renderAll();
  }

  function renderKpis() {
    const total = destinations.length;
    const altCount = destinations.filter(
      (d) => d.status_popularitas === "alternatif",
    ).length;
    const popCount = total - altCount;
    const altPct = total ? Math.round((altCount / total) * 100) : 0;
    const jogjaCount = destinations.filter(
      (d) => d.kabupaten_kota === "Kota Yogyakarta",
    ).length;
    const slemanCount = total - jogjaCount;
    const avgCost = total
      ? Math.round(
          destinations.reduce((s, d) => s + Number(d.estimasi_biaya || 0), 0) /
            total,
        )
      : 0;
    const avgDur = total
      ? Math.round(
          destinations.reduce((s, d) => s + Number(d.durasi_menit || 0), 0) /
            total,
        )
      : 0;

    const allReviews = window.ReviewsStore
      ? ReviewsStore.getAllReviews(destinations)
      : [];
    const avgRating = allReviews.length
      ? (
          allReviews.reduce((s, r) => s + Number(r.rating || 0), 0) /
          allReviews.length
        ).toFixed(1)
      : "0.0";

    tabCountDest.textContent = String(total);
    tabCountRev.textContent = String(allReviews.length);

    kpiGrid.innerHTML = `
      <div class="admin-kpi-card">
        <div class="admin-kpi-label">Total Destinasi Aktif</div>
        <div class="admin-kpi-value">${total}</div>
        <div class="admin-kpi-sub">${jogjaCount} Kota Jogja • ${slemanCount} Sleman</div>
      </div>
      <div class="admin-kpi-card">
        <div class="admin-kpi-label">Rasio Tempat Tersembunyi</div>
        <div class="admin-kpi-value">${altCount} <span class="admin-kpi-accent">(${altPct}%)</span></div>
        <div class="admin-kpi-bar"><div style="width:${altPct}%"></div></div>
        <div class="admin-kpi-sub">${altCount} Tempat Tersembunyi vs ${popCount} Populer</div>
      </div>
      <div class="admin-kpi-card">
        <div class="admin-kpi-label">Ulasan &amp; Rating Pengunjung</div>
        <div class="admin-kpi-value">★ ${avgRating}</div>
        <div class="admin-kpi-sub">${allReviews.length} ulasan aktif terpantau</div>
      </div>
      <div class="admin-kpi-card">
        <div class="admin-kpi-label">Rata-rata Estimasi Biaya</div>
        <div class="admin-kpi-value">${AppUtils.formatEstimasi(avgCost)}</div>
        <div class="admin-kpi-sub">Durasi rata-rata ${AppUtils.formatDurasi(avgDur)}</div>
      </div>
    `;
  }

  function renderDestinationsTable() {
    const q = searchInput.value.trim().toLowerCase();
    const kat = filterKat.value;
    const wil = filterWilayah.value;
    const st = filterStatus.value;

    const filtered = destinations.filter((d) => {
      if (kat !== "Semua" && d.kategori !== kat) return false;
      if (wil !== "Semua" && d.kabupaten_kota !== wil) return false;
      if (st !== "Semua" && d.status_popularitas !== st) return false;
      if (q) {
        const hay =
          `${d.nama} ${d.kecamatan} ${d.kabupaten_kota} ${d.kategori}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    tableCount.textContent = `Menampilkan ${filtered.length} dari ${destinations.length} destinasi`;

    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align:center; padding: 36px 16px; color: var(--text-muted);">
            Tidak ada destinasi yang sesuai filter.
          </td>
        </tr>
      `;
      return;
    }

    const byId = new Map(destinations.map((d) => [d.id, d]));

    tbody.innerHTML = filtered
      .map((d) => {
        const isAlt = d.status_popularitas === "alternatif";
        return `
          <tr class="admin-dest-row" data-href="detail.html?id=${d.id}" title="Klik untuk membuka halaman detail ${h(d.nama)}">
            <td>
              <a href="detail.html?id=${d.id}" class="admin-dest-cell">
                <img src="${AppUtils.resolveImagePath(d)}" data-dest-id="${d.id}" alt="${h(d.nama)}" class="admin-thumb" loading="lazy" />
                <div style="min-width: 0;">
                  <div class="admin-dest-name">${h(d.nama)}</div>
                  <div class="admin-dest-loc">📍 ${h(d.kecamatan)}, ${h(d.kabupaten_kota)}</div>
                </div>
              </a>
            </td>
            <td><span class="badge badge-kategori">${h(d.kategori)}</span></td>
            <td>
              <div class="admin-price-main">${AppUtils.formatEstimasi(d.estimasi_biaya)}</div>
              <div class="admin-price-sub">Tiket ${AppUtils.formatRupiah(d.harga_tiket)} • ${AppUtils.formatDurasi(d.durasi_menit)}</div>
            </td>
            <td>
              <button type="button" class="admin-status-toggle ${isAlt ? "is-alt" : "is-pop"}" data-toggle-status="${d.id}" title="Klik untuk ubah status">
                ${isAlt ? "Tempat Tersembunyi" : "Populer"}
              </button>
            </td>
            <td>
              <div class="admin-row-actions">
                <button type="button" class="btn btn-outline btn-sm" data-edit-dest="${d.id}">✏️ Edit</button>
                <button type="button" class="btn btn-danger-outline btn-sm" data-del-dest="${d.id}">🗑️ Hapus</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    AppUtils.attachImageFallback(tbody, byId);
  }

  function highlightQuery(text, query) {
    const safe = h(text);
    if (!query) return safe;
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return safe.replace(
      new RegExp(`(${escaped})`, "gi"),
      '<mark class="mod-mark">$1</mark>',
    );
  }

  function renderReviewsTab() {
    if (!window.ReviewsStore) return;

    const delCount = ReviewsStore.getDeletedCount();
    deletedRevCount.textContent = String(delCount);
    restoreReviewsBtn.hidden = delCount === 0;

    revFilterChips.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.revFilter === modQuickFilter);
    });

    const q = revSearchInput.value.trim().toLowerCase();
    const allReviews = ReviewsStore.getAllReviews(destinations);

    const baseFiltered = allReviews.filter((r) => {
      if (modQuickFilter === "low" && Number(r.rating) > 3) return false;
      if (modQuickFilter === "user" && !r.isUserReview) return false;
      if (q) {
        const hay =
          `${r.nama} ${r.komentar} ${r.destinasiNama} ${r.destinasiKategori}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Hitung jumlah ulasan & bintang rendah per destinasi untuk daftar kiri
    const destRows = destinations
      .map((d) => {
        const list = baseFiltered.filter(
          (r) => Number(r.destinasiId) === Number(d.id),
        );
        const lowCount = list.filter((r) => Number(r.rating) <= 3).length;
        const avg = list.length
          ? (
              list.reduce((s, r) => s + Number(r.rating || 0), 0) / list.length
            ).toFixed(1)
          : null;
        return {
          id: String(d.id),
          nama: d.nama,
          count: list.length,
          lowCount,
          avg,
        };
      })
      .filter(
        (row) =>
          (!q && modQuickFilter === "all") ||
          row.count > 0 ||
          row.id === modSelectedDestId,
      );

    revSideCount.textContent = `${destRows.length} tempat`;

    revDestSidebar.innerHTML =
      `
        <button type="button" class="mod-dest-btn ${modSelectedDestId === "Semua" ? "active" : ""}" data-mod-dest-id="Semua">
          <span class="mod-dest-title">Semua Destinasi</span>
          <span class="mod-dest-meta">
            <span class="mod-dest-cnt">${baseFiltered.length}</span>
          </span>
        </button>
      ` +
      destRows
        .map(
          (row) => `
          <button type="button" class="mod-dest-btn ${modSelectedDestId === row.id ? "active" : ""}" data-mod-dest-id="${row.id}">
            <span class="mod-dest-title">${highlightQuery(row.nama, q)}</span>
            <span class="mod-dest-meta">
              ${row.lowCount > 0 ? `<span class="mod-low-flag" title="${row.lowCount} ulasan rating 1–3">${row.lowCount}!</span>` : ""}
              <span class="mod-dest-cnt">${row.count}</span>
            </span>
          </button>
        `,
        )
        .join("");

    const selectedDestObj =
      modSelectedDestId === "Semua"
        ? null
        : destinations.find((d) => String(d.id) === modSelectedDestId) || null;

    if (modSelectedDestId !== "Semua" && !selectedDestObj) {
      modSelectedDestId = "Semua";
    }

    const shown =
      modSelectedDestId === "Semua"
        ? baseFiltered
        : baseFiltered.filter(
            (r) => String(r.destinasiId) === modSelectedDestId,
          );

    revPaneTitle.textContent = selectedDestObj
      ? selectedDestObj.nama
      : "Semua Destinasi";
    if (q) {
      revPaneSub.textContent = `Menampilkan hasil yang cocok dengan "${revSearchInput.value.trim()}"`;
    } else if (selectedDestObj) {
      revPaneSub.textContent = `${selectedDestObj.kategori} · ${selectedDestObj.kecamatan}, ${selectedDestObj.kabupaten_kota}`;
    } else {
      revPaneSub.textContent =
        "Pilih destinasi di kolom kiri atau ketik kata kunci di atas";
    }

    if (selectedDestObj) {
      revPaneDetailLink.href = `detail.html?id=${selectedDestObj.id}`;
      revPaneDetailLink.hidden = false;
    } else {
      revPaneDetailLink.hidden = true;
    }
    revPaneCount.textContent = `${shown.length} ulasan`;

    if (shown.length === 0) {
      adminReviewsList.innerHTML = `
        <div class="mod-empty">
          <strong>Tidak ada ulasan yang cocok</strong>
          <p>Coba ubah kata kunci pencarian, ganti filter, atau pilih "Semua Destinasi" di sisi kiri.</p>
        </div>
      `;
      return;
    }

    adminReviewsList.innerHTML = shown
      .map((r) => {
        const photoUrl = r.foto && ReviewsStore.resolveReviewPhoto ? ReviewsStore.resolveReviewPhoto(r.foto) : "";
        const tagsHtml =
          Array.isArray(r.tags) && r.tags.length > 0
            ? `<div class="rev-card-tags" style="margin: 6px 0;">${r.tags.map((t) => `<span class="rev-card-tag">${h(t)}</span>`).join("")}</div>`
            : "";
        const photoHtml = photoUrl
          ? `<img src="${h(photoUrl)}" alt="Foto ulasan ${h(r.nama)}" class="mod-rev-thumb" loading="lazy" />`
          : "";
        const replyBoxHtml = r.staffReply
          ? `<div class="rev-staff-reply-box" style="margin-top:8px;">
              <div class="rev-staff-reply-head">
                <span class="rev-staff-reply-title">🏛️ Balasan Resmi · ${h(r.staffReplyBy || "Staf Dinas Pariwisata")} <span class="rev-verified-check">✓</span></span>
                ${r.staffReplyAt ? `<span class="rev-staff-reply-date">${h(r.staffReplyAt)}</span>` : ""}
              </div>
              <p class="rev-staff-reply-text">${h(r.staffReply)}</p>
            </div>`
          : "";
        return `
        <article class="mod-rev-card">
          <div class="mod-rev-body">
            <div class="mod-rev-top">
              <strong>${highlightQuery(r.nama, q)}</strong>
              <span class="rating-stars-inline">${ReviewsStore.renderStars(r.rating)}</span>
              <span class="admin-rev-date">${h(r.displayDate || r.tanggal)}</span>
              ${r.isUserReview ? '<span class="mod-new-pill">Baru</span>' : ""}
            </div>
            ${
              modSelectedDestId === "Semua"
                ? `<div class="mod-rev-place"><a href="detail.html?id=${r.destinasiId}">${highlightQuery(r.destinasiNama, q)}</a> <span>· ${h(r.destinasiKategori)}</span></div>`
                : ""
            }
            ${tagsHtml}
            <p class="mod-rev-text">${highlightQuery(r.komentar, q)}</p>
            ${photoHtml}
            ${replyBoxHtml}
          </div>
          <div class="mod-rev-act mod-rev-act-col">
            <button type="button" class="btn btn-outline btn-sm" data-mod-reply="${h(r.id)}" data-mod-dest="${r.destinasiId}" data-mod-current="${h(r.staffReply || "")}">
              💬 ${r.staffReply ? "Edit Balasan" : "Balas"}
            </button>
            <button type="button" class="btn btn-danger-outline btn-sm" data-mod-del="${h(r.id)}" data-mod-dest="${r.destinasiId}">
              Hapus
            </button>
          </div>
        </article>
      `;
      })
      .join("");
  }

  let analyticsWilayah = "Semua";
  let analyticsChartType = "line";

  function buildPolylinePath(points) {
    if (!points.length) return "";
    return points
      .map(
        (p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`,
      )
      .join(" ");
  }

  function buildPolyAreaPath(points, baseY) {
    if (!points.length) return "";
    const first = points[0];
    const last = points[points.length - 1];
    return `${buildPolylinePath(points)} L ${last.x.toFixed(1)} ${baseY.toFixed(1)} L ${first.x.toFixed(1)} ${baseY.toFixed(1)} Z`;
  }

  function renderAnalyticsTab() {
    const categories = [
      { key: "Alam", short: "Alam" },
      { key: "Budaya & Sejarah", short: "Budaya" },
      { key: "Edukasi", short: "Edukasi" },
      { key: "Keluarga", short: "Keluarga" },
      { key: "Kuliner", short: "Kuliner" },
      { key: "Kampung Wisata", short: "Kampung" },
    ];

    const scoped =
      analyticsWilayah === "Semua"
        ? destinations
        : destinations.filter((d) => d.kabupaten_kota === analyticsWilayah);

    const scopedTotal = scoped.length;
    const scopedAlt = scoped.filter(
      (d) => d.status_popularitas === "alternatif",
    ).length;
    const scopedPop = scopedTotal - scopedAlt;

    const katStats = categories.map((cat) => {
      const list = scoped.filter((d) => d.kategori === cat.key);
      const alt = list.filter(
        (d) => d.status_popularitas === "alternatif",
      ).length;
      const pop = list.length - alt;
      const avgCost = list.length
        ? Math.round(
            list.reduce((s, d) => s + Number(d.estimasi_biaya || 0), 0) /
              list.length,
          )
        : 0;
      const avgDur = list.length
        ? Math.round(
            list.reduce((s, d) => s + Number(d.durasi_menit || 0), 0) /
              list.length,
          )
        : 0;
      return {
        key: cat.key,
        short: cat.short,
        total: list.length,
        alt,
        pop,
        avgCost,
        avgDur,
      };
    });

    // ---------- Chart 1: Sebaran Kategori (Garis Tajam Editorial / Batang Vertikal Ramping) ----------
    const c1W = 880;
    const c1H = 264;
    const padL = 38;
    const padR = 24;
    const padT = 26;
    const padB = 38;
    const plotW = c1W - padL - padR;
    const plotH = c1H - padT - padB;
    const baseY = padT + plotH;

    const rawMaxCount = Math.max(4, ...katStats.map((s) => s.total));
    const yMaxCount = Math.ceil(rawMaxCount / 2) * 2;
    const yTicksCount = [0, yMaxCount / 2, yMaxCount];
    if (yMaxCount >= 4) {
      yTicksCount.splice(1, 0, yMaxCount / 4);
      yTicksCount.splice(3, 0, (yMaxCount * 3) / 4);
    }

    const stepX = plotW / Math.max(1, katStats.length);
    const totalPts = katStats.map((s, i) => ({
      x: padL + stepX * i + stepX / 2,
      y: baseY - (s.total / yMaxCount) * plotH,
      s,
    }));
    const altPts = katStats.map((s, i) => ({
      x: padL + stepX * i + stepX / 2,
      y: baseY - (s.alt / yMaxCount) * plotH,
      s,
    }));

    const gridLines1 = yTicksCount
      .map((val, idx) => {
        const y = baseY - (val / yMaxCount) * plotH;
        const label = Number.isInteger(val) ? String(val) : val.toFixed(1);
        const cls = idx === 0 ? "ed-baseline" : "ed-grid-line";
        return `
          <line x1="${padL}" y1="${y.toFixed(1)}" x2="${c1W - padR}" y2="${y.toFixed(1)}" class="${cls}" />
          <text x="${padL - 10}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" class="ed-tick">${label}</text>
        `;
      })
      .join("");

    let chart1Body = "";
    if (analyticsChartType === "line") {
      const nodes = totalPts
        .map((p, i) => {
          const ap = altPts[i];
          const hitX = padL + stepX * i;
          return `
            <g
              class="ed-col-group"
              tabindex="0"
              data-ed-chart="c1"
              data-ed-x="${(p.x / c1W) * 100}"
              data-ed-title="${h(p.s.key)}"
              data-ed-line1="Total ${p.s.total} destinasi · ${p.s.alt} tersembunyi, ${p.s.pop} populer"
              data-ed-line2="Rata-rata biaya ${AppUtils.formatEstimasi(p.s.avgCost)}"
            >
              <rect x="${hitX.toFixed(1)}" y="${padT}" width="${stepX.toFixed(1)}" height="${plotH}" fill="transparent" />
              <line x1="${p.x.toFixed(1)}" y1="${padT}" x2="${p.x.toFixed(1)}" y2="${baseY}" class="ed-crosshair" />
              <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.8" class="ed-dot-ink" />
              <text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle" class="ed-val-ink">${p.s.total}</text>
              <circle cx="${ap.x.toFixed(1)}" cy="${ap.y.toFixed(1)}" r="3.5" class="ed-dot-pine" />
              ${
                Math.abs(p.y - ap.y) > 15
                  ? `<text x="${ap.x.toFixed(1)}" y="${(ap.y + 15).toFixed(1)}" text-anchor="middle" class="ed-val-pine">${p.s.alt}</text>`
                  : ""
              }
              <text x="${p.x.toFixed(1)}" y="${c1H - 12}" text-anchor="middle" class="ed-cat-lbl">${h(p.s.short)}</text>
            </g>
          `;
        })
        .join("");

      chart1Body = `
        <path d="${buildPolyAreaPath(totalPts, baseY)}" fill="url(#edWashInk)" />
        <path d="${buildPolylinePath(totalPts)}" class="ed-line-ink" />
        <path d="${buildPolylinePath(altPts)}" class="ed-line-pine" />
        ${nodes}
      `;
    } else {
      const barW = Math.min(22, stepX * 0.2);
      chart1Body = katStats
        .map((s, i) => {
          const cx = padL + stepX * i + stepX / 2;
          const hAlt = (s.alt / yMaxCount) * plotH;
          const hPop = (s.pop / yMaxCount) * plotH;
          const xAlt = cx - barW - 2.5;
          const xPop = cx + 2.5;
          return `
            <g
              class="ed-col-group"
              tabindex="0"
              data-ed-chart="c1"
              data-ed-x="${(cx / c1W) * 100}"
              data-ed-title="${h(s.key)}"
              data-ed-line1="Total ${s.total} destinasi · ${s.alt} tersembunyi, ${s.pop} populer"
              data-ed-line2="Rata-rata biaya ${AppUtils.formatEstimasi(s.avgCost)}"
            >
              <rect x="${(padL + stepX * i).toFixed(1)}" y="${padT}" width="${stepX.toFixed(1)}" height="${plotH}" fill="transparent" />
              <rect x="${(padL + stepX * i + 6).toFixed(1)}" y="${padT}" width="${(stepX - 12).toFixed(1)}" height="${plotH}" rx="4" class="ed-hover-band" />
              <rect x="${xAlt.toFixed(1)}" y="${(baseY - hAlt).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0, hAlt).toFixed(1)}" rx="2" class="ed-bar-pine" />
              ${s.alt > 0 ? `<text x="${(xAlt + barW / 2).toFixed(1)}" y="${(baseY - hAlt - 6).toFixed(1)}" text-anchor="middle" class="ed-val-pine">${s.alt}</text>` : ""}
              <rect x="${xPop.toFixed(1)}" y="${(baseY - hPop).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0, hPop).toFixed(1)}" rx="2" class="ed-bar-stone" />
              ${s.pop > 0 ? `<text x="${(xPop + barW / 2).toFixed(1)}" y="${(baseY - hPop - 6).toFixed(1)}" text-anchor="middle" class="ed-val-muted">${s.pop}</text>` : ""}
              <text x="${cx.toFixed(1)}" y="${c1H - 12}" text-anchor="middle" class="ed-cat-lbl">${h(s.short)}</text>
            </g>
          `;
        })
        .join("");
    }

    // ---------- Chart 2: Grafik Naik-Turun Rata-Rata Biaya per Kategori ----------
    const c2W = 520;
    const c2H = 228;
    const p2L = 46;
    const p2R = 16;
    const p2T = 24;
    const p2B = 36;
    const w2 = c2W - p2L - p2R;
    const h2 = c2H - p2T - p2B;
    const base2Y = p2T + h2;

    const rawMaxCost = Math.max(40000, ...katStats.map((s) => s.avgCost));
    const yMaxCost = Math.ceil(rawMaxCost / 20000) * 20000;
    const costTicks = [
      0,
      yMaxCost * 0.25,
      yMaxCost * 0.5,
      yMaxCost * 0.75,
      yMaxCost,
    ];
    const step2X = w2 / Math.max(1, katStats.length);

    const costPts = katStats.map((s, i) => ({
      x: p2L + step2X * i + step2X / 2,
      y: base2Y - (s.avgCost / yMaxCost) * h2,
      s,
    }));

    const costGrid = costTicks
      .map((v, idx) => {
        const y = base2Y - (v / yMaxCost) * h2;
        const lbl = v === 0 ? "0" : `${Math.round(v / 1000)}rb`;
        return `
          <line x1="${p2L}" y1="${y.toFixed(1)}" x2="${c2W - p2R}" y2="${y.toFixed(1)}" class="${idx === 0 ? "ed-baseline" : "ed-grid-line"}" />
          <text x="${p2L - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" class="ed-tick">${lbl}</text>
        `;
      })
      .join("");

    const costNodes = costPts
      .map((p, i) => {
        const shortRp =
          p.s.avgCost > 0 ? `${Math.round(p.s.avgCost / 1000)}rb` : "0";
        return `
          <g
            class="ed-col-group"
            tabindex="0"
            data-ed-chart="c2"
            data-ed-x="${(p.x / c2W) * 100}"
            data-ed-title="${h(p.s.key)}"
            data-ed-line1="Rata-rata ${AppUtils.formatEstimasi(p.s.avgCost)} / orang"
            data-ed-line2="Durasi ideal ${p.s.avgDur > 0 ? AppUtils.formatDurasi(p.s.avgDur) : "-"}"
          >
            <rect x="${(p2L + step2X * i).toFixed(1)}" y="${p2T}" width="${step2X.toFixed(1)}" height="${h2}" fill="transparent" />
            <line x1="${p.x.toFixed(1)}" y1="${p2T}" x2="${p.x.toFixed(1)}" y2="${base2Y}" class="ed-crosshair" />
            <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.6" class="ed-dot-ink" />
            <text x="${p.x.toFixed(1)}" y="${(p.y - 9).toFixed(1)}" text-anchor="middle" class="ed-val-ink">${shortRp}</text>
            <text x="${p.x.toFixed(1)}" y="${c2H - 11}" text-anchor="middle" class="ed-cat-lbl">${h(p.s.short)}</text>
          </g>
        `;
      })
      .join("");

    const activeCosts = katStats.filter((s) => s.total > 0);
    const cheapestCat = activeCosts.length
      ? activeCosts.reduce((a, b) => (a.avgCost <= b.avgCost ? a : b))
      : null;
    const priciestCat = activeCosts.length
      ? activeCosts.reduce((a, b) => (a.avgCost >= b.avgCost ? a : b))
      : null;

    // ---------- Chart 3: Perbandingan Wilayah (Batang Vertikal Ramping + Proporsi) ----------
    const wilayahData = ["Kota Yogyakarta", "Sleman"].map((wil) => {
      const list = destinations.filter((d) => d.kabupaten_kota === wil);
      const alt = list.filter(
        (d) => d.status_popularitas === "alternatif",
      ).length;
      const pop = list.length - alt;
      return {
        wil,
        short: wil === "Kota Yogyakarta" ? "Kota Yogyakarta" : "Kab. Sleman",
        total: list.length,
        alt,
        pop,
      };
    });

    const maxWil = Math.max(
      4,
      ...wilayahData.map((w) => Math.max(w.alt, w.pop)),
    );
    const yMaxWil = Math.ceil(maxWil / 2) * 2;
    const c3W = 460;
    const c3H = 190;
    const p3L = 34;
    const p3R = 16;
    const p3T = 22;
    const p3B = 34;
    const w3 = c3W - p3L - p3R;
    const h3 = c3H - p3T - p3B;
    const base3Y = p3T + h3;
    const wilTicks = [0, yMaxWil / 2, yMaxWil];

    const wilGrid = wilTicks
      .map((v, idx) => {
        const y = base3Y - (v / yMaxWil) * h3;
        return `
          <line x1="${p3L}" y1="${y.toFixed(1)}" x2="${c3W - p3R}" y2="${y.toFixed(1)}" class="${idx === 0 ? "ed-baseline" : "ed-grid-line"}" />
          <text x="${p3L - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" class="ed-tick">${v}</text>
        `;
      })
      .join("");

    const wilStep = w3 / 2;
    const wilBars = wilayahData
      .map((w, i) => {
        const cx = p3L + wilStep * i + wilStep / 2;
        const bw = 28;
        const hAlt = (w.alt / yMaxWil) * h3;
        const hPop = (w.pop / yMaxWil) * h3;
        return `
          <g
            class="ed-col-group"
            tabindex="0"
            data-ed-chart="c3"
            data-ed-x="${(cx / c3W) * 100}"
            data-ed-title="${h(w.wil)}"
            data-ed-line1="${w.alt} tempat tersembunyi · ${w.pop} populer"
            data-ed-line2="Total ${w.total} destinasi terdaftar"
          >
            <rect x="${(p3L + wilStep * i).toFixed(1)}" y="${p3T}" width="${wilStep.toFixed(1)}" height="${h3}" fill="transparent" />
            <rect x="${(p3L + wilStep * i + 12).toFixed(1)}" y="${p3T}" width="${(wilStep - 24).toFixed(1)}" height="${h3}" rx="4" class="ed-hover-band" />
            <rect x="${(cx - bw - 4).toFixed(1)}" y="${(base3Y - hAlt).toFixed(1)}" width="${bw}" height="${Math.max(0, hAlt).toFixed(1)}" rx="2" class="ed-bar-pine" />
            <text x="${(cx - bw / 2 - 4).toFixed(1)}" y="${(base3Y - hAlt - 6).toFixed(1)}" text-anchor="middle" class="ed-val-pine">${w.alt}</text>
            <rect x="${(cx + 4).toFixed(1)}" y="${(base3Y - hPop).toFixed(1)}" width="${bw}" height="${Math.max(0, hPop).toFixed(1)}" rx="2" class="ed-bar-stone" />
            <text x="${(cx + bw / 2 + 4).toFixed(1)}" y="${(base3Y - hPop - 6).toFixed(1)}" text-anchor="middle" class="ed-val-muted">${w.pop}</text>
            <text x="${cx.toFixed(1)}" y="${c3H - 10}" text-anchor="middle" class="ed-cat-lbl">${h(w.short)}</text>
          </g>
        `;
      })
      .join("");

    const allTotal = destinations.length || 1;
    const allAlt = destinations.filter(
      (d) => d.status_popularitas === "alternatif",
    ).length;
    const allPop = destinations.length - allAlt;
    const allAltPct = Math.round((allAlt / allTotal) * 100);
    const allPopPct = 100 - allAltPct;

    adminChartsGrid.innerHTML = `
      <!-- Kontrol Filter Bersih -->
      <div class="ed-toolbar admin-chart-span-2">
        <div class="ed-seg-group" role="group" aria-label="Filter wilayah">
          ${["Semua", "Kota Yogyakarta", "Sleman"]
            .map(
              (wil) => `
            <button type="button" class="ed-seg-btn ${analyticsWilayah === wil ? "active" : ""}" data-an-wilayah="${h(wil)}">
              ${wil === "Semua" ? "Semua Wilayah" : h(wil)}
            </button>
          `,
            )
            .join("")}
        </div>

        <div class="ed-seg-group" role="group" aria-label="Tipe grafik">
          <button type="button" class="ed-seg-btn ${analyticsChartType === "line" ? "active" : ""}" data-an-type="line">
            Garis
          </button>
          <button type="button" class="ed-seg-btn ${analyticsChartType === "bar" ? "active" : ""}" data-an-type="bar">
            Batang
          </button>
        </div>
      </div>

      <!-- GRAFIK 1: Sebaran per Kategori -->
      <div class="info-card ed-chart-card admin-chart-span-2">
        <div class="ed-card-head">
          <div>
            <h2>Sebaran Destinasi per Kategori</h2>
            <p class="ed-card-sub">${analyticsWilayah === "Semua" ? "Kota Yogyakarta & Sleman" : h(analyticsWilayah)} · ${scopedTotal} destinasi (${scopedAlt} tersembunyi, ${scopedPop} populer)</p>
          </div>
          <div class="ed-legend">
            ${
              analyticsChartType === "line"
                ? '<span class="ed-leg"><i class="ed-sw-ink"></i>Total destinasi</span><span class="ed-leg"><i class="ed-sw-pine"></i>Tempat tersembunyi</span>'
                : '<span class="ed-leg"><i class="ed-sw-pine"></i>Tempat tersembunyi</span><span class="ed-leg"><i class="ed-sw-stone"></i>Populer</span>'
            }
          </div>
        </div>

        <div class="ed-stage">
          <div class="ed-tooltip" id="edTip-c1" hidden></div>
          <svg viewBox="0 0 ${c1W} ${c1H}" class="ed-svg" role="img" aria-label="Grafik sebaran destinasi per kategori">
            <defs>
              <linearGradient id="edWashInk" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="currentColor" stop-opacity="0.09" />
                <stop offset="100%" stop-color="currentColor" stop-opacity="0" />
              </linearGradient>
            </defs>
            ${gridLines1}
            ${chart1Body}
          </svg>
        </div>
      </div>

      <!-- GRAFIK 2: Profil Biaya per Kategori -->
      <div class="info-card ed-chart-card">
        <div class="ed-card-head">
          <div>
            <h2>Rata-Rata Biaya per Kategori</h2>
            <p class="ed-card-sub">Kisaran biaya kunjungan per orang (dalam rupiah)</p>
          </div>
        </div>

        <div class="ed-stage">
          <div class="ed-tooltip" id="edTip-c2" hidden></div>
          <svg viewBox="0 0 ${c2W} ${c2H}" class="ed-svg" role="img" aria-label="Grafik rata-rata biaya per kategori">
            <defs>
              <linearGradient id="edWashCost" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="currentColor" stop-opacity="0.08" />
                <stop offset="100%" stop-color="currentColor" stop-opacity="0" />
              </linearGradient>
            </defs>
            ${costGrid}
            <path d="${buildPolyAreaPath(costPts, base2Y)}" fill="url(#edWashCost)" />
            <path d="${buildPolylinePath(costPts)}" class="ed-line-ink" />
            ${costNodes}
          </svg>
        </div>

        ${
          cheapestCat && priciestCat
            ? `<p class="ed-footnote">Paling hemat: <strong>${h(cheapestCat.key)}</strong> (${AppUtils.formatEstimasi(cheapestCat.avgCost)}) · Tertinggi: <strong>${h(priciestCat.key)}</strong> (${AppUtils.formatEstimasi(priciestCat.avgCost)}).</p>`
            : ""
        }
      </div>

      <!-- GRAFIK 3: Pemerataan Wilayah -->
      <div class="info-card ed-chart-card">
        <div class="ed-card-head">
          <div>
            <h2>Pemerataan Kota Jogja &amp; Sleman</h2>
            <p class="ed-card-sub">Perbandingan tempat tersembunyi dan titik populer</p>
          </div>
          <div class="ed-legend">
            <span class="ed-leg"><i class="ed-sw-pine"></i>Tersembunyi</span>
            <span class="ed-leg"><i class="ed-sw-stone"></i>Populer</span>
          </div>
        </div>

        <div class="ed-stage">
          <div class="ed-tooltip" id="edTip-c3" hidden></div>
          <svg viewBox="0 0 ${c3W} ${c3H}" class="ed-svg" role="img" aria-label="Grafik batang perbandingan Kota Yogyakarta dan Sleman">
            ${wilGrid}
            ${wilBars}
          </svg>
        </div>

        <div class="ed-ratio-block">
          <div class="ed-ratio-head">
            <span><strong>${allAlt} tempat tersembunyi</strong> (${allAltPct}%)</span>
            <span>${allPop} populer (${allPopPct}%)</span>
          </div>
          <div class="ed-ratio-bar" aria-hidden="true">
            <div class="ed-ratio-pine" style="width:${allAltPct}%"></div>
            <div class="ed-ratio-stone" style="width:${allPopPct}%"></div>
          </div>
        </div>

        <p class="ed-footnote">
          Destinasi berstatus Tempat Tersembunyi otomatis mendapat bonus +5 poin pada halaman Rekomendasi agar kunjungan tidak menumpuk di pusat kota.
        </p>
      </div>
    `;

    // Interaksi filter wilayah & tipe grafik
    adminChartsGrid.querySelectorAll("[data-an-wilayah]").forEach((btn) => {
      btn.addEventListener("click", () => {
        analyticsWilayah = btn.dataset.anWilayah;
        renderAnalyticsTab();
      });
    });

    adminChartsGrid.querySelectorAll("[data-an-type]").forEach((btn) => {
      btn.addEventListener("click", () => {
        analyticsChartType = btn.dataset.anType;
        renderAnalyticsTab();
      });
    });

    // Floating tooltip halus tepat di atas kolom yang disorot
    adminChartsGrid.querySelectorAll("[data-ed-chart]").forEach((node) => {
      const tipEl = document.getElementById(`edTip-${node.dataset.edChart}`);
      if (!tipEl) return;

      const showTip = () => {
        const pct = Math.min(82, Math.max(18, Number(node.dataset.edX) || 50));
        tipEl.style.left = `${pct}%`;
        tipEl.innerHTML = `<strong>${h(node.dataset.edTitle)}</strong><span>${h(node.dataset.edLine1)}</span><small>${h(node.dataset.edLine2)}</small>`;
        tipEl.hidden = false;
      };
      const hideTip = () => {
        tipEl.hidden = true;
      };

      node.addEventListener("mouseenter", showTip);
      node.addEventListener("focus", showTip);
      node.addEventListener("click", showTip);
      node.addEventListener("mouseleave", hideTip);
      node.addEventListener("blur", hideTip);
    });
  }

  function renderAll() {
    renderKpis();
    renderDestinationsTable();
    renderReviewsTab();
    renderAnalyticsTab();
  }

  // ---------- Tab Switching ----------
  document.querySelectorAll("[data-admin-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = btn.dataset.adminTab;
      document.querySelectorAll("[data-admin-tab]").forEach((b) => {
        const active = b.dataset.adminTab === activeTab;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
      });
      document.getElementById("panelDestinasi").hidden =
        activeTab !== "destinasi";
      document.getElementById("panelUlasan").hidden = activeTab !== "ulasan";
      document.getElementById("panelAnalitik").hidden =
        activeTab !== "analitik";
    });
  });

  // ---------- Filter Events ----------
  [searchInput, filterKat, filterWilayah, filterStatus].forEach((el) => {
    el.addEventListener("input", renderDestinationsTable);
    el.addEventListener("change", renderDestinationsTable);
  });

  revSearchInput.addEventListener("input", renderReviewsTab);

  revFilterChips.forEach((btn) => {
    btn.addEventListener("click", () => {
      modQuickFilter = btn.dataset.revFilter;
      renderReviewsTab();
    });
  });

  revDestSidebar.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-mod-dest-id]");
    if (!btn) return;
    modSelectedDestId = btn.dataset.modDestId;
    renderReviewsTab();
  });

  // ---------- Table Row Actions (Delegation) ----------
  tbody.addEventListener("click", async (e) => {
    const toggleBtn = e.target.closest("[data-toggle-status]");
    if (toggleBtn) {
      const id = Number(toggleBtn.dataset.toggleStatus);
      const dest = destinations.find((d) => Number(d.id) === id);
      if (!dest) return;
      const nextStatus =
        dest.status_popularitas === "alternatif" ? "populer" : "alternatif";
      let updatedInDb = false;
      try {
        const res = await fetch("../backend/api/admin_destinations.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...dest,
            action: "update",
            id,
            kategori_id: Number(dest.kategori_id) || KATEGORI_ID_MAP[dest.kategori] || 1,
            status_popularitas: nextStatus,
          }),
        });
        const json = await res.json();
        if (res.ok && json.success) updatedInDb = true;
      } catch (_err) {}

      if (!updatedInDb) {
        AppUtils.toggleDestinationStatus(dest);
      }
      AppUtils.showToast(
        nextStatus === "alternatif"
          ? `${dest.nama} diubah jadi Tempat Tersembunyi${updatedInDb ? " (MySQL)" : ""}`
          : `${dest.nama} diubah jadi Destinasi Populer${updatedInDb ? " (MySQL)" : ""}`,
      );
      reloadData();
      return;
    }

    const editBtn = e.target.closest("[data-edit-dest]");
    if (editBtn) {
      const id = Number(editBtn.dataset.editDest);
      const dest = destinations.find((d) => Number(d.id) === id);
      if (dest) openDestModal(dest);
      return;
    }

    const delBtn = e.target.closest("[data-del-dest]");
    if (delBtn) {
      const id = Number(delBtn.dataset.delDest);
      const dest = destinations.find((d) => Number(d.id) === id);
      if (!dest) return;
      if (!window.confirm(`Hapus "${dest.nama}" dari daftar destinasi?`))
        return;

      let deletedInDb = false;
      try {
        const res = await fetch("../backend/api/admin_destinations.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "delete", id }),
        });
        const json = await res.json();
        if (res.ok && json.success) deletedInDb = true;
      } catch (_err) {}

      if (!deletedInDb) AppUtils.deleteCustomDestination(id);
      AppUtils.showToast(
        deletedInDb
          ? `🗑️ ${dest.nama} berhasil dihapus dari database MySQL!`
          : `🗑️ ${dest.nama} dihapus (mode lokal).`,
      );
      reloadData();
      return;
    }

    if (e.target.closest("a, button")) return;
    if (window.getSelection && window.getSelection().toString().trim()) return;
    const row = e.target.closest("tr[data-href]");
    if (row) {
      window.location.href = row.dataset.href;
    }
  });

  // ---------- Review Moderation Actions ----------
  adminReviewsList.addEventListener("click", (e) => {
    const replyBtn = e.target.closest("[data-mod-reply]");
    if (replyBtn) {
      const revId = replyBtn.dataset.modReply;
      const destId = Number(replyBtn.dataset.modDest);
      const currentReply = replyBtn.dataset.modCurrent || "";
      const nextReply = window.prompt(
        "Tulis Balasan Resmi Dinas Pariwisata (kosongkan lalu OK untuk menghapus balasan):",
        currentReply,
      );
      if (nextReply === null) return;
      ReviewsStore.replyReview(
        destId,
        revId,
        nextReply,
        currentUser.nama || "Staf Dinas Pariwisata",
      );
      AppUtils.showToast(
        nextReply.trim()
          ? "🏛️ Balasan resmi Dinas Pariwisata tersimpan!"
          : "Balasan resmi dihapus.",
      );
      renderReviewsTab();
      return;
    }

    const delBtn = e.target.closest("[data-mod-del]");
    if (!delBtn) return;
    const revId = delBtn.dataset.modDel;
    const destId = Number(delBtn.dataset.modDest);
    ReviewsStore.deleteReview(destId, revId);
    AppUtils.showToast("🗑️ Ulasan dihapus oleh Staf Dinas.");
    renderKpis();
    renderReviewsTab();
  });

  restoreReviewsBtn.addEventListener("click", () => {
    ReviewsStore.resetDeletedReviews();
    AppUtils.showToast("✅ Semua ulasan bawaan yang dihapus telah dipulihkan.");
    renderKpis();
    renderReviewsTab();
  });

  resetDataBtn.addEventListener("click", () => {
    if (
      !window.confirm(
        "Kembalikan seluruh daftar destinasi ke 25 data awal Expo?",
      )
    )
      return;
    AppUtils.resetCustomDestinations();
    AppUtils.showToast("✅ Data berhasil dikembalikan ke 25 destinasi awal.");
    reloadData();
  });

  // ---------- Modal Tambah / Edit Destinasi ----------
  function openDestModal(dest = null) {
    if (fFotoFile) fFotoFile.value = "";
    if (dest) {
      destModalTitle.textContent = `✏️ Edit: ${dest.nama}`;
      fDestId.value = String(dest.id);
      fNama.value = dest.nama || "";
      fKategori.value = dest.kategori || "Alam";
      fStatus.value = dest.status_popularitas || "alternatif";
      fWilayah.value = dest.kabupaten_kota || "Sleman";
      fKecamatan.value = dest.kecamatan || "";
      fAlamat.value = dest.alamat || "";
      fHargaTiket.value = Number(dest.harga_tiket || 0);
      fEstimasi.value = Number(dest.estimasi_biaya || 0);
      fDurasi.value = Number(dest.durasi_menit || 90);
      fJamBuka.value = dest.jam_buka || "08:00 - 17:00";
      fFasilitas.value = dest.fasilitas || "";
      fFoto.value = dest.foto || "";
      fDeskripsi.value = dest.deskripsi || "";
    } else {
      destModalTitle.textContent = "➕ Tambah Destinasi Wisata Baru";
      destForm.reset();
      fDestId.value = "";
      fStatus.value = "alternatif";
      fHargaTiket.value = 10000;
      fEstimasi.value = 25000;
      fDurasi.value = 90;
      fJamBuka.value = "08:00 - 17:00";
    }
    modalBackdrop.classList.add("open");
    modalBackdrop.setAttribute("aria-hidden", "false");
    setTimeout(() => fNama.focus(), 100);
  }

  function closeDestModal() {
    modalBackdrop.classList.remove("open");
    modalBackdrop.setAttribute("aria-hidden", "true");
  }

  document
    .getElementById("openAddDestBtn")
    .addEventListener("click", () => openDestModal(null));
  document
    .getElementById("closeDestModal")
    .addEventListener("click", closeDestModal);
  document
    .getElementById("cancelDestModal")
    .addEventListener("click", closeDestModal);
  modalBackdrop.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) closeDestModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalBackdrop.classList.contains("open"))
      closeDestModal();
  });

  // Upload foto lokal untuk destinasi baru (dikompres otomatis agar ringan di localStorage)
  fFotoFile.addEventListener("change", () => {
    const file = fFotoFile.files && fFotoFile.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 720;
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas
          .getContext("2d")
          .drawImage(img, 0, 0, canvas.width, canvas.height);
        fFoto.value = canvas.toDataURL("image/jpeg", 0.8);
        AppUtils.showToast("📷 Foto siap disimpan!");
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  destForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const isEdit = Boolean(fDestId.value);
    const payload = {
      id: Number(fDestId.value) || 0,
      kategori_id: KATEGORI_ID_MAP[fKategori.value] || 1,
      kategori: fKategori.value,
      nama: fNama.value,
      kabupaten_kota: fWilayah.value,
      kecamatan: fKecamatan.value,
      alamat: fAlamat.value,
      harga_tiket: Number(fHargaTiket.value) || 0,
      estimasi_biaya: Number(fEstimasi.value) || 0,
      durasi_menit: Number(fDurasi.value) || 90,
      jam_buka: fJamBuka.value,
      fasilitas: fFasilitas.value,
      foto: fFoto.value,
      deskripsi: fDeskripsi.value,
      status_popularitas: fStatus.value,
    };

    let savedInDb = false;
    try {
      const res = await fetch("../backend/api/admin_destinations.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          action: isEdit ? "update" : "create",
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) savedInDb = true;
    } catch (_err) {}

    if (!savedInDb) {
      AppUtils.saveCustomDestination(payload, destinations);
    }

    closeDestModal();
    AppUtils.showToast(
      isEdit
        ? `✅ Perubahan "${payload.nama}" berhasil disimpan!`
        : `🎉 Destinasi baru "${payload.nama}" berhasil ditambahkan!`,
    );
    reloadData();
  });

  window.addEventListener("jj:langchange", () => {
    renderAll();
  });

  window.addEventListener("jj:reviews-synced", () => {
    if (destinations.length > 0) {
      renderKpis();
      renderReviewsTab();
    }
  });

  await reloadData();

  // Jika datang dari tombol "Edit Destinasi" di halaman Detail (admin.html?edit=12)
  const params = new URLSearchParams(window.location.search);
  const editId = Number(params.get("edit"));
  if (editId) {
    const target = destinations.find((d) => Number(d.id) === editId);
    if (target) openDestModal(target);
  }
})();
