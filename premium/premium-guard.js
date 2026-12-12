// =============================================
// 🛡️ PREMIUM GUARD — Email Key Protection
// =============================================
// ဒီဖိုင်ကို premium/ Folder ထဲမှာ ထားပါ
// premium-jft1.html မှ premium-jft17.html အားလုံးက
// ဒီဖိုင်တစ်ခုတည်း ခေါ်ရုံပါပဲ
//
// လုပ်ဆောင်ချက်:
// - Cache ကို ၇ ရက် သိမ်း (Firestore ကို လုံးဝ မခေါ်)
// - Expiry ကို cache ထဲက date နဲ့ local စစ်
// - Cache ကုန်မှ / ပထမဆုံးအကြိမ်မှ Firestore စစ်
// - Offline ဆို Firestore လုံးဝ မခေါ်
// - 30s interval / background re-verify မရှိ
// =============================================

(function () {
  'use strict';

  const firebaseConfig = {
    apiKey: "AIzaSyCWiTxC_B_H9GZYhvQc3jdTR_LLsE0gdvA",
    authDomain: "real-jft-premium.firebaseapp.com",
    projectId: "real-jft-premium",
    storageBucket: "real-jft-premium.firebasestorage.app",
    messagingSenderId: "439056027697",
    appId: "1:439056027697:web:b37a75ccf5da922714c510"
  };

  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }
  const auth = firebase.auth();
  const db = firebase.firestore();

  const ACCESS_DENIED = 'access-denied.html';
  const MAIN_PAGE = '../dindex.html';

  // ===== Cache Settings =====
  const CACHE_KEY = 'jft_premium_cache_v1';
  const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // ✅ ၇ ရက်
  const VERIFY_TIMEOUT_MS = 8000;                // လိုင်းညံ့အတွက် ၈ စက္ကန့်

  let isVerified = false;

  // ===== Cache Helpers =====
  function readCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const c = JSON.parse(raw);
      if (!c || !c.email || !c.expiry || !c.cachedAt) return null;
      return c;
    } catch (e) { return null; }
  }

  function writeCache(email, expiryISO) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        email: email.toLowerCase(),
        expiry: expiryISO,
        cachedAt: Date.now()
      }));
    } catch (e) {}
  }

  function clearCache() {
    try { localStorage.removeItem(CACHE_KEY); } catch (e) {}
  }

  // ✅ Cache သက်တမ်း (၇ ရက်) မကုန်သေးရင် true
  function isCacheFresh(cache, userEmail) {
    if (!cache) return false;
    if (cache.email !== userEmail.toLowerCase()) return false;
    if (Date.now() - cache.cachedAt > CACHE_TTL_MS) return false;
    return true;
  }

  // ✅ Premium expiry ကို local စစ် (Firestore မလိုဘူး)
  function isPremiumExpired(cache) {
    if (!cache || !cache.expiry) return true;
    const t = new Date(cache.expiry).getTime();
    if (isNaN(t)) return true;
    return Date.now() > t;
  }

  // ===== UI Helpers =====
  function showBody() { document.body.style.visibility = 'visible'; }

  function grantAccess() {
    isVerified = true;
    showBody();
    if (typeof initializeExam === 'function') {
      initializeExam();
    }
  }

  function redirect(url) { window.location.href = url; }

  // ===== Firestore စစ်ဆေးမှု =====
  async function verifyFromFirestore(user) {
    const emailKey = user.email.toLowerCase();
    const doc = await db.collection('premiumUsers').doc(emailKey).get();

    if (!doc.exists) {
      return { ok: false, reason: 'not-premium', emailKey };
    }

    const data = doc.data();
    const expiry = data.expiryDate?.toDate?.() || new Date(data.expiryDate);
    if (isNaN(expiry.getTime()) || new Date() > expiry) {
      return { ok: false, reason: 'expired', emailKey, expiry };
    }

    return { ok: true, emailKey, expiry };
  }

  // ===== Main Flow =====
  document.addEventListener('DOMContentLoaded', () => {
    document.body.style.visibility = 'hidden';
  });

  auth.onAuthStateChanged(async (user) => {
    if (!user) {
      console.warn('⛔ Not logged in');
      clearCache();
      redirect(MAIN_PAGE);
      return;
    }

    const emailKey = user.email.toLowerCase();
    const cache = readCache();

    // ---------- (1) Cache ရှိရင် Firestore လုံးဝ မခေါ်ဘဲ local စစ် ----------
    if (isCacheFresh(cache, emailKey)) {

      // Expiry ကုန်ပြီလား? (local စစ်)
      if (isPremiumExpired(cache)) {
        console.warn('⛔ Premium Expired (cached):', emailKey);
        clearCache();
        redirect(ACCESS_DENIED);
        return;
      }

      // Cache valid + expiry မကုန် → ချက်ချင်း access ⚡
      console.log('⚡ Cache hit (7-day) — Access Granted:', emailKey,
                  '| Expiry:', cache.expiry);
      grantAccess();
      return;
    }

    // ---------- (2) Cache မရှိ / ကုန်သွားရင် Firestore စစ် ----------
    try {
      const res = await Promise.race([
        verifyFromFirestore(user),
        new Promise((_, rej) =>
          setTimeout(() => rej(new Error('timeout')), VERIFY_TIMEOUT_MS))
      ]);

      if (!res.ok) {
        console.warn('⛔ Access denied:', res.reason, emailKey);
        clearCache();
        redirect(ACCESS_DENIED);
        return;
      }

      writeCache(res.emailKey, res.expiry.toISOString());
      console.log('✅ Premium Access Granted (fresh):', user.email,
                  '| Expiry:', res.expiry);
      grantAccess();

    } catch (error) {
      console.error('Premium check error:', error);

      // Timeout/offline ဖြစ်ရင် cache ရှိသေးရင် + expiry မကုန်ရင် access ပေး
      const fallback = readCache();
      if (isCacheFresh(fallback, emailKey) && !isPremiumExpired(fallback)) {
        console.warn('⚠️ Firestore timeout — using cached access');
        grantAccess();
      } else {
        clearCache();
        redirect(ACCESS_DENIED);
      }
    }
  });

  // ===== Safety: ၅ စက္ကန့်အတွင်း verify မဖြစ်ရင် body ကို ပြန်ဖျောက် =====
  setTimeout(() => {
    if (!isVerified) {
      document.body.style.visibility = 'hidden';
    }
  }, 5000);

})();
