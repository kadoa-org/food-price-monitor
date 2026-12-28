import { expect, test } from 'bun:test';
import stored from '../src/breadWheat.json';
import { BREAD_TITLE, breadCsv, buildBread } from '../src/breadWheat.mjs';

const b = buildBread(stored);

test('the wheat value matches the USDA documentation', () => {
  // ERS works through 2023: flour worth 8.4 cents in a pound of bread that cost $1.960.
  const r = b.loaf.find((x) => x.year === 2023);
  expect(r.wheat).toBeCloseTo(0.084, 3);
  expect(r.price).toBeCloseTo(1.96, 2);
  expect(b.loaf.map((x) => x.year)).toEqual(Array.from({ length: b.loaf.length }, (_, i) => 2000 + i));
});
test('the title and lede hold', () => {
  expect(BREAD_TITLE).toContain(`about ${Math.round(b.figures.now.share)}%`);
  expect(Math.round(b.figures.now.wheat * 100)).toBe(Math.round(b.figures.base.wheat * 100));
});
test('the note on 2026 holds: wheat share still about 3%', () => {
  const year = (list, y) => { const v = list.filter(([m]) => m.startsWith(y)).map((p) => p[1]); return v.reduce((a, c) => a + c, 0) / v.length; };
  const wheat = b.figures.now.wheat * (year(stored.wheat, '2026') / year(stored.wheat, '2025'));
  expect(wheat).toBeGreaterThan(b.figures.now.wheat);
  expect(Math.round((wheat / year(stored.bread, '2026')) * 100)).toBe(3);
});
test('wheat peaked in May 2022 and both prices are measured from there', () => {
  expect(b.figures.peak.month).toBe('2022-05');
  expect(b.figures.peak.wheat).toBeCloseTo(-49.2, 1);
  expect(b.figures.peak.bread).toBeCloseTo(16.7, 1);
});
test('compares each price with its 2019 average', () => {
  for (const s of [b.bread, b.wheat]) {
    const year = s.points.filter(([m]) => m.startsWith('2019')).map((p) => p[1]);
    expect(year).toHaveLength(12);
    expect(year.reduce((a, c) => a + c, 0)).toBeCloseTo(0, 6);
  }
});
test('the download holds every series', () => {
  expect(breadCsv(b).trim().split('\n')).toHaveLength(1 + b.loaf.length * 3 + stored.bread.length + stored.wheat.length + b.costs.length + 1);
});
