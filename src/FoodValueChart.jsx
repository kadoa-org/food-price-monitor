import React, { useEffect, useMemo, useRef, useState } from 'react';
import { VALUE_GROUPS, nearestDot, stepDot, valueGroup, valueLayout } from './foodValue.mjs';

// The food value insight's charts, drawn without a chart library so the prerender writes them in.
// - ValueScatter: calories per dollar across, protein per dollar up, both on log scales, one named dot per food. It is
//   drawn twice, wide and narrow, and the stylesheet shows the one that fits, so type keeps its size on a phone.
// - DayRanking: the cost of 2,000 calories as bars, cheapest first.
const INK = '#0b0c0c', MUTED = '#505a5f';
const VIEWS = {
  wide: { width: 876, height: 700, r: 7, size: 16, reach: 30 },
  narrow: { width: 300, height: 560, r: 5.5, size: 14, reach: 26, sparse: true },
};
const fmt = (v) => Math.round(v).toLocaleString('en-US');
export const grams = (v) => (v < 0.05 ? '0 g' : v < 10 ? `${v.toFixed(1)} g` : `${Math.round(v)} g`);
export const priceTag = (r) => `$${r.price.toFixed(2)} ${r.size === '1 Each' ? 'each' : `for ${r.size.toLowerCase()}`}`;

// The card belongs to the dot and not to the pointer, so it holds still while someone reads it.
function Card({ row }) {
  const group = valueGroup(row);
  return <>
    <span className="menu-card__name">{row.product}</span>
    <span className="menu-card__where"><i style={{ background: group.colour, borderRadius: '50%' }} />{group.name}</span>
    <span className="menu-card__figure"><b>{fmt(row.kcal)}</b> calories per dollar</span>
    <span className="menu-card__figure"><b>{grams(row.protein)}</b> of protein per dollar</span>
    <span className="menu-card__note">{priceTag(row)}</span>
    {row.usda && <span className="menu-card__note">Nutrition from USDA</span>}
  </>;
}

function Scatter({ rows, view, label }) {
  const { width, height, r, size, reach, sparse } = VIEWS[view];
  const layout = useMemo(() => valueLayout(rows, { width, height, r, size, sparse }), [rows, view]);
  const { x, y, foot, bottomY, ticks, points, low } = layout;
  const [active, setActive] = useState(null), box = useRef(null), svg = useRef(null);
  // A tap outside the chart, or Escape, puts the card away.
  useEffect(() => {
    if (!active) return undefined;
    const away = (e) => { if (!box.current?.contains(e.target)) setActive(null); };
    const escape = (e) => { if (e.key === 'Escape') setActive(null); };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', escape); };
  }, [active !== null]);
  const point = (e) => {
    const frame = svg.current.getBoundingClientRect(), scale = width / frame.width;
    setActive(nearestDot(points, (e.clientX - frame.left) * scale, (e.clientY - frame.top) * scale, reach));
  };
  const keys = (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault(); setActive((now) => stepDot(points, now, e.key));
  };
  const on = points.find((p) => p.name === active), middle = on && on.x / width, below = on && on.y < 230;
  const lean = on && (middle < 0.3 ? 'start' : middle > 0.7 ? 'end' : 'middle');
  return <div ref={box} className={`menu-items menu-items--${view}`} role="group" aria-label={label} tabIndex={0} onKeyDown={keys} onBlur={() => setActive(null)}>
    <svg ref={svg} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" fontSize={size}
      onPointerMove={(e) => { if (e.pointerType !== 'touch') point(e); }} onPointerLeave={(e) => { if (e.pointerType !== 'touch') setActive(null); }} onClick={point}>
      <rect width={width} height={height} fill="transparent" />
      <text x="0" y="14">↑ Grams of protein per dollar</text>
      {ticks.x.map((v) => <g key={v}><line x1={x(v)} x2={x(v)} y1="30" y2={bottomY} stroke="#f0f1f1" /><text x={x(v)} y={bottomY + 20} textAnchor="middle" fill={MUTED}>{fmt(v)}</text></g>)}
      {ticks.y.map((v) => <g key={v}><line x1="0" x2={width} y1={y(v)} y2={y(v)} stroke="#e5e6e7" /><text x="0" y={y(v) - 5} fill={MUTED}>{v}</text></g>)}
      {low && <text x="0" y={foot + 20 + size * 0.34} fill={MUTED}>0</text>}
      <line x1="0" x2={width} y1={bottomY} y2={bottomY} stroke="#8a9196" />
      <text x={width} y={height - 6} textAnchor="end">Calories per dollar →</text>
      {points.map((p) => <circle key={p.name} cx={p.x} cy={p.y} r={r} fill={valueGroup(p.row).colour} stroke="#fff" />)}
      {points.filter((p) => p.spot).map((p) => <text key={p.name} x={p.spot.x} y={p.spot.y + size * 0.34} textAnchor={p.spot.anchor} fill={INK} stroke="#fff" strokeWidth="4" strokeLinejoin="round" paintOrder="stroke">{p.name}</text>)}
      {on && <circle cx={on.x} cy={on.y} r={r + 2} fill={valueGroup(on.row).colour} stroke={INK} strokeWidth="2.5" />}
    </svg>
    {on && <div className={`menu-card menu-card--${lean}${below ? ' menu-card--below' : ''}`} style={{ left: `${middle * 100}%`, top: `${((on.y + (below ? r : -r)) / height) * 100}%` }}><Card row={on.row} /></div>}
    <span className="govuk-visually-hidden" aria-live="polite">{on && `${on.name}: ${fmt(on.row.kcal)} calories and ${grams(on.row.protein)} of protein per dollar`}</span>
  </div>;
}

export function ValueScatter({ rows, label }) {
  return <>
    <ul className="menu-key">{VALUE_GROUPS.map((g) => <li key={g.name}><i style={{ background: g.colour, borderRadius: '50%' }} />{g.name}</li>)}</ul>
    <p className="menu-hint"><span className="menu-hint__point">Point at a dot to see the product and its price, or use the arrow keys.</span><span className="menu-hint__tap">Tap a dot to see the product and its price.</span></p>
    <Scatter rows={rows} view="wide" label={label} />
    <Scatter rows={rows} view="narrow" label={label} />
  </>;
}

export function DayRanking({ rows, max }) {
  return <ol className="protein-ranking">
    {rows.map((r) => <li key={r.name}>
      <span>{r.name}</span>
      <span className="protein-ranking__track"><span className="protein-ranking__bar" style={{ width: `calc((100% - 4.5em) * ${r.day / max})`, borderColor: valueGroup(r).colour, background: valueGroup(r).colour }} /><b>${r.day.toFixed(2)}</b></span>
    </li>)}
  </ol>;
}
