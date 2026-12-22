import React, { useState } from 'react';
import { placeLabels } from './protein.mjs';

// The food value insight's charts, drawn without a chart library so the prerender writes them in.
// - ValueScatter: calories per dollar across, protein per dollar up, both on log scales, one named dot per food. Foods
//   with under FLOOR grams per dollar sit in a band at the foot, since a log scale has no zero. The dashed lines
//   join foods with the same protein for their calories, whatever they cost, and are left out of the narrow drawing.
// - DayRanking: the cost of 2,000 calories as bars, cheapest first; outlined bars are estimates.
// The colours are the protein insight's, with fruit and vegetables and fats split off from grains. Any two stay at least
// CIELAB 15 apart under the three common kinds of colour blindness.
export const VALUE_GROUPS = [
  { name: 'Grains', keys: ['grain'], colour: '#505a5f' },
  { name: 'Beans, soy and peanuts', keys: ['legume'], colour: '#CC79A7' },
  { name: 'Meat and seafood', keys: ['meat', 'seafood'], colour: '#D55E00' },
  { name: 'Eggs and dairy', keys: ['dairy'], colour: '#0072B2' },
  { name: 'Nuts and seeds', keys: ['nut'], colour: '#E69F00' },
  { name: 'Fruit and vegetables', keys: ['vegetable', 'fruit'], colour: '#009E73' },
  { name: 'Fats, sugar and snacks', keys: ['fat', 'sweet'], colour: '#0b0c0c' },
];
export const valueGroup = (r) => VALUE_GROUPS.find((g) => g.keys.includes(r.group));
export const FLOOR = 1;
const RATIOS = [2, 5, 10, 20]; // grams of protein per 100 calories
const TICKS = [1, 3, 10, 30, 100, 300, 1000, 3000, 10000];
const fmt = (v) => Math.round(v).toLocaleString('en-US');
export const grams = (v) => (v < 0.05 ? '0 g' : v < 10 ? `${v.toFixed(1)} g` : `${Math.round(v)} g`);

// `first` names the foods that pick their label spots first: the extremes, which readers look for.
export function valueLayout(rows, { width, height, r, size, top = 44, bottom = 52, left = 44, right = 14, band = 34 }) {
  const shown = rows.filter((d) => d.protein >= FLOOR), low = rows.filter((d) => d.protein < FLOOR);
  const xs = rows.map((d) => d.kcal), foot = height - bottom - (low.length ? band : 0);
  const x0 = Math.log(Math.min(...xs) * 0.85), x1 = Math.log(Math.max(...xs) * 1.12);
  const y0 = Math.log(FLOOR), y1 = Math.log(Math.max(100, ...shown.map((d) => d.protein * 1.08)));
  const x = (v) => left + ((Math.log(v) - x0) / (x1 - x0)) * (width - left - right);
  const y = (v) => foot - ((Math.log(v) - y0) / (y1 - y0)) * (foot - top);
  const ticks = { x: TICKS.filter((v) => Math.log(v) >= x0 && Math.log(v) <= x1 && x(v) > left + 10), y: TICKS.filter((v) => Math.log(v) >= y0 && Math.log(v) <= y1) };
  const by = (key) => [...shown].sort((a, b) => b[key] - a[key]);
  const extremes = new Set([...low, ...by('kcal').slice(0, 8), ...by('protein').slice(0, 8), ...by('kcal').slice(-4), ...by('protein').slice(-4)]);
  const points = [...extremes, ...rows.filter((d) => !extremes.has(d))].map((row) => ({ row, name: row.name, x: x(row.kcal), y: row.protein >= FLOOR ? y(row.protein) : foot + band / 2 }));
  const blocked = ticks.y.map((v) => ({ x0: 0, x1: size * 0.6 * String(v).length + 4, y0: y(v) - 5 - size, y1: y(v) - 3 }));
  // Each ratio line runs from the foot to the top or the right edge; its label sits along the line near its upper end.
  const angle = (Math.atan2(Math.abs(y(100) - y(10)), x(1000) - x(100)) * 180) / Math.PI;
  const lines = RATIOS.map((ratio) => {
    const start = Math.max(Math.exp(x0), (FLOOR * 100) / ratio), end = Math.min(Math.exp(x1), (Math.exp(y1) * 100) / ratio);
    return { ratio, x1: x(start), y1: y((start * ratio) / 100), x2: x(end), y2: y((end * ratio) / 100) };
  }).filter((l) => l.x2 - l.x1 > 80);
  const spots = placeLabels(points, { width, height: height - bottom, size, r, blocked });
  return { x, y, foot, bottomY: height - bottom, ticks, lines, angle, low: low.length > 0, points: points.map((p, i) => ({ ...p, spot: spots[i] })) };
}

// A spot along the line for its label, clear of every dot and name, as near the upper end as it can go.
export function lineLabelSpot(line, layout, { text, size, r }) {
  const dx = line.x2 - line.x1, dy = line.y2 - line.y1, len = Math.hypot(dx, dy), half = (text.length * size * 0.5) / 2 + 4;
  const boxes = layout.points.flatMap((p) => {
    const dot = { x0: p.x - r - 6, x1: p.x + r + 6, y0: p.y - r - 6, y1: p.y + r + 6 };
    if (!p.spot) return [dot];
    const w = p.name.length * size * 0.54, x0 = p.spot.anchor === 'start' ? p.spot.x : p.spot.anchor === 'end' ? p.spot.x - w : p.spot.x - w / 2;
    return [dot, { x0: x0 - 3, x1: x0 + w + 3, y0: p.spot.y - size / 2 - 3, y1: p.spot.y + size / 2 + 3 }];
  });
  for (let d = len - half - 4; d > half; d -= 6) {
    const samples = Array.from({ length: 13 }, (_, i) => d - half + (i * half) / 6).map((t) => ({ x: line.x1 + (dx * t) / len, y: line.y1 + (dy * t) / len }));
    if (samples.every((s) => !boxes.some((b) => s.x > b.x0 - size / 2 && s.x < b.x1 + size / 2 && s.y > b.y0 - size / 2 && s.y < b.y1 + size / 2))) return { x: line.x1 + (dx * d) / len, y: line.y1 + (dy * d) / len };
  }
  return null;
}

