import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { FilterSelect, ShowMore } from './Figures';
import { KINDS, MAIN, MENU_LABELS, NAMED, REST, callout, dishChanges, logoSize, nearestSquare, splitRows, stepSquare } from './menuCalories.mjs';

// The fast food insight's charts, drawn without a chart library so the prerender writes them in.
// - ItemSquares: one row per chain, one square per item. It is drawn twice, wide and narrow, and the stylesheet shows the
//   one that fits, so type keeps its size on a phone.
// - DishChanges: one row per dish, its calories in 2017 and now on one scale. Every figure is on the page, nothing on hover.
const INK = '#0b0c0c', MUTED = '#505a5f';
export const signed = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0');
const kcal = (v) => v.toLocaleString('en-US');
const DAY = 2000; // calories a day, the reference on US menus

const VIEWS = {
  wide: { width: 876, left: 132, step: 10, max: 1450, head: 36, reach: 28, logo: { w: 108, h: 50, area: 3200 }, ticks: [0, 200, 400, 600, 800, 1000, 1200, 1400] },
  narrow: { width: 300, left: 0, step: 40, max: 1440, head: 66, reach: 24, logo: { w: 84, h: 36, area: 1900 }, ticks: [0, 500, 1000] },
};
const TOP = 26;
const LABEL = 14; // all text on the chart, in regular weight; the chains are named by their logos
const key = (row, item) => `${row.name}|${item.name}`;
// A phone has room for one label a chain: its main with the most calories.
const isNamed = (view, row, item) => key(row, item) in MENU_LABELS && (view === 'wide' || (item.kind === 'main' && row.items.every((i) => i.kind !== 'main' || i.kcal <= item.kcal)));

function layoutOf(menus, view) {
  const { width, left, step, max, head } = VIEWS[view];
  const layout = splitRows(menus, { step, max, width: width - left, head, named: (item, row) => isNamed(view, row, item) });
  const rows = layout.rows.map(({ row, top, base, squares }) => ({ row, top: TOP + top, base: TOP + base, squares: squares.map((s) => ({ ...s, x: left + s.x, y: TOP + s.y })) }));
  return { rows, x: (v) => left + layout.x(v), size: layout.size, height: TOP + layout.height + 8 };
}

// Everything that stays still while the pointer moves, so a move redraws one square and not a thousand.
const Still = memo(function Still({ layout, view }) {
  const { width, left, ticks, logo } = VIEWS[view], { rows, x, size: z, height } = layout, wide = view === 'wide';
  return <>
    {ticks.map((v) => <g key={v}>
      <line x1={x(v)} x2={x(v)} y1={TOP - 6} y2={height} stroke={v ? '#e5e6e7' : '#8a9196'} />
      <text x={x(v)} y="14" textAnchor={v ? 'middle' : 'start'} fill={MUTED}>{kcal(v)}{v === 0 && ' calories'}</text>
    </g>)}
    {rows.map(({ row, top, base, squares }) => {
      const mid = x(row.median), named = squares.filter((s) => isNamed(view, row, s.item)), note = `median ${kcal(row.median)}`, mark = logoSize(row.name, logo);
      return <g key={row.name}>
        <image {...mark} x={wide ? (logo.w - mark.width) / 2 : 0} y={wide ? base - 8 - mark.height / 2 : top + 26 - mark.height / 2}><title>{row.name}</title></image>
        {wide
          ? <text x={logo.w / 2} y={base + 8 + mark.height / 2} textAnchor="middle" fill={MUTED}>{note}</text>
          : <text x={mark.width + 10} y={top + 31} fill={MUTED} stroke="#fff" strokeWidth="4" paintOrder="stroke">{note}</text>}
        {squares.map((s) => <rect key={s.item.name} x={s.x} y={s.y} width={z} height={z} fill={s.item.kind === 'main' ? MAIN : REST} />)}
        {named.map((s) => {
          const [text, side] = MENU_LABELS[key(row, s.item)], { square, spot, line } = callout(text, wide ? side : 't', { x: s.x, y: s.y, z, right: width, size: LABEL, squares, kcal: s.item.kcal });
          return <g key={text}>
            {line && <line x1={line.x} x2={line.x} y1={line.y1} y2={line.y2} stroke={NAMED} />}
            <rect {...square} fill={NAMED} stroke="#fff" strokeWidth="1" />
            <text {...spot} fill={INK} stroke="#fff" strokeWidth="4" strokeLinejoin="round" paintOrder="stroke">{text}<tspan dx="5" fill={MUTED}>{kcal(s.item.kcal)}</tspan></text>
          </g>;
        })}
        <line x1={left} x2={width} y1={base} y2={base} stroke="#c9cdd0" />
        <path d={`M${mid - 5} ${base + 4.5}h10l-5 -9z`} fill={INK} />
      </g>;
    })}
  </>;
});

