// =============================================
// 🛡️ PREMIUM GUARD — Email Key Protection
// =============================================
// ဒီဖိုင်ကို premium/ Folder ထဲမှာ ထားပါ
// premium-jft1.html မှ premium-jft17.html အားလုံးက
// ဒီဖိုင်တစ်ခုတည်း ခေါ်ရုံပါပဲ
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

  let isVerified = false;

  document.addEventListener('DOMContentLoaded', () => {
    document.body.style.visibility = 'hidden';
  });

  auth.onAuthStateChanged(async (user) => {
    if (!user) {
      console.warn('⛔ Not logged in');
      window.location.href = MAIN_PAGE;
      return;
    }

    try {
      const emailKey = user.email.toLowerCase();
      const doc = await db.collection('premiumUsers').doc(emailKey).get();

      if (!doc.exists) {
        console.warn('⛔ Not Premium:', emailKey);
        window.location.href = ACCESS_DENIED;
        return;
      }

      const data = doc.data();
      const expiry = data.expiryDate?.toDate?.() || new Date(data.expiryDate);
      if (new Date() > expiry) {
        console.warn('⛔ Premium Expired:', emailKey);
        window.location.href = ACCESS_DENIED;
        return;
      }

      isVerified = true;
      console.log('✅ Premium Access Granted:', user.email, '| Expiry:', expiry);

      document.body.style.visibility = 'visible';

      if (typeof initializeExam === 'function') {
        initializeExam();
      }

    } catch (error) {
      console.error('Premium check error:', error);
      window.location.href = ACCESS_DENIED;
    }
  });

  setInterval(async () => {
    if (!isVerified || !auth.currentUser) return;

    try {
      const emailKey = auth.currentUser.email.toLowerCase();
      const doc = await db.collection('premiumUsers').doc(emailKey).get();

      if (!doc.exists) {
        console.warn('⚠️ Premium revoked');
        window.location.href = ACCESS_DENIED;
        return;
      }

      const data = doc.data();
      const expiry = data.expiryDate?.toDate?.() || new Date(data.expiryDate);
      if (new Date() > expiry) {
        console.warn('⚠️ Premium expired');
        window.location.href = ACCESS_DENIED;
      }
    } catch (error) {
      console.error('Auto check error:', error);
    }
  }, 30000);

  setTimeout(() => {
    if (!isVerified) {
      document.body.style.visibility = 'hidden';
    }
  }, 5000);

})();
