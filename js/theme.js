/* ==========================================================================
   Meridian Ledger — Theme controller
   Supports Light, Dark and System. The user's explicit choice is persisted
   in localStorage; System follows the operating system preference and
   reacts to changes while the page is open.
   ========================================================================== */

window.ML = window.ML || {};

(function (ML) {
  "use strict";

  var STORAGE_KEY = "meridian-theme"; // "light" | "dark" | "system"
  var preference = "system";
  var listeners = [];
  var recastTimer = 0;

  function readPreference() {
    try {
      var stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === "light" || stored === "dark" || stored === "system") return stored;
    } catch (err) {
      /* Storage unavailable — fall back to system preference. */
    }
    return "system";
  }

  function systemTheme() {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  /** Resolve the effective theme for the current preference. */
  function resolve() {
    return preference === "system" ? systemTheme() : preference;
  }

  /**
   * Keep the browser chrome (mobile address bar) on the active palette by
   * refreshing the theme-color meta tag after each switch.
   */
  function syncThemeColor() {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    var bg = window.getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
    if (bg) meta.setAttribute("content", bg);
  }

  function apply() {
    var effective = resolve();
    var root = document.documentElement;
    var isSwitch = root.hasAttribute("data-theme");

    /* Recast: give every colour a short window to glide to the new palette.
       Skipped on the first apply so page load never animates. */
    if (isSwitch) {
      window.clearTimeout(recastTimer);
      root.classList.add("theme-recast");
      recastTimer = window.setTimeout(function () {
        root.classList.remove("theme-recast");
      }, 420);
    }

    root.setAttribute("data-theme", effective);
    root.style.colorScheme = effective;
    syncThemeColor();
    listeners.forEach(function (fn) {
      try {
        fn(effective);
      } catch (err) {
        /* Listener errors must not break the theme switch. */
      }
    });
    return effective;
  }

  /**
   * Set the stored preference.
   * @param {"light"|"dark"|"system"} value
   */
  function set(value) {
    preference = value === "light" || value === "dark" ? value : "system";
    try {
      window.localStorage.setItem(STORAGE_KEY, preference);
    } catch (err) {
      /* Ignore storage failures; the session preference still applies. */
    }
    apply();
  }

  /** Switch between light and dark, leaving an explicit "system" as its own mode. */
  function toggle() {
    set(resolve() === "dark" ? "light" : "dark");
  }

  /** @param {(theme: "light"|"dark") => void} fn */
  function onChange(fn) {
    listeners.push(fn);
  }

  /* Mark the document as scripted so CSS can stage reveal animations before
     content becomes visible. Added first, while the page is still parsing. */
  document.documentElement.classList.add("has-js");

  /* Apply immediately so there is no flash of the wrong theme. */
  preference = readPreference();
  apply();

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
    if (preference === "system") apply();
  });

  ML.theme = {
    get: resolve,
    getPreference: function () {
      return preference;
    },
    set: set,
    toggle: toggle,
    onChange: onChange,
  };
})(window.ML);
