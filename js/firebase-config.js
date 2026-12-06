/* ==========================================================================
   Meridian Ledger — Firebase configuration
   --------------------------------------------------------------------------
   Replace every value below with the configuration of your own Firebase
   project (Firebase console > Project settings > Your apps > Web app).
   Until this file is updated the application runs in an unconfigured state
   and the authentication forms will display a configuration notice.
   ========================================================================== */

window.FIREBASE_CONFIG = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID",
};

/* True while the placeholders above have not been replaced. */
window.FIREBASE_CONFIGURED = window.FIREBASE_CONFIG.apiKey.indexOf("YOUR_") !== 0;
