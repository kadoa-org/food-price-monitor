import React, { useEffect, useRef } from 'react';
import { AXIS_INK, BASELINE, Chart, DAY, INK, LABEL_INK, PAPER, RULE, dayLabel, monthTicks, tickLabel, withGaps, yearTicks } from './chartSetup.mjs';

// The line on an overview card: one price series with dollar ticks. A stretch without a price is a hole in the line.

function scale(values, count) {
  const min = Math.min(...values), max = Math.max(...values);
  const raw = Math.max(max - min, max * 0.15) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= raw);
  const pad = (max - min || step) * 0.1;
  return { min: Math.max(0, min - pad), max: max + pad * 0.6, step };
}
const GREY = '#8a9195', CONTEXT = '#d3d6d8';
// Kadoa sky-800 (10.2:1 on white), Kadoa orange (darkened to 4.7:1) and a turquoise (3.2:1). Blue and orange first because that pair stays apart for readers with red-green colour blindness. Used when
// a chart shows a breakdown (gasoline grades, WTI and Brent) rather than a series and its comparison.
export const SERIES_COLOURS = ['#154275', '#c84c04', '#28a197'];
// Writes each line's name just right of its last point, in the line's colour, nudged apart when two lines end close.
// The same 600px as the legend's container query in styles.css, so exactly one of the two is shown.
const END_LABEL_MIN_WIDTH = 600;
const END_LABEL_ROOM = 150;
const endLabelsOn = (chart, opts) => opts.enabled && chart.width >= END_LABEL_MIN_WIDTH;
const END_LABELS = {
  id: 'endLabels',
  beforeLayout(chart, _args, opts) {
    chart.options.layout.padding.right = endLabelsOn(chart, opts) ? END_LABEL_ROOM : 20;
  },
  afterDatasetsDraw(chart, _args, opts) {
    if (!endLabelsOn(chart, opts)) return;
    const { ctx, chartArea } = chart;
    const gap = 17;
    const labels = chart.data.datasets.map((d, i) => {
      if (d.context) return null;
      const pts = chart.getDatasetMeta(i).data.filter((p) => Number.isFinite(p.y));
      const last = pts.at(-1);
      return last && { text: d.label, colour: d.labelColor ?? d.borderColor, y: last.y, x: last.x };
    }).filter(Boolean).sort((a, b) => a.y - b.y);
    for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < gap) labels[i].y = labels[i - 1].y + gap;
    ctx.save();
    ctx.font = '600 14px ' + (Chart.defaults.font.family ?? 'sans-serif');
    ctx.textBaseline = 'middle';
    // A label wider than the room beside the plot would run off the canvas ("San Diego Gas & Electric (SDG&E)"): it
    // falls back to the abbreviation in its closing brackets when there is one, then to an ellipsis. The tooltip
    // keeps the full name.
    const room = END_LABEL_ROOM - 14;
    const fit = (text) => {
      if (ctx.measureText(text).width <= room) return text;
      const short = text.match(/\(([^()]+)\)\s*$/)?.[1];
      if (short && ctx.measureText(short).width <= room) return short;
      let t = text;
      while (t.length > 1 && ctx.measureText(`${t}…`).width > room) t = t.slice(0, -1);
      return `${t.trimEnd()}…`;
    };
    for (const l of labels) { ctx.fillStyle = l.colour; ctx.fillText(fit(l.text), Math.max(l.x, chartArea.right) + 10, l.y); }
    ctx.restore();
  },
};
const MONTH_ONLY = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthOf = (t) => { const d = new Date(t); return `${MONTH_ONLY[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

// series: [{ label, points: [[iso, value]], compare?, colour?, ink? }]; ink is the end label's colour when the line's is too light for text. context: a thin light line behind the others,
// with no name, legend entry or tooltip (the other states behind the ones a chart is about). format(v) prints a value in its unit; axis(v) the
// ticks. `compact` is the card size used on index pages: shorter, no axis titles. `yearly` names a point by its year,
// when(iso) by its own text.
export default function LineChart({ series, from, to, format, axis = format, yTitle, xTitle, monthly = false, yearly = false, gapDays = 21, label, compact = false, zero = false, when, ticks = compact ? 3 : 6 }) {
  const canvas = useRef(null);
  const shown = series.map((s) => ({ ...s, points: s.points.filter(([d]) => (!from || d >= from) && (!to || d <= to)) })).filter((s) => s.points.length);
  const named = shown.filter((s) => !s.context);
  useEffect(() => {
    if (!shown.length || !canvas.current) return undefined;
    const all = shown.flatMap((s) => s.points);
    const start = Date.parse(from ?? all.reduce((a, p) => (p[0] < a ? p[0] : a), all[0][0]));
    const end = Date.parse(to ?? all.reduce((a, p) => (p[0] > a ? p[0] : a), all[0][0]));
    const span = Math.max(end - start, DAY);
    const narrow = canvas.current.clientWidth < 600;
    // Two or more lines are named at their ends on a wide chart, which reads faster than a legend; a phone keeps the
    // legend above the chart because the labels would squeeze the plot. Width is judged by the plugin on every
    // layout, because the chart often mounts before its card has its final width.
    const endLabels = !compact && named.length > 1;
    // zero starts the axis at 0, for a total whose dips would look larger on a cropped axis.
    const y = scale(zero ? [0, ...all.map((p) => p[1])] : all.map((p) => p[1]), narrow && !compact ? 5 : ticks);
    const chart = new Chart(canvas.current, {
      type: 'line',
      data: {
        // The comparison is drawn first so the series of the page sits on top of it.
        datasets: [...shown].sort((a, b) => Number(!!b.context) - Number(!!a.context) || Number(!!b.compare) - Number(!!a.compare)).map((s) => ({
          label: s.label,
          // A light line (amber) names itself in a darker shade of its colour, so the text keeps its contrast.
          labelColor: s.ink,
          data: withGaps(s.points.map(([d, v]) => ({ x: Date.parse(d), y: v })), gapDays),
          parsing: false,
          context: s.context,
          // Chart.js draws the first dataset last, on top; a higher order keeps the context lines underneath.
          order: s.context ? 1 : 0,
          borderColor: s.context ? CONTEXT : s.compare ? GREY : (s.colour ?? INK),
          borderWidth: s.context ? 1 : s.compare ? 1.5 : 2,
          borderDash: s.compare ? [5, 3] : undefined,
          pointRadius: (c) => (!s.compare && !s.context && c.raw?.x === Date.parse(s.points.at(-1)[0]) ? 3.5 : 0),
          pointBackgroundColor: s.colour ?? INK, pointBorderColor: PAPER, pointBorderWidth: 1.5,
          pointHoverRadius: s.context ? 0 : 4, pointHitRadius: 24, clip: false,
        })),
      },
      options: {
        layout: { padding: { top: compact ? 6 : 12, right: compact ? 10 : 20, bottom: 2 } },
        interaction: { mode: 'index', axis: 'x', intersect: false },
        scales: {
          x: {
            type: 'linear', min: start, max: end,
            border: { color: BASELINE },
            grid: { color: RULE, drawTicks: false },
            title: { display: !compact && !!xTitle, text: xTitle, color: AXIS_INK, font: { size: 14 }, padding: { top: 10 } },
            ticks: { autoSkip: false, maxRotation: 0, padding: 8, color: AXIS_INK, callback: (v) => tickLabel(v, span) },
            afterBuildTicks: (ax) => { ax.ticks = (compact && span > 3 * 365 * DAY ? yearTicks(start, end, ax.width || 200, 60) : monthTicks(start, end, narrow || compact ? 4 : 6)).map((value) => ({ value })); },
          },
          y: {
            min: y.min, max: y.max,
            border: { display: false },
            grid: { color: RULE, drawTicks: false },
            afterBuildTicks: (ax) => { const ticks = []; for (let v = Math.ceil(y.min / y.step) * y.step; v <= y.max + 1e-9; v += y.step) ticks.push({ value: Number(v.toFixed(4)) }); ax.ticks = ticks; },
            title: { display: !compact, text: yTitle, color: AXIS_INK, font: { size: 14 } },
            ticks: { padding: 8, color: AXIS_INK, callback: (v) => axis(v) },
          },
        },
        plugins: {
          endLabels: { enabled: endLabels },
          legend: { display: false },
          tooltip: {
            backgroundColor: PAPER, titleColor: LABEL_INK, bodyColor: LABEL_INK, borderColor: RULE, borderWidth: 1, cornerRadius: 0,
            filter: (item) => !item.dataset.context,
            displayColors: false, padding: 10, titleFont: { size: 13, weight: '600' }, bodyFont: { size: 12 },
            callbacks: {
              title: (items) => (when ? when(new Date(items[0].parsed.x).toISOString().slice(0, 10)) : yearly ? String(new Date(items[0].parsed.x).getUTCFullYear()) : monthly ? monthOf(items[0].parsed.x) : `Week of ${dayLabel(items[0].parsed.x)}`),
              label: (item) => `${named.length > 1 ? `${item.dataset.label}: ` : ''}${format(item.parsed.y)}`,
            },
          },
        },
      },
      plugins: [END_LABELS],
    });
    return () => chart.destroy();
  });
  if (!shown.length) return <div className="chart chart--empty">No figures in this period. Choose a longer period.</div>;
  return <div className="chart" style={compact ? { '--chart-height': '150px' } : undefined}>
    {named.length > 1 && <div className="chart-legend chart-legend--narrow" aria-hidden="true">{named.map((s) => <span className="chart-legend__item" key={s.label}><span className={`chart-legend__swatch${s.compare ? ' chart-legend__swatch--compare' : ''}`} style={!s.compare && s.colour ? { background: s.colour } : undefined} />{s.label}</span>)}</div>}
    <div className="chart__canvas"><canvas ref={canvas} role="img" aria-label={label} /></div>
  </div>;
}
