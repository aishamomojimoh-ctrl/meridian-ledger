/* ==========================================================================
   Meridian Ledger — Public pages (landing)
   Navigation toggle, theme control and session-aware header actions.
   ========================================================================== */

(function (ML) {
  "use strict";

  var u = ML.util;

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

  /**
   * Fill the header's progress bar as the reader moves down the page.
   * The bar tracks the scroll position directly, so it needs no easing
   * and is harmless under reduced motion.
   */
  function wireScrollProgress() {
    var fill = document.getElementById("scroll-progress-fill");
    if (!fill) return;

    var update = function () {
      var doc = document.documentElement;
      var travel = doc.scrollHeight - window.innerHeight;
      var ratio = travel > 0 ? Math.min(1, Math.max(0, window.scrollY / travel)) : 0;
      fill.style.transform = "scaleX(" + ratio + ")";
    };

    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    update();
  }

  /** Highlight the section currently under the reader's attention. */
  function wireScrollspy() {
    var links = u.qsa('#site-nav a[href^="#"]');
    if (!links.length || typeof IntersectionObserver === "undefined") return;

    var sections = links
      .map(function (link) {
        return document.querySelector(link.getAttribute("href"));
      })
      .filter(Boolean);
    if (!sections.length) return;

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          links.forEach(function (link) {
            link.classList.toggle(
              "is-active",
              link.getAttribute("href") === "#" + entry.target.id
            );
          });
        });
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );

    sections.forEach(function (section) {
      observer.observe(section);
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
    wireScrollspy();
    wireScrollProgress();
    ML.ui.observeReveals();
    ML.ui.wireScrollShadow(document.querySelector(".site-header"));
    ML.store.waitForSession().then(reflectSession);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window.ML);
