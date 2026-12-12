// =============================================
// 🛡️ PREMIUM GUARD — Ultra Fast Loading (Auto-Start Exam)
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
  
  const CACHE_KEY = 'jft_premium_cache_v1';
  const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 Days
  const VERIFY_TIMEOUT_MS = 8000;

  let isVerified = false;

  // --- Cache Logic ---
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

  function isCacheFresh(cache, userEmail) {
    if (!cache) return false;
    if (cache.email !== userEmail.toLowerCase()) return false;
    if (Date.now() - cache.cachedAt > CACHE_TTL_MS) return false;
    return true;
  }

  function isPremiumExpired(cache) {
    if (!cache || !cache.expiry) return true;
    const t = new Date(cache.expiry).getTime();
    if (isNaN(t)) return true;
    return Date.now() > t;
  }

  // --- Access & UI Logic ---
  function grantAccess() {
    if (isVerified) return;
    isVerified = true;
    
    document.body.style.visibility = 'visible'; 
    
    // စာမေးပွဲကို ချက်ချင်းစခိုင်းမယ်
    if (typeof initializeExam === 'function') {
      initializeExam(); 
    }
  }

  function redirect(url) { window.location.href = url; }

  // --- Firestore Check ---
  async function verifyFromFirestore(user) {
    const emailKey = user.email.toLowerCase();
    const doc = await db.collection('premiumUsers').doc(emailKey).get();
    if (!doc.exists) return { ok: false, reason: 'not-premium', emailKey };
    
    const data = doc.data();
    const expiry = data.expiryDate?.toDate?.() || new Date(data.expiryDate);
    if (isNaN(expiry.getTime()) || new Date() > expiry) {
      return { ok: false, reason: 'expired', emailKey, expiry };
    }
    return { ok: true, emailKey, expiry };
  }

  // --- Main ---
  document.addEventListener('DOMContentLoaded', () => {
    document.body.style.visibility = 'hidden';
  });

  auth.onAuthStateChanged(async (user) => {
    // 🔥 ဒီနေရာမှာ ပြင်ဆင်ထားပါတယ် (Login မဝင်ရင် Access Denied ကို ပို့မယ်)
    if (!user) {
      clearCache();
      redirect(ACCESS_DENIED); 
      return;
    }

    const emailKey = user.email.toLowerCase();
    const cache = readCache();

    // (1) Cache ရှိရင် ချက်ချင်း ဖွင့်မယ်
    if (isCacheFresh(cache, emailKey)) {
      if (isPremiumExpired(cache)) {
        clearCache();
        redirect(ACCESS_DENIED);
        return;
      }
      console.log('⚡ Fast Load from Cache');
      grantAccess();
      return;
    }

    // (2) Cache မရှိရင် Firebase ခေါ်မယ်
    try {
      const res = await Promise.race([
        verifyFromFirestore(user),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), VERIFY_TIMEOUT_MS))
      ]);
      if (!res.ok) {
        clearCache();
        redirect(ACCESS_DENIED);
        return;
      }
      writeCache(res.emailKey, res.expiry.toISOString());
      console.log('✅ Fresh Load from Firestore');
      grantAccess();
    } catch (error) {
      console.error('Premium check error:', error);
      const fallback = readCache();
      if (isCacheFresh(fallback, emailKey) && !isPremiumExpired(fallback)) {
        grantAccess();
      } else {
        clearCache();
        redirect(ACCESS_DENIED);
      }
    }
  });

})();
