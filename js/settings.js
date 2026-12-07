/* ==========================================================================
   Meridian Ledger — Settings
   Profile details, currency and theme preferences, password management and
   business team administration (roles, invitations, removal).
   ========================================================================== */

window.ML = window.ML || {};

(function (ML) {
  "use strict";

  var u = ML.util;

  var state = {
    profile: {},
    currency: "NGN",
    isBusiness: false,
    members: [],
    invites: [],
    saving: false,
  };

  var els = {};

  /* ----------------------------------------------------------------------
     Profile
     ---------------------------------------------------------------------- */

  function handleProfileSubmit(event) {
    event.preventDefault();
    if (state.saving) return;

    var form = event.currentTarget;
    if (!u.requireText(form.elements.name, "Full name", 2)) {
      form.elements.name.focus();
      return;
    }

    state.saving = true;
    var submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    submit.textContent = "Please wait…";

    ML.store
      .saveProfile({ name: form.elements.name.value.trim() })
      .then(function () {
        u.toast("Profile updated.", "success");
      })
      .catch(function () {
        u.toast("The profile could not be updated.", "error");
      })
      .then(function () {
        state.saving = false;
        submit.disabled = false;
        submit.textContent = "Save Changes";
      });
  }

  /* ----------------------------------------------------------------------
     Preferences — currency and theme
     ---------------------------------------------------------------------- */

  function handleCurrencyChange(event) {
    var code = event.target.value;
    state.currency = code;
    ML.store
      .saveProfile({ currency: code })
      .then(function () {
        u.toast("Currency preference saved. Figures now display in " + code + ".", "success");
      })
      .catch(function () {
        u.toast("The currency preference could not be saved.", "error");
      });
  }

  function handleThemeChange(event) {
    var value = event.target.value;
    ML.theme.set(value);
    ML.store
      .saveProfile({ theme: value })
      .then(function () {
        u.toast("Theme preference saved.", "success");
      })
      .catch(function () {
        u.toast("The theme preference could not be saved to your account.", "error");
      });
  }

  /* ----------------------------------------------------------------------
     Password
     ---------------------------------------------------------------------- */

  function handlePasswordSubmit(event) {
    event.preventDefault();
    var form = event.currentTarget;
    var password = form.elements.password;
    var confirm = form.elements.confirm;

    var valid = u.requirePassword(password);
    if (confirm.value !== password.value) {
      u.setFieldError(confirm, "Passwords do not match.");
      valid = false;
    } else {
      u.setFieldError(confirm, null);
    }
    if (!valid) return;

    var submit = form.querySelector('[type="submit"]');
    submit.disabled = true;

    ML.store
      .updatePassword(password.value)
      .then(function () {
        form.reset();
        u.toast("Password updated.", "success");
      })
      .catch(function (error) {
        u.toast(u.authErrorMessage(error), "error");
      })
      .then(function () {
        submit.disabled = false;
      });
  }

  function handleSignOut() {
    ML.store
      .signOut()
      .then(function () {
        window.location.href = "index.html";
      })
      .catch(function () {
        u.toast("Sign out failed. Please try again.", "error");
      });
  }

  /* ----------------------------------------------------------------------
     Team administration (business accounts)
     ---------------------------------------------------------------------- */

  function roleOptions(currentRole, disabled) {
    return u.ROLES.map(function (role) {
      return (
        '<option value="' +
        role +
        '"' +
        (role === currentRole ? " selected" : "") +
        (disabled ? " disabled" : "") +
        ">" +
        role +
        "</option>"
      );
    }).join("");
  }

  function renderMembers() {
    var body = document.getElementById("members-body");
    if (!body) return;

    var currentUid = ML.session.user ? ML.session.user.uid : "";
    var canManage = ML.store.canManageTeam();
    var isOwner = ML.store.isOwner();

    if (!state.members.length) {
      body.innerHTML =
        '<tr><td colspan="4" class="text-muted" style="padding:24px 16px;text-align:center;">No team members found.</td></tr>';
      return;
    }

    body.innerHTML = state.members
      .map(function (member) {
        var isSelf = member.uid === currentUid;
        var isOwnerRow = member.role === "Owner";
        var roleDisabled = !canManage || isSelf || isOwnerRow;
        var canRemove = canManage && !isSelf && !isOwnerRow;

        return (
          "<tr>" +
          '<td data-label="Member"><div class="cell-primary">' +
          u.escapeHtml(member.name || member.email || "Member") +
          '</div><div class="cell-secondary">' +
          u.escapeHtml(member.email || "") +
          "</div></td>" +
          '<td data-label="Role"><span class="member-role">' +
          (roleDisabled
            ? '<span class="badge badge-accent">' + u.escapeHtml(member.role) + "</span>"
            : '<label class="visually-hidden" for="role-' +
              u.escapeHtml(member.uid) +
              '">Role for ' +
              u.escapeHtml(member.email || member.name) +
              '</label><select class="select role-select" id="role-' +
              u.escapeHtml(member.uid) +
              '" data-role-uid="' +
              u.escapeHtml(member.uid) +
              '">' +
              roleOptions(member.role, false) +
              "</select>") +
          "</span></td>" +
          '<td data-label="Access">' +
          u.escapeHtml(accessDescription(member.role)) +
          "</td>" +
          '<td data-label="">' +
          '<div class="row-actions">' +
          (canRemove
            ? '<button type="button" class="icon-btn is-danger" data-remove-member="' +
              u.escapeHtml(member.uid) +
              '" aria-label="Remove ' +
              u.escapeHtml(member.email || member.name || "member") +
              '" title="Remove member">' +
              ML.ui.icons.trash +
              "</button>"
            : "") +
          "</div></td>" +
          "</tr>"
        );
      })
      .join("");
  }

  function accessDescription(role) {
    var map = {
      Owner: "Full control, including billing and team administration",
      Manager: "Records, reports and team administration",
      Staff: "Records and reports",
      Viewer: "Read-only access",
    };
    return map[role] || "Read-only access";
  }

  function renderInvites() {
    var body = document.getElementById("invites-body");
    var wrap = document.getElementById("invites-wrap");
    if (!body || !wrap) return;

    wrap.hidden = state.invites.length === 0;
    if (!state.invites.length) {
      body.innerHTML = "";
      return;
    }

    body.innerHTML = state.invites
      .map(function (invite) {
        return (
          '<tr>' +
          '<td data-label="Invitation">' +
          u.escapeHtml(invite.email) +
          "</td>" +
          '<td data-label="Role"><span class="badge">' +
          u.escapeHtml(invite.role || "Viewer") +
          "</span></td>" +
          '<td data-label="">' +
          '<div class="row-actions">' +
          '<button type="button" class="icon-btn is-danger" data-revoke-invite="' +
          u.escapeHtml(invite.id) +
          '" aria-label="Revoke invitation" title="Revoke invitation">' +
          ML.ui.icons.trash +
          "</button>" +
          "</div></td>" +
          "</tr>"
        );
      })
      .join("");
  }

  function refreshTeam() {
    if (!state.isBusiness) return;
    ML.store
      .listMembers()
      .then(function (members) {
        state.members = members;
        renderMembers();
      })
      .catch(function () {
        u.toast("Team members could not be loaded.", "error");
      });

    if (ML.store.canManageTeam()) {
      ML.store
        .listInvites()
        .then(function (invites) {
          state.invites = invites;
          renderInvites();
        })
        .catch(function () {
          state.invites = [];
          renderInvites();
        });
    }
  }

  function handleInvite(event) {
    event.preventDefault();
    var form = event.currentTarget;
    var email = form.elements.email;
    var role = form.elements.role;

    if (!u.requireEmail(email)) {
      email.focus();
      return;
    }
    if (!u.requireSelect(role, "a role")) return;

    var submit = form.querySelector('[type="submit"]');
    submit.disabled = true;

    ML.store
      .inviteMember(email.value.trim(), role.value)
      .then(function () {
        u.toast("Invitation recorded. The member will join on next sign-in.", "success");
        form.reset();
        role.value = "Viewer";
        return ML.store.listInvites();
      })
      .then(function (invites) {
        state.invites = invites;
        renderInvites();
      })
      .catch(function (error) {
        u.toast(error && error.message ? error.message : "The invitation could not be sent.", "error");
      })
      .then(function () {
        submit.disabled = false;
      });
  }

  function handleRoleChange(event) {
    var select = event.target.closest("[data-role-uid]");
    if (!select) return;
    var uid = select.getAttribute("data-role-uid");
    var nextRole = select.value;

    ML.store
      .updateMemberRole(uid, nextRole)
      .then(function () {
        u.toast("Member role updated.", "success");
        return refreshTeam();
      })
      .catch(function () {
        u.toast("The role could not be updated.", "error");
        return refreshTeam();
      });
  }

  function handleRemoveMember(uid) {
    var member = state.members.filter(function (item) {
      return item.uid === uid;
    })[0];
    if (!member) return;

    ML.ui
      .confirmAction(
        (member.name || member.email || "This member") +
          " will lose access to the business records immediately.",
        "Remove team member"
      )
      .then(function (confirmed) {
        if (!confirmed) return;
        return ML.store.removeMember(uid).then(function () {
          u.toast("Team member removed.", "success");
          return refreshTeam();
        });
      })
      .catch(function () {
        u.toast("The member could not be removed.", "error");
      });
  }

  function handleRevokeInvite(id) {
    ML.ui
      .confirmAction("The pending invitation will be withdrawn.", "Revoke invitation")
      .then(function (confirmed) {
        if (!confirmed) return;
        return ML.store.revokeInvite(id).then(function () {
          u.toast("Invitation revoked.", "success");
          return refreshTeam();
        });
      })
      .catch(function () {
        u.toast("The invitation could not be revoked.", "error");
      });
  }

  function handleLeaveBusiness() {
    ML.ui
      .confirmAction(
        "You will lose access to all business records held by this organisation. Your personal records remain available.",
        "Leave business"
      )
      .then(function (confirmed) {
        if (!confirmed) return;
        return ML.store.leaveBusiness();
      })
      .then(function () {
        if (!ML.session.profile || ML.session.profile.accountType !== "business") return;
        u.toast("You have left the business.", "success");
        window.location.href = "dashboard.html";
      })
      .catch(function () {
        u.toast("You could not be removed from the business.", "error");
      });
  }

  /* ----------------------------------------------------------------------
     Initialisation
     ---------------------------------------------------------------------- */

  ML.pages = ML.pages || {};

  ML.pages.settings = function (session) {
    state.profile = session.profile || {};
    state.currency = state.profile.currency || "NGN";
    state.isBusiness = state.profile.accountType === "business";

    els = {
      profileForm: document.getElementById("profile-form"),
      currency: document.getElementById("settings-currency"),
      themeGroup: document.getElementById("theme-group"),
      passwordForm: document.getElementById("password-form"),
      teamSection: document.getElementById("team-section"),
      inviteForm: document.getElementById("invite-form"),
      signOutBtn: document.getElementById("btn-sign-out"),
      leaveBtn: document.getElementById("btn-leave-business"),
    };

    /* Profile */
    els.profileForm.elements.name.value = state.profile.name || "";
    els.profileForm.elements.email.value = session.email || state.profile.email || "";
    var typeBadge = document.getElementById("account-type-badge");
    if (typeBadge) {
      typeBadge.textContent = state.isBusiness ? "Business" : "Individual";
    }
    var businessRow = document.getElementById("business-name-row");
    var businessBadge = document.getElementById("business-name-badge");
    if (businessBadge && state.profile.businessName) {
      businessBadge.textContent = state.profile.businessName;
      businessBadge.hidden = false;
      if (businessRow) businessRow.hidden = false;
    }

    var roleBadge = document.getElementById("team-role-badge");
    if (roleBadge && state.profile.role) roleBadge.textContent = "Your role: " + state.profile.role;

    /* Currency */
    els.currency.innerHTML = u.CURRENCIES.map(function (item) {
      return (
        '<option value="' +
        item.code +
        '"' +
        (item.code === state.currency ? " selected" : "") +
        ">" +
        u.escapeHtml(item.label) +
        "</option>"
      );
    }).join("");
    els.currency.addEventListener("change", handleCurrencyChange);

    /* Theme */
    u.qsa('input[name="theme"]', els.themeGroup).forEach(function (radio) {
      radio.checked = radio.value === ML.theme.getPreference();
      radio.addEventListener("change", handleThemeChange);
    });

    els.profileForm.addEventListener("submit", handleProfileSubmit);
    els.passwordForm.addEventListener("submit", handlePasswordSubmit);

    /* Identify the account to password managers. */
    var usernameField = els.passwordForm.elements.username;
    if (usernameField) {
      usernameField.value = session.email || state.profile.email || "";
    }
    if (els.signOutBtn) els.signOutBtn.addEventListener("click", handleSignOut);

    /* Team */
    if (state.isBusiness) {
      els.teamSection.hidden = false;
      els.inviteForm.addEventListener("submit", handleInvite);
      document.getElementById("members-body").addEventListener("change", handleRoleChange);
      document.getElementById("members-body").addEventListener("click", function (event) {
        var removeBtn = event.target.closest("[data-remove-member]");
        if (removeBtn) handleRemoveMember(removeBtn.getAttribute("data-remove-member"));
      });
      document.getElementById("invites-body").addEventListener("click", function (event) {
        var revokeBtn = event.target.closest("[data-revoke-invite]");
        if (revokeBtn) handleRevokeInvite(revokeBtn.getAttribute("data-revoke-invite"));
      });

      if (els.leaveBtn && state.profile.role !== "Owner") {
        els.leaveBtn.hidden = false;
        els.leaveBtn.addEventListener("click", handleLeaveBusiness);
      }

      refreshTeam();
    }
  };
})(window.ML);
