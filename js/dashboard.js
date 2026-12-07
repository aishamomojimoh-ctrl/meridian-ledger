/* ==========================================================================
   Meridian Ledger — Dashboard
   Summary figures for the selected month, savings rate or profit margin,
   and three charts: expenditure by category, income against expenditure,
   and the running balance trend.
   ========================================================================== */

window.ML = window.ML || {};

(function (ML) {
  "use strict";

  var u = ML.util;

  var state = {
    transactions: [],
    month: u.currentMonthKey(),
    currency: "NGN",
    isBusiness: false,
    loaded: false,
    briefing: null,
  };

  var LABELS = {
    individual: {
      income: "Total Income",
      expense: "Total Expenditure",
      net: "Net Savings",
      ratio: "Savings Rate",
      ratioNote: "Net savings as a share of total income.",
      trend: "Net Savings",
    },
    business: {
      income: "Total Revenue",
      expense: "Total Expenditure",
      net: "Net Profit",
      ratio: "Profit Margin",
      ratioNote: "Net profit as a share of total revenue.",
      trend: "Net Profit",
    },
  };

  function money(value) {
    return u.formatMoney(value, state.currency);
  }

  function shortMonth(key) {
    var parts = key.split("-");
    var names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return names[Number(parts[1]) - 1] + " " + parts[0].slice(2);
  }

  function inMonth(row) {
    return u.monthKey(row.date) === state.month;
  }

  function sum(rows, type) {
    return rows.reduce(function (total, row) {
      return type ? total + (row.type === type ? row.amount : 0) : total + row.amount;
    }, 0);
  }

  function netOf(rows) {
    return rows.reduce(function (total, row) {
      return total + (row.type === "income" ? row.amount : -row.amount);
    }, 0);
  }

  /* ----------------------------------------------------------------------
     Rendering
     ---------------------------------------------------------------------- */

  function setText(id, text) {
    var node = document.getElementById(id);
    if (node) node.textContent = text;
  }

  /** Render a figure with a short eased count so changes read clearly. */
  function setNumber(id, value, formatter) {
    u.animateNumber(document.getElementById(id), value, formatter);
  }

  function renderSummary(rows, monthRows) {
    var labels = state.isBusiness ? LABELS.business : LABELS.individual;

    var income = sum(monthRows, "income");
    var expense = sum(monthRows, "expense");
    var net = income - expense;
    var balance = netOf(state.transactions);
    var ratio = u.percentage(net, income);

    setText("label-income", labels.income);
    setText("label-net", labels.net);
    setText("label-ratio", labels.ratio);

    setNumber("value-income", income, money);
    setNumber("value-expense", expense, money);
    setNumber("value-net", net, money);
    setNumber("value-balance", balance, money);
    setNumber("value-ratio", ratio, u.formatPercent);

    setText("meta-income", u.monthLabel(state.month));
    setText("meta-expense", u.monthLabel(state.month));
    setText("meta-net", net >= 0 ? "Surplus for the period" : "Deficit for the period");
    setText("meta-balance", "Across all recorded periods");
    setText("meta-ratio", labels.ratioNote);

    var netNode = document.getElementById("value-net");
    if (netNode) {
      netNode.classList.toggle("positive", net > 0);
      netNode.classList.toggle("negative", net < 0);
    }

    var balanceNode = document.getElementById("value-balance");
    if (balanceNode) {
      balanceNode.classList.toggle("positive", balance > 0);
      balanceNode.classList.toggle("negative", balance < 0);
    }

    var bar = document.getElementById("ratio-bar-fill");
    if (bar) {
      var width = Math.max(0, Math.min(100, ratio));
      bar.style.width = width + "%";
      bar.classList.toggle("is-complete", width >= 100);
    }
  }

  function categoryBreakdown(monthRows) {
    var totals = {};
    monthRows.forEach(function (row) {
      if (row.type !== "expense") return;
      var key = row.category || "Other";
      totals[key] = (totals[key] || 0) + row.amount;
    });
    var entries = Object.keys(totals)
      .map(function (key) {
        return [key, totals[key]];
      })
      .sort(function (a, b) {
        return b[1] - a[1];
      });
    return {
      labels: entries.map(function (entry) {
        return entry[0];
      }),
      values: entries.map(function (entry) {
        return entry[1];
      }),
    };
  }

  function sixMonthWindow() {
    var keys = [];
    for (var i = 5; i >= 0; i--) keys.push(u.shiftMonthKey(state.month, -i));
    return keys;
  }

  function renderCharts() {
    ML.charts.destroyAll();

    var monthRows = state.transactions.filter(inMonth);
    var breakdown = categoryBreakdown(monthRows);

    ML.charts.doughnut("chart-category", breakdown.labels, breakdown.values, {
      formatMoney: money,
    });

    var windowKeys = sixMonthWindow();
    var labels = windowKeys.map(shortMonth);

    var incomeSeries = [];
    var expenseSeries = [];

    windowKeys.forEach(function (key) {
      var rows = state.transactions.filter(function (row) {
        return u.monthKey(row.date) === key;
      });
      incomeSeries.push(sum(rows, "income"));
      expenseSeries.push(sum(rows, "expense"));
    });

    ML.charts.groupedBar(
      "chart-trend",
      labels,
      [
        { label: state.isBusiness ? "Revenue" : "Income", data: incomeSeries, color: ML.charts.palette(1)[0] },
        { label: "Expenditure", data: expenseSeries },
      ],
      { formatMoney: money }
    );

    /* Cumulative balance at the end of each month in the window. */
    var balanceSeries = windowKeys.map(function (key) {
      return netOf(
        state.transactions.filter(function (row) {
          return u.monthKey(row.date) <= key;
        })
      );
    });

    ML.charts.line("chart-balance", labels, balanceSeries, {
      label: "Balance",
      formatMoney: money,
    });
  }

  /**
   * Write the formal briefing for the selected month into the card.
   * Paragraphs are built with textContent, so record notes render as plain
   * text rather than markup.
   */
  function renderBriefing() {
    var body = document.getElementById("briefing-body");
    if (!body || !ML.briefing) return;

    state.briefing = ML.briefing.generate({
      allRows: state.transactions,
      month: state.month,
      currency: state.currency,
      isBusiness: state.isBusiness,
    });

    body.innerHTML = "";
    state.briefing.paragraphs.forEach(function (text) {
      var paragraph = document.createElement("p");
      paragraph.textContent = text;
      body.appendChild(paragraph);
    });
  }

  function render() {
    if (!state.loaded) return;

    var skeleton = document.getElementById("dashboard-skeleton");
    if (skeleton) skeleton.hidden = true;

    var content = document.getElementById("dashboard-content");
    var empty = document.getElementById("dashboard-empty");
    var hasData = state.transactions.length > 0;

    if (content) content.hidden = !hasData;
    if (empty) empty.hidden = hasData;
    if (!hasData) {
      ML.charts.destroyAll();
      return;
    }

    var monthRows = state.transactions.filter(inMonth);
    renderSummary(state.transactions, monthRows);
    renderCharts();
    renderBriefing();
  }

  /* ----------------------------------------------------------------------
     Month navigation
     ---------------------------------------------------------------------- */

  function setMonth(key) {
    state.month = key;
    var input = document.getElementById("month-input");
    if (input) input.value = key;
    render();
  }

  function shiftMonth(delta) {
    setMonth(u.shiftMonthKey(state.month, delta));
  }

  /* ----------------------------------------------------------------------
     Initialisation
     ---------------------------------------------------------------------- */

  ML.pages = ML.pages || {};

  ML.pages.dashboard = function (session) {
    var profile = session.profile || {};
    state.currency = profile.currency || "NGN";
    state.isBusiness = profile.accountType === "business";

    /* Address the account holder by name, according to the time of day. */
    var heading = document.querySelector(".page-head h1");
    if (heading) {
      var hour = new Date().getHours();
      var salutation =
        hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
      var firstName = (profile.name || "").trim().split(/\s+/)[0];
      heading.textContent = firstName ? salutation + ", " + firstName + "." : salutation + ".";
    }

    var monthInput = document.getElementById("month-input");
    if (monthInput) {
      monthInput.value = state.month;
      monthInput.addEventListener("change", function () {
        if (monthInput.value) setMonth(monthInput.value);
      });
    }

    var prev = document.getElementById("month-prev");
    var next = document.getElementById("month-next");
    if (prev) prev.addEventListener("click", function () {
      shiftMonth(-1);
    });
    if (next) next.addEventListener("click", function () {
      shiftMonth(1);
    });

    var copyBriefing = document.getElementById("btn-copy-briefing");
    if (copyBriefing) {
      copyBriefing.addEventListener("click", function () {
        if (!state.briefing) return;
        u.copyText(state.briefing.plain)
          .then(function () {
            u.toast("Briefing copied to the clipboard.", "success");
          })
          .catch(function () {
            u.toast("The briefing could not be copied in this browser.", "error");
          });
      });
    }

    ML.theme.onChange(function () {
      render();
    });

    ML.store
      .listTransactions()
      .then(function (rows) {
        state.transactions = rows;
        state.loaded = true;
        render();
      })
      .catch(function () {
        var skeleton = document.getElementById("dashboard-skeleton");
        if (skeleton) skeleton.hidden = true;
        var empty = document.getElementById("dashboard-empty");
        if (empty) empty.hidden = false;
        u.toast("Financial records could not be loaded.", "error");
      });
  };
})(window.ML);
