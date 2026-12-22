import { expect, test } from 'bun:test';
import proteinFoods from '../src/proteinFoods.json';
import valueFoods from '../src/valueFoods.json';
import { buildFoodValue, foodValueCsv } from '../src/foodValue.mjs';
import { FLOOR, VALUE_GROUPS, lineLabelSpot, valueLayout } from '../src/FoodValueChart.jsx';

const line = (id, ym, v) => `${id}\t${ym.slice(0, 4)}\tM${ym.slice(5)}\t${v}`;
const foods = [
  { name: 'Cooked', group: 'meat', protein: 30, kcal: 150, price: { bls: 'AP1', grams: 1000, proteinSold: 20 } },
  { name: 'Peeled', group: 'fruit', protein: 1, kcal: 100, price: { bls: 'AP2', grams: 1000, yield: 0.5 } },
  { name: 'Carried', group: 'fat', protein: 0, kcal: 900, price: { cpi: 'C1', per100g: 1, year: '2017-2018' } },
  { name: 'Unpriced', group: 'fat', protein: 0, kcal: 900, price: { cpi: 'C2', per100g: 1, year: '2017-2018' } },
];
const input = { foods, prices: [line('AP1', '2026-11', 10), line('AP2', '2026-11', 2)].join('\n'), indexes: [line('C1', '2017-06', 100), line('C1', '2026-11', 150)].join('\n') };

test('counts calories and protein per dollar in the food as eaten', () => {
  const by = Object.fromEntries(buildFoodValue(input).rows.map((r) => [r.name, r]));
  // $10 buys 1 kg raw with 200 g of protein: 20 g per dollar, and 5 calories per gram of protein as cooked.
  expect(by.Cooked.protein).toBeCloseTo(20); expect(by.Cooked.kcal).toBeCloseTo(100);
  // $2 buys 1 kg with half of it peel.
  expect(by.Peeled.kcal).toBeCloseTo(250);
  // $1 up 50% per 100 g.
  expect(by.Carried.kcal).toBeCloseTo(600); expect(by.Carried.day).toBeCloseTo(10 / 3);
  expect(by.Carried.estimate).toBe(true);
});
test('leaves out a food without a price, says which, and sorts by calories', () => {
  const v = buildFoodValue(input);
  expect(v.missing).toEqual(['Unpriced']);
  expect(v.rows.map((r) => r.name)).toEqual(['Carried', 'Peeled', 'Cooked']);
  expect(foodValueCsv(v).trim().split('\n')).toHaveLength(4);
});
test('a food in both lists uses the later entry, and only tofu is in both', () => {
  const v = buildFoodValue({ ...input, foods: [...foods, { ...foods[2], kcal: 450 }] });
  expect(v.rows.filter((r) => r.name === 'Carried').map((r) => Math.round(r.kcal))).toEqual([300]);
  const names = new Set(proteinFoods.foods.map((f) => f.name));
  expect(valueFoods.foods.map((f) => f.name).filter((n) => names.has(n))).toEqual(['Tofu']);
});
test('every committed food has a unique name, a colour, nutrition and a price source', () => {
  const all = [...proteinFoods.foods, ...valueFoods.foods];
  for (const list of [proteinFoods.foods, valueFoods.foods]) expect(new Set(list.map((f) => f.name)).size).toBe(list.length);
  for (const f of valueFoods.foods) {
    expect(f.kcal).toBeGreaterThan(10); expect(f.protein).toBeGreaterThanOrEqual(0);
    expect(Boolean(f.price.bls ? f.price.grams && f.price.yield : f.price.per100g)).toBe(true);
  }
  for (const f of all) expect(VALUE_GROUPS.filter((g) => g.keys.includes(f.group))).toHaveLength(1);
});
test('foods with almost no protein sit in the band under the scale', () => {
  const layout = valueLayout(buildFoodValue(input).rows, { width: 876, height: 740, r: 6.5, size: 16 });
  for (const p of layout.points) expect(p.y > layout.foot).toBe(p.row.protein < FLOOR);
  for (const l of layout.lines) { const s = lineLabelSpot(l, layout, { text: '10 g', size: 16, r: 6.5 }); if (s) expect(s.y).toBeLessThan(layout.foot); }
});
