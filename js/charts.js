/* ==========================================================================
   Meridian Ledger — Chart layer
   Thin wrapper around Chart.js. Colours are read from the active theme so
   every chart is rebuilt correctly when the colour theme changes.
   ========================================================================== */

window.ML = window.ML || {};

(function (ML) {
  "use strict";

  var registry = [];

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  /** Muted blue / grey series used for categorical data. */
  function palette(count) {
    var colors = ["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5", "--chart-6"];
    var out = [];
    for (var i = 0; i < count; i++) out.push(cssVar(colors[i % colors.length]));
    return out;
  }

  function reducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function commonOptions() {
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: reducedMotion() ? false : { duration: 450 },
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: {
          labels: {
            color: cssVar("--text-muted"),
            boxWidth: 10,
            boxHeight: 10,
            usePointStyle: true,
            pointStyle: "rectRounded",
            font: { family: "Inter, sans-serif", size: 11, weight: "500" },
          },
        },
        tooltip: {
          backgroundColor: cssVar("--surface"),
          titleColor: cssVar("--text"),
          bodyColor: cssVar("--text-muted"),
          borderColor: cssVar("--border"),
          borderWidth: 1,
          padding: 10,
          cornerRadius: 6,
          displayColors: true,
          titleFont: { family: "Inter, sans-serif", size: 12, weight: "600" },
          bodyFont: { family: "Inter, sans-serif", size: 12 },
        },
      },
    };
  }

  function cartesianScales(currencyFormatter) {
    var grid = cssVar("--border");
    var tick = cssVar("--text-muted");
    return {
      x: {
        grid: { display: false },
        ticks: { color: tick, font: { family: "Inter, sans-serif", size: 11 } },
        border: { color: grid },
      },
      y: {
        beginAtZero: true,
        grid: { color: grid },
        ticks: {
          color: tick,
          font: { family: "Inter, sans-serif", size: 11 },
          callback: function (value) {
            return currencyFormatter ? currencyFormatter(value) : value;
          },
        },
        border: { display: false },
      },
    };
  }

  function destroyAll() {
    registry.forEach(function (chart) {
      try {
        chart.destroy();
      } catch (err) {
        /* The canvas may already have been removed from the document. */
      }
    });
    registry = [];
  }

  function markEmpty(canvas, isEmpty) {
    var frame = canvas.closest ? canvas.closest(".chart-frame") : null;
    if (!frame) return;
    frame.classList.toggle("is-empty", !!isEmpty);
  }

  /**
   * Doughnut chart — expenditure distribution by category.
   */
  function doughnut(canvasId, labels, values, options) {
    var canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === "undefined") return null;
    var opts = options || {};
    markEmpty(canvas, !values.length);
    if (!values.length) return null;

    var chart = new Chart(canvas, {
      type: "doughnut",
      data: {
        labels: labels,
        datasets: [
          {
            data: values,
            backgroundColor: palette(values.length),
            borderColor: cssVar("--surface"),
            borderWidth: 2,
            hoverOffset: 6,
          },
        ],
      },
      options: Object.assign(commonOptions(), {
        cutout: "62%",
        plugins: {
          legend: {
            position: "right",
            labels: {
              color: cssVar("--text-muted"),
              boxWidth: 10,
              boxHeight: 10,
              usePointStyle: true,
              pointStyle: "rectRounded",
              padding: 12,
              font: { family: "Inter, sans-serif", size: 11, weight: "500" },
            },
          },
          tooltip: Object.assign(commonOptions().plugins.tooltip, {
            callbacks: {
              label: function (context) {
                var total = context.dataset.data.reduce(function (a, b) {
                  return a + b;
                }, 0);
                var share = total ? ((context.parsed / total) * 100).toFixed(1) : 0;
                return " " + opts.formatMoney(context.parsed) + "  (" + share + "%)";
              },
            },
          }),
        },
      }),
    });
    registry.push(chart);
    return chart;
  }

  /**
   * Grouped bar chart — income against expenditure.
   */
  function groupedBar(canvasId, labels, series, options) {
    var canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === "undefined") return null;
    var opts = options || {};
    var hasData = series.some(function (s) {
      return s.data.some(function (v) {
        return v !== 0;
      });
    });
    markEmpty(canvas, !hasData);
    if (!hasData) return null;

    var chart = new Chart(canvas, {
      type: "bar",
      data: {
        labels: labels,
        datasets: series.map(function (s, index) {
          return {
            label: s.label,
            data: s.data,
            backgroundColor: s.color || (index === 0 ? cssVar("--positive") : cssVar("--negative")),
            borderRadius: 3,
            maxBarThickness: 26,
          };
        }),
      },
      options: Object.assign(commonOptions(), {
        scales: cartesianScales(opts.formatMoney),
        plugins: Object.assign(commonOptions().plugins, {
          tooltip: Object.assign(commonOptions().plugins.tooltip, {
            callbacks: {
              label: function (context) {
                return " " + context.dataset.label + ": " + opts.formatMoney(context.parsed.y);
              },
            },
          }),
        }),
      }),
    });
    registry.push(chart);
    return chart;
  }

  /**
   * Line chart — balance or savings trend over time.
   */
  function line(canvasId, labels, values, options) {
    var canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === "undefined") return null;
    var opts = options || {};
    var hasData = values.some(function (v) {
      return v !== 0;
    });
    markEmpty(canvas, !hasData);
    if (!hasData) return null;

    var accent = cssVar("--accent");
    var chart = new Chart(canvas, {
      type: "line",
      data: {
        labels: labels,
        datasets: [
          {
            label: opts.label || "Balance",
            data: values,
            borderColor: accent,
            backgroundColor: accent,
            borderWidth: 2,
            tension: 0.3,
            pointRadius: 3,
            pointHoverRadius: 5,
            pointBackgroundColor: accent,
            fill: false,
          },
        ],
      },
      options: Object.assign(commonOptions(), {
        scales: cartesianScales(opts.formatMoney),
        plugins: Object.assign(commonOptions().plugins, {
          legend: { display: false },
          tooltip: Object.assign(commonOptions().plugins.tooltip, {
            callbacks: {
              label: function (context) {
                return " " + opts.formatMoney(context.parsed.y);
              },
            },
          }),
        }),
      }),
    });
    registry.push(chart);
    return chart;
  }

  ML.charts = {
    palette: palette,
    destroyAll: destroyAll,
    doughnut: doughnut,
    groupedBar: groupedBar,
    line: line,
  };
})(window.ML);
