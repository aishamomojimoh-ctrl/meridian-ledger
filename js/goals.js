/* ==========================================================================
   Meridian Ledger — Savings Goals
   Create savings targets, record contributions and monitor progress.
   ========================================================================== */

window.ML = window.ML || {};

(function (ML) {
  "use strict";

  var u = ML.util;

  var state = {
    goals: [],
    currency: "NGN",
    canEdit: true,
    editingGoalId: null,
    submitting: false,
    contributingGoalId: null,
  };

  var els = {};

  function money(value) {
    return u.formatMoney(value, state.currency);
  }

  /* ----------------------------------------------------------------------
     Rendering
     ---------------------------------------------------------------------- */

  function goalCard(goal) {
    var percent = u.percentage(goal.saved, goal.target);
    var width = Math.max(0, Math.min(100, percent));
    var remaining = Math.max(0, goal.target - goal.saved);
    var complete = goal.saved >= goal.target && goal.target > 0;

    var actions = state.canEdit
      ? '<div class="goal-actions">' +
        '<button type="button" class="btn btn-secondary btn-sm" data-contribute="' +
        u.escapeHtml(goal.id) +
        '">Record Contribution</button>' +
        '<button type="button" class="icon-btn is-danger" data-delete-goal="' +
        u.escapeHtml(goal.id) +
        '" aria-label="Delete goal" title="Delete goal">' +
        ML.ui.icons.trash +
        "</button>" +
        "</div>"
      : "";

    return (
      '<article class="goal-card">' +
      '<div class="goal-head">' +
      "<div>" +
      '<div class="goal-name">' +
      u.escapeHtml(goal.name) +
      "</div>" +
      '<div class="goal-deadline">' +
      (goal.deadline ? "Target date: " + u.escapeHtml(u.formatDate(goal.deadline)) : "No target date") +
      "</div>" +
      "</div>" +
      '<span class="goal-percent' +
      (complete ? " positive" : "") +
      '">' +
      u.formatPercent(percent) +
      "</span>" +
      "</div>" +
      '<div class="progress" role="progressbar" aria-valuenow="' +
      Math.round(width) +
      '" aria-valuemin="0" aria-valuemax="100" aria-label="Progress toward ' +
      u.escapeHtml(goal.name) +
      '">' +
      '<div class="progress-bar' +
      (complete ? " is-complete" : "") +
      '" style="width:' +
      width +
      '%"></div>' +
      "</div>" +
      '<div class="goal-figures">' +
      "<span>Saved <strong>" +
      u.escapeHtml(money(goal.saved)) +
      "</strong></span>" +
      "<span>Target <strong>" +
      u.escapeHtml(money(goal.target)) +
      "</strong></span>" +
      "</div>" +
      '<div class="goal-figures">' +
      "<span>" +
      (complete ? "Target reached" : "Remaining <strong>" + u.escapeHtml(money(remaining)) + "</strong>") +
      "</span>" +
      "</div>" +
      actions +
      "</article>"
    );
  }

  function render() {
    var list = document.getElementById("goal-list");
    var empty = document.getElementById("goals-empty");
    if (!list || !empty) return;

    empty.hidden = state.goals.length > 0;
    list.hidden = state.goals.length === 0;
    list.innerHTML = state.goals.map(goalCard).join("");
  }

  function reload() {
    return ML.store.listGoals().then(function (goals) {
      state.goals = goals;
      render();
      return goals;
    });
  }

  /* ----------------------------------------------------------------------
     Create / edit goal
     ---------------------------------------------------------------------- */

  function openGoalModal() {
    var form = els.goalForm;
    u.clearErrors(form);
    form.reset();
    state.editingGoalId = null;
    state.submitting = false;
    els.goalSubmit.disabled = false;
    els.goalSubmit.textContent = "Create Goal";
    els.goalModalTitle.textContent = "New Savings Goal";
    els.dialog.showModal();
    window.setTimeout(function () {
      form.elements.name.focus();
    }, 30);
  }

  function handleGoalSubmit(event) {
    event.preventDefault();
    if (state.submitting || !state.canEdit) return;

    var form = event.currentTarget;
    var valid = u.requireText(form.elements.name, "Goal name", 2);
    valid = u.requireAmount(form.elements.target, "Target amount") && valid;

    if (!valid) {
      var firstInvalid = form.querySelector('[aria-invalid="true"]');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    state.submitting = true;
    els.goalSubmit.disabled = true;
    els.goalSubmit.textContent = "Please wait…";

    ML.store
      .addGoal({
        name: form.elements.name.value.trim(),
        target: u.parseAmount(form.elements.target),
        deadline: form.elements.deadline.value || "",
      })
      .then(function () {
        els.dialog.close();
        u.toast("Savings goal created.", "success");
        return reload();
      })
      .catch(function () {
        state.submitting = false;
        els.goalSubmit.disabled = false;
        els.goalSubmit.textContent = "Create Goal";
        u.toast("The savings goal could not be created.", "error");
      });
  }

  /* ----------------------------------------------------------------------
     Contributions
     ---------------------------------------------------------------------- */

  function openContributeModal(goalId) {
    var goal = state.goals.filter(function (item) {
      return item.id === goalId;
    })[0];
    if (!goal) return;

    state.contributingGoalId = goalId;
    var form = els.contributeForm;
    u.clearErrors(form);
    form.reset();
    els.contributeGoalName.textContent = goal.name;
    els.contributeCurrent.textContent =
      "Currently saved: " + money(goal.saved) + " of " + money(goal.target);
    els.contributeSubmit.disabled = false;
    els.contributeSubmit.textContent = "Record Contribution";
    els.contributeDialog.showModal();
    window.setTimeout(function () {
      form.elements.amount.focus();
    }, 30);
  }

  function handleContributeSubmit(event) {
    event.preventDefault();
    if (!state.contributingGoalId) return;

    var form = event.currentTarget;
    if (!u.requireAmount(form.elements.amount, "Amount")) {
      form.elements.amount.focus();
      return;
    }

    els.contributeSubmit.disabled = true;
    els.contributeSubmit.textContent = "Please wait…";

    ML.store
      .contributeToGoal(state.contributingGoalId, u.parseAmount(form.elements.amount))
      .then(function () {
        els.contributeDialog.close();
        u.toast("Contribution recorded.", "success");
        return reload();
      })
      .catch(function () {
        els.contributeSubmit.disabled = false;
        els.contributeSubmit.textContent = "Record Contribution";
        u.toast("The contribution could not be recorded.", "error");
      });
  }

  function handleDelete(goalId) {
    var goal = state.goals.filter(function (item) {
      return item.id === goalId;
    })[0];
    if (!goal) return;

    ML.ui
      .confirmAction(
        'The savings goal "' +
          goal.name +
          '" and its progress will be removed. An option to restore it will be offered immediately afterwards.',
        "Delete savings goal"
      )
      .then(function (confirmed) {
        if (!confirmed) return;
        return ML.store.deleteGoal(goalId).then(function () {
          u.toast("Savings goal deleted.", "success", {
            actionLabel: "Undo",
            duration: 8000,
            onAction: function () {
              ML.store
                .restoreGoal(goalId, goal)
                .then(function () {
                  u.toast("Savings goal restored.", "success");
                  return reload();
                })
                .catch(function () {
                  u.toast("The savings goal could not be restored.", "error");
                });
            },
          });
          return reload();
        });
      })
      .catch(function () {
        u.toast("The savings goal could not be deleted.", "error");
      });
  }

  /* ----------------------------------------------------------------------
     Initialisation
     ---------------------------------------------------------------------- */

  ML.pages = ML.pages || {};

  ML.pages.goals = function (session) {
    var profile = session.profile || {};
    state.currency = profile.currency || "NGN";
    state.canEdit = ML.store.canEditRecords();

    els = {
      list: document.getElementById("goal-list"),
      dialog: document.getElementById("goal-modal"),
      goalForm: document.getElementById("goal-form"),
      goalModalTitle: document.getElementById("goal-modal-title"),
      goalSubmit: document.getElementById("goal-submit"),
      addBtn: document.getElementById("btn-add-goal"),
      contributeDialog: document.getElementById("contribute-modal"),
      contributeForm: document.getElementById("contribute-form"),
      contributeGoalName: document.getElementById("contribute-goal-name"),
      contributeCurrent: document.getElementById("contribute-current"),
      contributeSubmit: document.getElementById("contribute-submit"),
    };

    if (!state.canEdit && els.addBtn) els.addBtn.hidden = true;

    var emptyAdd = document.getElementById("empty-add-goal");
    if (emptyAdd) {
      emptyAdd.addEventListener("click", openGoalModal);
      if (!state.canEdit) emptyAdd.hidden = true;
    }

    if (els.addBtn) els.addBtn.addEventListener("click", openGoalModal);
    els.goalForm.addEventListener("submit", handleGoalSubmit);
    els.contributeForm.addEventListener("submit", handleContributeSubmit);

    /* Keyboard shortcut: "n" opens a new savings goal. */
    ML.ui.bindShortcuts({
      n: function () {
        if (state.canEdit) openGoalModal();
      },
    });

    els.list.addEventListener("click", function (event) {
      var contributeBtn = event.target.closest("[data-contribute]");
      var deleteBtn = event.target.closest("[data-delete-goal]");
      if (contributeBtn) openContributeModal(contributeBtn.getAttribute("data-contribute"));
      if (deleteBtn) handleDelete(deleteBtn.getAttribute("data-delete-goal"));
    });

    reload().catch(function () {
      var empty = document.getElementById("goals-empty");
      if (empty) empty.hidden = false;
      u.toast("Savings goals could not be loaded.", "error");
    });
  };
})(window.ML);
