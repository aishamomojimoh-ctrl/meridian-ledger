/* ==========================================================================
   Meridian Ledger — Authentication page
   Sign in, account creation (Individual or Business) and password recovery.
   ========================================================================== */

(function (ML) {
  "use strict";

  var u = ML.util;

  var state = {
    mode: "signin", // "signin" | "signup"
    accountType: "individual",
    busy: false,
  };

  var els = {};

  function cacheElements() {
    els = {
      tabs: u.qsa(".auth-tab"),
      signinForm: document.getElementById("signin-form"),
      signupForm: document.getElementById("signup-form"),
      title: document.getElementById("auth-title"),
      intro: document.getElementById("auth-intro"),
      configNotice: document.getElementById("config-notice"),
      typeGroup: document.getElementById("account-type-group"),
      businessField: document.getElementById("business-name-field"),
      businessName: document.getElementById("business-name"),
      formError: document.getElementById("form-error"),
      forgotLink: document.getElementById("forgot-link"),
      resetForm: document.getElementById("reset-form"),
      resetPanel: document.getElementById("reset-panel"),
      resetEmail: document.getElementById("reset-email"),
      backToSignin: document.getElementById("back-to-signin"),
    };
  }

  var COPY = {
    signin: {
      title: "Sign in to your account",
      intro: "Enter your credentials to access your financial records.",
    },
    signup: {
      title: "Create your account",
      intro: "Choose an account type to begin tracking your finances.",
    },
  };

  function setMode(mode) {
    state.mode = mode;
    var isSignIn = mode === "signin";

    els.tabs.forEach(function (tab) {
      var active = tab.getAttribute("data-mode") === mode;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-pressed", active ? "true" : "false");
    });

    els.resetPanel.hidden = true;
    els.signinForm.hidden = !isSignIn;
    els.signupForm.hidden = isSignIn;
    els.title.textContent = COPY[mode].title;
    els.intro.textContent = COPY[mode].intro;
    els.forgotLink.hidden = !isSignIn;
    hideFormError();
    u.clearErrors(els.signinForm);
    u.clearErrors(els.signupForm);
  }

  function setAccountType(type) {
    state.accountType = type === "business" ? "business" : "individual";
    var isBusiness = state.accountType === "business";
    els.businessField.hidden = !isBusiness;
    els.businessName.required = isBusiness;
    if (!isBusiness) {
      els.businessName.value = "";
      u.setFieldError(els.businessName, null);
    }
  }

  function showFormError(message) {
    if (!els.formError) return;
    els.formError.hidden = false;
    els.formError.querySelector("[data-form-error-text]").textContent = message;
  }

  function hideFormError() {
    if (!els.formError) return;
    els.formError.hidden = true;
  }

  function setBusy(busy, form) {
    state.busy = busy;
    var submit = form.querySelector('[type="submit"]');
    if (!submit) return;
    submit.disabled = busy;
    submit.setAttribute("aria-busy", busy ? "true" : "false");
    submit.dataset.label = submit.dataset.label || submit.textContent;
    submit.textContent = busy ? "Please wait…" : submit.dataset.label;
  }

  function ensureConfigured() {
    if (window.FIREBASE_CONFIGURED) return true;
    els.configNotice.hidden = false;
    showFormError(
      "Firebase is not configured. Add your project credentials in js/firebase-config.js before signing in."
    );
    return false;
  }

  /* ----------------------------------------------------------------------
     Sign in
     ---------------------------------------------------------------------- */

  function handleSignIn(event) {
    event.preventDefault();
    if (state.busy) return;
    hideFormError();

    var form = event.currentTarget;
    var email = form.elements.email;
    var password = form.elements.password;

    var valid =
      u.requireEmail(email) & u.requirePassword(password);
    if (!valid) return;
    if (!ensureConfigured()) return;

    setBusy(true, form);
    ML.store
      .signIn(email.value.trim(), password.value)
      .then(function () {
        return ML.store.processPendingInvites();
      })
      .then(function (joined) {
        if (joined && joined.length) {
          u.toast("Membership accepted for " + joined[0].name + ".", "success");
        }
        window.location.href = "dashboard.html";
      })
      .catch(function (error) {
        setBusy(false, form);
        showFormError(u.authErrorMessage(error));
      });
  }

  /* ----------------------------------------------------------------------
     Account creation
     ---------------------------------------------------------------------- */

  function handleSignUp(event) {
    event.preventDefault();
    if (state.busy) return;
    hideFormError();

    var form = event.currentTarget;
    var name = form.elements.name;
    var email = form.elements.email;
    var password = form.elements.password;
    var confirm = form.elements.confirm;
    var businessName = form.elements.businessName;

    var valid = u.requireText(name, "Full name", 2);
    valid = u.requireEmail(email) && valid;
    valid = u.requirePassword(password) && valid;

    if (confirm.value !== password.value) {
      u.setFieldError(confirm, "Passwords do not match.");
      valid = false;
    } else {
      u.setFieldError(confirm, null);
    }

    if (state.accountType === "business") {
      valid = u.requireText(businessName, "Business name", 2) && valid;
    }

    if (!valid) {
      var firstInvalid = form.querySelector('[aria-invalid="true"]');
      if (firstInvalid) firstInvalid.focus();
      return;
    }
    if (!ensureConfigured()) return;

    setBusy(true, form);
    ML.store
      .signUp(
        name.value.trim(),
        email.value.trim(),
        password.value,
        state.accountType,
        state.accountType === "business" ? businessName.value.trim() : ""
      )
      .then(function () {
        u.toast("Account created successfully.", "success");
        window.location.href = "dashboard.html";
      })
      .catch(function (error) {
        setBusy(false, form);
        showFormError(u.authErrorMessage(error));
      });
  }

  /* ----------------------------------------------------------------------
     Password recovery
     ---------------------------------------------------------------------- */

  /** Reveal the password recovery panel, pre-filled with the typed email. */
  function handleForgotPassword(event) {
    event.preventDefault();
    hideFormError();
    var typed = els.signinForm.elements.email.value.trim();
    if (typed) els.resetEmail.value = typed;
    els.signinForm.hidden = true;
    els.resetPanel.hidden = false;
    els.title.textContent = "Reset your password";
    els.intro.textContent =
      "Enter the email address registered to your account. We will send reset instructions.";
    els.forgotLink.hidden = true;
    els.resetEmail.focus();
  }

  function closeResetPanel() {
    els.resetPanel.hidden = true;
    els.signinForm.hidden = false;
    els.title.textContent = COPY[state.mode].title;
    els.intro.textContent = COPY[state.mode].intro;
    if (state.mode === "signin") els.forgotLink.hidden = false;
    hideFormError();
  }

  function handleResetSubmit(event) {
    event.preventDefault();
    if (state.busy) return;
    hideFormError();

    var email = els.resetEmail;
    if (!u.requireEmail(email)) {
      email.focus();
      return;
    }
    if (!ensureConfigured()) return;

    setBusy(true, els.resetForm);
    ML.store
      .sendPasswordReset(email.value.trim())
      .then(function () {
        setBusy(false, els.resetForm);
        u.toast("Password reset instructions have been sent.", "success");
      })
      .catch(function (error) {
        setBusy(false, els.resetForm);
        showFormError(u.authErrorMessage(error));
      });
  }

  /* ----------------------------------------------------------------------
     Boot
     ---------------------------------------------------------------------- */

  function boot() {
    cacheElements();
    ML.store.init();
    ML.ui.wireGlobalActions();
    wireMobileNav();

    els.tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        setMode(tab.getAttribute("data-mode"));
      });
    });

    /* Deep links such as auth.html?mode=signup open the matching tab. */
    var requestedMode = new URLSearchParams(window.location.search).get("mode");
    if (requestedMode === "signup" || requestedMode === "signin") {
      setMode(requestedMode);
    }

    u.qsa('input[name="accountType"]').forEach(function (radio) {
      radio.addEventListener("change", function () {
        if (radio.checked) setAccountType(radio.value);
      });
    });

    els.signinForm.addEventListener("submit", handleSignIn);
    els.signupForm.addEventListener("submit", handleSignUp);
    els.forgotLink.addEventListener("click", handleForgotPassword);
    els.backToSignin.addEventListener("click", closeResetPanel);
    els.resetForm.addEventListener("submit", handleResetSubmit);

    if (!window.FIREBASE_CONFIGURED) {
      els.configNotice.hidden = false;
    }

    ML.ui.observeReveals();
    ML.ui.wireScrollShadow(document.querySelector(".site-header"));

    /* A signed-in visitor is sent directly to the dashboard. */
    ML.store.waitForSession().then(function (session) {
      if (session.user) window.location.replace("dashboard.html");
    });
  }

  function wireMobileNav() {
    var toggle = document.querySelector('[data-action="toggle-site-nav"]');
    var nav = document.getElementById("site-nav");
    if (!toggle || !nav) return;
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window.ML);
