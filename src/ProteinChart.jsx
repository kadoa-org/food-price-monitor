import React, { useState } from 'react';
import { PORTION, placeLabels } from './protein.mjs';

// The protein insight's charts, drawn without a chart library so the prerender writes them in.
// - ProteinScatter: protein density across, the cost of 30 g of protein up a log scale, one dot per food with its name.
//   Hollow dots are estimates. It is drawn twice, wide and narrow, and the stylesheet shows the one that fits, so type
//   keeps its size on a phone.
// - ProteinRanking: the same costs as bars, cheapest first; outlined bars are estimates.
// Any two of these colours stay at least CIELAB 17 apart under the three common kinds of colour blindness.
export const PROTEIN_GROUPS = [
  { name: 'Meat and seafood', keys: ['meat', 'seafood'], colour: '#D55E00' },
  { name: 'Eggs and dairy', keys: ['dairy'], colour: '#0072B2' },
  { name: 'Beans, soy and peanuts', keys: ['legume'], colour: '#CC79A7' },
  { name: 'Nuts and seeds', keys: ['nut'], colour: '#E69F00' },
  { name: 'Grains and vegetables', keys: ['grain', 'vegetable'], colour: '#505a5f' },
];
export const groupOf = (r) => PROTEIN_GROUPS.find((g) => g.keys.includes(r.group));
export const proteinPrice = (v) => (v < 0.995 ? `${Math.round(v * 100)}¢` : `$${v.toFixed(2)}`);
export const DENSITY = {
  weight: { key: 'per100g', label: '100 grams', axis: 'Grams of protein per 100 grams of food, as eaten', step: 10 },
  calories: { key: 'per100kcal', label: '100 calories', axis: 'Grams of protein per 100 calories', step: 5 },
};
const Y_TICKS = [0.5, 1, 2, 5, 10];

export function Dot({ x, y, r, row }) {
  const { colour } = groupOf(row);
  return <circle cx={x} cy={y} r={row.estimate ? r - 1 : r} fill={row.estimate ? '#fff' : colour} stroke={colour} strokeWidth={row.estimate ? 2.5 : 0} />;
}

export function scatterLayout(rows, density, { width, height, r, size, top = 44, bottom = 52, left = 44 }) {
  const { key, step } = DENSITY[density];
  const costs = rows.map((d) => d.cost);
  const lo = Math.log(Math.min(0.5, ...costs) * 0.86), hi = Math.log(Math.max(10, ...costs) * 1.1);
  const max = Math.ceil((Math.max(...rows.map((d) => d[key])) + 1) / step) * step;
  const x = (v) => left + (v / max) * (width - left - 12);
  const y = (v) => height - bottom - ((Math.log(v) - lo) / (hi - lo)) * (height - bottom - top);
  // The eight cheapest, the dearest and the densest foods pick their label spots first, then the rest from cheap to dear.
  const extremes = new Set([...rows.slice(0, 8), ...rows.slice(-3), ...[...rows].sort((a, b) => b[key] - a[key]).slice(0, 4)]);
  const points = [...extremes, ...rows.filter((d) => !extremes.has(d))].map((row) => ({ row, name: row.name, x: x(row[key]), y: y(row.cost) }));
  const spots = placeLabels(points, { width, height: height - bottom, size, r, blocked: Y_TICKS.map((v) => ({ x0: 0, x1: size * (v < 1 ? 2 : 3.2), y0: y(v) - 5 - size, y1: y(v) - 3 })) });
  const ticks = Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);
  return { x, y, points: points.map((p, i) => ({ ...p, spot: spots[i] })), ticks, bottomY: height - bottom };
}

function Scatter({ rows, density, width, height, r, size, className, active, setActive }) {
  const { x, y, points, ticks, bottomY } = scatterLayout(rows, density, { width, height, r, size });
  const on = points.find((p) => p.name === active);
  return <svg className={className} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" fontSize={size} onMouseLeave={() => setActive(null)}>
    <text x="0" y="16" fontWeight="700">Cost of {PORTION} g of protein</text>
    {Y_TICKS.map((v) => <g key={v}><line x1="0" x2={width} y1={y(v)} y2={y(v)} stroke="#e5e6e7" /><text x="0" y={y(v) - 5} fill="#505a5f">{proteinPrice(v)}</text></g>)}
    <line x1="0" x2={width} y1={bottomY} y2={bottomY} stroke="#0b0c0c" />
    {ticks.map((v) => <text key={v} x={x(v)} y={bottomY + 20} textAnchor="middle" fill="#505a5f">{v}</text>)}
    <text x={width} y={height - 6} textAnchor="end" fontWeight="700">{width < 500 ? DENSITY[density].axis.replace(', as eaten', '').replace('Grams of protein', 'Protein (g)').replace('grams of food', 'g eaten') : DENSITY[density].axis}</text>
    {points.map((p) => <g key={p.name} onMouseEnter={() => setActive(p.name)} onClick={() => setActive(p.name)}><circle cx={p.x} cy={p.y} r={r + 6} fill="transparent" /><Dot x={p.x} y={p.y} r={r} row={p.row} /></g>)}
    {points.filter((p) => p.spot).map((p) => <text key={p.name} x={p.spot.x} y={p.spot.y + size * 0.34} textAnchor={p.spot.anchor} pointerEvents="none" fontWeight={p === on ? 700 : 400} stroke="#fff" strokeWidth="3" paintOrder="stroke">{p.name}</text>)}
    {on && <circle cx={on.x} cy={on.y} r={r + 3} fill="none" stroke="#0b0c0c" strokeWidth="2" pointerEvents="none" />}
  </svg>;
}

export function ProteinScatter({ rows, density, label }) {
  const [active, setActive] = useState(null);
  const row = rows.find((r) => r.name === active);
  const shared = { rows, density, active, setActive };
  return <div role="group" aria-label={label}>
    <ul className="protein-key">
      {PROTEIN_GROUPS.map((g) => <li key={g.name}><i style={{ background: g.colour }} />{g.name}</li>)}
      <li><i className="protein-key__ring" />Estimated price</li>
    </ul>
    <Scatter {...shared} className="protein-scatter protein-scatter--wide" width={876} height={700} r={6.5} size={16} />
    <Scatter {...shared} className="protein-scatter protein-scatter--narrow" width={300} height={580} r={5.5} size={14} />
    <p className="protein-readout" aria-live="polite">{row
      ? <><b>{row.name}</b>: {row.estimate ? 'about ' : ''}{proteinPrice(row.cost)} for {PORTION} g of protein, {row.per100g.toFixed(1)} g per 100 g, {row.per100kcal.toFixed(1)} g per 100 calories</>
      : 'Hover over or tap a dot for its figures.'}</p>
  </div>;
}

export function ProteinRanking({ rows, max }) {
  return <ol className="protein-ranking">
    {rows.map((r) => <li key={r.name}>
      <span>{r.name}</span>
      <span className="protein-ranking__track"><span className="protein-ranking__bar" style={{ width: `calc((100% - 4em) * ${r.cost / max})`, borderColor: groupOf(r).colour, background: r.estimate ? '#fff' : groupOf(r).colour }} /><b>{proteinPrice(r.cost)}</b></span>
    </li>)}
  </ol>;
}
