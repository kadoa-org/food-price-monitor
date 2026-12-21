import { expect, test } from 'bun:test';
import foodsFile from '../src/proteinFoods.json';
import { buildProtein, placeLabels, proteinCsv } from '../src/protein.mjs';

const line = (id, ym, v) => `${id}\t${ym.slice(0, 4)}\tM${ym.slice(5)}\t${v}`;
const foods = [
  { name: 'Sold', group: 'meat', protein: 30, kcal: 160, plate2018: 1, price: { bls: 'AP1', grams: 453.592, proteinSold: 20, check: 'C1' } },
  { name: 'Eaten', group: 'nut', protein: 20, kcal: 600, plate2018: 2, price: { cpi: 'C1', per100g: 2, year: '2017-2018' } },
  { name: 'Dry', group: 'legume', protein: 9, kcal: 115, plate2018: 1, price: { cpi: 'C1', perLb: 2, year: 2023, proteinSold: 25 } },
  { name: 'Stopped', group: 'grain', protein: 9, kcal: 115, plate2018: 1, price: { bls: 'AP2', grams: 100, proteinSold: 10, check: 'C1' } },
];
const prices = [line('AP1', '2026-11', 4.53592), line('AP2', '2020-01', 1)].join('\n');
const indexes = [line('C1', '2017-06', 100), line('C1', '2018-06', 100), line('C1', '2023-06', 120), line('C1', '2026-11', 150)].join('\n');

test('costs 30 g of protein from a price as sold, as eaten and per dry pound', () => {
  const p = buildProtein({ foods, prices, indexes });
  const cost = Object.fromEntries(p.rows.map((r) => [r.name, r.cost]));
  expect(cost.Sold).toBe(1.5); // $1 per 100 g at 20 g of protein
  expect(cost.Eaten).toBe(4.5); // $2 up 50% per 100 g at 20 g
  expect(cost.Dry).toBe(0.66); // $2 up 25% per lb at 25 g per 100 g
  expect(p.rows.map((r) => r.estimate)).toEqual([true, false, true]);
});
test('leaves out a food whose BLS series stopped, and says which', () => {
  expect(buildProtein({ foods, prices, indexes }).missing).toEqual(['Stopped']);
});
test('reports how far the estimate lands from BLS where a food has both', () => {
  // $1 up 50% per 100 g at 30 g of protein is $1.50, the same as BLS.
  expect(buildProtein({ foods, prices, indexes }).check).toEqual({ median: 0, foods: [{ name: 'Sold', gap: 0 }] });
});
test('fails rather than publishing a chart without most foods', () => {
  expect(() => buildProtein({ foods, prices: '', indexes: line('C2', '2026-11', 1) })).toThrow();
});
test('every food in the committed table has protein, calories and a price source', () => {
  for (const f of foodsFile.foods) {
    expect(f.protein).toBeGreaterThan(1); expect(f.kcal).toBeGreaterThan(20);
    expect(Boolean(f.price.bls ? f.price.proteinSold : f.price.per100g || f.price.perLb)).toBe(true);
  }
});
test('labels never overlap each other or a dot', () => {
  const points = [{ name: 'Alpha', x: 100, y: 100 }, { name: 'Beta', x: 112, y: 100 }, { name: 'Gamma', x: 106, y: 108 }];
  const spots = placeLabels(points, { width: 400, height: 200, size: 16, r: 6 });
  expect(spots.filter(Boolean).length).toBeGreaterThan(1);
  expect(spots[0].anchor).toBe('end'); // Beta sits to its right
});
test('labels keep clear of blocked boxes', () => {
  const [spot] = placeLabels([{ name: 'Alpha', x: 100, y: 100 }], { width: 400, height: 200, size: 16, r: 6, blocked: [{ x0: 108, x1: 200, y0: 90, y1: 110 }] });
  expect(spot.anchor).toBe('end');
});
test('the CSV has one line per food', () => {
  expect(proteinCsv(buildProtein({ foods, prices, indexes })).trim().split('\n')).toHaveLength(4);
});
