/* ==========================================================================
   Meridian Ledger — Firebase configuration
   --------------------------------------------------------------------------
   These values identify your Firebase project (meridian-ledger-27bd3).
   They are public by design — like a street address for the app. Privacy is
   enforced by the Firestore security rules in firestore.rules, not by
   hiding this file.

   Source: Firebase console > Project settings > Your apps > Web app > Config
   ========================================================================== */

window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyAmwvanRU_5EwJgXo97PbSP0ksIifx7fPI",
  authDomain: "meridian-ledger-27bd3.firebaseapp.com",
  projectId: "meridian-ledger-27bd3",
  storageBucket: "meridian-ledger-27bd3.firebasestorage.app",
  messagingSenderId: "401008609999",
  appId: "1:401008609999:web:f8c16b19a25975912cc5ba",
  /* Optional: only used if Google Analytics is ever enabled. The site does
     not load Analytics, so this value is carried but never used. */
  measurementId: "G-Q23F3B4S6L",
};

/* True while the placeholders above have not been replaced. */
window.FIREBASE_CONFIGURED = window.FIREBASE_CONFIG.apiKey.indexOf("YOUR_") !== 0;
