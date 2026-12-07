/* ==========================================================================
   Meridian Ledger — Monthly briefing
   --------------------------------------------------------------------------
   Writes a formal, plain-language commentary from the account's own records:
   the period position, movement against the preceding month, the largest
   category of spending, the largest single payment, and (for business
   accounts) the outstanding payment position.

   The commentary is derived entirely in the browser. No record leaves the
   device, no external service is contacted and no key is required, and the
   wording follows the same formal register as the rest of the interface.
   ========================================================================== */

window.ML = window.ML || {};

(function (ML) {
  "use strict";

  var u = ML.util;

  /** Totals for a set of records. */
  function summarise(rows) {
    var income = 0;
    var expense = 0;
    rows.forEach(function (row) {
      if (row.type === "income") income += row.amount;
      else expense += row.amount;
    });
    return { income: income, expense: expense, net: income - expense, count: rows.length };
  }

  /** Expense totals per category, largest first. */
  function expenseCategories(rows) {
    var totals = {};
    rows.forEach(function (row) {
      if (row.type !== "expense") return;
      var key = row.category || "Other";
      totals[key] = (totals[key] || 0) + row.amount;
    });
    return Object.keys(totals)
      .map(function (key) {
        return { name: key, total: totals[key] };
      })
      .sort(function (a, b) {
        return b.total - a.total;
      });
  }

  /**
   * Describe a month-on-month movement in plain words.
   * @returns {string|null} "rose by 12.4%", "fell by 3.1%", or null when the
   *   comparison is not meaningful (no basis in the earlier period).
   */
  function changePhrase(now, before) {
    if (!(before > 0)) return null;
    var delta = ((now - before) / before) * 100;
    if (Math.abs(delta) < 0.05) return "was broadly unchanged";
    return (delta > 0 ? "rose by " : "fell by ") + u.formatPercent(Math.abs(delta));
  }

  /** "1 record" / "4 records" */
  function records(count) {
    return count + (count === 1 ? " record" : " records");
  }

  /** Sum of the raw amounts of a set of records, regardless of type. */
  function totalOf(rows) {
    return rows.reduce(function (total, row) {
      return total + row.amount;
    }, 0);
  }

  /**
   * Generate the briefing for one month.
   *
   * @param {{
   *   allRows: Array<{date: string, type: string, amount: number,
   *     category?: string, note?: string, paymentStatus?: string}>,
   *   month: string,          // YYYY-MM
   *   currency: string,       // ISO 4217 code
   *   isBusiness: boolean
   * }} options
   * @returns {{paragraphs: string[], plain: string}}
   */
  function generate(options) {
    var allRows = options.allRows || [];
    var month = options.month;
    var currency = options.currency || "NGN";
    var isBusiness = !!options.isBusiness;

    function money(value) {
      return u.formatMoney(value, currency);
    }

    var periodLabel = u.monthLabel(month);
    var prevKey = u.shiftMonthKey(month, -1);
    var prevLabel = u.monthLabel(prevKey);

    var incomeHeading = isBusiness ? "Revenue" : "Income";
    var netHeading = isBusiness ? "net profit" : "net savings";
    var ratioHeading = isBusiness ? "profit margin" : "savings rate";

    var monthRows = allRows.filter(function (row) {
      return u.monthKey(row.date) === month;
    });
    var prevRows = allRows.filter(function (row) {
      return u.monthKey(row.date) === prevKey;
    });

    var paragraphs = [];

    /* No records this month — say so plainly and stop. */
    if (!monthRows.length) {
      paragraphs.push(
        "No records were entered in " +
          periodLabel +
          ". Records from other periods remain available on the Transactions page."
      );
      return finish(periodLabel, paragraphs);
    }

    var totals = summarise(monthRows);
    var prev = summarise(prevRows);

    /* 1 — Position for the period. */
    var countPhrase = records(totals.count) + (totals.count === 1 ? " was" : " were") + " entered. ";
    var opening;

    if (totals.income === 0) {
      opening =
        "In " +
        periodLabel +
        ", " +
        countPhrase +
        "No income was recorded and expenditure totalled " +
        money(totals.expense) +
        ", leaving a shortfall of " +
        money(totals.expense) +
        " for the period.";
    } else {
      opening =
        "In " +
        periodLabel +
        ", " +
        countPhrase +
        incomeHeading +
        " totalled " +
        money(totals.income) +
        " and expenditure totalled " +
        money(totals.expense) +
        ",";

      if (totals.net >= 0) {
        opening +=
          " leaving " +
          netHeading +
          " of " +
          money(totals.net) +
          " — a " +
          ratioHeading +
          " of " +
          u.formatPercent(u.percentage(totals.net, totals.income)) +
          ".";
      } else {
        opening +=
          " leaving a shortfall of " +
          money(Math.abs(totals.net)) +
          " for the period — a " +
          ratioHeading +
          " of " +
          u.formatPercent(u.percentage(totals.net, totals.income)) +
          ".";
      }
    }
    paragraphs.push(opening);

    /* 2 — Movement against the preceding month. */
    if (prevRows.length) {
      var movements = [];

      var expenseChange = changePhrase(totals.expense, prev.expense);
      if (expenseChange) {
        var difference = totals.expense - prev.expense;
        movements.push(
          "expenditure " +
            expenseChange +
            (expenseChange === "was broadly unchanged"
              ? ""
              : " (" + money(Math.abs(difference)) + (difference > 0 ? " more" : " less") + ")")
        );
      } else if (totals.expense > 0 && prev.expense === 0) {
        movements.push("no expenditure had been recorded in that month for comparison");
      } else if (totals.expense === 0 && prev.expense > 0) {
        movements.push(
          "no expenditure was recorded this month, against " + money(prev.expense) + " previously"
        );
      }

      var incomeChange = changePhrase(totals.income, prev.income);
      if (incomeChange) {
        movements.push(incomeHeading.toLowerCase() + " " + incomeChange);
      } else if (totals.income > 0 && prev.income === 0) {
        movements.push("no " + incomeHeading.toLowerCase() + " had been recorded in that month");
      }

      if (movements.length) {
        paragraphs.push(
          "Compared with " + prevLabel + ", " + movements.join("; ") + "."
        );
      }
    } else {
      paragraphs.push(
        "No records were found for " +
          prevLabel +
          ", so a month-on-month comparison is not available."
      );
    }

    /* 3 — Where the money went. */
    var expenseRows = monthRows.filter(function (row) {
      return row.type === "expense";
    });
    var categories = expenseCategories(monthRows);

    if (categories.length) {
      var top = categories[0];
      var share = u.percentage(top.total, totals.expense);
      var line =
        top.name +
        " accounted for the largest share of expenditure at " +
        money(top.total) +
        ", or " +
        u.formatPercent(share) +
        " of spending for the period.";
      if (share >= 50) {
        line += " Spending was therefore concentrated in this category.";
      } else if (categories.length > 1) {
        line +=
          " The next largest was " +
          categories[1].name +
          " at " +
          money(categories[1].total) +
          ".";
      }
      paragraphs.push(line);
    }

    /* 4 — The largest single payment (meaningful once there is a choice). */
    if (expenseRows.length >= 2) {
      var largest = expenseRows.reduce(function (a, b) {
        return b.amount > a.amount ? b : a;
      });
      var purpose = largest.note || largest.category || "this purpose";
      paragraphs.push(
        "The largest single payment was " +
          money(largest.amount) +
          " for " +
          purpose +
          " on " +
          u.formatDate(largest.date) +
          "."
      );
    }

    /* 5 — Position going forward. */
    var balance = allRows.reduce(function (total, row) {
      return total + (row.type === "income" ? row.amount : -row.amount);
    }, 0);

    if (totals.net >= 0) {
      paragraphs.push(
        "The period closed in surplus, and the running balance across all recorded periods stands at " +
          money(balance) +
          "."
      );
    } else {
      paragraphs.push(
        "The period closed in deficit, with expenditure exceeding " +
          incomeHeading.toLowerCase() +
          " by " +
          money(Math.abs(totals.net)) +
          ". The running balance stands at " +
          money(balance) +
          "."
      );
    }

    /* 6 — Business accounts: outstanding payments for the period. */
    if (isBusiness) {
      var pending = monthRows.filter(function (row) {
        return row.paymentStatus === "Pending";
      });
      var overdue = monthRows.filter(function (row) {
        return row.paymentStatus === "Overdue";
      });

      if (pending.length || overdue.length) {
        var status = [];
        if (pending.length) {
          status.push("records flagged pending total " + money(totalOf(pending)) + " (" + records(pending.length) + ")");
        }
        if (overdue.length) {
          status.push("records flagged overdue total " + money(totalOf(overdue)) + " (" + records(overdue.length) + ")");
        }
        paragraphs.push("Payment position for the period: " + status.join(", and ") + ".");
      }
    }

    return finish(periodLabel, paragraphs);
  }

  /** Bundle the paragraphs with a ready-to-copy plain-text version. */
  function finish(periodLabel, paragraphs) {
    var plain = ["Meridian Ledger — Briefing for " + periodLabel, ""]
      .concat(paragraphs)
      .join("\n");
    return { paragraphs: paragraphs, plain: plain };
  }

  ML.briefing = { generate: generate };
})(window.ML);
