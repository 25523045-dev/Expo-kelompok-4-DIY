/**
 * AuthStore — Sistem Akun, Profil Bulat Navbar, Foto Profil & Destinasi Favorit
 * Mendukung akun Wisatawan (Daftar & Masuk) dan Staf Dinas/Admin (demo K-09).
 * Tersimpan di localStorage agar tetap login saat pindah halaman atau refresh.
 */

window.AuthStore = (() => {
  const SESSION_KEY = "jj_active_account_v1";
  const ACCOUNTS_KEY = "jj_registered_accounts_v1";
  const FAVS_KEY = "jj_favorites_v1";
  const GOOGLE_CID_KEY = "jj_google_client_id_v1";
  const AUTH_API = "../backend/api/auth.php";
  const FAV_API = "../backend/api/favorites.php";

  function syncAuth(payload) {
    return fetch(AUTH_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify(payload),
    })
      .then((r) => r.json())
      .catch(() => null);
  }

  function syncFavoritesFromBackend(user = getUser()) {
    if (!user || !user.username) return;
    fetch(`${FAV_API}?username=${encodeURIComponent(user.username)}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((json) => {
        if (json && json.ok && Array.isArray(json.favorites)) {
          writeJson(FAVS_KEY, json.favorites);
        }
      })
      .catch(() => {});
  }
  syncFavoritesFromBackend();

  // Tempel Client ID resmi dari Google Cloud Console di sini agar langsung aktif di semua device/tim
  // Contoh: '1234567890-abcdefg.apps.googleusercontent.com'
  const GOOGLE_CLIENT_ID =
    "951391724068-3nc446t5lf17kn3os9o0erumqjkgu31q.apps.googleusercontent.com";

  function getGoogleClientId() {
    if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_ID.trim())
      return GOOGLE_CLIENT_ID.trim();
    try {
      return (localStorage.getItem(GOOGLE_CID_KEY) || "").trim();
    } catch (_e) {
      return "";
    }
  }

  function setGoogleClientId(clientId) {
    try {
      localStorage.setItem(GOOGLE_CID_KEY, String(clientId || "").trim());
    } catch (_e) {}
  }

  function decodeGoogleJwt(credential) {
    const parts = String(credential || "").split(".");
    if (parts.length < 2) throw new Error("Token Google tidak valid");
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join(""),
    );
    return JSON.parse(jsonPayload);
  }

  const DEFAULT_ACCOUNTS = [
    {
      username: "wisatawan",
      email: "wisatawan@jogja.id",
      password: "jogja2026",
      nama: "Nasywan Kuswanto",
      role: "wisatawan",
      roleLabel: "Wisatawan",
      avatar: "",
    },
    {
      username: "staf_dinpar",
      email: "staf@dinpar.jogjaprov.go.id",
      password: "staf123",
      nama: "Staf Dinas Pariwisata",
      role: "staf",
      roleLabel: "Staf Dinas Pariwisata",
      avatar: "",
    },
    {
      username: "admin",
      email: "admin@jogjajelajah.id",
      password: "admin123",
      nama: "Administrator Sistem",
      role: "admin",
      roleLabel: "Administrator",
      avatar: "",
    },
  ];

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

  function getAccounts() {
    const saved = readJson(ACCOUNTS_KEY, null);
    if (!Array.isArray(saved) || saved.length === 0) {
      writeJson(ACCOUNTS_KEY, DEFAULT_ACCOUNTS);
      return DEFAULT_ACCOUNTS.slice();
    }
    return saved;
  }

  function getUser() {
    return readJson(SESSION_KEY, null);
  }

  function isStaff(user = getUser()) {
    return Boolean(user && (user.role === "staf" || user.role === "admin"));
  }

  function saveSession(user) {
    const safeUser = {
      username: user.username,
      email: user.email,
      nama: user.nama,
      role: user.role,
      roleLabel:
        user.roleLabel ||
        (user.role === "wisatawan" ? "Wisatawan" : "Staf Dinas"),
      avatar: user.avatar || "",
    };
    writeJson(SESSION_KEY, safeUser);
    return safeUser;
  }

  function login(identifier, password, expectedRole = null) {
    const cleanId = String(identifier || "")
      .trim()
      .toLowerCase();
    const cleanPass = String(password || "");
    if (!cleanId || !cleanPass) {
      return { ok: false, message: "Mohon isi email/username dan kata sandi." };
    }

    const accounts = getAccounts();
    const found = accounts.find(
      (a) =>
        a.username.toLowerCase() === cleanId ||
        (a.email && a.email.toLowerCase() === cleanId),
    );

    if (!found || found.password !== cleanPass) {
      return {
        ok: false,
        message: "Email/username atau kata sandi tidak cocok.",
      };
    }

    if (expectedRole === "staf" && found.role === "wisatawan") {
      return {
        ok: false,
        message:
          "Akun ini terdaftar sebagai Wisatawan. Silakan masuk melalui tab Wisatawan.",
      };
    }

    const session = saveSession(found);
    syncAuth({
      action: "login",
      identifier: cleanId,
      password: cleanPass,
      expectedRole: expectedRole || "",
    }).then(() => syncFavoritesFromBackend(session));
    return { ok: true, user: session };
  }

  function register({ nama, email, password }) {
    const cleanName = String(nama || "")
      .trim()
      .slice(0, 50);
    const cleanEmail = String(email || "")
      .trim()
      .toLowerCase();
    const cleanPass = String(password || "");

    if (cleanName.length < 2) {
      return { ok: false, message: "Nama lengkap minimal 2 karakter." };
    }
    if (!cleanEmail || !cleanEmail.includes("@")) {
      return { ok: false, message: "Masukkan alamat email yang valid." };
    }
    if (cleanPass.length < 6) {
      return { ok: false, message: "Kata sandi minimal 6 karakter." };
    }

    const accounts = getAccounts();
    if (accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
      return {
        ok: false,
        message: "Email ini sudah terdaftar. Silakan langsung masuk.",
      };
    }

    const username =
      cleanEmail.split("@")[0].replace(/[^a-z0-9_]/g, "") ||
      `user${Date.now()}`;
    const newAccount = {
      username,
      email: cleanEmail,
      password: cleanPass,
      nama: cleanName,
      role: "wisatawan",
      roleLabel: "Wisatawan",
      avatar: "",
    };
    accounts.push(newAccount);
    writeJson(ACCOUNTS_KEY, accounts);
    const session = saveSession(newAccount);
    syncAuth({
      action: "register",
      nama: cleanName,
      email: cleanEmail,
      password: cleanPass,
    });
    return { ok: true, user: session };
  }

  function loginWithGoogle({ nama, email, avatar = "" }) {
    const cleanEmail = String(email || "")
      .trim()
      .toLowerCase();
    const cleanName =
      String(nama || "")
        .trim()
        .slice(0, 50) || cleanEmail.split("@")[0];
    if (!cleanEmail || !cleanEmail.includes("@")) {
      return {
        ok: false,
        message: "Masukkan alamat email Google (@gmail.com) yang valid.",
      };
    }

    const accounts = getAccounts();
    let found = accounts.find(
      (a) => a.email && a.email.toLowerCase() === cleanEmail,
    );
    if (!found) {
      found = {
        username:
          cleanEmail.split("@")[0].replace(/[^a-z0-9_]/g, "") ||
          `google_${Date.now()}`,
        email: cleanEmail,
        password: "",
        nama: cleanName,
        role: "wisatawan",
        roleLabel: "Akun Google",
        provider: "google",
        avatar,
      };
      accounts.push(found);
      writeJson(ACCOUNTS_KEY, accounts);
    } else {
      found.nama = cleanName || found.nama;
      found.roleLabel = "Akun Google";
      if (avatar) found.avatar = avatar;
      writeJson(ACCOUNTS_KEY, accounts);
    }

    const session = saveSession(found);
    syncAuth({
      action: "google",
      nama: cleanName,
      email: cleanEmail,
      avatar,
    }).then(() => syncFavoritesFromBackend(session));
    return { ok: true, user: session };
  }

  function updateAvatar(dataUrl) {
    const current = getUser();
    if (!current) return null;
    current.avatar = dataUrl;
    writeJson(SESSION_KEY, current);

    const accounts = getAccounts();
    const idx = accounts.findIndex((a) => a.username === current.username);
    if (idx !== -1) {
      accounts[idx].avatar = dataUrl;
      writeJson(ACCOUNTS_KEY, accounts);
    }
    syncAuth({ action: "avatar", username: current.username, avatar: dataUrl });
    return current;
  }

  function logout() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (_e) {}
  }

  function getInitials(name) {
    const parts = String(name || "U")
      .trim()
      .split(/\s+/);
    return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase() || "U";
  }

  // ---------- Destinasi Favorit (⭐) ----------
  function getFavorites() {
    const list = readJson(FAVS_KEY, []);
    return Array.isArray(list) ? list.map(Number) : [];
  }

  function isFavorite(destId) {
    return getFavorites().includes(Number(destId));
  }

  function toggleFavorite(destId) {
    const id = Number(destId);
    const set = new Set(getFavorites());
    if (set.has(id)) set.delete(id);
    else set.add(id);
    writeJson(FAVS_KEY, Array.from(set));
    const activeUser = getUser();
    if (activeUser && activeUser.username) {
      fetch(FAV_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          username: activeUser.username,
          destinasi_id: id,
        }),
      }).catch(() => {});
    }
    return set.has(id);
  }

  return {
    GOOGLE_CLIENT_ID,
    getGoogleClientId,
    setGoogleClientId,
    decodeGoogleJwt,
    getUser,
    isStaff,
    login,
    loginWithGoogle,
    register,
    updateAvatar,
    logout,
    getInitials,
    getFavorites,
    isFavorite,
    toggleFavorite,
  };
})();
