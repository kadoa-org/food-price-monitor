import { expect, test } from 'bun:test';
import { cityRows, median, nationalAd, nationalSeries, pickNational, reportingJumps } from '../src/national.mjs';
import { headlineOf, headlineSentence, headlineTitle, perUnit } from '../src/headline.mjs';

const row = (date, low, high = low) => ({ date, low, high, advertised_average: null });
const city = (market, observations, over = {}) => ({ id: `${market}-${over.origin ?? ''}`, source_id: 'usda-2290', stage: 'Wholesale', market: `${market} Terminal Market`, product: 'Hass, 48s', package: 'cartons 2 layer', dimensions: { item_size: '48s' }, origin: '', retail: false, count: observations.length, lastDate: observations.at(-1).date, observations, ...over });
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
  const ad = (stores) => ({ retail: true, source_id: 'usda-3324', market: 'National', product: 'Hass', package: 'each', observations: stores.map((n, i) => ({ date: `2026-12-${10 + i}`, low: null, high: null, advertised_average: 1.2, evidence: { store_count: n } })) });
  expect(nationalAd('avocados', [ad([900, 800, 900, 100])], day)).not.toBeNull();
  expect(nationalAd('avocados', [ad([90, 80, 900])], day)).toBeNull();
  expect(nationalAd('kale', [ad([900])], day)).toBeNull();
  // Out of season the last ad is weeks old, and the page falls back to another price.
  expect(nationalAd('avocados', [ad([900, 900])], '2027-02-01')).toBeNull();
});
test('the median follows the benchmark, or the product most cities quote steadily', () => {
  const days = Array.from({ length: 40 }, (_, i) => new Date(Date.UTC(2026, 10, 11 + i)).toISOString().slice(0, 10)), id = (g) => g.product;
  const quotes = (market, product, over = {}) => city(market, days.map((d) => row(d, 10)), { product, ...over });
  const cities = ['Boston', 'Chicago', 'Atlanta'], wide = cities.map((m) => quotes(m, 'medium')), narrow = quotes('Boston', 'medium, Fine Appearance');
  const organic = [...cities, 'New York'].map((m) => quotes(m, 'medium, Organic', { dimensions: { organic: 'Y' } }));
  expect(pickNational('kale', [narrow, ...organic, ...wide], narrow, day, id).series.product).toBe('medium');
  expect(pickNational('kale', [narrow, ...organic, ...wide], wide[0], day, id).benchmark).toBe(wide[0]);
  expect(pickNational('kale', [narrow, ...organic], narrow, day, id)).toBeNull();
  // Another variety is another product, however many cities quote it.
  const bosc = cities.map((m) => quotes(m, 'Bosc', { dimensions: { variety: 'BOSC' } }));
  expect(pickNational('pears', [narrow, ...bosc], narrow, day, id)).toBeNull();
  // Three days with a median do not make a national price.
  const brief = cities.map((m) => city(m, days.slice(-3).map((d) => row(d, 10)), { product: 'medium' }));
  expect(pickNational('kale', brief, brief[0], day, id)).toBeNull();
});
test('a median reads as a US price, per piece where the package says how many', () => {
  const us = nationalSeries(three, three[0], 'us'), h = headlineOf(us, '2026-12-24');
  expect(perUnit(us)).toEqual({ unit: 'each', count: 48 });
  expect(headlineSentence(h)).toBe('US wholesale price: $0.85 each on 23 Dec 2026.');
  const ad = { ...h, kind: 'ad', stage: 'Retail promotion', market: 'National', source_id: 'usda-3324', price: { low: null, high: null, advertised_average: 1.21 }, unit: 'each', per: null, today: false };
  const title = headlineTitle('Avocado', { trade: h, ad, store: null });
  expect(title.indexOf('$1.21')).toBeLessThan(title.indexOf('$0.85')); expect(title.length).toBeLessThanOrEqual(60);
});
test('a median that jumps when a city stops reporting is noticed; a real price move is not', () => {
  const at = (date, value, cities) => ({ date, advertised_average: value, cities });
  expect(reportingJumps([at('2026-12-01', 30, 4), at('2026-12-02', 40, 3), at('2026-12-03', 30, 4)], day)).toBe(2);
  expect(reportingJumps([at('2026-12-01', 30, 4), at('2026-12-02', 40, 4)], day)).toBe(0);
});
test('a title never shows a wholesale price without its unit beside another price', () => {
  const h = (over) => ({ status: 'current', price: { low: null, high: null, advertised_average: 0.98 }, per: null, source_id: 'usda-3324', date: day, ...over });
  const carton = h({ kind: 'trade', stage: 'Wholesale', market: 'US', source_id: 'usda-terminal', unit: 'per carton 2 film bag iceless', price: { low: null, high: null, advertised_average: 29.25 } });
  expect(headlineTitle('Green onion', { store: null, ad: h({ kind: 'ad', unit: 'per bunch' }), trade: carton })).toBe('Green Onion Prices: $0.98/bunch in Grocery Ads');
  expect(headlineTitle('Raspberry', { store: null, ad: h({ kind: 'ad', unit: 'per 6 oz package' }), trade: null })).toContain('$0.98 per 6 oz');
});
test('a median without a price to compare gives way to a city that has one', () => {
  const days = Array.from({ length: 35 }, (_, i) => new Date(Date.UTC(2026, 10, 18 + i)).toISOString().slice(0, 10)), rows = days.map((d) => row(d, 10));
  const cities = ['Boston', 'Chicago', 'Atlanta'].map((m) => city(m, rows)), old = city('Boston', [row(yearAgo, 9), ...rows]);
  expect(pickNational('kale', cities, cities[0], day, () => 'us')).not.toBeNull();
  expect(pickNational('kale', [old, ...cities.slice(1)], old, day, () => 'us')).toBeNull();
});
