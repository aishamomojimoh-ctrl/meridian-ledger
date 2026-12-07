/* ==========================================================================
   Meridian Ledger — Demo dashboard
   --------------------------------------------------------------------------
   Runs the ordinary dashboard module against a local sample dataset so
   visitors can explore the interface before creating an account.

   Nothing on this page talks to Firebase. demo.js provides the two store
   calls the demo surface makes (listTransactions and signOut), publishes a
   sample session for the top navigation, and then starts the real page
   module — so what the visitor sees is the genuine dashboard, charts,
   briefing and all, drawn from sample records.
   ========================================================================== */

window.ML = window.ML || {};

(function (ML) {
  "use strict";

  /* The sample account shown in the greeting and the account menu. */
  var DEMO_SESSION = {
    user: null,
    email: "demo@example.com",
    profile: {
      name: "Amara Bello",
      accountType: "individual",
      currency: "NGN",
    },
  };

  /* ----------------------------------------------------------------------
     Sample records — six months of believable individual finances,
     generated relative to today so the charts, month-on-month comparisons
     and the briefing are always current. In the current month, entries
     dated after today are omitted so nothing appears in the future.

     Each profile: income is the monthly salary, extras are irregular
     income, and each expense is [category, amount, note, day of month].
     ---------------------------------------------------------------------- */

  var MONTH_PROFILES = [
    /* Oldest month first. */
    {
      income: 340000,
      extras: [],
      expenses: [
        ["Housing", 85000, "Rent", 2],
        ["Utilities", 14500, "Electricity and water", 4],
        ["Food", 46000, "Groceries for the household", 6],
        ["Transport", 23000, "Fuel and bus fare", 8],
        ["Family Support", 20000, "Support for parents", 15],
        ["Entertainment", 9000, "Outing with friends", 19],
        ["Personal Care", 7500, "Haircut and toiletries", 21],
        ["Health", 15000, "Pharmacy and check-up", 24],
      ],
    },
    {
      income: 340000,
      extras: [],
      expenses: [
        ["Housing", 85000, "Rent", 2],
        ["Utilities", 16200, "Electricity and water", 4],
        ["Food", 49500, "Groceries for the household", 6],
        ["Transport", 25500, "Fuel and bus fare", 8],
        ["Education", 35000, "Children's school fees", 12],
        ["Family Support", 20000, "Support for parents", 15],
        ["Personal Care", 8000, "Haircut and toiletries", 21],
      ],
    },
    {
      income: 340000,
      extras: [["Investment", 25000, "Dividend received", 10]],
      expenses: [
        ["Housing", 85000, "Rent", 2],
        ["Utilities", 15800, "Electricity and water", 4],
        ["Food", 51000, "Groceries for the household", 6],
        ["Transport", 24000, "Fuel and bus fare", 8],
        ["Family Support", 20000, "Support for parents", 15],
        ["Entertainment", 12000, "Weekend trip", 17],
        ["Personal Care", 7500, "Haircut and toiletries", 21],
      ],
    },
    {
      income: 340000,
      extras: [["Gift", 15000, "Birthday gift", 24]],
      expenses: [
        ["Housing", 85000, "Rent", 2],
        ["Utilities", 17400, "Electricity and water", 4],
        ["Food", 53500, "Groceries for the household", 6],
        ["Transport", 27500, "Fuel and bus fare", 8],
        ["Family Support", 20000, "Support for parents", 15],
        ["Health", 8000, "Prescription refill", 20],
        ["Personal Care", 7500, "Haircut and toiletries", 21],
      ],
    },
    {
      income: 340000,
      extras: [],
      expenses: [
        ["Housing", 85000, "Rent", 2],
        ["Utilities", 15200, "Electricity and water", 4],
        ["Food", 48000, "Groceries for the household", 6],
        ["Transport", 24500, "Fuel and bus fare", 8],
        ["Family Support", 20000, "Support for parents", 15],
        ["Entertainment", 10500, "Outing with friends", 18],
        ["Personal Care", 8500, "Haircut and toiletries", 21],
      ],
    },
    {
      /* Current month — clamped to today by buildSampleRows(). */
      income: 340000,
      extras: [],
      expenses: [
        ["Housing", 85000, "Rent", 2],
        ["Utilities", 16800, "Electricity and water", 3],
        ["Food", 14500, "Weekly shopping", 4],
        ["Transport", 9000, "Fuel", 5],
        ["Personal Care", 7500, "Toiletries", 6],
        ["Entertainment", 6000, "Cinema", 7],
        ["Family Support", 20000, "Support for parents", 8],
      ],
    },
  ];

  function pad(number) {
    return String(number).padStart(2, "0");
  }

  /** Build the sample dataset, newest record first. */
  function buildSampleRows() {
    var today = new Date();
    var rows = [];
    var sequence = 0;

    MONTH_PROFILES.forEach(function (profile, index) {
      var offset = index - (MONTH_PROFILES.length - 1); /* -5 … 0 */
      var anchor = new Date(today.getFullYear(), today.getMonth() + offset, 1);
      var year = anchor.getFullYear();
      var month = anchor.getMonth();
      var lastDay = new Date(year, month + 1, 0).getDate();
      var maxDay = offset === 0 ? today.getDate() : lastDay;

      function add(day, type, amount, category, note) {
        if (day > maxDay || day > lastDay) return;
        sequence += 1;
        rows.push({
          id: "demo-" + sequence,
          date: year + "-" + pad(month + 1) + "-" + pad(day),
          type: type,
          amount: amount,
          category: category,
          note: note,
        });
      }

      add(1, "income", profile.income, "Salary", "Monthly salary");
      profile.extras.forEach(function (extra) {
        add(extra[3], "income", extra[1], extra[0], extra[2]);
      });
      profile.expenses.forEach(function (expense) {
        add(expense[3], "expense", expense[1], expense[0], expense[2]);
      });
    });

    rows.sort(function (a, b) {
      if (a.date === b.date) return 0;
      return a.date < b.date ? 1 : -1;
    });
    return rows;
  }

  /* ----------------------------------------------------------------------
     Boot
     ---------------------------------------------------------------------- */

  function boot() {
    /* Publish the sample session before anything reads it. */
    ML.session = DEMO_SESSION;

    /* Minimal data layer: the only two calls the demo surface makes. */
    ML.store = {
      listTransactions: function () {
        return Promise.resolve(buildSampleRows());
      },
      signOut: function () {
        window.location.href = "index.html";
      },
    };

    ML.ui.wireGlobalActions();
    ML.ui.renderTopbar();

    /* The brand mark returns to the public site from the demonstration,
       and the account menu's sign-out behaves the same way. */
    var brand = document.querySelector("#app-topbar .brand");
    if (brand) brand.setAttribute("href", "index.html");

    try {
      ML.pages.dashboard(DEMO_SESSION);
    } catch (err) {
      if (window.console) console.error(err);
      var empty = document.getElementById("dashboard-empty");
      if (empty) empty.hidden = false;
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window.ML);
