// One national price per food. Readers took a single city's wholesale price for the country's, so a page opens on the
// BLS store price where the food has one, then on a widely advertised grocery ad price, then on the median wholesale
// price across cities, and only then on one named city.
import { isStandard, kindOf, perUnit, priceStatus } from './headline.mjs';
import { addDays, midpoint, pctChange, priced, summarize } from './model.mjs';

// The advertised item that matches each food's wholesale product, chosen by hand: the most advertised one is often
// another variety, an organic one or a prepared one. A food without a fair match is left out.
export const AD_ITEMS = {
  apples: ['Red Delicious', 'per lb'], avocados: ['Hass', 'each'], bananas: ['Bananas', 'per lb'],
  blackberries: ['Blackberries', '5.6-6 oz package'], blueberries: ['Blueberries', '1 pint (11-12 oz cntr w/ lid)'],
  broccoli: ['Crown Cut', 'per lb'], 'brussels-sprouts': ['Brussels Sprouts', 'per lb'], cabbage: ['Round Green type', 'per lb'],
  cantaloupes: ['Cantaloupes', 'each'], carrots: ['Carrots', '2 lb bag'], cauliflower: ['Cauliflower', 'each'], celery: ['Celery', 'each'],
  cherries: ['Red Varieties', 'per lb'], cilantro: ['Cilantro', 'per bunch'], clementines: ['Clementines', '3 lb bag'],
  cranberries: ['Cranberries', '12 oz bag'], cucumbers: ['Cucumbers', 'each'], dekopon: ['Dekopon (Shiranui)', 'per lb'],
  eggplant: ['Eggplant', 'per lb'], eggs: ['Large White, Shell Egg, 12', 'carton of 12'], grapefruit: ['Red', 'each'],
  grapes: ['White Seedless type', 'per lb'], lemons: ['Lemons', 'each'], limes: ['Limes', '2 pound bags'], mangoes: ['Round Varieties', 'each'],
  mushrooms: ['White', '8 oz package'], onions: ['Yellow', '3 lb bag'], 'onions-green': ['Onions, Green', 'per bunch'],
  oranges: ['Navel', 'each'], papaya: ['Maradol/Tainung Types', 'per lb'], pears: ["D'anjou", 'per lb'],
  pineapples: ['Pineapples', 'each'], plantains: ['Plantains', 'per lb'], pomegranates: ['Pomegranates', 'each'],
  potatoes: ['Russet', '5 lb bag'], raspberries: ['Raspberries', '6 oz package'], strawberries: ['Strawberries', '1 lb package'],
  'sweet-potatoes': ['Sweet Potatoes', 'per lb'], turkey: ['Whole Turkey < 16 Lbs, Whole', 'lb'],
};
// Foods whose cities word the same product differently: New York and Los Angeles list the same yellow jumbo onions
// without a grade.
export const SAME_PRODUCT = { onions: { product: /^Yellow, (SPANISH )?HYBRID, jumbo(, U\.S\. One)?$/, label: 'Yellow, jumbo' } };

export const NATIONAL_SOURCE = 'usda-terminal';
export const NATIONAL_MARKET = 'US';
// Below three cities the middle price is one city's, or halfway between two.
export const MIN_CITIES = 3;
// Not every market reports every day, so a city's last quote counts for a week.
const CARRY_DAYS = 7;
export const MIN_AD_STORES = 500;
const AD_WEEKS = 8;

export function median(values) {
  const v = [...values].sort((a, b) => a - b), m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}
const cents = (v) => Math.round(v * 100) / 100;
export const cityName = (market) => market.replace(/ Terminal Market$/, '');

// The city markets that quote the benchmark's product in the same package: the same label, or the wording a rule allows.
export function cityGroups(groups, benchmark, rule) {
  const matches = (s) => (rule ? rule.product.test(s.product) : s.product === benchmark.product);
  const same = groups.filter((s) => s.stage === 'Wholesale' && / Terminal Market$/.test(s.market) && matches(s) && s.package === benchmark.package && (s.sold ?? null) === (benchmark.sold ?? null) && s.observations.some(priced));
  return [...Map.groupBy(same, (s) => s.market)].map(([market, series]) => ({ market, series }));
}
const quoteOn = (series, date) => {
  const row = series.observations.findLast((r) => r.date <= date && priced(r));
  return row && row.date > addDays(date, -CARRY_DAYS) ? row : null;
};
// A city's price on a day: the middle of its quoted range, and the median of those where it lists several origins.
export function cityPrice({ series }, date) {
  const rows = series.map((s) => quoteOn(s, date)).filter(Boolean);
  return rows.length ? { price: cents(median(rows.map(midpoint))), date: rows.map((r) => r.date).sort().at(-1) } : null;
}

