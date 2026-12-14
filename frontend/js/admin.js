/**
 * Logika Halaman Dashboard Staf Dinas & Admin (admin.html)
 * Mencakup K-09 (Kunci Akses Peran) & K-10 (Kelola Destinasi, Status Hidden Gem, Moderasi Ulasan).
 */

(async function initAdminPage() {
  AppUtils.initMobileNav();

  const staffGuard = document.getElementById('staffGuard');
  const guardMessage = document.getElementById('guardMessage');
  const quickStaffDemoBtn = document.getElementById('quickStaffDemoBtn');
  const adminDashboard = document.getElementById('adminDashboard');

  const currentUser = window.AuthStore ? AuthStore.getUser() : null;
  const isStaff = window.AuthStore ? AuthStore.isStaff(currentUser) : false;

  if (!isStaff) {
    staffGuard.hidden = false;
    adminDashboard.hidden = true;
    if (currentUser) {
      guardMessage.innerHTML = `Kamu sedang masuk sebagai <strong>${AppUtils.escapeHtml(currentUser.nama)}</strong> (${AppUtils.escapeHtml(currentUser.roleLabel || 'Wisatawan')}). Dashboard pengelolaan data hanya terbuka untuk akun <strong>Staf Dinas</strong> atau <strong>Administrator</strong>.`;
    }
    if (quickStaffDemoBtn) {
      quickStaffDemoBtn.addEventListener('click', () => {
        const res = AuthStore.login('staf_dinpar', 'staf123', 'staf');
        if (res.ok) {
          window.location.reload();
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
    'Budaya & Sejarah': 2,
    Edukasi: 3,
    Keluarga: 4,
    Kuliner: 5,
    'Kampung Wisata': 6
  };

  document.getElementById('staffRoleEyebrow').textContent =
    `🏛️ ${currentUser.roleLabel || 'Staf Dinas Pariwisata'} • ${currentUser.nama}`;

  let destinations = [];
  let activeTab = 'destinasi';

  const kpiGrid = document.getElementById('adminKpiGrid');
  const tabCountDest = document.getElementById('tabCountDest');
  const tabCountRev = document.getElementById('tabCountRev');
  const resetDataBtn = document.getElementById('resetDataBtn');

  const searchInput = document.getElementById('adminSearchInput');
  const filterKat = document.getElementById('adminFilterKat');
  const filterWilayah = document.getElementById('adminFilterWilayah');
  const filterStatus = document.getElementById('adminFilterStatus');
  const tableCount = document.getElementById('adminTableCount');
  const tbody = document.getElementById('adminDestTbody');

  const revSearchInput = document.getElementById('revSearchInput');
  const revFilterDest = document.getElementById('revFilterDest');
  const restoreReviewsBtn = document.getElementById('restoreReviewsBtn');
  const deletedRevCount = document.getElementById('deletedRevCount');
  const adminReviewsList = document.getElementById('adminReviewsList');

  const adminChartsGrid = document.getElementById('adminChartsGrid');

  const modalBackdrop = document.getElementById('destModalBackdrop');
  const destModalTitle = document.getElementById('destModalTitle');
  const destForm = document.getElementById('destForm');
  const fDestId = document.getElementById('fDestId');
  const fNama = document.getElementById('fNama');
  const fKategori = document.getElementById('fKategori');
  const fStatus = document.getElementById('fStatus');
  const fWilayah = document.getElementById('fWilayah');
  const fKecamatan = document.getElementById('fKecamatan');
  const fAlamat = document.getElementById('fAlamat');
  const fHargaTiket = document.getElementById('fHargaTiket');
  const fEstimasi = document.getElementById('fEstimasi');
  const fDurasi = document.getElementById('fDurasi');
  const fJamBuka = document.getElementById('fJamBuka');
  const fFasilitas = document.getElementById('fFasilitas');
  const fFoto = document.getElementById('fFoto');
  const fFotoFile = document.getElementById('fFotoFile');
  const fDeskripsi = document.getElementById('fDeskripsi');

  async function reloadData() {
    const dataset = await AppUtils.loadDataset();
    destinations = dataset.destinasi || [];
    resetDataBtn.hidden = !AppUtils.hasCustomDestinationChanges();
    renderAll();
  }

  function renderKpis() {
    const total = destinations.length;
    const altCount = destinations.filter((d) => d.status_popularitas === 'alternatif').length;
    const popCount = total - altCount;
    const altPct = total ? Math.round((altCount / total) * 100) : 0;
    const jogjaCount = destinations.filter((d) => d.kabupaten_kota === 'Kota Yogyakarta').length;
    const slemanCount = total - jogjaCount;
    const avgCost = total
      ? Math.round(destinations.reduce((s, d) => s + Number(d.estimasi_biaya || 0), 0) / total)
      : 0;
    const avgDur = total
      ? Math.round(destinations.reduce((s, d) => s + Number(d.durasi_menit || 0), 0) / total)
      : 0;

    const allReviews = window.ReviewsStore ? ReviewsStore.getAllReviews(destinations) : [];
    const avgRating = allReviews.length
      ? (allReviews.reduce((s, r) => s + Number(r.rating || 0), 0) / allReviews.length).toFixed(1)
      : '0.0';

    tabCountDest.textContent = String(total);
    tabCountRev.textContent = String(allReviews.length);

    kpiGrid.innerHTML = `
      <div class="admin-kpi-card">
        <div class="admin-kpi-label">Total Destinasi Aktif</div>
        <div class="admin-kpi-value">${total}</div>
        <div class="admin-kpi-sub">${jogjaCount} Kota Jogja • ${slemanCount} Sleman</div>
      </div>
      <div class="admin-kpi-card">
        <div class="admin-kpi-label">Rasio Alternatif Hidden Gem</div>
        <div class="admin-kpi-value">${altCount} <span class="admin-kpi-accent">(${altPct}%)</span></div>
        <div class="admin-kpi-bar"><div style="width:${altPct}%"></div></div>
        <div class="admin-kpi-sub">${altCount} Hidden Gem vs ${popCount} Populer</div>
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
      if (kat !== 'Semua' && d.kategori !== kat) return false;
      if (wil !== 'Semua' && d.kabupaten_kota !== wil) return false;
      if (st !== 'Semua' && d.status_popularitas !== st) return false;
      if (q) {
        const hay = `${d.nama} ${d.kecamatan} ${d.kabupaten_kota} ${d.kategori}`.toLowerCase();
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
        const isAlt = d.status_popularitas === 'alternatif';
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
              <button type="button" class="admin-status-toggle ${isAlt ? 'is-alt' : 'is-pop'}" data-toggle-status="${d.id}" title="Klik untuk ubah status">
                ${isAlt ? '✨ Alternatif Hidden Gem' : '🔥 Populer'}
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
      .join('');

    AppUtils.attachImageFallback(tbody, byId);
  }

  function renderReviewsTab() {
    if (!window.ReviewsStore) return;

    const currentVal = revFilterDest.value || 'Semua';
    revFilterDest.innerHTML =
      '<option value="Semua">Semua Destinasi</option>' +
      destinations.map((d) => `<option value="${d.id}">${h(d.nama)}</option>`).join('');
    if ([...revFilterDest.options].some((o) => o.value === currentVal)) {
      revFilterDest.value = currentVal;
    }

    const delCount = ReviewsStore.getDeletedCount();
    deletedRevCount.textContent = String(delCount);
    restoreReviewsBtn.hidden = delCount === 0;

    const q = revSearchInput.value.trim().toLowerCase();
    const destIdFilter = revFilterDest.value;

    const reviews = ReviewsStore.getAllReviews(destinations).filter((r) => {
      if (destIdFilter !== 'Semua' && String(r.destinasiId) !== destIdFilter) return false;
      if (q) {
        const hay = `${r.nama} ${r.komentar} ${r.destinasiNama}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (reviews.length === 0) {
      adminReviewsList.innerHTML = `
        <div class="empty-state" style="padding: 36px 20px;">
          <h3>Tidak ada ulasan ditemukan</h3>
          <p>Coba ubah kata kunci pencarian atau pilih destinasi lain.</p>
        </div>
      `;
      return;
    }

    adminReviewsList.innerHTML = reviews
      .map(
        (r) => `
        <article class="admin-rev-item">
          <div class="admin-rev-main">
            <div class="admin-rev-top">
              <strong>${h(r.nama)}</strong>
              <span class="badge ${r.isUserReview ? 'badge-alternatif' : 'badge-kategori'}">${h(r.badge || 'Wisatawan')}</span>
              <span class="rating-stars-inline">${ReviewsStore.renderStars(r.rating)}</span>
              <span class="admin-rev-date">${h(r.tanggal)}</span>
            </div>
            <div class="admin-rev-dest">
              Destinasi: <a href="detail.html?id=${r.destinasiId}">${h(r.destinasiNama)}</a> (${h(r.destinasiKategori)})
            </div>
            <p class="admin-rev-text">${h(r.komentar)}</p>
          </div>
          <div class="admin-rev-actions">
            <button type="button" class="btn btn-danger-outline btn-sm" data-mod-del="${h(r.id)}" data-mod-dest="${r.destinasiId}">
              🗑️ Hapus
            </button>
          </div>
        </article>
      `
      )
      .join('');
  }

  function renderAnalyticsTab() {
    const categories = ['Alam', 'Budaya & Sejarah', 'Edukasi', 'Keluarga', 'Kuliner', 'Kampung Wisata'];
    const total = destinations.length || 1;

    const katRows = categories
      .map((kat) => {
        const list = destinations.filter((d) => d.kategori === kat);
        const alt = list.filter((d) => d.status_popularitas === 'alternatif').length;
        const pct = Math.round((list.length / total) * 100);
        return `
          <div class="chart-row">
            <div class="chart-row-head">
              <strong>${h(kat)}</strong>
              <span>${list.length} tempat (${alt} Hidden Gem)</span>
            </div>
            <div class="chart-track"><div class="chart-fill" style="width:${Math.max(pct, list.length ? 8 : 0)}%"></div></div>
          </div>
        `;
      })
      .join('');

    const wilayahList = ['Kota Yogyakarta', 'Sleman'];
    const wilRows = wilayahList
      .map((wil) => {
        const list = destinations.filter((d) => d.kabupaten_kota === wil);
        const alt = list.filter((d) => d.status_popularitas === 'alternatif').length;
        const pop = list.length - alt;
        const altPct = list.length ? Math.round((alt / list.length) * 100) : 0;
        return `
          <div class="chart-row">
            <div class="chart-row-head">
              <strong>${h(wil)}</strong>
              <span>${list.length} total • ${alt} Hidden Gem (${altPct}%) • ${pop} Populer</span>
            </div>
            <div class="chart-track chart-track-dual">
              <div class="chart-fill chart-fill-alt" style="width:${altPct}%"></div>
            </div>
          </div>
        `;
      })
      .join('');

    adminChartsGrid.innerHTML = `
      <div class="info-card">
        <h2>📂 Sebaran Destinasi per Kategori</h2>
        <div class="chart-list">${katRows}</div>
      </div>
      <div class="info-card">
        <h2>🗺️ Pemerataan Wilayah (Hidden Gem vs Populer)</h2>
        <div class="chart-list">${wilRows}</div>
        <div class="admin-insight-box">
          <strong>💡 Manfaat untuk Dinas Pariwisata:</strong>
          Dengan menandai kampung wisata &amp; destinasi alam potensial sebagai <strong>Alternatif Hidden Gem</strong>,
          algoritma <em>Weighted Scoring (+5 poin)</em> otomatis mengarahkan wisatawan keluar dari titik padat seperti Malioboro &amp; Keraton.
        </div>
      </div>
    `;
  }

  function renderAll() {
    renderKpis();
    renderDestinationsTable();
    renderReviewsTab();
    renderAnalyticsTab();
  }

  // ---------- Tab Switching ----------
  document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.adminTab;
      document.querySelectorAll('[data-admin-tab]').forEach((b) => {
        const active = b.dataset.adminTab === activeTab;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      document.getElementById('panelDestinasi').hidden = activeTab !== 'destinasi';
      document.getElementById('panelUlasan').hidden = activeTab !== 'ulasan';
      document.getElementById('panelAnalitik').hidden = activeTab !== 'analitik';
    });
  });

  // ---------- Filter Events ----------
  [searchInput, filterKat, filterWilayah, filterStatus].forEach((el) => {
    el.addEventListener('input', renderDestinationsTable);
    el.addEventListener('change', renderDestinationsTable);
  });

  [revSearchInput, revFilterDest].forEach((el) => {
    el.addEventListener('input', renderReviewsTab);
    el.addEventListener('change', renderReviewsTab);
  });

  // ---------- Table Row Actions (Delegation) ----------
  tbody.addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('[data-toggle-status]');
    if (toggleBtn) {
      const id = Number(toggleBtn.dataset.toggleStatus);
      const dest = destinations.find((d) => Number(d.id) === id);
      if (!dest) return;
      const updated = AppUtils.toggleDestinationStatus(dest);
      AppUtils.showToast(
        updated.status_popularitas === 'alternatif'
          ? `✨ ${dest.nama} diubah jadi Alternatif Hidden Gem`
          : `🔥 ${dest.nama} diubah jadi Destinasi Populer`
      );
      reloadData();
      return;
    }

    const editBtn = e.target.closest('[data-edit-dest]');
    if (editBtn) {
      const id = Number(editBtn.dataset.editDest);
      const dest = destinations.find((d) => Number(d.id) === id);
      if (dest) openDestModal(dest);
      return;
    }

    const delBtn = e.target.closest('[data-del-dest]');
    if (delBtn) {
      const id = Number(delBtn.dataset.delDest);
      const dest = destinations.find((d) => Number(d.id) === id);
      if (!dest) return;
      if (!window.confirm(`Hapus "${dest.nama}" dari daftar destinasi?`)) return;
      AppUtils.deleteCustomDestination(id);
      AppUtils.showToast(`🗑️ ${dest.nama} dihapus (bisa dipulihkan via Reset Data).`);
      reloadData();
      return;
    }

    if (e.target.closest('a, button')) return;
    if (window.getSelection && window.getSelection().toString().trim()) return;
    const row = e.target.closest('tr[data-href]');
    if (row) {
      window.location.href = row.dataset.href;
    }
  });

  // ---------- Review Moderation Actions ----------
  adminReviewsList.addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-mod-del]');
    if (!delBtn) return;
    const revId = delBtn.dataset.modDel;
    const destId = Number(delBtn.dataset.modDest);
    ReviewsStore.deleteReview(destId, revId);
    AppUtils.showToast('🗑️ Ulasan dihapus oleh Staf Dinas.');
    renderKpis();
    renderReviewsTab();
  });

  restoreReviewsBtn.addEventListener('click', () => {
    ReviewsStore.resetDeletedReviews();
    AppUtils.showToast('✅ Semua ulasan bawaan yang dihapus telah dipulihkan.');
    renderKpis();
    renderReviewsTab();
  });

  resetDataBtn.addEventListener('click', () => {
    if (!window.confirm('Kembalikan seluruh daftar destinasi ke 25 data awal Expo?')) return;
    AppUtils.resetCustomDestinations();
    AppUtils.showToast('✅ Data berhasil dikembalikan ke 25 destinasi awal.');
    reloadData();
  });

  // ---------- Modal Tambah / Edit Destinasi ----------
  function openDestModal(dest = null) {
    if (dest) {
      destModalTitle.textContent = `✏️ Edit: ${dest.nama}`;
      fDestId.value = String(dest.id);
      fNama.value = dest.nama || '';
      fKategori.value = dest.kategori || 'Alam';
      fStatus.value = dest.status_popularitas || 'alternatif';
      fWilayah.value = dest.kabupaten_kota || 'Sleman';
      fKecamatan.value = dest.kecamatan || '';
      fAlamat.value = dest.alamat || '';
      fHargaTiket.value = Number(dest.harga_tiket || 0);
      fEstimasi.value = Number(dest.estimasi_biaya || 0);
      fDurasi.value = Number(dest.durasi_menit || 90);
      fJamBuka.value = dest.jam_buka || '08:00 - 17:00';
      fFasilitas.value = dest.fasilitas || '';
      fFoto.value = dest.foto || '';
      fDeskripsi.value = dest.deskripsi || '';
    } else {
      destModalTitle.textContent = '➕ Tambah Destinasi Wisata Baru';
      destForm.reset();
      fDestId.value = '';
      fStatus.value = 'alternatif';
      fHargaTiket.value = 10000;
      fEstimasi.value = 25000;
      fDurasi.value = 90;
      fJamBuka.value = '08:00 - 17:00';
    }
    modalBackdrop.classList.add('open');
    modalBackdrop.setAttribute('aria-hidden', 'false');
    setTimeout(() => fNama.focus(), 100);
  }

  function closeDestModal() {
    modalBackdrop.classList.remove('open');
    modalBackdrop.setAttribute('aria-hidden', 'true');
  }

  document.getElementById('openAddDestBtn').addEventListener('click', () => openDestModal(null));
  document.getElementById('closeDestModal').addEventListener('click', closeDestModal);
  document.getElementById('cancelDestModal').addEventListener('click', closeDestModal);
  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeDestModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalBackdrop.classList.contains('open')) closeDestModal();
  });

  // Upload foto lokal untuk destinasi baru (dikompres otomatis agar ringan di localStorage)
  fFotoFile.addEventListener('change', () => {
    const file = fFotoFile.files && fFotoFile.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 720;
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        fFoto.value = canvas.toDataURL('image/jpeg', 0.8);
        AppUtils.showToast('📷 Foto siap disimpan!');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  destForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const isEdit = Boolean(fDestId.value);
    const saved = AppUtils.saveCustomDestination(
      {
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
        status_popularitas: fStatus.value
      },
      destinations
    );
    closeDestModal();
    AppUtils.showToast(
      isEdit
        ? `✅ Perubahan "${saved.nama}" berhasil disimpan!`
        : `🎉 Destinasi baru "${saved.nama}" berhasil ditambahkan!`
    );
    reloadData();
  });

  await reloadData();

  // Jika datang dari tombol "Edit Destinasi" di halaman Detail (admin.html?edit=12)
  const params = new URLSearchParams(window.location.search);
  const editId = Number(params.get('edit'));
  if (editId) {
    const target = destinations.find((d) => Number(d.id) === editId);
    if (target) openDestModal(target);
  }
})();
