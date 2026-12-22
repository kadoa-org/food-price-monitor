import { expect, test } from 'bun:test';
import menuFile from '../src/menuItems.json';
import { CHANGE_LABELS, HALF_DAY, MENU_LABELS, buildMenu, menuCsv, splitRows, stackRows } from '../src/menuCalories.mjs';

const chain = (name, ...kcal) => ({ name, source: 'https://example.com', date: '2026-12-22', items: kcal.map((k, i) => ({ name: `Dish ${i}`, kcal: k, kind: 'main' })) });
const pair = (chainName, item, then, now) => ({ chain: chainName, item, then, now });
const small = { chains: [chain('A', 300, 1000), chain('B', 500, 700, 900)], pairs: [pair('A', 'Dish 0', 200, 300), pair('B', 'Dish 0', 500, 500), pair('B', 'Dish 1', 710, 700)] };

test('summarises each chain and finds the one that changed most', () => {
  const m = buildMenu(small);
  expect([m.items, m.over, m.up, m.down, m.medianChange]).toEqual([5, 1, 1, 1, 0]);
  expect(m.menus.map((c) => c.median)).toEqual([700, 650]);
  expect([m.hero.name, m.hero.up]).toEqual(['A', 1]);
});
test('stacks dishes that share a column, named ones on top, without overlap', () => {
  const rows = [{ name: 'A', items: [{ name: 'x', kcal: 510 }, { name: 'y', kcal: 520 }, { name: 'z', kcal: 530 }] }];
  const { rows: [row], cell } = stackRows(rows, { value: (i) => i.kcal, step: 25, min: 500, max: 600, width: 100, head: 10, named: (i) => i.name === 'x' });
  expect(row.squares.map((s) => [s.item.name, s.level])).toEqual([['y', 0], ['z', 0], ['x', 1]]);
  expect(row.base).toBe(10 + 2 * cell);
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
  expect(Object.keys(CHANGE_LABELS).filter((k) => !pairs.has(k))).toEqual([]);
  expect([...pairs].filter((k) => !menus.has(k))).toEqual([]);
  for (const c of m.menus) for (const i of c.items) expect(i.kcal >= 5 && i.kcal < 1440).toBe(true);
  for (const p of m.pairs) expect(p.change >= -150 && p.change < 250).toBe(true);
  expect(menuCsv(m).trim().split('\n')).toHaveLength(m.items + 1);
});
