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
        /* Figures are read from the card's fixed readout line, so the
           pointer-following tooltip is switched off entirely. */
        tooltip: { enabled: false },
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

  /** Destroy only the chart drawn on a specific canvas. */
  function destroy(canvasId) {
    registry = registry.filter(function (chart) {
      if (chart.canvas && chart.canvas.id === canvasId) {
        try {
          chart.destroy();
        } catch (err) {
          /* Already detached — nothing further to do. */
        }
        return false;
      }
      return true;
    });
  }

  /** The fixed readout line inside a chart's card, when the card has one. */
  function readoutLine(canvas) {
    var card = canvas.closest ? canvas.closest(".card") : null;
    return card ? card.querySelector(".chart-readout") : null;
  }

  function markEmpty(canvas, isEmpty) {
    var frame = canvas.closest ? canvas.closest(".chart-frame") : null;
    if (frame) frame.classList.toggle("is-empty", !!isEmpty);
    var line = readoutLine(canvas);
    if (line) line.hidden = !!isEmpty;
  }

  /**
   * Bind the card's fixed readout line to a chart. `opts.readoutDefault` is
   * the resting wording — the chart's headline figure; while the pointer
   * rests on an element, `opts.readout(elements, chart)` names that
   * element's value instead. The line never moves; only its wording
   * changes, so no box follows the pointer across the chart.
   * @returns {object} option fragment carrying the onHover hook
   */
  function readoutOptions(canvas, opts) {
    var line = readoutLine(canvas);
    if (!line) return {};

    var rest = opts.readoutDefault || "";
    var describe = typeof opts.readout === "function" ? opts.readout : null;
    line.textContent = rest;
    line.hidden = !rest && !describe;
    if (!describe) return {};

    /* The canvas survives chart redraws, so replace the previous leave
       listener rather than stacking one per redraw. */
    if (line.leaveHandler) canvas.removeEventListener("mouseleave", line.leaveHandler);
    line.leaveHandler = function () {
      line.textContent = rest;
    };
    canvas.addEventListener("mouseleave", line.leaveHandler);

    return {
      onHover: function (event, elements, chart) {
        line.textContent = elements && elements.length ? describe(elements, chart) : rest;
      },
    };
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

    var base = commonOptions();
    base.cutout = "62%";
    /* The readout speaks only when the pointer is resting on a slice. */
    base.interaction = { mode: "nearest", intersect: true };
    base.plugins.legend = {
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
    };
    Object.assign(base, readoutOptions(canvas, opts));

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
      options: base,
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

    var base = commonOptions();
    base.scales = cartesianScales(opts.formatMoney);
    Object.assign(base, readoutOptions(canvas, opts));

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
      options: base,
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
    var base = commonOptions();
    base.scales = cartesianScales(opts.formatMoney);
    base.plugins.legend = { display: false };
    Object.assign(base, readoutOptions(canvas, opts));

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
      options: base,
    });
    registry.push(chart);
    return chart;
  }

  /**
   * Horizontal bar chart — categories ranked from largest to smallest.
   * Bars carry the same palette as the share view so the two forms read
   * as one chart seen from different angles.
   */
  function hbar(canvasId, labels, values, options) {
    var canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === "undefined") return null;
    var opts = options || {};
    markEmpty(canvas, !values.length);
    if (!values.length) return null;

    var tick = cssVar("--text-muted");
    var font = { family: "Inter, sans-serif", size: 11 };
    var base = commonOptions();
    base.indexAxis = "y";
    /* The readout speaks only when the pointer is resting on a bar. */
    base.interaction = { mode: "nearest", intersect: true };
    base.scales = {
      x: {
        beginAtZero: true,
        grid: { color: cssVar("--border") },
        ticks: {
          color: tick,
          font: font,
          callback: function (value) {
            return opts.formatMoney ? opts.formatMoney(value) : value;
          },
        },
        border: { display: false },
      },
      y: {
        grid: { display: false },
        ticks: { color: tick, font: font },
        border: { color: cssVar("--border") },
      },
    };
    base.plugins.legend = { display: false };
    Object.assign(base, readoutOptions(canvas, opts));

    var chart = new Chart(canvas, {
      type: "bar",
      data: {
        labels: labels,
        datasets: [
          {
            label: opts.label || "Expenditure",
            data: values,
            backgroundColor: opts.colors || opts.color || cssVar("--accent"),
            borderRadius: 3,
            maxBarThickness: 22,
          },
        ],
      },
      options: base,
    });
    registry.push(chart);
    return chart;
  }

  /**
   * Stacked bar chart — category composition across a period.
   * @param {Array<{label: string, data: number[], color?: string}>} series
   */
  function stackedBar(canvasId, labels, series, options) {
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

    var colors = palette(series.length);
    var base = commonOptions();
    /* The readout names the individual segment under the pointer. */
    base.interaction = { mode: "nearest", intersect: true };
    base.scales = {
      x: {
        stacked: true,
        grid: { display: false },
        ticks: { color: cssVar("--text-muted"), font: { family: "Inter, sans-serif", size: 11 } },
        border: { color: cssVar("--border") },
      },
      y: {
        stacked: true,
        beginAtZero: true,
        grid: { color: cssVar("--border") },
        ticks: {
          color: cssVar("--text-muted"),
          font: { family: "Inter, sans-serif", size: 11 },
          callback: function (value) {
            return opts.formatMoney ? opts.formatMoney(value) : value;
          },
        },
        border: { display: false },
      },
    };
    Object.assign(base, readoutOptions(canvas, opts));

    var chart = new Chart(canvas, {
      type: "bar",
      data: {
        labels: labels,
        datasets: series.map(function (s, index) {
          return {
            label: s.label,
            data: s.data,
            backgroundColor: s.color || colors[index],
            borderRadius: 2,
            maxBarThickness: 30,
          };
        }),
      },
      options: base,
    });
    registry.push(chart);
    return chart;
  }

  ML.charts = {
    palette: palette,
    destroyAll: destroyAll,
    destroy: destroy,
    doughnut: doughnut,
    groupedBar: groupedBar,
    line: line,
    hbar: hbar,
    stackedBar: stackedBar,
  };
})(window.ML);