// The median of the cities' prices for every day at least MIN_CITIES of them have one, as a series like any other.
export function nationalSeries(groups, benchmark, id, rule) {
  const cities = cityGroups(groups, benchmark, rule);
  if (cities.length < MIN_CITIES) return null;
  const dates = [...new Set(cities.flatMap((c) => c.series.flatMap((s) => s.observations.filter(priced).map((r) => r.date))))].sort();
  const observations = dates.flatMap((date) => {
    const prices = cities.map((c) => cityPrice(c, date)).filter(Boolean);
    return prices.length < MIN_CITIES ? [] : [{ date, period_start: date, period_end: date, low: null, high: null, mostly_low: null, mostly_high: null, advertised_average: cents(median(prices.map((p) => p.price))), comment: null, cities: prices.length }];
  });
  if (!observations.length) return null;
  const latest = observations.at(-1);
  return { ...benchmark, id, product: rule?.label ?? benchmark.product, source_id: NATIONAL_SOURCE, market: NATIONAL_MARKET, origin: '', retail: false, firstDate: observations[0].date, lastDate: latest.date, count: observations.length, latest, observations };
}

// Where cities are far apart, one of them starting or stopping its reports moves the median without any price moving.
// A food where that made more than three jumps of over 15% in a year has no national price.
export function reportingJumps(observations, asOf) {
  const year = observations.filter((r) => r.date > addDays(asOf, -365));
  return year.slice(1).filter((r, i) => r.cities !== year[i].cities && Math.abs(r.advertised_average / year[i].advertised_average - 1) > 0.15).length;
}
// The product to take the national price from: the page's benchmark where enough cities quote it, otherwise the standard
// product of the same kind with a median on most days of the past quarter. Either needs a median on ten days of the past
// month and thirty in all, and a swap keeps the price per pound or piece, so a food does not gain and lose its national price from one day to the next.
const steady = (s, asOf) => s && priceStatus(NATIONAL_SOURCE, s.lastDate, asOf) === 'current' && s.count >= 30 && s.observations.filter((r) => r.date > addDays(asOf, -30)).length >= 10 && reportingJumps(s.observations, asOf) <= 3;
// A median that cannot say how the price moved over 4 weeks or a year is no better than a city's price that can.
const keepsChanges = (s, benchmark) => { const us = summarize(s), city = summarize(benchmark); return (us.monthAgo || !city.monthAgo) && (us.yearAgo || !city.yearAgo); };
export function pickNational(slug, groups, benchmark, asOf, id) {
  if (benchmark.retail || benchmark.stage === 'Store price') return null;
  const rule = SAME_PRODUCT[slug], own = nationalSeries(groups, benchmark, id(benchmark), rule);
  if (steady(own, asOf) && keepsChanges(own, benchmark)) return { series: own, benchmark, rule };
  const live = groups.filter((s) => s.stage === 'Wholesale' && / Terminal Market$/.test(s.market) && s.lastDate > addDays(asOf, -30) && isStandard(s) && kindOf(s) === kindOf(benchmark) && (!perUnit(benchmark) || perUnit(s)?.unit === perUnit(benchmark).unit));
  const products = [...Map.groupBy(live, (s) => JSON.stringify([s.product, s.package, s.sold ?? null])).values()].map((list) => ({ first: list[0], cities: new Set(list.map((s) => s.market)).size })).filter((p) => p.cities >= MIN_CITIES).sort((a, b) => b.cities - a.cities || b.first.count - a.first.count).slice(0, 6);
  const quarter = (s) => s.observations.filter((r) => r.date > addDays(asOf, -90)).length;
  const best = products.map(({ first }) => ({ series: nationalSeries(groups, first, id(first)), benchmark: first })).filter((x) => steady(x.series, asOf) && keepsChanges(x.series, benchmark)).sort((a, b) => quarter(b.series) - quarter(a.series) || b.series.count - a.series.count || a.series.id.localeCompare(b.series.id))[0];
  return best ?? null;
}

// Each city behind the latest median, dearest first. `seriesId` is the city's most quoted origin, to open its history.
export function cityRows(groups, benchmark, date, rule) {
  return cityGroups(groups, benchmark, rule).flatMap((c) => {
    const now = cityPrice(c, date);
    if (!now) return [];
    const before = cityPrice(c, addDays(date, -364)), average = (p) => p && { low: null, high: null, advertised_average: p.price };
    const live = c.series.filter((s) => quoteOn(s, date)).sort((a, b) => b.count - a.count);
    return [{ city: cityName(c.market), price: now.price, date: now.date, yearChange: pctChange(average(now), average(before)), seriesId: live[0].id }];
  }).sort((a, b) => b.price - a.price || a.city.localeCompare(b.city));
}

// The national ad price named for a food, if stores advertise it widely this season. The typical week of the past two
// months decides, so a page does not switch to another kind of price after one quiet week.
export function nationalAd(slug, groups, asOf) {
  const [product, pkg] = AD_ITEMS[slug] ?? [];
  const s = product && groups.find((g) => g.retail && /^national$/i.test(g.market) && g.product === product && g.package === pkg);
  const rows = s ? s.observations.filter(priced) : [];
  if (!rows.length || priceStatus(s.source_id, rows.at(-1).date, asOf) !== 'current') return null;
  return median(rows.slice(-AD_WEEKS).map((r) => r.evidence?.store_count ?? 0)) >= MIN_AD_STORES ? s : null;
}
