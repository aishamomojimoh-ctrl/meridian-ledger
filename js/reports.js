/* ==========================================================================
   Meridian Ledger — Reports
   Annual monthly summary with CSV export of the summary and of every
   underlying record.
   ========================================================================== */

window.ML = window.ML || {};

(function (ML) {
  "use strict";

  var u = ML.util;

  var state = {
    rows: [],
    year: new Date().getFullYear(),
    currency: "NGN",
    isBusiness: false,
  };

  function money(value) {
    return u.formatMoney(value, state.currency);
  }

  function rowsForYear(year) {
    return state.rows.filter(function (row) {
      return String(row.date).slice(0, 4) === String(year);
    });
  }

  function summarise(rows) {
    var income = rows.reduce(function (total, row) {
      return total + (row.type === "income" ? row.amount : 0);
    }, 0);
    var expense = rows.reduce(function (total, row) {
      return total + (row.type === "expense" ? row.amount : 0);
    }, 0);
    return { income: income, expense: expense, net: income - expense };
  }

  function monthRows(rows, monthIndex) {
    var suffix = "-" + String(monthIndex + 1).padStart(2, "0");
    return rows.filter(function (row) {
      return String(row.date).slice(0, 7) === state.year + suffix;
    });
  }

  function renderSummaryCards(totals) {
    var setText = function (id, text) {
      var node = document.getElementById(id);
      if (node) node.textContent = text;
    };
    var setNumber = function (id, value, formatter) {
      u.animateNumber(document.getElementById(id), value, formatter);
    };
    var label = state.isBusiness ? "Total Revenue" : "Total Income";
    var netLabel = state.isBusiness ? "Net Profit" : "Net Savings";
    var colIncome = document.getElementById("report-col-income");
    var colRate = document.getElementById("report-col-rate");
    var ratioLabel = document.getElementById("report-ratio-label");

    if (colIncome) colIncome.textContent = state.isBusiness ? "Revenue" : "Income";
    if (colRate) colRate.textContent = state.isBusiness ? "Profit Margin" : "Savings Rate";
    if (ratioLabel) ratioLabel.textContent = state.isBusiness ? "Profit Margin" : "Savings Rate";

    setText("report-income-label", label);
    setText("report-net-label", netLabel);
    setNumber("report-value-income", totals.income, money);
    setNumber("report-value-expense", totals.expense, money);
    setNumber("report-value-net", totals.net, money);
    setNumber("report-value-ratio", u.percentage(totals.net, totals.income), u.formatPercent);

    var netNode = document.getElementById("report-value-net");
    if (netNode) {
      netNode.classList.toggle("positive", totals.net > 0);
      netNode.classList.toggle("negative", totals.net < 0);
    }
  }

  function renderTable() {
    var body = document.getElementById("report-body");
    var foot = document.getElementById("report-foot");
    if (!body || !foot) return;

    var yearRows = rowsForYear(state.year);
    var grand = { income: 0, expense: 0, net: 0 };

    var html = "";
    for (var i = 0; i < 12; i++) {
      var rows = monthRows(yearRows, i);
      var totals = summarise(rows);
      grand.income += totals.income;
      grand.expense += totals.expense;
      grand.net += totals.net;
      var ratio = u.percentage(totals.net, totals.income);

      html +=
        "<tr>" +
        '<td data-label="Month" class="cell-primary">' +
        u.monthLabel(state.year + "-" + String(i + 1).padStart(2, "0")) +
        "</td>" +
        '<td class="num" data-label="' +
        (state.isBusiness ? "Revenue" : "Income") +
        '">' +
        money(totals.income) +
        "</td>" +
        '<td class="num" data-label="Expenditure">' +
        money(totals.expense) +
        "</td>" +
        '<td class="num ' +
        (totals.net > 0 ? "positive" : totals.net < 0 ? "negative" : "") +
        '" data-label="Net">' +
        money(totals.net) +
        "</td>" +
        '<td class="num" data-label="' +
        (state.isBusiness ? "Margin" : "Savings Rate") +
        '">' +
        u.formatPercent(ratio) +
        "</td>" +
        "</tr>";
    }
    body.innerHTML = html;

    foot.innerHTML =
      "<tr>" +
      '<td data-label="Month">Annual Total</td>' +
      '<td class="num" data-label="Income">' +
      money(grand.income) +
      "</td>" +
      '<td class="num" data-label="Expenditure">' +
      money(grand.expense) +
      "</td>" +
      '<td class="num ' +
      (grand.net > 0 ? "positive" : grand.net < 0 ? "negative" : "") +
      '" data-label="Net">' +
      money(grand.net) +
      "</td>" +
      '<td class="num" data-label="Rate">' +
      u.formatPercent(u.percentage(grand.net, grand.income)) +
      "</td>" +
      "</tr>";

    renderSummaryCards(grand);

    var empty = document.getElementById("reports-empty");
    var content = document.getElementById("reports-content");
    if (empty && content) {
      var hasAny = state.rows.length > 0;
      empty.hidden = hasAny;
      content.hidden = !hasAny;
    }
  }

  function render() {
    renderTable();
    syncPrintHeader();
  }

  /** Mirror the selected year into the header shown when printing. */
  function syncPrintHeader() {
    var node = document.getElementById("print-subtitle");
    if (node) node.textContent = "Monthly Summary — " + state.year;
  }

  /* ----------------------------------------------------------------------
     Export
     ---------------------------------------------------------------------- */

  function exportSummary() {
    var yearRows = rowsForYear(state.year);
    var netHeading = state.isBusiness ? "Net Profit" : "Net Savings";
    var incomeHeading = state.isBusiness ? "Revenue" : "Income";
    var rateHeading = state.isBusiness ? "Profit Margin (%)" : "Savings Rate (%)";

    var rows = [
      ["Meridian Ledger — Monthly Summary", state.year + " (" + state.currency + ")"],
      [],
      ["Month", incomeHeading, "Expenditure", netHeading, rateHeading],
    ];

    for (var i = 0; i < 12; i++) {
      var totals = summarise(monthRows(yearRows, i));
      rows.push([
        u.monthLabel(state.year + "-" + String(i + 1).padStart(2, "0")),
        totals.income.toFixed(2),
        totals.expense.toFixed(2),
        totals.net.toFixed(2),
        u.formatPercent(u.percentage(totals.net, totals.income)),
      ]);
    }

    var grand = summarise(yearRows);
    rows.push([
      "Annual Total",
      grand.income.toFixed(2),
      grand.expense.toFixed(2),
      grand.net.toFixed(2),
      u.formatPercent(u.percentage(grand.net, grand.income)),
    ]);

    u.downloadCSV("meridian-ledger-summary-" + state.year + ".csv", rows);
    u.toast("Monthly summary exported.", "success");
  }

  /**
   * Build the annual summary as plain text and copy it to the clipboard,
   * ready to paste into a message or document.
   */
  function copySummary() {
    var yearRows = rowsForYear(state.year);
    var incomeHeading = state.isBusiness ? "Revenue" : "Income";
    var netHeading = state.isBusiness ? "Net Profit" : "Net Savings";
    var rateHeading = state.isBusiness ? "Profit Margin" : "Savings Rate";

    var lines = [
      "Meridian Ledger — Monthly Summary",
      state.year + " (" + state.currency + ")",
      "",
    ];

    for (var i = 0; i < 12; i++) {
      var totals = summarise(monthRows(yearRows, i));
      lines.push(
        u.monthLabel(state.year + "-" + String(i + 1).padStart(2, "0")) +
          ": " +
          incomeHeading +
          " " +
          money(totals.income) +
          ", Expenditure " +
          money(totals.expense) +
          ", " +
          netHeading +
          " " +
          money(totals.net) +
          ", " +
          rateHeading +
          " " +
          u.formatPercent(u.percentage(totals.net, totals.income))
      );
    }

    var grand = summarise(yearRows);
    lines.push(
      "",
      "Annual Total: " +
        incomeHeading +
        " " +
        money(grand.income) +
        ", Expenditure " +
        money(grand.expense) +
        ", " +
        netHeading +
        " " +
        money(grand.net) +
        ", " +
        rateHeading +
        " " +
        u.formatPercent(u.percentage(grand.net, grand.income))
    );

    u.copyText(lines.join("\n"))
      .then(function () {
        u.toast("Summary copied to the clipboard.", "success");
      })
      .catch(function () {
        u.toast("The summary could not be copied in this browser.", "error");
      });
  }

  function exportTransactions() {
    var yearRows = rowsForYear(state.year);
    var isBusiness = state.isBusiness;

    var header = ["Date", "Type", "Category", "Amount", "Currency", "Note"];
    if (isBusiness) header = ["Date", "Type", "Category", "Customer/Supplier", "Status", "Amount", "Currency", "Note"];

    var rows = [header];

    yearRows.forEach(function (row) {
      var line = [row.date, row.type === "income" ? "Income" : "Expenditure", row.category || ""];
      if (isBusiness) line.push(row.partyName || "", row.paymentStatus || "");
      line.push(Number(row.amount).toFixed(2), state.currency, row.note || "");
      rows.push(line);
    });

    u.downloadCSV("meridian-ledger-records-" + state.year + ".csv", rows);
    u.toast(yearRows.length + " records exported.", "success");
  }

  /* ----------------------------------------------------------------------
     Initialisation
     ---------------------------------------------------------------------- */

  ML.pages = ML.pages || {};

  ML.pages.reports = function (session) {
    var profile = session.profile || {};
    state.currency = profile.currency || "NGN";
    state.isBusiness = profile.accountType === "business";

    var yearSelect = document.getElementById("report-year");
    if (yearSelect) {
      var current = new Date().getFullYear();
      var options = [];
      for (var y = current; y >= current - 5; y--) options.push(y);
      yearSelect.innerHTML = options
        .map(function (year) {
          return '<option value="' + year + '">' + year + "</option>";
        })
        .join("");
      yearSelect.value = String(state.year);
      yearSelect.addEventListener("change", function () {
        state.year = Number(yearSelect.value) || new Date().getFullYear();
        render();
      });
    }

    var exportSummaryBtn = document.getElementById("btn-export-summary");
    var exportRecordsBtn = document.getElementById("btn-export-transactions");
    var copySummaryBtn = document.getElementById("btn-copy-summary");
    if (exportSummaryBtn) exportSummaryBtn.addEventListener("click", exportSummary);
    if (exportRecordsBtn) exportRecordsBtn.addEventListener("click", exportTransactions);
    if (copySummaryBtn) copySummaryBtn.addEventListener("click", copySummary);

    ML.store
      .listTransactions()
      .then(function (rows) {
        state.rows = rows;
        render();
      })
      .catch(function () {
        var empty = document.getElementById("reports-empty");
        if (empty) empty.hidden = false;
        u.toast("Records could not be loaded for reporting.", "error");
      });
  };
})(window.ML);