// The card for one item. It belongs to the square and not to the pointer, so it holds still while someone reads it.
function Card({ chain, item, then }) {
  const change = then === undefined ? null : item.kcal - then;
  return <>
    <span className="menu-card__name">{item.name}</span>
    <span className="menu-card__where"><i style={{ background: item.kind === 'main' ? MAIN : REST }} />{KINDS[item.kind]} at {chain}</span>
    <span className="menu-card__figure"><b>{kcal(item.kcal)}</b> calories</span>
    <span className="menu-card__note">{Math.round((item.kcal / DAY) * 100)}% of a 2,000 calorie day</span>
    {change !== null && <span className="menu-card__note">{change ? `${Math.abs(change)} ${change > 0 ? 'more' : 'fewer'} than in 2017` : 'Same as in 2017'}</span>}
  </>;
}

function Items({ menus, then, view, label }) {
  const { width, reach } = VIEWS[view];
  const layout = useMemo(() => layoutOf(menus, view), [menus, view]);
  const [at, setAt] = useState(null), box = useRef(null), svg = useRef(null);
  // A tap outside the chart, or Escape, puts the card away.
  useEffect(() => {
    if (!at) return undefined;
    const away = (e) => { if (!box.current?.contains(e.target)) setAt(null); };
    const escape = (e) => { if (e.key === 'Escape') setAt(null); };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', escape); };
  }, [at !== null]);
  const point = (e) => {
    const frame = svg.current.getBoundingClientRect(), scale = width / frame.width;
    const next = nearestSquare(layout.rows, (e.clientX - frame.left) * scale, (e.clientY - frame.top) * scale, { size: layout.size, reach });
    setAt((now) => (now?.r === next?.r && now?.i === next?.i ? now : next));
  };
  const keys = (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault(); setAt((now) => stepSquare(layout.rows, now, e.key));
  };
  const row = at && layout.rows[at.r], s = row?.squares[at.i], z = layout.size, big = Math.max(z + 6, 13);
  // The card sits above its square, or below it near the top, and leans inwards near an edge.
  const middle = s && (s.x + z / 2) / width, below = s && s.y < 150, lean = s && (middle < 0.25 ? 'start' : middle > 0.75 ? 'end' : 'middle');
  return <div ref={box} className={`menu-items menu-items--${view}`} role="group" aria-label={label} tabIndex={0} onKeyDown={keys} onBlur={() => setAt(null)}>
    <svg ref={svg} viewBox={`0 0 ${width} ${layout.height}`} aria-hidden="true" fontSize={LABEL}
      onPointerMove={(e) => { if (e.pointerType !== 'touch') point(e); }} onPointerLeave={(e) => { if (e.pointerType !== 'touch') setAt(null); }} onClick={point}>
      <rect width={width} height={layout.height} fill="transparent" />
      <Still layout={layout} view={view} />
      {s && <rect x={s.x + z / 2 - big / 2} y={s.y + z / 2 - big / 2} width={big} height={big} fill={s.item.kind === 'main' ? MAIN : REST} stroke={INK} strokeWidth="2.5" />}
    </svg>
    {s && <div className={`menu-card menu-card--${lean}${below ? ' menu-card--below' : ''}`} style={{ left: `${middle * 100}%`, top: `${((s.y + (below ? z : 0)) / layout.height) * 100}%` }}>
      <Card chain={row.row.name} item={s.item} then={then.get(key(row.row, s.item))} />
    </div>}
    <span className="govuk-visually-hidden" aria-live="polite">{s && `${s.item.name}, ${KINDS[s.item.kind].toLowerCase()} at ${row.row.name}, ${kcal(s.item.kcal)} calories`}</span>
  </div>;
}

