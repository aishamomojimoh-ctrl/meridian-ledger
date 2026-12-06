/* ==========================================================================
   Meridian Ledger — Public pages (landing)
   Navigation toggle, theme control and session-aware header actions.
   ========================================================================== */

(function (ML) {
  "use strict";

  function wireMobileNav() {
    var toggle = document.querySelector('[data-action="toggle-site-nav"]');
    var nav = document.getElementById("site-nav");
    if (!toggle || !nav) return;

    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /** Offer a direct route to the dashboard when a session already exists. */
  function reflectSession(session) {
    var loginLink = document.getElementById("header-login");
    var ctaLink = document.getElementById("header-cta");
    if (session.user) {
      if (loginLink) {
        loginLink.textContent = "Dashboard";
        loginLink.setAttribute("href", "dashboard.html");
      }
      if (ctaLink) {
        ctaLink.textContent = "Open Dashboard";
        ctaLink.setAttribute("href", "dashboard.html");
      }
    }
  }

  function boot() {
    ML.store.init();
    ML.ui.wireGlobalActions();
    wireMobileNav();
    ML.store.waitForSession().then(reflectSession);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window.ML);
