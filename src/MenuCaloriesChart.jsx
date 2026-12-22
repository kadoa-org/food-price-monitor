import React, { useState } from 'react';
import { CHANGE_LABELS, MAIN, MENU_LABELS, REST, labelSpot, splitRows, stackRows } from './menuCalories.mjs';

// The fast food insight's charts, drawn without a chart library so the prerender writes them in: one row per chain, one
// square per item, stacked where items share a value. Each is drawn twice, wide and narrow, and the stylesheet shows the
// one that fits, so type keeps its size on a phone.
const HOT = '#D55E00', HOT_TEXT = '#b34f00', GREY = '#b9bfc3', NAMED = '#6b757b', INK = '#0b0c0c', MUTED = '#505a5f';
export const signed = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0');
const kcal = (v) => v.toLocaleString('en-US');

const CHANGE = {
  value: (d) => d.change, name: (d) => d.item, labels: CHANGE_LABELS, step: 10, min: -150, max: 240, zero: 0, centred: true,
  ticks: { wide: [-100, 0, 100, 200], narrow: [-100, 0, 100, 200] }, tick: (v) => (v ? signed(v) : 'Same'),
  note: (r) => `median ${signed(r.median)}`, say: (d) => `${kcal(d.then)} calories in 2017, ${kcal(d.now)} now (${signed(d.change)})`,
};
function Squares({ rows, spec, hot, wide, active, setActive }) {
  const width = wide ? 876 : 300, left = wide ? 128 : 0, size = wide ? 16 : 14, top = 30;
  const key = (row, item) => `${row.name}|${spec.name(item)}`;
  const layout = stackRows(rows, { ...spec, width: width - left, head: wide ? 16 : 46, named: (item, row) => wide && Boolean(spec.labels[key(row, item)]) });
  const height = top + layout.height + 2;
  const tickX = (v) => left + layout.x(v) + (spec.centred ? layout.cell / 2 : 0);
  return <svg className={`menu-squares menu-squares--${wide ? 'wide' : 'narrow'}`} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" fontSize={size} onMouseLeave={() => setActive(null)}>
    {spec.ticks[wide ? 'wide' : 'narrow'].map((v) => <g key={v}>
      <line x1={tickX(v)} x2={tickX(v)} y1={top - 8} y2={height} stroke={v === spec.zero ? '#8a9196' : '#e5e6e7'} />
      <text x={tickX(v)} y="14" textAnchor="middle" fill={v === spec.zero ? INK : MUTED} fontWeight={v === spec.zero ? 700 : 400}>{spec.tick(v)}</text>
    </g>)}
    {layout.rows.map(({ row, top: rowTop, base, squares }) => {
      const y = top + base, colour = (item) => (hot(item, row) ? HOT : wide && spec.labels[key(row, item)] ? NAMED : GREY), title = row.items.every((i) => hot(i, row)) ? HOT_TEXT : INK;
      return <g key={row.name}>
        <line x1="0" x2={width} y1={y + 1} y2={y + 1} stroke="#dfe2e4" />
        {wide
          ? <><text x="0" y={y - 26} fontWeight="700" fill={title}>{row.name}</text><text x="0" y={y - 7} fill={MUTED}>{spec.note(row)}</text></>
          : <text x="0" y={top + rowTop + 24} stroke="#fff" strokeWidth="4" paintOrder="stroke"><tspan fontWeight="700" fill={title}>{row.name}</tspan><tspan dx="8" fill={MUTED}>{spec.note(row)}</tspan></text>}
        {squares.map((s) => {
          const id = key(row, s.item), show = () => setActive({ id, chain: row.name, item: s.item });
          return <rect key={id} x={left + s.x} y={top + s.y} width={layout.size} height={layout.size} fill={colour(s.item)} stroke={active?.id === id ? INK : 'none'} strokeWidth="2" onMouseEnter={show} onClick={show} />;
        })}
        {wide && squares.filter((s) => spec.labels[key(row, s.item)]).map((s) => {
          const [text, side] = spec.labels[key(row, s.item)], spot = labelSpot(text, side, { x: left + s.x, y: top + s.y, z: layout.size, right: width, size, squares: squares.map((q) => ({ x: left + q.x, y: top + q.y })) });
          return <text key={text} {...spot} fill={hot(s.item, row) ? HOT_TEXT : INK} pointerEvents="none" stroke="#fff" strokeWidth="4" paintOrder="stroke">{text}</text>;
        })}
      </g>;
    })}
  </svg>;
}

