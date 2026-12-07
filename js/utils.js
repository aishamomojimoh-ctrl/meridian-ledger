/* ==========================================================================
   Meridian Ledger — Utilities
   Formatting, validation, CSV export, feedback and shared constants.
   ========================================================================== */

window.ML = window.ML || {};

(function (ML) {
  "use strict";

  /* ----------------------------------------------------------------------
     Currencies
     ---------------------------------------------------------------------- */

  var CURRENCIES = [
    { code: "NGN", label: "Nigerian Naira (₦)" },
    { code: "USD", label: "US Dollar ($)" },
    { code: "GBP", label: "Pound Sterling (£)" },
    { code: "EUR", label: "Euro (€)" },
    { code: "GHS", label: "Ghanaian Cedi (GH₵)" },
    { code: "KES", label: "Kenyan Shilling (KSh)" },
    { code: "ZAR", label: "South African Rand (R)" },
    { code: "CAD", label: "Canadian Dollar (C$)" },
  ];

  /* ----------------------------------------------------------------------
     Categories — chosen according to account type and transaction type
     ---------------------------------------------------------------------- */

  var CATEGORIES = {
    individual: {
      income: ["Salary", "Business Income", "Investment", "Gift", "Rental Income", "Other"],
      expense: [
        "Housing",
        "Utilities",
        "Food",
        "Transport",
        "Health",
        "Education",
        "Entertainment",
        "Personal Care",
        "Family Support",
        "Other",
      ],
    },
    business: {
      income: ["Sales", "Services", "Commission", "Investment", "Other Income"],
      expense: [
        "Payroll",
        "Rent",
        "Utilities",
        "Supplies",
        "Marketing",
        "Transport",
        "Professional Fees",
        "Software",
        "Taxes",
        "Other",
      ],
    },
  };

  var PAYMENT_STATUSES = ["Paid", "Pending", "Overdue"];

  var ROLES = ["Owner", "Manager", "Staff", "Viewer"];

  /* ----------------------------------------------------------------------
     Formatting
     ---------------------------------------------------------------------- */

  var moneyFormatters = {};

  /**
   * Format an amount using the active currency.
   * @param {number} amount
   * @param {string} currency ISO 4217 code
   * @returns {string}
   */
  function formatMoney(amount, currency) {
    var code = currency || "NGN";
    var value = Number(amount) || 0;
    try {
      if (!moneyFormatters[code]) {
        moneyFormatters[code] = new Intl.NumberFormat(undefined, {
          style: "currency",
          currency: code,
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
      }
      return moneyFormatters[code].format(value);
    } catch (err) {
      /* Unsupported currency code — fall back to a plain number. */
      return value.toFixed(2) + " " + code;
    }
  }

  /**
   * Format a compact amount for narrow labels (no currency symbol duplication).
   */
  function formatAmountPlain(amount) {
    return (Number(amount) || 0).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  var MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  /** "2026-12-05" -> "2026-12" */
  function monthKey(dateString) {
    return String(dateString || "").slice(0, 7);
  }

  /** "2026-12" -> "December 2026" */
  function monthLabel(key) {
    if (!key) return "";
    var parts = key.split("-");
    var year = parts[0];
    var month = MONTHS[parseInt(parts[1], 10) - 1] || "";
    return month + " " + year;
  }

  /** "2026-12-05" -> "5 Dec 2026" */
  function formatDate(dateString) {
    if (!dateString) return "—";
    var parts = String(dateString).split("-");
    if (parts.length !== 3) return dateString;
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (isNaN(d.getTime())) return dateString;
    return d.getDate() + " " + MONTHS[d.getMonth()].slice(0, 3) + " " + d.getFullYear();
  }

  /** Today as an ISO date string (YYYY-MM-DD). */
  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  /** Current month as a month key (YYYY-MM). */
  function currentMonthKey() {
    return todayISO().slice(0, 7);
  }

  /** Shift a month key by a number of months. */
  function shiftMonthKey(key, delta) {
    var parts = key.split("-");
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1 + delta, 1);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  }

  /* ----------------------------------------------------------------------
     Period ranges — drive the period selector on the Transactions page
     ---------------------------------------------------------------------- */

  /** Format a Date as a local ISO date string (YYYY-MM-DD). */
  function isoDate(date) {
    var m = String(date.getMonth() + 1).padStart(2, "0");
    var day = String(date.getDate()).padStart(2, "0");
    return date.getFullYear() + "-" + m + "-" + day;
  }

  /**
   * The calendar week containing today, Monday through Sunday.
   * @returns {{from: string, to: string}}
   */
  function weekRange() {
    var now = new Date();
    var start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var weekday = start.getDay(); /* 0 = Sunday … 6 = Saturday */
    var offset = weekday === 0 ? -6 : 1 - weekday; /* weeks begin on Monday */
    start.setDate(start.getDate() + offset);
    var end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return { from: isoDate(start), to: isoDate(end) };
  }

  /**
   * The calendar month containing today.
   * @returns {{from: string, to: string}}
   */
  function monthRange() {
    var now = new Date();
    var start = new Date(now.getFullYear(), now.getMonth(), 1);
    var end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { from: isoDate(start), to: isoDate(end) };
  }

  /**
   * The calendar year containing today.
   * @returns {{from: string, to: string}}
   */
  function yearRange() {
    var now = new Date();
    return { from: now.getFullYear() + "-01-01", to: now.getFullYear() + "-12-31" };
  }

  /** Percentage with one decimal, guarding division by zero. */
  function percentage(numerator, denominator) {
    var n = Number(numerator) || 0;
    var d = Number(denominator) || 0;
    if (d === 0) return 0;
    return (n / d) * 100;
  }

  function formatPercent(value) {
    return (Math.round((Number(value) || 0) * 10) / 10).toFixed(1) + "%";
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ----------------------------------------------------------------------
     Validation
     ---------------------------------------------------------------------- */

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  /**
   * Show or clear the inline error message associated with a field.
   * @param {HTMLElement} input
   * @param {string|null} message
   */
  function setFieldError(input, message) {
    if (!input) return;
    var error = document.getElementById(input.id + "-error");
    if (message) {
      input.setAttribute("aria-invalid", "true");
      if (error) {
        error.textContent = message;
        error.classList.add("is-visible");
      }
    } else {
      input.removeAttribute("aria-invalid");
      if (error) {
        error.textContent = "";
        error.classList.remove("is-visible");
      }
    }
  }

  /** Clear every inline error inside a form. */
  function clearErrors(form) {
    Array.prototype.forEach.call(form.querySelectorAll("[aria-invalid]"), function (el) {
      setFieldError(el, null);
    });
  }

  /**
   * Validate a required text input.
   * @returns {boolean}
   */
  function requireText(input, label, minLength) {
    var value = (input.value || "").trim();
    if (!value) {
      setFieldError(input, label + " is required.");
      return false;
    }
    if (minLength && value.length < minLength) {
      setFieldError(input, label + " must be at least " + minLength + " characters.");
      return false;
    }
    setFieldError(input, null);
    return true;
  }

  function requireEmail(input) {
    var value = (input.value || "").trim();
    if (!value) {
      setFieldError(input, "Email address is required.");
      return false;
    }
    if (!EMAIL_RE.test(value)) {
      setFieldError(input, "Enter a valid email address.");
      return false;
    }
    setFieldError(input, null);
    return true;
  }

  function requirePassword(input) {
    var value = input.value || "";
    if (!value) {
      setFieldError(input, "Password is required.");
      return false;
    }
    if (value.length < 6) {
      setFieldError(input, "Password must be at least 6 characters.");
      return false;
    }
    setFieldError(input, null);
    return true;
  }

  /** Positive monetary amount with at most two decimals. */
  function requireAmount(input, label) {
    var raw = (input.value || "").trim().replace(/,/g, "");
    if (!raw) {
      setFieldError(input, (label || "Amount") + " is required.");
      return false;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
      setFieldError(input, "Enter a valid amount (numbers only, up to two decimals).");
      return false;
    }
    if (Number(raw) <= 0) {
      setFieldError(input, "Amount must be greater than zero.");
      return false;
    }
    setFieldError(input, null);
    return true;
  }

  function requireDate(input, label) {
    if (!input.value) {
      setFieldError(input, (label || "Date") + " is required.");
      return false;
    }
    setFieldError(input, null);
    return true;
  }

  function requireSelect(input, label) {
    if (!input.value) {
      setFieldError(input, "Select " + label + ".");
      return false;
    }
    setFieldError(input, null);
    return true;
  }

  function parseAmount(input) {
    return Number((input.value || "").trim().replace(/,/g, "")) || 0;
  }

  /* ----------------------------------------------------------------------
     Feedback — toasts
     ---------------------------------------------------------------------- */

  /**
   * Display a status message.
   *
   * An optional action button (for example "Undo") turns the message into an
   * interactive confirmation. The message stays on screen while the pointer or
   * keyboard focus is inside it, so an action is never withdrawn mid-read.
   *
   * @param {string} message
   * @param {"info"|"success"|"error"} type
   * @param {{actionLabel?: string, onAction?: () => void, duration?: number}} [options]
   * @returns {HTMLElement|null}
   */
  function toast(message, type, options) {
    var region = document.getElementById("toast-region");
    if (!region) return null;
    var opts = options || {};
    var duration = typeof opts.duration === "number" ? opts.duration : 4200;

    var node = document.createElement("div");
    node.className = "toast" + (type === "error" ? " is-error" : type === "success" ? " is-success" : "");
    node.setAttribute("role", type === "error" ? "alert" : "status");

    var text = document.createElement("span");
    text.className = "toast-text";
    text.textContent = message;
    node.appendChild(text);

    var timer = null; // dismissal timeout
    var startedAt = 0; // when the current run began
    var remaining = duration;
    var dismissed = false;

    function remove() {
      if (dismissed) return;
      dismissed = true;
      node.classList.add("is-leaving");
      window.setTimeout(function () {
        if (node.parentNode) node.parentNode.removeChild(node);
      }, 220);
    }

    function start() {
      startedAt = Date.now();
      timer = window.setTimeout(remove, remaining);
    }

    function pause() {
      if (timer === null) return;
      window.clearTimeout(timer);
      timer = null;
      remaining = Math.max(0, remaining - (Date.now() - startedAt));
      node.classList.add("is-paused");
    }

    function resume() {
      if (timer !== null || remaining <= 0 || dismissed) return;
      node.classList.remove("is-paused");
      start();
    }

    if (opts.actionLabel && typeof opts.onAction === "function") {
      var action = document.createElement("button");
      action.type = "button";
      action.className = "toast-action";
      action.textContent = opts.actionLabel;
      action.addEventListener("click", function () {
        window.clearTimeout(timer);
        timer = null;
        node.classList.remove("is-paused");
        try {
          opts.onAction();
        } finally {
          remove();
        }
      });
      node.appendChild(action);
    }

    if (duration > 0) {
      var bar = document.createElement("span");
      bar.className = "toast-timer";
      bar.style.animationDuration = duration + "ms";
      node.appendChild(bar);

      /* Hovering or focusing keeps the message readable before it leaves. */
      node.addEventListener("mouseenter", pause);
      node.addEventListener("mouseleave", resume);
      node.addEventListener("focusin", pause);
      node.addEventListener("focusout", resume);

      start();
    }

    region.appendChild(node);
    return node;
  }

  /** Map Firebase authentication error codes to formal, readable messages. */
  function authErrorMessage(error) {
    var code = (error && error.code) || "";
    var map = {
      "auth/email-already-in-use": "An account already exists for this email address.",
      "auth/invalid-email": "Enter a valid email address.",
      "auth/weak-password": "Password must be at least 6 characters.",
      "auth/user-not-found": "No account exists for this email address.",
      "auth/wrong-password": "The password is incorrect.",
      "auth/invalid-credential": "The email address or password is incorrect.",
      "auth/too-many-requests": "Too many attempts. Please wait a moment and try again.",
      "auth/network-request-failed": "A network error occurred. Check your connection and retry.",
      "auth/user-disabled": "This account has been disabled.",
      "auth/requires-recent-login": "Please sign in again before completing this action.",
    };
    return map[code] || (error && error.message) || "An unexpected error occurred.";
  }

  /* ----------------------------------------------------------------------
     CSV export
     ---------------------------------------------------------------------- */

  function csvCell(value) {
    var text = value == null ? "" : String(value);
    if (/[",\n]/.test(text)) {
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return text;
  }

  /**
   * Build a CSV document and trigger a download.
   * @param {string} filename
   * @param {Array<Array<*>>} rows
   */
  function downloadCSV(filename, rows) {
    var csv = rows.map(function (row) {
      return row.map(csvCell).join(",");
    }).join("\r\n");
    var blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  /**
   * Copy plain text to the clipboard.
   * Uses the async clipboard API when available and falls back to a hidden
   * textarea for browsers or contexts where it is unavailable.
   * @param {string} text
   * @returns {Promise<void>}
   */
  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.top = "-1000px";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (err) {
        ok = false;
      }
      document.body.removeChild(area);
      if (ok) resolve();
      else reject(new Error("Clipboard unavailable."));
    });
  }

  /* ----------------------------------------------------------------------
     Misc
     ---------------------------------------------------------------------- */

  function debounce(fn, wait) {
    var timer;
    return function () {
      var args = arguments;
      var ctx = this;
      window.clearTimeout(timer);
      timer = window.setTimeout(function () {
        fn.apply(ctx, args);
      }, wait || 200);
    };
  }

  /* ----------------------------------------------------------------------
     Motion helpers
     ---------------------------------------------------------------------- */

  /** True when the visitor has asked the system to reduce motion. */
  function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /**
   * Animate a numeric value toward a new figure and render it with
   * `formatter`. Values already on screen are used as the starting point, so
   * month-to-month changes ease from the previous figure rather than zero.
   * Falls back to an immediate update when motion is reduced.
   *
   * @param {HTMLElement} element
   * @param {number} target
   * @param {(value: number) => string} formatter
   * @param {number} [duration]
   */
  function animateNumber(element, target, formatter, duration) {
    if (!element) return;
    var to = Number(target) || 0;
    var stored = Number(element.dataset.numericValue);
    var from = isNaN(stored) ? 0 : stored;
    element.dataset.numericValue = String(to);

    if (prefersReducedMotion() || from === to) {
      element.textContent = formatter(to);
      return;
    }

    /* Cancel any animation already running on this element. */
    if (element._animationFrame) window.cancelAnimationFrame(element._animationFrame);
    if (element._settleTimer) window.clearTimeout(element._settleTimer);

    var total = duration || 550;
    var start = window.performance ? window.performance.now() : Date.now();
    var settled = false;
    var frameId = null;

    function settle() {
      settled = true;
      if (frameId) window.cancelAnimationFrame(frameId);
      element._animationFrame = null;
      element._settleTimer = null;
      element.textContent = formatter(to);
    }

    function tick(now) {
      if (settled) return;
      var progress = Math.min(1, (now - start) / total);
      var eased = 1 - Math.pow(1 - progress, 3);
      element.textContent = formatter(from + (to - from) * eased);
      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
        element._animationFrame = frameId;
      } else {
        settled = true;
        element._animationFrame = null;
        element._settleTimer = null;
      }
    }

    /* Establish a visible starting point before the first frame. */
    element.textContent = formatter(from);
    frameId = window.requestAnimationFrame(tick);
    element._animationFrame = frameId;

    /* Safety net: if animation frames are throttled or unavailable (for
       example in a background tab), settle on the final figure anyway. */
    element._settleTimer = window.setTimeout(settle, total + 120);
  }

  function qs(selector, root) {
    return (root || document).querySelector(selector);
  }

  function qsa(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  ML.util = {
    CURRENCIES: CURRENCIES,
    CATEGORIES: CATEGORIES,
    PAYMENT_STATUSES: PAYMENT_STATUSES,
    ROLES: ROLES,
    formatMoney: formatMoney,
    formatAmountPlain: formatAmountPlain,
    monthKey: monthKey,
    monthLabel: monthLabel,
    formatDate: formatDate,
    todayISO: todayISO,
    currentMonthKey: currentMonthKey,
    shiftMonthKey: shiftMonthKey,
    weekRange: weekRange,
    monthRange: monthRange,
    yearRange: yearRange,
    percentage: percentage,
    formatPercent: formatPercent,
    escapeHtml: escapeHtml,
    setFieldError: setFieldError,
    clearErrors: clearErrors,
    requireText: requireText,
    requireEmail: requireEmail,
    requirePassword: requirePassword,
    requireAmount: requireAmount,
    requireDate: requireDate,
    requireSelect: requireSelect,
    parseAmount: parseAmount,
    toast: toast,
    authErrorMessage: authErrorMessage,
    downloadCSV: downloadCSV,
    copyText: copyText,
    debounce: debounce,
    prefersReducedMotion: prefersReducedMotion,
    animateNumber: animateNumber,
    qs: qs,
    qsa: qsa,
  };
})(window.ML);
