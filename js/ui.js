/* ==========================================================================
   Meridian Ledger — Shared interface layer
   Icons, brand mark, top navigation, account menu and the authentication
   guard used by every protected page.
   ========================================================================== */

window.ML = window.ML || {};

(function (ML) {
  "use strict";

  var u = ML.util;

  /* ----------------------------------------------------------------------
     Icons — 16px grid, currentColor stroke
     ---------------------------------------------------------------------- */

  var ICONS = {
    sun:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="4"></circle>' +
      '<path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4"></path>' +
      "</svg>",
    moon:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.5 8.5 0 1 0 10.2 10.2Z"></path></svg>',
    menu:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' +
      '<path d="M4 7h16M4 12h16M4 17h16"></path></svg>',
    close:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' +
      '<path d="M6 6l12 12M18 6 6 18"></path></svg>',
    chevronLeft:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14.5 5-7 7 7 7"></path></svg>',
    chevronRight:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9.5 5 7 7-7 7"></path></svg>',
    search:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' +
      '<circle cx="11" cy="11" r="6.5"></circle><path d="m16 16 4.5 4.5"></path></svg>',
    plus:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>',
    edit:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3Z"></path><path d="M14.5 6.5 17.5 9.5"></path></svg>',
    trash:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6.5 7l.8 12a1 1 0 0 0 1 .9h7.4a1 1 0 0 0 1-.9l.8-12"></path></svg>',
    download:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M12 4v10M8 10.5l4 4 4-4M5 19h14"></path></svg>',
    settings:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="3"></circle>' +
      '<path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 9 19.4a1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.6 1.6 0 0 0 4.6 9a1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z"></path></svg>',
    logout:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M9 20H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h3M15 16.5l4.5-4.5L15 7.5M19.5 12H9"></path></svg>',
    check:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg>',
    user:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">' +
      '<circle cx="12" cy="8.5" r="3.75"></circle><path d="M4.75 20a7.25 7.25 0 0 1 14.5 0"></path></svg>',
    lock:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="5" y="10.5" width="14" height="9.5" rx="1.6"></rect><path d="M8.25 10.5V8a3.75 3.75 0 0 1 7.5 0v2.5"></path></svg>',
  };

  /* ----------------------------------------------------------------------
     Brand
     ---------------------------------------------------------------------- */

  function brandMark() {
    return (
      '<svg class="brand-mark" viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
      '<rect x="1" y="1" width="30" height="30" rx="7" fill="var(--accent)"></rect>' +
      '<path d="M9 22.5V15M16 22.5V10.5M23 22.5V17.5" stroke="var(--accent-contrast)" stroke-width="2.4" stroke-linecap="round"></path>' +
      '<path d="M7.5 8.5h17" stroke="var(--accent-contrast)" stroke-width="1.6" stroke-linecap="round" opacity="0.55"></path>' +
      "</svg>"
    );
  }

  function brand(options) {
    var opts = options || {};
    return (
      '<a class="brand" href="' + (opts.href || "dashboard.html") + '">' +
      brandMark() +
      "<span>Meridian Ledger</span>" +
      (opts.sub ? '<span class="brand-sub">' + u.escapeHtml(opts.sub) + "</span>" : "") +
      "</a>"
    );
  }

  /* ----------------------------------------------------------------------
     Top navigation for application pages
     ---------------------------------------------------------------------- */

  var NAV_ITEMS = [
    { href: "dashboard.html", label: "Dashboard", page: "dashboard" },
    { href: "transactions.html", label: "Transactions", page: "transactions" },
    { href: "goals.html", label: "Savings Goals", page: "goals" },
    { href: "reports.html", label: "Reports", page: "reports" },
    { href: "settings.html", label: "Settings", page: "settings" },
  ];

  function themeToggleButton() {
    return (
      '<button type="button" class="theme-toggle" data-action="toggle-theme" ' +
      'aria-label="Switch colour theme" title="Switch colour theme">' +
      ICONS.sun.replace("<svg", '<svg class="icon-sun"') +
      ICONS.moon.replace("<svg", '<svg class="icon-moon"') +
      "</button>"
    );
  }

  function initials(name, email) {
    var source = (name || "").trim() || (email || "").trim();
    if (!source) return "?";
    var parts = source.split(/[\s@.]+/).filter(Boolean);
    return (parts[0][0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
  }

  function renderTopbar() {
    var host = document.getElementById("app-topbar");
    if (!host) return;

    var profile = ML.session.profile || {};
    var activePage = document.body.getAttribute("data-page") || "";
    var isBusiness = profile.accountType === "business";

    var links = NAV_ITEMS.map(function (item) {
      return (
        '<a class="nav-link' +
        (item.page === activePage ? " is-active" : "") +
        '" href="' +
        item.href +
        '"' +
        (item.page === activePage ? ' aria-current="page"' : "") +
        ">" +
        item.label +
        "</a>"
      );
    }).join("");

    host.innerHTML =
      '<div class="container topbar-inner">' +
      brand({ href: "dashboard.html", sub: isBusiness ? "Business" : "Individual" }) +
      '<nav class="nav-links" id="primary-nav" aria-label="Primary">' +
      links +
      "</nav>" +
      '<div class="topbar-actions">' +
      themeToggleButton() +
      '<button type="button" class="account-chip" data-action="toggle-account-menu" aria-haspopup="true" aria-expanded="false" aria-controls="account-menu">' +
      '<span class="avatar" aria-hidden="true">' +
      u.escapeHtml(initials(profile.name, ML.session.email)) +
      "</span>" +
      '<span class="account-chip-name">' +
      u.escapeHtml(profile.name || ML.session.email || "Account") +
      "</span>" +
      "</button>" +
      '<button type="button" class="nav-toggle" data-action="toggle-nav" aria-expanded="false" aria-controls="primary-nav" aria-label="Open navigation menu">' +
      ICONS.menu +
      "</button>" +
      "</div>" +
      "</div>" +
      '<div class="menu" id="account-menu" hidden role="menu">' +
      '<div class="menu-header">' +
      '<div class="cell-primary">' +
      u.escapeHtml(profile.name || "Account") +
      "</div>" +
      '<div class="cell-secondary">' +
      u.escapeHtml(ML.session.email || "") +
      "</div>" +
      "</div>" +
      '<a class="menu-item" role="menuitem" href="settings.html">' +
      ICONS.settings +
      "Account settings</a>" +
      '<button type="button" class="menu-item is-danger" role="menuitem" data-action="sign-out">' +
      ICONS.logout +
      "Sign out</button>" +
      "</div>";

    wireTopbar(host);
    wireScrollShadow(host);
  }

  function wireTopbar(host) {
    var accountMenu = host.querySelector("#account-menu");
    var accountChip = host.querySelector('[data-action="toggle-account-menu"]');
    var navToggle = host.querySelector('[data-action="toggle-nav"]');
    var nav = host.querySelector("#primary-nav");

    accountChip.addEventListener("click", function (event) {
      event.stopPropagation();
      var open = accountMenu.hasAttribute("hidden");
      if (open) {
        accountMenu.removeAttribute("hidden");
        accountChip.setAttribute("aria-expanded", "true");
      } else {
        accountMenu.setAttribute("hidden", "");
        accountChip.setAttribute("aria-expanded", "false");
      }
    });

    navToggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
      navToggle.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
    });

    document.addEventListener("click", function (event) {
      if (!accountMenu.hasAttribute("hidden") && !accountMenu.contains(event.target)) {
        accountMenu.setAttribute("hidden", "");
        accountChip.setAttribute("aria-expanded", "false");
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        accountMenu.setAttribute("hidden", "");
        accountChip.setAttribute("aria-expanded", "false");
        nav.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ----------------------------------------------------------------------
     Motion — scroll reveal and header elevation
     ---------------------------------------------------------------------- */

  /**
   * Reveal elements marked with [data-reveal] as they enter the viewport.
   * Without IntersectionObserver every element is revealed immediately.
   * @param {ParentNode} [root]
   */
  function observeReveals(root) {
    var nodes = u.qsa("[data-reveal]", root || document);
    if (!nodes.length) return;

    if (typeof IntersectionObserver === "undefined" || u.prefersReducedMotion()) {
      nodes.forEach(function (node) {
        node.classList.add("is-revealed");
      });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );

    nodes.forEach(function (node, index) {
      /* Stagger siblings so panels arrive in a considered sequence. */
      if (!node.style.transitionDelay) {
        node.style.transitionDelay = Math.min(index % 6, 5) * 60 + "ms";
      }
      observer.observe(node);
    });
  }

  /**
   * Add a subtle elevation to the header once the page has scrolled.
   * @param {HTMLElement} header
   */
  function wireScrollShadow(header) {
    if (!header) return;
    var update = function () {
      header.classList.toggle("is-scrolled", window.scrollY > 6);
    };
    window.addEventListener("scroll", update, { passive: true });
    update();
  }

  /* ----------------------------------------------------------------------
     Global actions — theme toggle and sign out
     ---------------------------------------------------------------------- */

  function wireGlobalActions() {
    wireDialogs();
    document.addEventListener("click", function (event) {
      var target = event.target.closest("[data-action]");
      if (!target) return;
      var action = target.getAttribute("data-action");

      if (action === "toggle-theme") {
        ML.theme.toggle();
        /* Give the swap a moment of visible feedback on every toggle control. */
        u.qsa(".theme-toggle").forEach(function (btn) {
          btn.classList.remove("is-turning");
          void btn.offsetWidth; /* restart the animation */
          btn.classList.add("is-turning");
        });
      } else if (action === "sign-out") {
        target.disabled = true;
        Promise.resolve()
          .then(function () {
            return ML.store.signOut();
          })
          .then(function () {
            window.location.href = "index.html";
          })
          .catch(function () {
            target.disabled = false;
            u.toast("Sign out failed. Please try again.", "error");
          });
      }
    });
  }

  /* ----------------------------------------------------------------------
     Dialog helpers
     ---------------------------------------------------------------------- */

  function wireDialogs() {
    document.addEventListener("click", function (event) {
      var closer = event.target.closest("[data-close-dialog]");
      if (!closer) return;
      var dialog = closer.closest("dialog");
      if (dialog) dialog.close();
    });
  }

  /**
   * Ask the visitor to confirm a destructive action.
   * @param {string} message
   * @param {string} [title]
   * @returns {Promise<boolean>}
   */
  function confirmAction(message, title) {
    var dialog = document.getElementById("confirm-modal");
    if (!dialog || typeof dialog.showModal !== "function") {
      return Promise.resolve(window.confirm(message));
    }

    return new Promise(function (resolve) {
      var titleNode = dialog.querySelector("[data-confirm-title]");
      var messageNode = dialog.querySelector("[data-confirm-text]");
      var confirmBtn = dialog.querySelector("[data-confirm-accept]");
      var cancelBtn = dialog.querySelector("[data-confirm-cancel]");

      if (titleNode) titleNode.textContent = title || "Confirm action";
      if (messageNode) messageNode.textContent = message;

      function finish(result) {
        dialog.removeEventListener("close", onClose);
        resolve(result);
      }

      function onClose() {
        finish(false);
      }

      confirmBtn.onclick = function () {
        finish(true);
        dialog.close();
      };
      cancelBtn.onclick = function () {
        finish(false);
        dialog.close();
      };

      dialog.addEventListener("close", onClose);
      dialog.showModal();
      cancelBtn.focus();
    });
  }

  /* ----------------------------------------------------------------------
     Keyboard shortcuts
     Single-key shortcuts for repeated actions. Keystrokes aimed at text
     entry, modifier combinations and shortcuts pressed while a dialog is
     open are ignored so typing is never intercepted.
     ---------------------------------------------------------------------- */

  /**
   * @param {Object<string, () => void>} map keys such as "n" or "/" to handlers
   */
  function bindShortcuts(map) {
    document.addEventListener("keydown", function (event) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key.length !== 1) return;

      var active = document.activeElement;
      var tag = active ? active.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (active && active.isContentEditable) return;
      if (document.querySelector("dialog[open]")) return;

      var handler = map[event.key];
      if (!handler) return;
      event.preventDefault();
      handler();
    });
  }

  /* ----------------------------------------------------------------------
     Authentication guard
     ---------------------------------------------------------------------- */

  /**
   * Ensure a signed-in user with a profile exists before a protected page
   * renders. Redirects to the authentication page when necessary.
   * @returns {Promise<ML.session>}
   */
  function requireSession() {
    return new Promise(function (resolve, reject) {
      if (!window.FIREBASE_CONFIGURED) {
        document.body.classList.add("is-loading");
        window.location.replace("auth.html");
        reject(new Error("unconfigured"));
        return;
      }
      ML.store
        .waitForSession()
        .then(function (session) {
          if (!session.user) {
            window.location.replace("auth.html");
            reject(new Error("unauthenticated"));
            return;
          }
          resolve(session);
        })
        .catch(reject);
    });
  }

  ML.ui = {
    icons: ICONS,
    brand: brand,
    brandMark: brandMark,
    themeToggleButton: themeToggleButton,
    renderTopbar: renderTopbar,
    wireGlobalActions: wireGlobalActions,
    requireSession: requireSession,
    confirmAction: confirmAction,
    bindShortcuts: bindShortcuts,
    observeReveals: observeReveals,
    wireScrollShadow: wireScrollShadow,
    initials: initials,
  };
})(window.ML);
