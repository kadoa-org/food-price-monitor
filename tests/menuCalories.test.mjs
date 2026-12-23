import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import menuFile from '../src/menuItems.json';
import { HALF_DAY, MENU_LABELS, buildMenu, dishChanges, logoSize, menuCsv, nearestSquare, splitRows, stepSquare } from '../src/menuCalories.mjs';

const chain = (name, ...kcal) => ({ name, source: 'https://example.com', date: '2026-12-22', items: kcal.map((k, i) => ({ name: `Dish ${i}`, kcal: k, kind: 'main' })) });
const pair = (chainName, item, then, now) => ({ chain: chainName, item, then, now });
const small = { chains: [chain('A', 300, 1000), chain('B', 500, 700, 900)], pairs: [pair('A', 'Dish 0', 200, 300), pair('B', 'Dish 0', 500, 500), pair('B', 'Dish 1', 710, 700)] };

test('summarises each chain and finds the one that changed most', () => {
  const m = buildMenu(small);
  expect([m.items, m.over, m.up, m.down, m.medianChange]).toEqual([5, 1, 1, 1, 0]);
  expect(m.menus.map((c) => c.median)).toEqual([700, 650]);
  expect([m.hero.name, m.hero.up]).toEqual(['A', 1]);
});
test('lists the largest change first, whichever way it went', () => {
  const m = buildMenu({ ...small, pairs: [...small.pairs, pair('B', 'Dish 2', 1050, 900)] });
  expect(dishChanges(m).rows.map((p) => p.change)).toEqual([-150, 100, -10, 0]);
  const b = dishChanges(m, 'B');
  expect([b.rows.length, b.up, b.down, b.same]).toEqual([3, 0, 2, 1]);
});
const grid = [
  { squares: [{ x: 50, y: 0, item: { kcal: 500 } }, { x: 10, y: 0, item: { kcal: 100 } }] },
  { squares: [{ x: 0, y: 100, item: { kcal: 50 } }, { x: 45, y: 100, item: { kcal: 450 } }] },
];
test('a pointer picks the closest square within reach, and nothing further away', () => {
  const pick = (x, y) => nearestSquare(grid, x, y, { size: 5, reach: 20 });
  expect([pick(52, 2), pick(20, 8), pick(44, 90), pick(30, 50)]).toEqual([{ r: 0, i: 0 }, { r: 0, i: 1 }, { r: 1, i: 1 }, null]);
});
test('arrow keys step by calories and between chains, and stop at the ends', () => {
  const walk = (...keys) => keys.reduce((at, k) => stepSquare(grid, at, k), null);
  expect(walk('ArrowRight')).toEqual({ r: 0, i: 1 });
  expect(walk('ArrowRight', 'ArrowRight', 'ArrowRight')).toEqual({ r: 0, i: 0 });
  expect(walk('ArrowRight', 'End', 'ArrowDown')).toEqual({ r: 1, i: 1 });
  expect(walk('ArrowRight', 'ArrowUp')).toEqual({ r: 0, i: 1 });
});
test('stacks mains up from the line and the rest down, named items at the outer end', () => {
  const rows = [{ name: 'A', items: [{ name: 'x', kcal: 500, kind: 'dessert' }, { name: 'y', kcal: 505, kind: 'main' }, { name: 'z', kcal: 500, kind: 'main' }] }];
  const { rows: [row], height } = splitRows(rows, { step: 10, max: 1000, width: 1000, head: 20, gutter: 5, gap: 0, named: (i) => i.name === 'z' });
  expect([row.base, height]).toEqual([45, 60]);
  expect(row.squares.map((s) => [s.item.name, s.y])).toEqual([['x', 50], ['y', 30], ['z', 20]]);
});
test('the lede holds: every item with 1,000 calories or more is a main', () => {
  const big = menuFile.chains.flatMap((c) => c.items).filter((i) => i.kcal >= HALF_DAY);
  expect(big.length).toBeGreaterThan(0);
  expect(big.filter((i) => i.kind !== 'main')).toEqual([]);
});
test('the committed menus fit the charts, and every named dish is still on the menu', () => {
  const m = buildMenu(menuFile);
  const menus = new Set(m.menus.flatMap((c) => c.items.map((i) => `${c.name}|${i.name}`)));
  const pairs = new Set(m.pairs.map((p) => `${p.chain}|${p.item}`));
  expect(menus.size).toBe(m.items);
  expect(Object.keys(MENU_LABELS).filter((k) => !menus.has(k))).toEqual([]);
  // Every chain names its main with the most calories; the phone chart shows that label alone.
  for (const c of m.menus) {
    const most = c.items.filter((i) => i.kind === 'main').reduce((a, b) => (b.kcal > a.kcal ? b : a));
    expect(MENU_LABELS).toHaveProperty([`${c.name}|${most.name}`]);
  }
  expect([...pairs].filter((k) => !menus.has(k))).toEqual([]);
  for (const c of m.menus) for (const i of c.items) expect(i.kcal >= 5 && i.kcal < 1440).toBe(true);
  expect(menuCsv(m).trim().split('\n')).toHaveLength(m.items + 1);
});
test('every chain has a logo that fits its box', () => {
  for (const c of menuFile.chains) {
    const mark = logoSize(c.name, { w: 108, h: 50, area: 3200 });
    expect(existsSync(new URL(`../public${mark.href.replace('/food-prices', '')}`, import.meta.url))).toBe(true);
    expect(mark.width <= 108.01 && mark.height <= 50.01 && mark.width * mark.height <= 3201).toBe(true);
  }
});