function Items({ rows, wide, active, setActive }) {
  const width = wide ? 876 : 300, left = wide ? 112 : 0, size = wide ? 16 : 14, top = 26;
  const key = (row, item) => `${row.name}|${item.name}`;
  const layout = splitRows(rows, { step: wide ? 10 : 40, max: wide ? 1450 : 1440, width: width - left, head: wide ? 28 : 40, named: (item, row) => wide && key(row, item) in MENU_LABELS });
  const height = top + layout.height + 8, z = layout.size;
  return <svg className={`menu-squares menu-squares--${wide ? 'wide' : 'narrow'}`} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" fontSize={size} onMouseLeave={() => setActive(null)}>
    {(wide ? [0, 200, 400, 600, 800, 1000, 1200, 1400] : [0, 500, 1000]).map((v) => <g key={v}>
      <line x1={left + layout.x(v)} x2={left + layout.x(v)} y1={top - 6} y2={height} stroke={v ? '#e5e6e7' : '#8a9196'} />
      <text x={left + layout.x(v)} y="14" textAnchor={v ? 'middle' : 'start'} fill={MUTED}>{kcal(v)}{v === 0 && ' calories'}</text>
    </g>)}
    {layout.rows.map(({ row, top: rowTop, base, squares }) => {
      const at = squares.map((s) => ({ ...s, x: left + s.x, y: top + s.y })), y = top + base, mid = left + layout.x(row.median);
      const named = wide ? at.filter((s) => MENU_LABELS[key(row, s.item)]) : [], note = `median ${kcal(row.median)}`;
      return <g key={row.name}>
        <line x1={left} x2={width} y1={y} y2={y} stroke="#c9cdd0" />
        {wide
          ? <><text x="0" y={y - 4} fontWeight="700" fill={INK}>{row.name}</text><text x="0" y={y + 15} fill={MUTED}>{note}</text></>
          : <text x="0" y={top + rowTop + 28} stroke="#fff" strokeWidth="4" paintOrder="stroke"><tspan fontWeight="700" fill={INK}>{row.name}</tspan><tspan dx="8" fill={MUTED}>{note}</tspan></text>}
        {at.map((s) => {
          const id = key(row, s.item), show = () => setActive({ id, chain: row.name, item: s.item });
          return <rect key={id} x={s.x} y={s.y} width={z} height={z} fill={s.item.kind === 'main' ? MAIN : REST} stroke={active?.id === id || named.includes(s) ? INK : 'none'} strokeWidth={active?.id === id ? 2.5 : 1.5} onMouseEnter={show} onClick={show} />;
        })}
        <path d={`M${mid - 5} ${y + 4.5}h10l-5 -9z`} fill={INK} pointerEvents="none" />
        {named.map((s) => {
          const [text, side] = MENU_LABELS[key(row, s.item)], spot = labelSpot(text, side, { x: s.x, y: s.y, z, right: width, size, squares: at });
          return <text key={text} {...spot} fill={INK} pointerEvents="none" stroke="#fff" strokeWidth="4" paintOrder="stroke">{text}</text>;
        })}
      </g>;
    })}
  </svg>;
}

function Readout({ active, name, say, hint }) {
  return <p className="menu-readout" aria-live="polite">{active ? <><b>{active.chain}, {name(active.item)}</b>: {say(active.item)}</> : hint}</p>;
}

export function ItemSquares({ rows, label }) {
  const [active, setActive] = useState(null);
  return <div role="group" aria-label={label}>
    <ul className="menu-key"><li><i style={{ background: MAIN }} />Mains, above the line</li><li><i style={{ background: REST }} />Sides, salads, desserts and drinks, below</li><li><span aria-hidden="true">▲</span>Median main</li></ul>
    <Items rows={rows} wide active={active} setActive={setActive} />
    <Items rows={rows} active={active} setActive={setActive} />
    <Readout active={active} name={(i) => i.name} say={(i) => `${kcal(i.kcal)} calories`} hint="Hover over or tap a square for the item." />
  </div>;
}

export function ChangeSquares({ rows, hero, label }) {
  const [active, setActive] = useState(null);
  const shared = { rows, spec: CHANGE, hot: (item, row) => row.name === hero, active, setActive };
  return <div role="group" aria-label={label}>
    <Squares {...shared} wide />
    <Squares {...shared} />
    <Readout active={active} name={CHANGE.name} say={CHANGE.say} hint="Hover over or tap a square for the dish." />
  </div>;
}
