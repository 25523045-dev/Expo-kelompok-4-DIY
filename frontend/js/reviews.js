/**
 * ReviewsStore — Ulasan & Rating Pengunjung ala Google Maps (K-08)
 * Menyediakan ulasan awal realistis untuk 25 destinasi + penyimpanan komentar baru
 * dan tombol "Membantu" via localStorage.
 */

window.ReviewsStore = (() => {
  const USER_REVIEWS_KEY = "jj_user_reviews_v1";
  const LIKED_KEY = "jj_helpful_likes_v1";
  const DELETED_REVIEWS_KEY = "jj_deleted_reviews_v1";

  const AVATAR_COLORS = [
    "#5c3a21",
    "#c97a2b",
    "#2e6f56",
    "#3a5a8c",
    "#8c3b3b",
    "#6b4e71",
  ];

  // Ulasan khusus untuk beberapa destinasi utama
  const CUSTOM_SEEDS = {
    1: [
      {
        id: "s-1-1",
        nama: "Dimas Pratama",
        badge: "Local Guide • 24 ulasan",
        rating: 5,
        tipe: "Keluarga",
        tanggal: "2 minggu lalu",
        komentar:
          "Wajib dikunjungi kalau ke Jogja! Arsitektur Jawa klasiknya masih sangat terjaga, abdi dalem ramah, dan pas datang pagi bisa sekalian lihat pertunjukan karawitan.",
        helpful: 14,
      },
      {
        id: "s-1-2",
        nama: "Nadia Kusuma",
        badge: "Wisatawan",
        rating: 4,
        tipe: "Pasangan",
        tanggal: "1 bulan lalu",
        komentar:
          "Koleksi pusaka dan sejarah Kesultanannya lengkap banget. Saranku datang sebelum jam 10 pagi biar belum terlalu ramai rombongan wisata.",
        helpful: 9,
      },
      {
        id: "s-1-3",
        nama: "Rizky Hidayat",
        badge: "Local Guide • 11 ulasan",
        rating: 5,
        tipe: "Solo",
        tanggal: "2 bulan lalu",
        komentar:
          "Tiketnya terjangkau banget untuk wisata sejarah seikonik ini. Cocok banget dilanjut jalan kaki ke Taman Sari atau Pasar Ngasem.",
        helpful: 7,
      },
    ],
    2: [
      {
        id: "s-2-1",
        nama: "Aulia Rahmawati",
        badge: "Local Guide • 19 ulasan",
        rating: 5,
        tipe: "Teman",
        tanggal: "1 minggu lalu",
        komentar:
          "Spot fotonya estetik banget, terutama di kolam pemandian dan Sumur Gumuling. Pakai jasa pemandu lokal bikin cerita sejarahnya jauh lebih hidup!",
        helpful: 16,
      },
      {
        id: "s-2-2",
        nama: "Bagas Setiawan",
        badge: "Wisatawan",
        rating: 4,
        tipe: "Pasangan",
        tanggal: "3 minggu lalu",
        komentar:
          "Tempatnya unik dan teduh, cuma kalau akhir pekan agak antre di lorong bawah tanah. Pagi hari paling nyaman.",
        helpful: 6,
      },
    ],
    8: [
      {
        id: "s-8-1",
        nama: "Putri Wulandari",
        badge: "Local Guide • 32 ulasan",
        rating: 5,
        tipe: "Teman",
        tanggal: "5 hari lalu",
        komentar:
          "Suasana malam di Malioboro selalu ngangenin! Jalur pedestriannya luas, enak buat jalan santai sambil jajan di Teras Malioboro.",
        helpful: 21,
      },
      {
        id: "s-8-2",
        nama: "Hendra Wijaya",
        badge: "Wisatawan",
        rating: 4,
        tipe: "Keluarga",
        tanggal: "2 minggu lalu",
        komentar:
          "Kuliner dan oleh-oleh lengkap sekali. Kalau tidak suka keramaian pas weekend, bisa coba alternatif Pasar Ngasem atau Kampung Kauman dekat sini.",
        helpful: 12,
      },
    ],
    13: [
      {
        id: "s-13-1",
        nama: "Fajar Nugroho",
        badge: "Local Guide • 17 ulasan",
        rating: 5,
        tipe: "Teman",
        tanggal: "4 hari lalu",
        komentar:
          "Tempat tersembunyi terbaik buat lihat puncak Gunung Merapi dari jarak dekat! Datang jam 6 pagi pas cuaca cerah, pemandangannya luar biasa dan udaranya sejuk.",
        helpful: 18,
      },
      {
        id: "s-13-2",
        nama: "Sinta Dewi",
        badge: "Wisatawan",
        rating: 5,
        tipe: "Pasangan",
        tanggal: "3 minggu lalu",
        komentar:
          "Jauh lebih tenang dibanding spot populer lain. Ngopi hangat di warung pinggir gardu pandang sambil lihat Merapi benar-benar worth it.",
        helpful: 10,
      },
    ],
    14: [
      {
        id: "s-14-1",
        nama: "Keluarga Santoso",
        badge: "Local Guide • 15 ulasan",
        rating: 5,
        tipe: "Keluarga",
        tanggal: "1 minggu lalu",
        komentar:
          "Anak-anak betah banget main air di sungai yang jernih! Masuknya bayar sukarela, rumputnya hijau luas buat piknik santai bareng keluarga.",
        helpful: 19,
      },
      {
        id: "s-14-2",
        nama: "Rani Puspita",
        badge: "Wisatawan",
        rating: 5,
        tipe: "Teman",
        tanggal: "1 bulan lalu",
        komentar:
          "Adem banget suasananya. Makanan di kafe tepi sungainya juga ramah di kantong, pas buat healing singkat 2 jam di Sleman.",
        helpful: 11,
      },
    ],
    16: [
      {
        id: "s-16-1",
        nama: "Kevin Saputra",
        badge: "Local Guide • 40 ulasan",
        rating: 5,
        tipe: "Keluarga",
        tanggal: "6 hari lalu",
        komentar:
          "Megah luar biasa! Datang sekitar jam 3 sore supaya tidak terlalu panas dan dapat cahaya golden hour yang cantik banget untuk foto.",
        helpful: 24,
      },
      {
        id: "s-16-2",
        nama: "Maya Lestari",
        badge: "Wisatawan",
        rating: 5,
        tipe: "Pasangan",
        tanggal: "3 minggu lalu",
        komentar:
          "Kompleksnya sangat terawat dan bersih. Kalau mau suasana lebih tenang setelah dari sini, sekalian mampir ke Candi Ijo di atas bukit.",
        helpful: 13,
      },
    ],
    23: [
      {
        id: "s-23-1",
        nama: "Andi Kurniawan",
        badge: "Local Guide • 28 ulasan",
        rating: 5,
        tipe: "Keluarga",
        tanggal: "3 hari lalu",
        komentar:
          "Pisang goreng hangat, sayur lodeh, dan telur krispinya juara banget! Makan di saung pinggir sawah dengan angin sepoi-sepoi Kaliurang bikin betah.",
        helpful: 22,
      },
      {
        id: "s-23-2",
        nama: "Larasati Putri",
        badge: "Wisatawan",
        rating: 4,
        tipe: "Teman",
        tanggal: "2 minggu lalu",
        komentar:
          "Rasanya autentik masakan ndeso dan harganya murah banget. Cuma perlu datang lebih pagi kalau akhir pekan karena antreannya cepat panjang.",
        helpful: 9,
      },
    ],
  };

  // Generator ulasan bawaan realistis untuk destinasi lainnya agar seluruh 25 tempat punya komentar
  function buildDefaultSeeds(dest) {
    if (!dest) return [];
    if (CUSTOM_SEEDS[dest.id]) return CUSTOM_SEEDS[dest.id];

    const names = [
      ["Anisa Rahma", "Local Guide • 14 ulasan", "Teman"],
      ["Budi Santoso", "Wisatawan", "Keluarga"],
      ["Clara Wijaya", "Local Guide • 9 ulasan", "Pasangan"],
    ];
    const isAlt = dest.status_popularitas === "alternatif";
    const firstFacility = String(dest.fasilitas || "area parkir")
      .split(",")[0]
      .trim()
      .toLowerCase();

    return [
      {
        id: `s-${dest.id}-1`,
        nama: names[0][0],
        badge: names[0][1],
        rating: 5,
        tipe: names[0][2],
        tanggal: "1 minggu lalu",
        komentar: isAlt
          ? `${dest.nama} benar-benar tempat tersembunyi di ${dest.kecamatan}! Suasananya tenang, tidak berdesakan, dan biaya sekitar ${AppUtils.formatEstimasi(dest.estimasi_biaya)} sangat sepadan.`
          : `Pengalaman seru berkunjung ke ${dest.nama}! Lokasinya strategis di ${dest.kecamatan}, fasilitas seperti ${firstFacility} tertata rapi dan nyaman.`,
        helpful: 6 + (dest.id % 11),
      },
      {
        id: `s-${dest.id}-2`,
        nama: names[1][0],
        badge: names[1][1],
        rating: dest.id % 3 === 0 ? 4 : 5,
        tipe: names[1][2],
        tanggal: "3 minggu lalu",
        komentar: `Cocok banget buat kamu yang suka wisata ${String(dest.kategori || "wisata").toLowerCase()}. Durasi ${AppUtils.formatDurasi(dest.durasi_menit)} pas buat menikmati semua sudut tempat ini.`,
        helpful: 4 + (dest.id % 7),
      },
      {
        id: `s-${dest.id}-3`,
        nama: names[2][0],
        badge: names[2][1],
        rating: 4,
        tipe: names[2][2],
        tanggal: "1 bulan lalu",
        komentar: `Akses menuju ${dest.kecamatan}, ${dest.kabupaten_kota} mudah diikuti lewat Google Maps. Datang pagi saat baru buka (${dest.jam_buka}) supaya lebih sejuk dan leluasa foto-foto.`,
        helpful: 3 + (dest.id % 5),
      },
    ];
  }

  const STAFF_REPLIES_KEY = "jj_staff_replies_v1";

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_e) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_e) {}
  }

  function getUserReviewsMap() {
    return readJson(USER_REVIEWS_KEY, {});
  }

  function getLikedSet() {
    return new Set(readJson(LIKED_KEY, []));
  }

  function getDeletedSet() {
    return new Set(readJson(DELETED_REVIEWS_KEY, []));
  }

  function getLocalRepliesMap() {
    return readJson(STAFF_REPLIES_KEY, {});
  }

  const API_URL = "../backend/api/reviews.php";
  let dbReviewsMap = {};

  async function syncFromBackend() {
    try {
      const res = await fetch(API_URL, { cache: "no-store" });
      if (!res.ok) return false;
      const json = await res.json();
      if (!json.success || !Array.isArray(json.ulasan)) return false;

      const grouped = {};
      json.ulasan.forEach((r) => {
        const key = Number(r.destinasi_id);
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(r);
      });
      dbReviewsMap = grouped;
      window.dispatchEvent(new CustomEvent("jj:reviews-synced"));
      return true;
    } catch (_e) {
      return false;
    }
  }
  syncFromBackend();

  function formatRelativeTime(review) {
    const isEn = window.AppUtils && AppUtils.isEn && AppUtils.isEn();
    const ts = Number(review && review.createdTs);
    if (!ts || Number.isNaN(ts)) {
      return (review && review.tanggal) || (isEn ? "Just now" : "Baru saja");
    }
    const diffSec = Math.floor((Date.now() - ts) / 1000);
    if (diffSec < 60) return isEn ? "Just now" : "Baru saja";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return isEn ? `${diffMin}m ago` : `${diffMin} menit lalu`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return isEn ? `${diffHr}h ago` : `${diffHr} jam lalu`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay === 1) return isEn ? "Yesterday" : "Kemarin";
    if (diffDay < 7) return isEn ? `${diffDay} days ago` : `${diffDay} hari lalu`;
    return (review && review.tanggal) || new Date(ts).toLocaleDateString(isEn ? "en-US" : "id-ID", { day: "numeric", month: "short", year: "numeric" });
  }

  function resolveReviewPhoto(foto) {
    const f = String(foto || "").trim();
    if (!f) return "";
    if (/^(https?:|data:image\/|\.\.\/|\/)/i.test(f)) return f;
    return `../${f}`;
  }

  function getReviews(dest) {
    const userMap = getUserReviewsMap();
    const userList = Array.isArray(userMap[dest.id]) ? userMap[dest.id] : [];
    const seeds = buildDefaultSeeds(dest);
    const liked = getLikedSet();
    const deleted = getDeletedSet();
    const localReplies = getLocalRepliesMap();

    const dbList = Array.isArray(dbReviewsMap[dest.id])
      ? dbReviewsMap[dest.id]
      : [];
    return [...dbList, ...userList, ...seeds]
      .filter((r) => !deleted.has(r.id))
      .map((r) => {
        const isDb = String(r.id).startsWith("db-");
        const localRep = localReplies[String(r.id)];
        const staffReply = (r.staffReply || (localRep && localRep.text) || "").trim();
        const staffReplyBy = (r.staffReplyBy || (localRep && localRep.by) || "Staf Dinas Pariwisata").trim();
        const staffReplyAt = (r.staffReplyAt || (localRep && localRep.at) || "").trim();
        const baseHelpful = Math.max(0, Number(r.helpful || 0));
        return {
          ...r,
          avatar: r.avatar || "",
          tags: Array.isArray(r.tags) ? r.tags : [],
          foto: r.foto || "",
          staffReply,
          staffReplyBy,
          staffReplyAt,
          displayDate: formatRelativeTime(r),
          isUserReview: String(r.id).startsWith("u-") || isDb,
          liked: liked.has(r.id),
          // Fix double-count: ulasan MySQL (db-) sudah menyimpan hitungan asli di server
          helpfulCount: isDb
            ? baseHelpful
            : baseHelpful + (liked.has(r.id) ? 1 : 0),
        };
      });
  }

  function deleteReview(destId, reviewId) {
    const idStr = String(reviewId);
    if (idStr.startsWith("db-")) {
      if (Array.isArray(dbReviewsMap[destId])) {
        dbReviewsMap[destId] = dbReviewsMap[destId].filter(
          (r) => String(r.id) !== idStr,
        );
      }
      // Gunakan POST action=delete agar 100% aman dari blokir method DELETE di shared hosting
      fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id: idStr }),
      }).catch(() => {});
      return true;
    }
    const map = getUserReviewsMap();
    if (Array.isArray(map[destId])) {
      const next = map[destId].filter((r) => String(r.id) !== idStr);
      if (next.length !== map[destId].length) {
        map[destId] = next;
        writeJson(USER_REVIEWS_KEY, map);
        return true;
      }
    }
    const deleted = getDeletedSet();
    deleted.add(idStr);
    writeJson(DELETED_REVIEWS_KEY, Array.from(deleted));
    return true;
  }

  function replyReview(destId, reviewId, replyText, staffName = "Staf Dinas Pariwisata") {
    const idStr = String(reviewId);
    const cleanReply = String(replyText || "").trim().slice(0, 500);
    const cleanBy = String(staffName || "Staf Dinas Pariwisata").trim().slice(0, 100);
    const nowLabel = new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    if (idStr.startsWith("db-")) {
      const list = dbReviewsMap[destId];
      if (Array.isArray(list)) {
        const target = list.find((r) => String(r.id) === idStr);
        if (target) {
          target.staffReply = cleanReply;
          target.staffReplyBy = cleanReply ? cleanBy : "";
          target.staffReplyAt = cleanReply ? nowLabel : "";
        }
      }
      fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reply",
          id: idStr,
          reply: cleanReply,
          reply_by: cleanBy,
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (json && json.success) {
            window.dispatchEvent(new CustomEvent("jj:reviews-synced"));
          }
        })
        .catch(() => {});
      return true;
    }

    const replies = getLocalRepliesMap();
    if (cleanReply) {
      replies[idStr] = { text: cleanReply, by: cleanBy, at: nowLabel };
    } else {
      delete replies[idStr];
    }
    writeJson(STAFF_REPLIES_KEY, replies);
    window.dispatchEvent(new CustomEvent("jj:reviews-synced"));
    return true;
  }

  function getAllReviews(destinations) {
    const all = [];
    (destinations || []).forEach((dest) => {
      getReviews(dest).forEach((rev) => {
        all.push({
          ...rev,
          destinasiId: dest.id,
          destinasiNama: dest.nama,
          destinasiKategori: dest.kategori,
        });
      });
    });
    return all.sort((a, b) => Number(b.isUserReview) - Number(a.isUserReview));
  }

  function getDeletedCount() {
    return getDeletedSet().size;
  }

  function resetDeletedReviews() {
    try {
      localStorage.removeItem(DELETED_REVIEWS_KEY);
    } catch (_e) {}
  }

  function addReview(destId, { nama, rating, tipe, komentar, tags = [], foto = "" }) {
    const activeUser = window.AuthStore ? AuthStore.getUser() : null;
    const badge = activeUser
      ? activeUser.provider === "google"
        ? "Akun Google"
        : activeUser.roleLabel || "Wisatawan Terverifikasi"
      : "Pengunjung Baru";
    const avatar = (activeUser && activeUser.avatar) || "";
    const cleanTags = Array.isArray(tags)
      ? tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 5)
      : [];
    const cleanFoto = String(foto || "").trim();

    const map = getUserReviewsMap();
    const list = Array.isArray(map[destId]) ? map[destId] : [];
    const entry = {
      id: `u-${destId}-${Date.now()}`,
      nama: String(nama).trim().slice(0, 50),
      badge,
      avatar,
      rating: Math.min(5, Math.max(1, Number(rating) || 5)),
      tipe: String(tipe || "Wisatawan"),
      tags: cleanTags,
      foto: cleanFoto,
      createdTs: Date.now(),
      tanggal: "Baru saja",
      komentar: String(komentar).trim().slice(0, 400),
      helpful: 0,
      staffReply: "",
      staffReplyBy: "",
      staffReplyAt: "",
    };
    map[destId] = [entry, ...list];
    writeJson(USER_REVIEWS_KEY, map);
    fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create",
        destinasi_id: Number(destId),
        nama: entry.nama,
        badge: entry.badge,
        avatar: entry.avatar,
        rating: entry.rating,
        tipe: entry.tipe,
        tags: entry.tags,
        foto: entry.foto,
        komentar: entry.komentar,
      }),
    })
      .then((res) => res.json())
      .then((json) => {
        if (json && json.success && json.ulasan) {
          // Hapus salinan sementara di localStorage agar tidak dobel dengan data MySQL
          const latest = getUserReviewsMap();
          if (Array.isArray(latest[destId])) {
            latest[destId] = latest[destId].filter((r) => r.id !== entry.id);
            writeJson(USER_REVIEWS_KEY, latest);
          }
          if (!Array.isArray(dbReviewsMap[destId])) dbReviewsMap[destId] = [];
          dbReviewsMap[destId] = [json.ulasan, ...dbReviewsMap[destId]];
          window.dispatchEvent(new CustomEvent("jj:reviews-synced"));
        }
      })
      .catch(() => {});
    return entry;
  }

  function toggleHelpful(reviewId) {
    const idStr = String(reviewId);
    const liked = getLikedSet();
    const willLike = !liked.has(idStr);
    if (willLike) liked.add(idStr);
    else liked.delete(idStr);
    writeJson(LIKED_KEY, Array.from(liked));

    if (idStr.startsWith("db-")) {
      const delta = willLike ? 1 : -1;
      // Update optimis langsung di memori
      Object.values(dbReviewsMap).forEach((arr) => {
        if (!Array.isArray(arr)) return;
        const found = arr.find((r) => String(r.id) === idStr);
        if (found) {
          found.helpful = Math.max(0, Number(found.helpful || 0) + delta);
        }
      });
      fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "helpful", id: idStr, delta }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (json && json.success && typeof json.helpful === "number") {
            Object.values(dbReviewsMap).forEach((arr) => {
              if (!Array.isArray(arr)) return;
              const found = arr.find((r) => String(r.id) === idStr);
              if (found) found.helpful = json.helpful;
            });
            window.dispatchEvent(new CustomEvent("jj:reviews-synced"));
          }
        })
        .catch(() => {});
    }
    return willLike;
  }

  function getSummary(dest) {
    const list = getReviews(dest);
    const dist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let sum = 0;
    for (const r of list) {
      const k = Math.min(5, Math.max(1, Math.round(r.rating)));
      dist[k] += 1;
      sum += r.rating;
    }
    const count = list.length;
    const avg = count ? Math.round((sum / count) * 10) / 10 : 0;
    return { avg, count, dist };
  }

  function getAvatarColor(name) {
    let hash = 0;
    for (let i = 0; i < name.length; i++)
      hash = (hash * 31 + name.charCodeAt(i)) % 997;
    return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
  }

  function getInitials(name) {
    const parts = String(name || "W")
      .trim()
      .split(/\s+/);
    return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase() || "W";
  }

  function renderStars(rating) {
    const full = Math.round(Number(rating) || 0);
    return "★".repeat(full) + "☆".repeat(Math.max(0, 5 - full));
  }

  return {
    getReviews,
    addReview,
    deleteReview,
    replyReview,
    getAllReviews,
    getDeletedCount,
    resetDeletedReviews,
    toggleHelpful,
    getSummary,
    getAvatarColor,
    getInitials,
    resolveReviewPhoto,
    formatRelativeTime,
    syncFromBackend,
    renderStars,
  };
})();
