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
    expenseView: "share",
  };

  /* The four forms the expenditure chart can take, with the wording each
     one carries in the card header and to assistive technology. */
  var EXPENSE_VIEWS = {
    share: {
      subtitle: "Distribution of spending in the selected month",
      aria: "Doughnut chart showing expenditure by category",
    },
    ranked: {
      subtitle: "Categories ordered from largest to smallest",
      aria: "Horizontal bar chart ranking expenditure categories by amount",
    },
    daily: {
      subtitle: "Day-by-day expenditure across the selected month",
      aria: "Line chart showing daily expenditure through the selected month",
    },
    composition: {
      subtitle: "Category mix across the last six months",
      aria: "Stacked bar chart showing expenditure categories across six months",
    },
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

  /**
   * Label and value behind the element the pointer is resting on. Chart.js
   * hands onHover items shaped as { element, datasetIndex, index }, so the
   * figures are read back from the chart's own data rather than the element.
   * @returns {{index: number, label: *, datasetLabel: string, value: number}|null}
   */
  function activePoint(elements, chart) {
    var item = elements && elements[0];
    if (!item || typeof item.index !== "number") return null;
    var data = (chart && chart.data) || {};
    var labels = data.labels || [];
    var dataset = (data.datasets || [])[item.datasetIndex || 0];
    return {
      index: item.index,
      label: labels[item.index],
      datasetLabel: dataset ? dataset.label : "",
      value: dataset && typeof dataset.data[item.index] === "number" ? dataset.data[item.index] : 0,
    };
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

  /** Days in a YYYY-MM month key. */
  function daysInMonth(key) {
    var parts = key.split("-");
    return new Date(Number(parts[0]), Number(parts[1]), 0).getDate();
  }

  /**
   * Category series for the composition view: the four largest categories
   * across the six-month window, with everything else gathered into an
   * "Other" series so the stack stays readable.
   * @param {string[]} windowKeys six month keys, oldest first
   */
  function compositionSeries(windowKeys) {
    var perMonth = {};
    windowKeys.forEach(function (key) {
      perMonth[key] = {};
    });

    state.transactions.forEach(function (row) {
      if (row.type !== "expense") return;
      var key = u.monthKey(row.date);
      if (!perMonth[key]) return;
      var category = row.category || "Other";
      perMonth[key][category] = (perMonth[key][category] || 0) + row.amount;
    });

    var totals = {};
    windowKeys.forEach(function (key) {
      Object.keys(perMonth[key]).forEach(function (category) {
        totals[category] = (totals[category] || 0) + perMonth[key][category];
      });
    });

    var ranked = Object.keys(totals).sort(function (a, b) {
      return totals[b] - totals[a];
    });

    var named = ranked.slice(0, 4).filter(function (category) {
      return category !== "Other";
    });
    var needsBucket = ranked.length > 4 || ranked.indexOf("Other") !== -1;
    var categories = named.concat(needsBucket ? ["Other"] : []);

    var colors = ML.charts.palette(categories.length);
    return categories.map(function (category, index) {
      return {
        label: category,
        color: colors[index],
        data: windowKeys.map(function (key) {
          if (category !== "Other") return perMonth[key][category] || 0;
          return Object.keys(perMonth[key]).reduce(function (sum, name) {
            return named.indexOf(name) === -1 ? sum + perMonth[key][name] : sum;
          }, 0);
        }),
      };
    });
  }

  /**
   * Draw the expenditure chart in the form currently selected. The header
   * subtitle and the canvas description follow the view so the card always
   * says exactly what it is showing.
   */
  function renderExpenseChart() {
    var view = EXPENSE_VIEWS[state.expenseView] ? state.expenseView : "share";
    var meta = EXPENSE_VIEWS[view];

    var subtitle = document.getElementById("expense-view-subtitle");
    if (subtitle) subtitle.textContent = meta.subtitle;

    var canvas = document.getElementById("chart-category");
    if (canvas) canvas.setAttribute("aria-label", meta.aria);

    var monthRows = state.transactions.filter(inMonth);

    /* Share and ranked read the same monthly totals from two angles and
       keep the same palette, so switching between them feels continuous. */
    if (view === "share" || view === "ranked") {
      var breakdown = categoryBreakdown(monthRows);
      var total = breakdown.values.reduce(function (acc, value) {
        return acc + value;
      }, 0);
      var totalLine = "Total expenditure — " + money(total);

      if (view === "share") {
        ML.charts.doughnut("chart-category", breakdown.labels, breakdown.values, {
          formatMoney: money,
          readoutDefault: totalLine,
          readout: function (elements, chart) {
            var point = activePoint(elements, chart);
            if (!point) return totalLine;
            var share = total ? ((point.value / total) * 100).toFixed(1) : "0.0";
            return point.label + " — " + money(point.value) + " · " + share + "%";
          },
        });
      } else {
        ML.charts.hbar("chart-category", breakdown.labels, breakdown.values, {
          formatMoney: money,
          colors: ML.charts.palette(breakdown.values.length || 1),
          readoutDefault: totalLine,
          readout: function (elements, chart) {
            var point = activePoint(elements, chart);
            return point ? point.label + " — " + money(point.value) : totalLine;
          },
        });
      }
      return;
    }

    if (view === "daily") {
      var days = daysInMonth(state.month);
      var daily = [];
      for (var i = 0; i < days; i++) daily.push(0);
      monthRows.forEach(function (row) {
        if (row.type !== "expense") return;
        var day = Number(String(row.date).slice(8, 10));
        if (day >= 1 && day <= days) daily[day - 1] += row.amount;
      });
      var monthLine =
        u.monthLabel(state.month) + " total — " +
        money(
          daily.reduce(function (acc, value) {
            return acc + value;
          }, 0)
        );
      ML.charts.line(
        "chart-category",
        daily.map(function (_, index) {
          return String(index + 1);
        }),
        daily,
        {
          label: "Expenditure",
          formatMoney: money,
          readoutDefault: monthLine,
          readout: function (elements, chart) {
            var point = activePoint(elements, chart);
            return point ? "Day " + point.label + " — " + money(point.value) : monthLine;
          },
        }
      );
      return;
    }

    var windowKeys = sixMonthWindow();
    var compLabels = windowKeys.map(shortMonth);
    var compSeries = compositionSeries(windowKeys);
    var compTotal = compSeries.reduce(function (acc, series) {
      return (
        acc +
        series.data.reduce(function (sum, value) {
          return sum + value;
        }, 0)
      );
    }, 0);
    var compLine = "Six-month expenditure — " + money(compTotal);

    ML.charts.stackedBar("chart-category", compLabels, compSeries, {
      formatMoney: money,
      readoutDefault: compLine,
      readout: function (elements, chart) {
        var point = activePoint(elements, chart);
        if (!point) return compLine;
        return point.label + " · " + point.datasetLabel + " — " + money(point.value);
      },
    });
  }

  function renderCharts() {
    ML.charts.destroyAll();

    renderExpenseChart();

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

    var incomeTotal = incomeSeries.reduce(function (acc, value) {
      return acc + value;
    }, 0);
    var expenseTotal = expenseSeries.reduce(function (acc, value) {
      return acc + value;
    }, 0);
    var incomeWord = state.isBusiness ? "revenue" : "income";
    var trendLine =
      "Six-month " + incomeWord + " " + money(incomeTotal) +
      " · expenditure " + money(expenseTotal);

    ML.charts.groupedBar(
      "chart-trend",
      labels,
      [
        { label: state.isBusiness ? "Revenue" : "Income", data: incomeSeries, color: ML.charts.palette(1)[0] },
        { label: "Expenditure", data: expenseSeries },
      ],
      {
        formatMoney: money,
        readoutDefault: trendLine,
        readout: function (elements, chart) {
          var point = activePoint(elements, chart);
          if (!point) return trendLine;
          var datasets = chart.data.datasets;
          var first = datasets[0].data[point.index] || 0;
          var second = datasets[1].data[point.index] || 0;
          return (
            point.label + " — " +
            datasets[0].label + " " + money(first) + " · " +
            datasets[1].label + " " + money(second)
          );
        },
      }
    );

    /* Cumulative balance at the end of each month in the window. */
    var balanceSeries = windowKeys.map(function (key) {
      return netOf(
        state.transactions.filter(function (row) {
          return u.monthKey(row.date) <= key;
        })
      );
    });

    var closingLine = "Closing balance — " + money(balanceSeries[balanceSeries.length - 1] || 0);

    ML.charts.line("chart-balance", labels, balanceSeries, {
      label: "Balance",
      formatMoney: money,
      readoutDefault: closingLine,
      readout: function (elements, chart) {
        var point = activePoint(elements, chart);
        return point ? point.label + " — " + money(point.value) : closingLine;
      },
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

    /* Expenditure analysis: redraw only the analysis chart when the form
       changes, leaving the other two charts untouched. */
    u.qsa(".segmented .segment").forEach(function (button) {
      button.addEventListener("click", function () {
        var view = button.getAttribute("data-view");
        if (!view || view === state.expenseView || !EXPENSE_VIEWS[view]) return;
        state.expenseView = view;

        u.qsa(".segmented .segment").forEach(function (other) {
          var active = other.getAttribute("data-view") === view;
          other.classList.toggle("is-active", active);
          other.setAttribute("aria-pressed", active ? "true" : "false");
        });

        ML.charts.destroy("chart-category");
        renderExpenseChart();
      });
    });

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
