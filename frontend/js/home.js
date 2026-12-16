/**
 * Logika Halaman Beranda + Pencarian & Filter (index.html)
 * Mencakup K-01, K-02, dan K-05.
 */

(async function initHomePage() {
  AppUtils.initMobileNav();

  const dataset = await AppUtils.loadDataset();
  const destinations = dataset.destinasi || [];
  const categories = dataset.kategori || [];
  const destinationsById = new Map(destinations.map((d) => [d.id, d]));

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
  const resultsCount = document.getElementById('resultsCount');
  const emptyState = document.getElementById('emptyState');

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

    if (filtered.length === 0) {
      destinationsGrid.innerHTML = '';
      emptyState.hidden = false;
      return;
    }

    emptyState.hidden = true;
    destinationsGrid.innerHTML = filtered.map((d) => AppUtils.renderDestinationCard(d)).join('');
    AppUtils.attachImageFallback(destinationsGrid, destinationsById);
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

  window.addEventListener('jj:langchange', () => {
    renderCategoryChips();
    applyFilters();
  });

  renderCategoryChips();
  applyFilters();
})();
