/* ==========================================================================
   Meridian Ledger — Transactions
   Create, edit, search, filter and remove income and expenditure records.
   Business accounts additionally record the counterparty and the payment
   status of each transaction.
   ========================================================================== */

window.ML = window.ML || {};

(function (ML) {
  "use strict";

  var u = ML.util;

  var state = {
    rows: [],
    filtered: [],
    currency: "NGN",
    accountType: "individual",
    canEdit: true,
    filters: {
      search: "",
      type: "",
      category: "",
      from: "",
      to: "",
      status: "",
      period: "",
    },
    editingId: null,
    submitting: false,
  };

  var els = {};

  /* ----------------------------------------------------------------------
     Category options
     ---------------------------------------------------------------------- */

  function categoriesFor(type) {
    var group = ML.util.CATEGORIES[state.accountType] || ML.util.CATEGORIES.individual;
    return group[type] || group.expense;
  }

  function fillCategorySelect(select, type, preferred) {
    var options = categoriesFor(type);
    if (preferred && options.indexOf(preferred) === -1) options = options.concat([preferred]);
    select.innerHTML = options
      .map(function (name) {
        return '<option value="' + u.escapeHtml(name) + '">' + u.escapeHtml(name) + "</option>";
      })
      .join("");
    if (preferred && options.indexOf(preferred) !== -1) select.value = preferred;
  }

  /* ----------------------------------------------------------------------
     Filtering and rendering
     ---------------------------------------------------------------------- */

  function applyFilters() {
    var f = state.filters;
    var search = f.search.toLowerCase();

    state.filtered = state.rows.filter(function (row) {
      if (f.type && row.type !== f.type) return false;
      if (f.category && row.category !== f.category) return false;
      if (f.status && row.paymentStatus !== f.status) return false;
      if (f.from && row.date < f.from) return false;
      if (f.to && row.date > f.to) return false;
      if (search) {
        var haystack = [row.note, row.category, row.partyName, row.date]
          .join(" ")
          .toLowerCase();
        if (haystack.indexOf(search) === -1) return false;
      }
      return true;
    });

    renderTable();
  }

  function amountCell(row) {
    var isIncome = row.type === "income";
    var sign = isIncome ? "+" : "−";
    var css = isIncome ? "positive" : "negative";
    return (
      '<span class="' + css + '">' +
      sign +
      " " +
      u.escapeHtml(u.formatMoney(row.amount, state.currency)) +
      "</span>"
    );
  }

  function statusBadge(status) {
    if (!status) return "";
    var css = "badge";
    if (status === "Pending") css += " badge-warning";
    if (status === "Overdue") css += " badge-negative";
    return '<span class="' + css + '">' + u.escapeHtml(status) + "</span>";
  }

  function rowActions(row) {
    if (!state.canEdit) return '<td data-label=""></td>';
    return (
      '<td data-label="">' +
      '<div class="row-actions">' +
      '<button type="button" class="icon-btn" data-edit="' +
      u.escapeHtml(row.id) +
      '" aria-label="Edit record" title="Edit record">' +
      ML.ui.icons.edit +
      "</button>" +
      '<button type="button" class="icon-btn is-danger" data-delete="' +
      u.escapeHtml(row.id) +
      '" aria-label="Delete record" title="Delete record">' +
      ML.ui.icons.trash +
      "</button>" +
      "</div></td>"
    );
  }

  function renderTable() {
    var body = document.getElementById("tx-body");
    var head = document.getElementById("tx-head");
    var count = document.getElementById("tx-count");
    if (!body || !head) return;

    /* Swap between the empty state, the filter bar and the records table. */
    var hasRows = state.rows.length > 0;
    var emptyState = document.getElementById("transactions-empty");
    var wrap = document.getElementById("transactions-table-wrap");
    var filters = document.getElementById("transactions-filters");
    if (emptyState) emptyState.hidden = hasRows;
    if (wrap) wrap.hidden = !hasRows;
    if (filters) filters.hidden = !hasRows;

    var isBusiness = state.accountType === "business";

    /* Header reflects the account type so business-only columns appear only
       for business records. */
    head.innerHTML =
      "<tr>" +
      '<th scope="col">Date</th>' +
      '<th scope="col">Record</th>' +
      (isBusiness ? '<th scope="col">Customer / Supplier</th>' : "") +
      '<th scope="col">Category</th>' +
      (isBusiness ? '<th scope="col">Status</th>' : "") +
      '<th scope="col" class="num">Amount</th>' +
      '<th scope="col" class="num">Actions</th>' +
      "</tr>";

    if (!state.filtered.length) {
      body.innerHTML =
        '<tr><td colspan="7" class="text-muted" style="padding:28px 16px;text-align:center;">' +
        (state.rows.length
          ? "No records match the current search and filters."
          : "No records have been recorded yet.") +
        "</td></tr>";
    } else {
      body.innerHTML = state.filtered
        .map(function (row) {
          return (
            "<tr>" +
            '<td data-label="Date">' +
            u.escapeHtml(u.formatDate(row.date)) +
            "</td>" +
            '<td data-label="Record"><div class="cell-primary">' +
            u.escapeHtml(row.note || row.category || "Untitled record") +
            '</div><div class="cell-secondary">' +
            u.escapeHtml(row.category || "Uncategorised") +
            "</div></td>" +
            (isBusiness
              ? '<td data-label="Counterparty">' + u.escapeHtml(row.partyName || "—") + "</td>"
              : "") +
            '<td data-label="Category">' + u.escapeHtml(row.category || "—") + "</td>" +
            (isBusiness ? '<td data-label="Status">' + statusBadge(row.paymentStatus) + "</td>" : "") +
            '<td class="num" data-label="Amount">' + amountCell(row) + "</td>" +
            rowActions(row) +
            "</tr>"
          );
        })
        .join("");
    }

    if (count) {
      count.textContent =
        "Showing " + state.filtered.length + " of " + state.rows.length + " records";
    }
  }

  function reload() {
    return ML.store.listTransactions().then(function (rows) {
      state.rows = rows;
      applyFilters();
      return rows;
    });
  }

  /* ----------------------------------------------------------------------
     Record form
     ---------------------------------------------------------------------- */

  function openModal(row) {
    var form = els.form;
    u.clearErrors(form);
    state.submitting = false;
    setSubmitState(false);

    var isBusiness = state.accountType === "business";
    els.partyField.hidden = !isBusiness;
    els.statusField.hidden = !isBusiness;

    if (row) {
      state.editingId = row.id;
      els.modalTitle.textContent = "Edit Record";
      els.submit.textContent = "Save Changes";
      form.elements.type.value = row.type;
      form.elements.amount.value = row.amount;
      form.elements.date.value = row.date;
      form.elements.note.value = row.note || "";
      fillCategorySelect(els.category, row.type, row.category);
      els.category.value = row.category || els.category.value;
      if (isBusiness) {
        form.elements.partyName.value = row.partyName || "";
        form.elements.paymentStatus.value = row.paymentStatus || "Paid";
      }
    } else {
      state.editingId = null;
      els.modalTitle.textContent = "New Record";
      els.submit.textContent = "Add Record";
      form.reset();
      form.elements.type.value = "expense";
      form.elements.date.value = u.todayISO();
      fillCategorySelect(els.category, "expense");
      if (isBusiness) form.elements.paymentStatus.value = "Paid";
    }

    els.dialog.showModal();
    window.setTimeout(function () {
      form.elements.amount.focus();
    }, 30);
  }

  function setSubmitState(busy) {
    state.submitting = busy;
    els.submit.disabled = busy;
    els.submit.textContent = busy
      ? "Please wait…"
      : state.editingId
        ? "Save Changes"
        : "Add Record";
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (state.submitting || !state.canEdit) return;

    var form = event.currentTarget;
    var type = form.elements.type.value;
    var valid = u.requireAmount(form.elements.amount, "Amount");
    valid = u.requireSelect(form.elements.category, "a category") && valid;
    valid = u.requireDate(form.elements.date, "Date") && valid;
    valid =
      u.requireText(form.elements.note, "Note", 2) && valid;

    if (state.accountType === "business") {
      valid = u.requireText(form.elements.partyName, "Customer or supplier name", 2) && valid;
      valid = u.requireSelect(form.elements.paymentStatus, "a payment status") && valid;
    }

    if (!valid) {
      var firstInvalid = form.querySelector('[aria-invalid="true"]');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    var payload = {
      type: type,
      amount: u.parseAmount(form.elements.amount),
      category: form.elements.category.value,
      date: form.elements.date.value,
      note: form.elements.note.value.trim(),
    };

    if (state.accountType === "business") {
      payload.partyName = form.elements.partyName.value.trim();
      payload.paymentStatus = form.elements.paymentStatus.value;
    }

    setSubmitState(true);

    var operation = state.editingId
      ? ML.store.updateTransaction(state.editingId, payload)
      : ML.store.addTransaction(payload);

    operation
      .then(function () {
        els.dialog.close();
        u.toast(state.editingId ? "Record updated." : "Record added.", "success");
        return reload();
      })
      .catch(function (error) {
        setSubmitState(false);
        u.toast(error && error.message ? error.message : "The record could not be saved.", "error");
      });
  }

  function handleDelete(id) {
    var row = state.rows.filter(function (item) {
      return item.id === id;
    })[0];
    if (!row) return;

    ML.ui
      .confirmAction(
        "The record dated " +
          u.formatDate(row.date) +
          " will be removed. An option to restore it will be offered immediately afterwards.",
        "Delete record"
      )
      .then(function (confirmed) {
        if (!confirmed) return;
        return ML.store.deleteTransaction(id).then(function () {
          u.toast("Record deleted.", "success", {
            actionLabel: "Undo",
            duration: 8000,
            onAction: function () {
              ML.store
                .restoreTransaction(id, row)
                .then(function () {
                  u.toast("Record restored.", "success");
                  return reload();
                })
                .catch(function () {
                  u.toast("The record could not be restored.", "error");
                });
            },
          });
          return reload();
        });
      })
      .catch(function () {
        u.toast("The record could not be deleted.", "error");
      });
  }

  /* ----------------------------------------------------------------------
     Filter controls
     ---------------------------------------------------------------------- */

  function bindFilters() {
    var controls = {
      type: els.type,
      category: els.categoryFilter,
      status: els.status,
      from: els.from,
      to: els.to,
    };

    els.search.addEventListener(
      "input",
      u.debounce(function () {
        state.filters.search = els.search.value.trim();
        applyFilters();
      }, 180)
    );

    Object.keys(controls).forEach(function (name) {
      var control = controls[name];
      if (!control) return;
      control.addEventListener("change", function () {
        state.filters[name] = control.value;
        /* Editing the dates by hand moves the period selector to Custom,
           or back to All periods once both fields are cleared. */
        if (name === "from" || name === "to") {
          var hasDates = !!(state.filters.from || state.filters.to);
          state.filters.period = hasDates ? "custom" : "";
          if (els.period) els.period.value = state.filters.period;
        }
        applyFilters();
      });
    });

    /* Period presets compute a date range and fill the From / To fields;
       the existing date filtering then applies it. Choosing Custom keeps
       whatever dates are already in the fields. */
    if (els.period) {
      els.period.addEventListener("change", function () {
        var value = els.period.value;
        state.filters.period = value;

        var range = null;
        if (value === "week") range = u.weekRange();
        else if (value === "month") range = u.monthRange();
        else if (value === "year") range = u.yearRange();

        if (range) {
          state.filters.from = range.from;
          state.filters.to = range.to;
          if (els.from) els.from.value = range.from;
          if (els.to) els.to.value = range.to;
        } else if (value === "") {
          state.filters.from = "";
          state.filters.to = "";
          if (els.from) els.from.value = "";
          if (els.to) els.to.value = "";
        }

        applyFilters();
      });
    }

    els.reset.addEventListener("click", function () {
      state.filters = {
        search: "",
        type: "",
        category: "",
        from: "",
        to: "",
        status: "",
        period: "",
      };
      els.search.value = "";
      if (els.period) els.period.value = "";
      Object.keys(controls).forEach(function (name) {
        if (controls[name]) controls[name].value = "";
      });
      applyFilters();
    });
  }

  /* ----------------------------------------------------------------------
     Initialisation
     ---------------------------------------------------------------------- */

  ML.pages = ML.pages || {};

  ML.pages.transactions = function (session) {
    var profile = session.profile || {};
    state.currency = profile.currency || "NGN";
    state.accountType = profile.accountType || "individual";
    state.canEdit = ML.store.canEditRecords();

    els = {
      form: document.getElementById("transaction-form"),
      dialog: document.getElementById("transaction-modal"),
      modalTitle: document.getElementById("transaction-modal-title"),
      submit: document.getElementById("transaction-submit"),
      category: document.getElementById("tx-category"),
      partyField: document.getElementById("tx-party-field"),
      statusField: document.getElementById("tx-status-field"),
      search: document.getElementById("tx-search"),
      period: document.getElementById("filter-period"),
      type: document.getElementById("filter-type"),
      categoryFilter: document.getElementById("filter-category"),
      status: document.getElementById("filter-status"),
      from: document.getElementById("filter-from"),
      to: document.getElementById("filter-to"),
      reset: document.getElementById("filter-reset"),
      addBtn: document.getElementById("btn-add-transaction"),
    };

    /* Category filter list — every category the account can use. */
    var allCategories = (ML.util.CATEGORIES[state.accountType] || {}).expense || [];
    var incomeCategories = (ML.util.CATEGORIES[state.accountType] || {}).income || [];
    var merged = allCategories.concat(
      incomeCategories.filter(function (name) {
        return allCategories.indexOf(name) === -1;
      })
    );
    els.categoryFilter.innerHTML =
      '<option value="">All categories</option>' +
      merged
        .map(function (name) {
          return '<option value="' + u.escapeHtml(name) + '">' + u.escapeHtml(name) + "</option>";
        })
        .join("");

    /* Business-only filter is hidden for individual accounts. */
    var statusFieldWrap = document.getElementById("filter-status-field");
    if (statusFieldWrap) statusFieldWrap.hidden = state.accountType !== "business";

    /* Business-only fields inside the record form. */
    els.partyField.hidden = state.accountType !== "business";
    els.statusField.hidden = state.accountType !== "business";

    /* Fill the payment status select with the shared list. */
    var statusSelect = document.getElementById("tx-status");
    if (statusSelect) {
      statusSelect.innerHTML = u.PAYMENT_STATUSES.map(function (name) {
        return '<option value="' + name + '">' + name + "</option>";
      }).join("");
    }

    if (!state.canEdit) {
      if (els.addBtn) els.addBtn.hidden = true;
      var emptyAddButton = document.getElementById("empty-add-record");
      if (emptyAddButton) emptyAddButton.hidden = true;
      document.body.classList.add("is-readonly");
    }

    fillCategorySelect(els.category, "expense");

    els.form.addEventListener("submit", handleSubmit);
    u.qsa('input[name="type"]', els.form).forEach(function (radio) {
      radio.addEventListener("change", function () {
        if (radio.checked) fillCategorySelect(els.category, radio.value);
      });
    });

    if (els.addBtn) {
      els.addBtn.addEventListener("click", function () {
        openModal(null);
      });
    }

    var emptyAdd = document.getElementById("empty-add-record");
    if (emptyAdd) {
      emptyAdd.addEventListener("click", function () {
        openModal(null);
      });
    }

    document.getElementById("tx-body").addEventListener("click", function (event) {
      var editBtn = event.target.closest("[data-edit]");
      var deleteBtn = event.target.closest("[data-delete]");
      if (editBtn) {
        var row = state.rows.filter(function (item) {
          return item.id === editBtn.getAttribute("data-edit");
        })[0];
        if (row) openModal(row);
      } else if (deleteBtn) {
        handleDelete(deleteBtn.getAttribute("data-delete"));
      }
    });

    bindFilters();

    /* Keyboard shortcuts: "/" searches, "n" opens a new record. */
    ML.ui.bindShortcuts({
      "/": function () {
        if (els.search && !els.search.disabled) {
          els.search.focus();
          els.search.select();
        }
      },
      n: function () {
        if (state.canEdit && els.addBtn) openModal(null);
      },
    });

    ML.theme.onChange(function () {
      /* Table rendering is theme-agnostic; nothing to rebuild. */
    });

    reload().catch(function () {
      var emptyState = document.getElementById("transactions-empty");
      if (emptyState) emptyState.hidden = false;
      u.toast("Records could not be loaded.", "error");
    });
  };
})(window.ML);
