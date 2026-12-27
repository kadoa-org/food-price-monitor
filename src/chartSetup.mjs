// Chart.js with only the pieces these charts use, registered once. Importing the whole library would pull in
// bar, pie, radar and their controllers for two line charts.
import { Chart, Filler, LineController, LineElement, LinearScale, PointElement, Tooltip } from 'chart.js';

Chart.register(LineController, LineElement, PointElement, LinearScale, Tooltip, Filler);

export const DAY = 86400000;

// The palette lives in chart.css so the chart, the chrome and the tables share one set of values. Canvas
// cannot read a custom property, so it is resolved once here, with the stylesheet's values as fallbacks for
// prerendering, where there is no document to ask.
const FALLBACK = { series: '#12436d', axis: '#505a5f', ink: '#0b0c0c', rule: '#e5e6e7', void: '#faf9f7', paper: '#fff' };
function token(name, fallback) {
  if (typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}
// Chart lines are dark blue rather than the link blue, which on a chart line reads as something to click.
export const INK = token('--chart-series-ink', FALLBACK.series);
export const AXIS_INK = token('--dk-muted', FALLBACK.axis);
export const LABEL_INK = token('--dk-ink', FALLBACK.ink);
export const RULE = token('--dk-rule-soft', FALLBACK.rule);
export const BASELINE = token('--dk-faint', '#b1b4b6');
export const VOID = FALLBACK.void;
export const PAPER = FALLBACK.paper;
export const FONT = token('--dk-font', '"Helvetica Neue", Arial, sans-serif');

Chart.defaults.font.family = FONT;
Chart.defaults.font.size = 14;
Chart.defaults.color = AXIS_INK;
// No animation: a price chart that slides into place on every range change is harder to read, and it ignores
// a reader who asked their system for reduced motion.
Chart.defaults.animation = false;
Chart.defaults.maintainAspectRatio = false;
Chart.defaults.responsive = true;

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const money = (v) => (v >= 100 ? `$${Math.round(v)}` : `$${v.toFixed(v % 1 ? 2 : 0)}`);
export const dayLabel = (t) => { const d = new Date(t); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

// A month-start tick list for a linear time axis. Chart.js's time scale needs a date adapter; the data is
// already milliseconds and the labels are only ever months or years, so the ticks are built here instead.
export function monthTicks(from, to, max = 6) {
  const span = to - from;
  const stepMonths = span > 3 * 365 * DAY ? 12 : span > 400 * DAY ? 6 : span > 130 * DAY ? 3 : span > 45 * DAY ? 1 : 0;
  const ticks = [];
  if (!stepMonths) {
    for (let t = from; t <= to; t += Math.ceil(span / max / DAY) * DAY) ticks.push(t);
    return ticks;
  }
  const d = new Date(from); d.setUTCDate(1); d.setUTCHours(0, 0, 0, 0);
  if (stepMonths === 12) d.setUTCMonth(0);
  for (; d.getTime() <= to; d.setUTCMonth(d.getUTCMonth() + stepMonths)) if (d.getTime() >= from) ticks.push(d.getTime());
  return ticks;
}
// January 1st of every year, every second, fifth or tenth year: the smallest step that gives each label `minGap` px.
export function yearTicks(from, to, width, minGap = 48) {
  const start = new Date(from), first = start.getUTCFullYear() + (start.getUTCMonth() || start.getUTCDate() > 1 ? 1 : 0);
  const last = new Date(to).getUTCFullYear();
  const step = [1, 2, 5, 10, 20].find((s) => width / Math.ceil((last - first + 1) / s) >= minGap) ?? 20;
  const ticks = [];
  for (let y = Math.ceil(first / step) * step; y <= last; y += step) ticks.push(Date.UTC(y, 0, 1));
  return ticks;
}
// Month labels stack the month over the year, so twelve of them fit a phone-width axis without
// rotating. Chart.js draws an array as separate lines.
export const tickLabel = (t, span) => {
  const d = new Date(t);
  if (span > 3 * 365 * DAY) return String(d.getUTCFullYear());
  if (span > 45 * DAY) return [MONTHS[d.getUTCMonth()], String(d.getUTCFullYear())];
  return [String(d.getUTCDate()), MONTHS[d.getUTCMonth()]];
};

// How the line steps. A quote holds until the next report changes it. An average (store prices by month, ads by week)
// describes the time up to its date, so its run ends there. Chart.js calls these 'before' and 'after'.
export const stepMode = (rows) => (typeof rows.at(-1)?.advertised_average === 'number' ? 'after' : 'before');

// Stretches with no quote are holes, not flat prices: a null between two reports breaks the line there.
// Chart.js joins across nulls only when spanGaps is on, which these charts never set.
export function withGaps(points, maxGapDays) {
  const out = [];
  for (const p of points) {
    const prev = out[out.length - 1];
    if (prev && prev.y !== null && p.x - prev.x > maxGapDays * DAY) out.push({ x: prev.x + DAY, y: null });
    out.push(p);
  }
  return out;
}

// Names each line at its last point, right of the plot, where the chart has room (not on a phone, where the key above
// the chart does the job). Labels that would overlap are pushed apart. Use as `plugins: [endLabels]` and
// `layout.padding.right: endLabelRoom`; each dataset's `label` is the text.
const END_FONT = `600 13px ${FONT}`;
const END_MIN_WIDTH = 480;
export function endLabelRoom({ chart }) {
  if (chart.width < END_MIN_WIDTH) return 20;
  const { ctx } = chart; ctx.save(); ctx.font = END_FONT;
  const widest = Math.max(...chart.data.datasets.map((d) => ctx.measureText(d.label ?? '').width));
  ctx.restore();
  return Math.ceil(widest) + 14;
}
export const endLabels = {
  id: 'endLabels',
  afterDatasetsDraw(chart, _, { align = false }) {
    if (chart.width < END_MIN_WIDTH) return;
    const items = chart.data.datasets.map((d, i) => {
      const meta = chart.getDatasetMeta(i);
      const last = meta.data.findLast((pt, j) => d.data[j]?.y !== null && d.data[j]?.y !== undefined && Number.isFinite(pt.y));
      return last && d.label ? { text: d.label, x: last.x, y: last.y } : null;
    }).filter(Boolean).sort((a, b) => a.y - b.y);
    for (let i = 1; i < items.length; i++) items[i].y = Math.max(items[i].y, items[i - 1].y + 16);
    // With `align`, lines that end in different months still get their names in one column, clear of the longest line.
    if (align) { const right = Math.max(...items.map((it) => it.x)); for (const it of items) it.x = right; }
    const { ctx } = chart; ctx.save();
    ctx.font = END_FONT; ctx.fillStyle = LABEL_INK; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    for (const it of items) ctx.fillText(it.text, it.x + 8, it.y);
    ctx.restore();
  },
};

// Dashed vertical lines at the x values in `at`, behind the data, to mark events such as hurricane seasons.
export const eventLines = {
  id: 'eventLines',
  beforeDatasetsDraw(chart, _, { at = [] }) {
    const { ctx, chartArea, scales } = chart; ctx.save();
    ctx.strokeStyle = AXIS_INK; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
    for (const x of at) { const px = scales.x.getPixelForValue(x); ctx.beginPath(); ctx.moveTo(px, chartArea.top); ctx.lineTo(px, chartArea.bottom); ctx.stroke(); }
    ctx.restore();
  },
};

export { Chart };
