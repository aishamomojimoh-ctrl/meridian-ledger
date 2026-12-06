/* ==========================================================================
   Meridian Ledger — Application bootstrap
   Runs on every protected page: initialises Firebase, enforces the
   authentication guard, renders the top navigation and starts the page
   module declared on <body data-page="...">.
   ========================================================================== */

(function (ML) {
  "use strict";

  var u = ML.util;

  function startPageModule(session) {
    var page = document.body.getAttribute("data-page");
    if (!page || !ML.pages || !ML.pages[page]) return;

    try {
      ML.pages[page](session);
    } catch (err) {
      u.toast("The page could not be initialised.", "error");
      if (window.console) console.error(err);
    }
  }

  function boot() {
    ML.store.init();
    ML.ui.wireGlobalActions();

    ML.ui
      .requireSession()
      .then(function (session) {
        ML.ui.renderTopbar();
        startPageModule(session);
      })
      .catch(function (err) {
        /* requireSession already redirected; nothing further to do. */
        if (window.console && err && err.message !== "unauthenticated") console.error(err);
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window.ML);