// The ratio lines' labels. The first line, from the right, with room for it spells out the unit; the others carry the value.
export function ratioLabels(layout, { size, r }) {
  let named = false;
  return layout.lines.map(({ ratio, ...line }) => {
    const long = `${ratio} g per 100 calories`, full = !named && lineLabelSpot(line, layout, { text: long, size, r });
    if (full) { named = true; return { text: long, ...full }; }
    const spot = lineLabelSpot(line, layout, { text: `${ratio} g`, size, r });
    return spot && { text: `${ratio} g`, ...spot };
  }).filter(Boolean);
}

function Dot({ p, r }) {
  const { colour } = valueGroup(p.row);
  return <circle cx={p.x} cy={p.y} r={p.row.estimate ? r - 1 : r} fill={p.row.estimate ? '#fff' : colour} stroke={colour} strokeWidth={p.row.estimate ? 2.5 : 0} />;
}

function Scatter({ rows, width, height, r, size, className, active, setActive }) {
  const layout = valueLayout(rows, { width, height, r, size });
  const { x, y, foot, bottomY, ticks, lines, points, low, angle } = layout;
  const on = points.find((p) => p.name === active), narrow = width < 500;
  return <svg className={className} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" fontSize={size} onMouseLeave={() => setActive(null)}>
    <text x="0" y="16" fontWeight="700">Grams of protein per dollar</text>
    {ticks.y.map((v) => <g key={v}><line x1="0" x2={width} y1={y(v)} y2={y(v)} stroke="#e5e6e7" /><text x="0" y={y(v) - 5} fill="#505a5f">{v}</text></g>)}
    {low && <text x="0" y={foot + 17 + size * 0.34} fill="#505a5f">{narrow ? '<1' : 'Under 1'}</text>}
    <line x1="0" x2={width} y1={bottomY} y2={bottomY} stroke="#0b0c0c" />
    {ticks.x.map((v) => <text key={v} x={x(v)} y={bottomY + 20} textAnchor="middle" fill="#505a5f">{fmt(v)}</text>)}
    <text x={width} y={height - 6} textAnchor="end" fontWeight="700">Calories per dollar</text>
    {!narrow && lines.map((l) => <line key={l.ratio} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke="#505a5f" strokeOpacity=".5" strokeDasharray="4 5" />)}
    {!narrow && ratioLabels(layout, { size, r }).map((l) => <text key={l.text} transform={`translate(${l.x} ${l.y}) rotate(${-angle})`} y={size * 0.34} textAnchor="middle" fill="#505a5f" stroke="#fff" strokeWidth="8" paintOrder="stroke">{l.text}</text>)}
    {points.map((p) => <g key={p.name} onMouseEnter={() => setActive(p.name)} onClick={() => setActive(p.name)}><circle cx={p.x} cy={p.y} r={r + 6} fill="transparent" /><Dot p={p} r={r} /></g>)}
    {points.filter((p) => p.spot).map((p) => <text key={p.name} x={p.spot.x} y={p.spot.y + size * 0.34} textAnchor={p.spot.anchor} pointerEvents="none" fontWeight={p === on ? 700 : 400} stroke="#fff" strokeWidth="3" paintOrder="stroke">{p.name}</text>)}
    {on && <circle cx={on.x} cy={on.y} r={r + 3} fill="none" stroke="#0b0c0c" strokeWidth="2" pointerEvents="none" />}
  </svg>;
}

export function ValueScatter({ rows, label }) {
  const [active, setActive] = useState(null);
  const row = rows.find((r) => r.name === active), shared = { rows, active, setActive };
  return <div role="group" aria-label={label}>
    <ul className="protein-key">
      {VALUE_GROUPS.filter((g) => rows.some((r) => g.keys.includes(r.group))).map((g) => <li key={g.name}><i style={{ background: g.colour }} />{g.name}</li>)}
      <li><i className="protein-key__ring" />Estimated price</li>
    </ul>
    <Scatter {...shared} className="protein-scatter protein-scatter--wide" width={876} height={740} r={6.5} size={16} />
    <Scatter {...shared} className="protein-scatter protein-scatter--narrow" width={300} height={600} r={5.5} size={14} />
    {/* The narrow drawing has no dashed lines, so the note goes with the wide one. */}
    <p className="protein-readout protein-scatter--wide">A dashed line joins foods with the same protein per 100 calories.</p>
    <p className="protein-readout" aria-live="polite">{row
      ? <><b>{row.name}</b>: {row.estimate ? 'about ' : ''}{fmt(row.kcal)} calories and {grams(row.protein)} of protein per dollar</>
      : 'Hover over or tap a dot for its figures.'}</p>
  </div>;
}

export function DayRanking({ rows, max }) {
  return <ol className="protein-ranking">
    {rows.map((r) => <li key={r.name}>
      <span>{r.name}</span>
      <span className="protein-ranking__track"><span className="protein-ranking__bar" style={{ width: `calc((100% - 4em) * ${r.day / max})`, borderColor: valueGroup(r).colour, background: r.estimate ? '#fff' : valueGroup(r).colour }} /><b>${r.day.toFixed(2)}</b></span>
    </li>)}
  </ol>;
}