export function ItemSquares({ menus, pairs, label }) {
  const then = useMemo(() => new Map(pairs.map((p) => [`${p.chain}|${p.item}`, p.then])), [pairs]);
  return <>
    <ul className="menu-key"><li><i style={{ background: MAIN }} />Mains, above the line</li><li><i style={{ background: REST }} />Sides, salads, desserts and drinks, below</li><li><i style={{ background: NAMED }} />Named on the chart</li><li><span aria-hidden="true">▲</span>Median main</li></ul>
    <p className="menu-hint"><span className="menu-hint__point">Point at a square to see the item, or use the arrow keys.</span><span className="menu-hint__tap">Tap a square to see the item.</span></p>
    <Items menus={menus} then={then} view="wide" label={label} />
    <Items menus={menus} then={then} view="narrow" label={label} />
  </>;
}

const direction = (p) => (p.change > 0 ? 'up' : p.change < 0 ? 'down' : 'same');
const has = (n) => (n === 0 ? 'None have' : n === 1 ? '1 has' : `${n} have`);
const TICKS = [0, 500, 1000];
export function DishChanges({ m }) {
  const [chain, setChain] = useState('');
  const { rows, up, down, same } = dishChanges(m, chain || null), all = m.pairs;
  // One scale for every chain, so switching between them keeps a dish in its place.
  const max = Math.ceil((Math.max(...all.flatMap((p) => [p.then, p.now])) + 20) / 100) * 100, at = (v) => `${(v / max) * 100}%`;
  return <>
    <FilterSelect label="Chain" value={chain} options={[['', 'All chains'], ...m.changes.map((c) => [c.name, c.name])]} onChange={setChain} />
    <p className="menu-summary"><b>{up} of {rows.length} {chain && `${chain} `}dishes have more calories than in 2017.</b> {has(down)} fewer and {has(same).toLowerCase()} the same.{!chain && ` At ${m.hero.name}, ${m.hero.up} of ${m.hero.items.length} went up.`}</p>
    <ul className="menu-key"><li><i className="dish-dot dish-dot--then" />January 2017</li><li><i className="dish-dot dish-dot--up" />Now, more calories</li><li><i className="dish-dot dish-dot--down" />Now, fewer calories</li>{same > 0 && <li><i className="dish-dot" />No change</li>}</ul>
    <div className="dish-axis" aria-hidden="true"><div>{TICKS.map((v) => <span key={v} style={{ left: at(v) }}>{kcal(v)}{v === 0 && ' calories'}</span>)}</div></div>
    <ShowMore key={chain} total={rows.length} initial={chain ? rows.length : 20} noun="dishes">{(n) => <ol className="dish-changes">
      {rows.slice(0, n).map((p) => <li key={`${p.chain}|${p.item}`} className={`dish--${direction(p)}`}>
        <span className="dish__name">{p.item}{!chain && <span>{p.chain}</span>}</span>
        <span className="dish__track" aria-hidden="true">
          {TICKS.map((v) => <i key={v} className="dish__grid" style={{ left: at(v) }} />)}
          <i className="dish__line" style={{ left: at(Math.min(p.then, p.now)), width: at(Math.abs(p.change)) }} />
          <i className="dish-dot dish-dot--then" style={{ left: at(p.then) }} />
          <i className={`dish-dot dish-dot--${direction(p)}`} style={{ left: at(p.now) }} />
        </span>
        <span className="dish__change"><b>{p.change ? signed(p.change) : 'Same'}</b><span>{p.change ? `${kcal(p.then)} to ${kcal(p.now)}` : kcal(p.now)}</span></span>
      </li>)}
    </ol>}</ShowMore>
  </>;
}
