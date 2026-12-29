import { expect, test } from 'bun:test';
import stored from '../src/orangeJuice.json';
import { FORMER_GROVES, JUICE_TITLE, buildJuice, juiceCsv, season } from '../src/orangeJuice.mjs';

const j = buildJuice(stored);

test('writes a season as two years', () => {
  expect(season(2025)).toBe('2025–26');
  expect(season(1999)).toBe('1999–00');
});
test('the committed data matches the published totals', () => {
  // USDA NASS, Citrus Fruits 2025 Summary: 12.95 million boxes from 126,800 acres, 102 boxes an acre.
  expect(j.figures.now.boxes).toBeCloseTo(12.95, 1);
  expect(Math.round(j.figures.now.yield)).toBe(102);
  expect(j.figures.before.boxes).toBeCloseTo(242, 1);
  expect(j.harvest.map((r) => r.year)).toEqual(Array.from({ length: j.harvest.length }, (_, i) => 1980 + i));
});
test('the title holds: harvest down 95% since the 2003–04 season', () => {
  expect(j.figures.before.year + 1).toBe(2004);
  expect(JUICE_TITLE).toContain(`down ${Math.round(-j.figures.boxes)}% since 2004`);
});
test('compares each price with its 2019 average', () => {
  const year = j.can.points.filter(([m]) => m.startsWith('2019')).map((p) => p[1]);
  expect(year).toHaveLength(12);
  expect(year.reduce((a, b) => a + b, 0)).toBeCloseTo(0, 6);
  expect(j.can.latest.change).toBeCloseTo(100.2, 1);
});
test('the uses of the former groves add up to the acres lost', () => {
  const total = FORMER_GROVES.uses.reduce((sum, u) => sum + u.acres, 0);
  expect(Math.abs(total - FORMER_GROVES.lostAcres)).toBeLessThanOrEqual(200);
});
test('the download holds every series', () => {
  const lines = juiceCsv(j).trim().split('\n');
  expect(lines).toHaveLength(1 + j.harvest.length * 7 + j.supply.length * 3 + j.retail.length * 4 + stored.can.length + stored.oranges.length + stored.market.length + FORMER_GROVES.uses.length);
  expect(lines[0].split(',')).toHaveLength(4);
});
