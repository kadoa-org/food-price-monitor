import { expect, test } from 'bun:test';
import { cityRows, median, nationalAd, nationalSeries } from '../src/national.mjs';
import { headlineOf, headlineSentence, headlineTitle, perUnit } from '../src/headline.mjs';

const row = (date, low, high = low) => ({ date, low, high, advertised_average: null });
const city = (market, observations, over = {}) => ({ id: `${market}-${over.origin ?? ''}`, source_id: 'usda-2290', stage: 'Wholesale', market: `${market} Terminal Market`, product: 'Hass, 48s', package: 'cartons 2 layer', dimensions: { item_size: '48s' }, origin: '', retail: false, count: observations.length, observations, ...over });
const day = '2026-12-23', yearAgo = '2025-12-24';
const three = [city('Boston', [row(yearAgo, 30), row(day, 42, 44)]), city('Chicago', [row(yearAgo, 20), row(day, 38, 40)]), city('Atlanta', [row(yearAgo, 25), row('2026-12-21', 40, 42)])];

test('the national price is the middle city, each city counted once', () => {
  const twice = [...three, city('Boston', [row(day, 100)], { origin: 'Peru' }), city('Boston', [row(day, 90)], { origin: 'Chile' })];
  // Boston's own middle is 90, so the cities stand at 90, 39 and 41.
  expect(nationalSeries(twice, three[0], 'us').latest).toMatchObject({ date: day, advertised_average: 41, cities: 3 });
  expect(median([1, 2, 3, 10])).toBe(2.5);
});
test('fewer than three cities, or quotes older than a week, give no national price', () => {
  expect(nationalSeries(three.slice(0, 2), three[0], 'us')).toBeNull();
  const stale = [three[0], three[1], city('Atlanta', [row('2026-12-10', 40)])];
  expect(nationalSeries(stale, three[0], 'us')).toBeNull();
});
test('only the same product in the same package counts, unless a rule names the wording', () => {
  const other = [three[0], three[1], city('Atlanta', [row(day, 5)], { product: 'Hass, 60s' })];
  expect(nationalSeries(other, three[0], 'us')).toBeNull();
  expect(nationalSeries(other, three[0], 'us', { product: /^Hass/, label: 'Hass' })).toMatchObject({ product: 'Hass', latest: { cities: 3 } });
});
test('the city table holds the prices the median comes from, dearest first', () => {
  const rows = cityRows(three, three[0], day);
  expect(rows.map((r) => [r.city, r.price])).toEqual([['Boston', 43], ['Atlanta', 41], ['Chicago', 39]]);
  expect(rows[0].yearChange).toBeCloseTo((43 / 30 - 1) * 100, 6);
});
test('an ad price is national only when stores usually advertise it widely', () => {
  const ad = (stores) => ({ retail: true, market: 'National', product: 'Hass', package: 'each', observations: stores.map((n, i) => ({ date: `2026-12-${10 + i}`, low: null, high: null, advertised_average: 1.2, evidence: { store_count: n } })) });
  const rule = { product: 'Hass', package: 'each' };
  expect(nationalAd([ad([900, 800, 900, 100])], rule)).not.toBeNull();
  expect(nationalAd([ad([90, 80, 900])], rule)).toBeNull();
  expect(nationalAd([ad([900])], undefined)).toBeFalsy();
});
test('a median reads as a US price, per piece where the package says how many', () => {
  const us = nationalSeries(three, three[0], 'us'), h = headlineOf(us, '2026-12-24');
  expect(perUnit(us)).toEqual({ unit: 'each', count: 48 });
  expect(headlineSentence(h)).toBe('US wholesale price: $0.85 each on 23 Dec 2026.');
  const ad = { ...h, kind: 'ad', stage: 'Retail promotion', market: 'National', source_id: 'usda-3324', price: { low: null, high: null, advertised_average: 1.21 }, unit: 'each', per: null, today: false };
  const title = headlineTitle('Avocado', { trade: h, ad, store: null });
  expect(title.indexOf('$1.21')).toBeLessThan(title.indexOf('$0.85')); expect(title.length).toBeLessThanOrEqual(60);
});
