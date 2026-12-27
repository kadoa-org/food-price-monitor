import { readFileSync } from 'node:fs';
import { expect, test } from 'bun:test';
import { headlineDescription, headlineOf, headlineSentence, headlineTitle, isIndexable, isToday, perUnit, pickHeadline, pickStore, priceName, priceStatus } from '../src/headline.mjs';
import { REDIRECTS, familyFor, flagSuspects, priced, singularName, unitLabel } from '../src/model.mjs';

const quoted = (date, low, high = low) => ({ date, low, high, advertised_average: null });
const average = (date, value) => ({ date, low: null, high: null, advertised_average: value });
const week = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
const series = (id, over = {}) => ({ id, source_id: 'usda-2290', stage: 'Wholesale', market: 'Boston Terminal Market', commodity: 'Lemons', product: 'Lemons', package: '7/10 bushel cartons', dimensions: {}, retail: false, observations: week.map((d) => quoted(d, 38)), ...over });
const store = series('store', { source_id: 'bls-ap', stage: 'Store price', market: 'National', package: 'per lb', product: 'Lemons', dimensions: { item: 'Lemons, per lb', item_code: '711311', area_code: '0000' }, observations: [average('2026-10-31', 2.1), average('2026-11-30', 2.14)] });

test('the headline is a current standard product, not the one with the longest history', () => {
  const old = series('old', { observations: Array.from({ length: 50 }, (_, i) => quoted(`2024-0${1 + (i % 9)}-1${i % 9}`, 20)).sort((a, b) => a.date.localeCompare(b.date)) });
  expect(pickHeadline([old, series('now')], '2026-12-18').id).toBe('now');
  expect(pickHeadline([series('organic', { dimensions: { organic: 'Y' } }), series('plain')], '2026-12-18').id).toBe('plain');
});
test('out of season, the product quoted last wins', () => {
  const summer = (id, date) => series(id, { observations: Array.from({ length: id === 'busy' ? 9 : 2 }, () => quoted(date, 5)) });
  expect(pickHeadline([summer('busy', '2025-08-01'), summer('latest', '2026-08-01')], '2026-12-18').id).toBe('latest');
});
test('"today" needs a daily report of the last days; monthly and weekly prices never get it', () => {
  expect(isToday('usda-2290', '2026-12-18', '2026-12-22')).toBe(true);
  expect(isToday('usda-2290', '2026-12-10', '2026-12-22')).toBe(false);
  expect(isToday('bls-ap', '2026-12-21', '2026-12-22')).toBe(false);
});
test('a price is paused after its publisher skips it and discontinued after a year', () => {
  expect(priceStatus('bls-ap', '2026-11-30', '2026-12-22')).toBe('current');
  expect(priceStatus('bls-ap', '2026-07-31', '2026-12-22')).toBe('paused');
  expect(priceStatus('bls-ap', '2019-09-30', '2026-12-22')).toBe('discontinued');
});
test('a price per pound, dozen or piece appears only where the package states the content', () => {
  expect(perUnit(series('a', { package: '50 lb sacks' }))).toEqual({ unit: 'lb', count: 50 });
  expect(perUnit(series('a', { package: '7/10 bushel cartons', dimensions: { item_size: '140s' } }))).toEqual({ unit: 'each', count: 140 });
  expect(perUnit(series('a', { package: 'bushel cartons' }))).toBeNull();
});
test('units read as sold', () => {
  expect(unitLabel('50 lb sacks')).toBe('per 50 lb sack');
  expect(unitLabel('24 inch bins', 'PER LB')).toBe('per lb');
});
test('text names both prices, each with its own date, within the search limits', () => {
  const trade = headlineOf(series('t', { dimensions: { item_size: '140s' } }), '2026-12-22'), shop = headlineOf(pickStore([store], '2026-12-22'), '2026-12-22');
  const title = headlineTitle('Lemon', { trade, store: shop, ad: null }), description = headlineDescription('Lemon', { trade, store: shop, ad: null });
  expect(title).toContain('$2.14'); expect(title.length).toBeLessThanOrEqual(60);
  expect(description).toContain('Nov 2026'); expect(description).toContain('18 Dec 2026'); expect(description.length).toBeLessThanOrEqual(155);
  // "Today" next to a store price would date a monthly average wrongly, so the store price carries its month.
  if (/Today/.test(title)) expect(title).toContain('(Nov)');
  expect(headlineSentence(shop)).toBe('US store price: $2.14 per lb in Nov 2026.');
});
test('an old price is never presented as current', () => {
  const old = headlineOf({ ...store, observations: [average('2019-09-30', 2.79)] }, '2026-12-22');
  expect(headlineTitle('Bologna', { trade: null, store: old, ad: null })).toBe('Bologna Prices: Last Quoted Sep 2019');
  expect(headlineSentence(old)).toBe('Last US store price: $2.79 per lb in Sep 2019. No longer published.');
  expect(isIndexable([old], 200)).toBe(false);
  expect(isIndexable([headlineOf(store, '2026-12-22')], 9)).toBe(false);
  expect(isIndexable([headlineOf(store, '2026-12-22')], 10)).toBe(true);
});
test('a misprint is flagged and kept; a lasting price change is not flagged', () => {
  const days = Array.from({ length: 12 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
  const typo = flagSuspects(days.map((d, i) => quoted(d, i === 5 ? 232 : 23, i === 5 ? 232 : 24)));
  expect(typo).toHaveLength(12);
  expect(typo.filter((r) => r.suspect).map((r) => r.low)).toEqual([232]);
  expect(priced(typo[5])).toBe(false);
  expect(flagSuspects(days.map((d, i) => quoted(d, i < 6 ? 20 : 45))).some((r) => r.suspect)).toBe(false);
});
test('merged pages share a family and redirect', () => {
  expect(familyFor('Peppers').slug).toBe('peppers-bell-type');
  expect(familyFor('Chops').slug).toBe(familyFor('All Pork Chops').slug);
  const { redirects, rewrites } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  for (const [from, to] of Object.entries(REDIRECTS)) expect(redirects).toContainEqual({ source: `/food-prices/commodity/${from}`, destination: `/food-prices/commodity/${to}`, permanent: true });
  // A catch-all to index.html would answer unknown addresses with the homepage and status 200.
  expect(rewrites).toBeUndefined();
});
test('names before "prices" are singular where English wants it', () => {
  expect(['Lemons', 'Tomatoes', 'Cherries', 'Asparagus', 'Collard greens'].map(singularName)).toEqual(['Lemon', 'Tomato', 'Cherry', 'Asparagus', 'Collard greens']);
});
test('a price is named by its market and stage, the same way everywhere', () => {
  expect(priceName({ stage: 'Wholesale', market: 'Boston Terminal Market' })).toBe('Boston wholesale price');
  expect(priceName({ stage: 'Shipping point', market: 'Idaho Falls FOB SC' })).toBe('Idaho Falls shipping point price');
  expect(priceName({ stage: 'Store price', market: 'U.S. city average' })).toBe('US store price');
  expect(priceName({ stage: 'Retail promotion', market: 'National' })).toBe('US grocery ad price');
});
