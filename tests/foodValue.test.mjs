import { expect, test } from 'bun:test';
import stored from '../src/traderJoes.json';
import { FLOOR, VALUE_GROUPS, buildFoodValue, foodValueCsv, nearestDot, stepDot, valueLayout } from '../src/foodValue.mjs';
import { FOODS, buildProducts, perDollar, servingsIn } from '../scripts/traderJoes.mjs';

const product = (p) => ({ productName: 'Plain', sku: '1', parentCategory: 'For the Pantry', price: { amount: 2 }, packageSize: '16 Oz', servingsPerContainer: 'Serves about 14', servingSize: '2 Tbsp. (32g)', calories: 190, proteinGrams: 8, nutritionPanelLabel: null, proteinText: null, ...p });

test('counts the servings in a package from its weight, volume or count', () => {
  expect(servingsIn(product())).toBeCloseTo(14.17, 1);
  expect(servingsIn(product({ packageSize: '64 Fl Oz', servingSize: '1 cup (240mL)', servingsPerContainer: 'Serves about 8' }))).toBeCloseTo(7.89, 1);
  expect(servingsIn(product({ packageSize: '1 Doz', servingSize: '1 egg (50g)', servingsPerContainer: 'Serves 12' }))).toBe(12);
});
test('trusts the label for drained food, and drops a label that contradicts the package', () => {
  expect(servingsIn(product({ packageSize: '5 Oz', servingSize: '1 can drained (4oz/113g)', servingsPerContainer: 'Serves 1' }))).toBe(1);
  expect(servingsIn(product({ servingsPerContainer: 'Serves about 305' }))).toBeNull();
});
test('works out calories and protein per dollar, and skips what it cannot', () => {
  const v = perDollar(product());
  expect(v.kcal).toBeCloseTo(1346.6, 0); expect(v.protein).toBeCloseTo(56.7, 0);
  expect(perDollar(product({ proteinGrams: null, proteinText: 'less than 1 g' })).protein).toBe(0);
  expect(perDollar(product({ calories: null }))).toBeNull();
  expect(perDollar(product({ productName: 'Bone-In Thighs' }))).toBeNull();
  // The panel is for one piece, the serving for all six.
  expect(perDollar(product({ servingSize: '6 pieces (192g)', servingsPerContainer: 'Serves 1', packageSize: '6.8 Oz', nutritionPanelLabel: 'Per piece' }))).toBeNull();
});
test('takes the nutrition of a food without a label from USDA', () => {
  const [flour] = buildProducts([product({ sku: '093249', price: { amount: 2.99 }, packageSize: '5 Lb', calories: null, proteinGrams: null, servingSize: null, servingsPerContainer: null })]);
  expect(flour.kcal).toBeCloseTo(2761, 0); expect(flour).toMatchObject({ food: 'Flour', usda: 168936 });
});
test('the committed data names every charted food once, in one group, most calories first', () => {
  const v = buildFoodValue(stored);
  expect(v.rows.map((r) => r.name).sort()).toEqual(FOODS.map(([, food]) => food).sort());
  for (const r of v.rows) expect(VALUE_GROUPS.filter((g) => g.keys.includes(r.group))).toHaveLength(1);
  for (const list of [v.rows, v.products]) expect(list.every((r, i) => !i || r.kcal <= list[i - 1].kcal)).toBe(true);
  expect(new Set(v.products.map((r) => `${r.name}|${r.size}|${r.price}`)).size).toBe(v.products.length);
  expect(foodValueCsv(v).trim().split('\n')).toHaveLength(v.products.length + 1);
});
test('every food has a label on the wide chart, and foods without protein sit under the scale', () => {
  const layout = valueLayout(buildFoodValue(stored).rows, { width: 876, height: 700, r: 7, size: 16 });
  for (const p of layout.points) { expect(p.spot).not.toBeNull(); expect(p.y > layout.foot).toBe(p.row.protein < FLOOR); }
});
test('finds the dot under the pointer and steps through the dots with the keys', () => {
  const dots = [{ name: 'b', x: 50, y: 10 }, { name: 'a', x: 10, y: 10 }];
  expect(nearestDot(dots, 12, 12, 20)).toBe('a'); expect(nearestDot(dots, 200, 200, 20)).toBeNull();
  expect(stepDot(dots, null, 'ArrowRight')).toBe('a'); expect(stepDot(dots, 'a', 'ArrowRight')).toBe('b'); expect(stepDot(dots, 'b', 'ArrowRight')).toBe('b');
});
