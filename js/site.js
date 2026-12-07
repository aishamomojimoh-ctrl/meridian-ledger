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
    if (!session.user) return;
    /* Both the header and the collapsed mobile menu carry these actions. */
    u.qsa(".js-login").forEach(function (link) {
      link.textContent = "Dashboard";
      link.setAttribute("href", "dashboard.html");
    });
    u.qsa(".js-cta").forEach(function (link) {
      link.textContent = "Open Dashboard";
      link.setAttribute("href", "dashboard.html");
    });
  }

  /**
   * Let the hero illustration respond to the reader's pointer: each layer
   * glides by a small distance scaled by its data-drift depth, so the
   * artwork gains a sense of depth without ever moving far. Fine pointers
   * only, and skipped entirely under reduced motion.
   */
  function wireHeroDrift() {
    var hero = document.querySelector(".hero");
    var art = document.querySelector(".hero-art");
    if (!hero || !art) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    var layers = Array.prototype.slice.call(art.querySelectorAll("[data-drift]"));
    if (!layers.length) return;

    var depth = layers.map(function (layer) {
      return Number(layer.getAttribute("data-drift")) || 0;
    });

    function place(x, y) {
      layers.forEach(function (layer, i) {
        layer.style.transform =
          "translate(" + (x * depth[i]).toFixed(2) + "px, " + (y * depth[i]).toFixed(2) + "px)";
      });
    }

    hero.addEventListener("pointermove", function (event) {
      var rect = hero.getBoundingClientRect();
      var x = ((event.clientX - rect.left) / rect.width - 0.5) * 2; /* -1 .. 1 */
      var y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      place(x, y);
    });

    /* Settle back to rest when the pointer leaves the hero. */
    hero.addEventListener("pointerleave", function () {
      place(0, 0);
    });
  }

  function boot() {
    ML.store.init();
    ML.ui.wireGlobalActions();
    wireMobileNav();
    wireScrollspy();
    wireScrollProgress();
    wireHeroDrift();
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
