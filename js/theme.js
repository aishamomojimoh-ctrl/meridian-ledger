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

  function apply() {
    var effective = resolve();
    document.documentElement.setAttribute("data-theme", effective);
    document.documentElement.style.colorScheme = effective;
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
