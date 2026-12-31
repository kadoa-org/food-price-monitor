import { expect, test } from 'bun:test';
import stored from '../src/sodaPrices.json';
import { buildSoda, sodaCsv } from '../src/sodaPrices.mjs';

const s = buildSoda(stored), f = s.figures;

test('a pack is twelve times the BLS price of 12 ounces', () => {
  expect(s.pack.find(([m]) => m === '2026-11')[1]).toBeCloseTo(0.571 * 12, 6);
  expect(f.base).toBeCloseTo(4.16, 2);
  expect(f.now).toBeCloseTo(7.1, 2);
});
test('the past year is twelve months in a row, the same season mix as 2019', () => {
  expect([f.from, f.to]).toEqual(['2025-12', '2026-11']);
  expect(s.pack.slice(-12).map(([m]) => m.slice(5)).sort()).toEqual(Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')));
});
test('the grocery line starts from the 2019 average and covers the same months', () => {
  const year = s.atGroceries.filter(([m]) => m.startsWith('2019')).map((p) => p[1]);
  expect(year.reduce((a, c) => a + c, 0) / 12).toBeCloseTo(f.base, 6);
  expect(s.atGroceries.map(([m]) => m)).toEqual(s.pack.map(([m]) => m));
});
test('the text holds: most of the rise came in 2022 and 2023, and cans pulled away from bottles', () => {
  expect((f.byYear[2023] - f.byYear[2021]) / (f.now - f.base)).toBeGreaterThan(0.5);
  expect(f.rise).toBeGreaterThan(f.bottleRise);
  expect(f.bottleRise).toBeGreaterThan(f.groceryRise);
  expect(f.premium.now).toBeGreaterThan(f.premium.base);
});
test('the two package sizes are compared per 12 ounces', () => {
  expect(s.bottleOunces.at(-1)[1]).toBeCloseTo((2.097 / 67.6) * 1200, 6);
});
test('the download holds every series', () => {
  expect(sodaCsv(s).trim().split('\n')).toHaveLength(1 + s.pack.length * 5 + Object.values(s.costs).flat().length + s.companyPrices.length * 2 + s.tariff.length);
});
test('costs are measured from their 2019 average, and the tariff steps up in the months it changed', () => {
  for (const points of Object.values(s.costs)) expect(points.filter(([m]) => m.startsWith('2019')).reduce((a, p) => a + p[1], 0) / 12).toBeCloseTo(0, 6);
  const rate = new Map(s.tariff);
  expect(['2018-02', '2018-03', '2025-02', '2025-03', '2025-05', '2025-06', '2026-12'].map((m) => rate.get(m))).toEqual([0, 10, 10, 25, 25, 50, 50]);
});
