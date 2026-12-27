// One national price per food. Readers took a single city's wholesale price for the country's, so a page opens on the
// BLS store price where the food has one, then on a widely advertised grocery ad price, then on the median wholesale
// price across cities, and only then on one named city.
import { addDays, midpoint, pctChange, priced } from './model.mjs';

// The foods whose pages use this rule so far. `ad` names the advertised product closest to the wholesale one. `wholesale`
// names the product across cities where they word it differently: New York and Los Angeles list the same yellow jumbo
// onions without a grade.
export const NATIONAL_FOODS = {
  eggs: { ad: { product: 'Large White, Shell Egg, 12', package: 'carton of 12' } },
  tomatoes: {},
  avocados: { ad: { product: 'Hass', package: 'each' } },
  lettuce: {},
  potatoes: { ad: { product: 'Russet', package: '5 lb bag' } },
  onions: { wholesale: { product: /^Yellow, (SPANISH )?HYBRID, jumbo(, U\.S\. One)?$/, label: 'Yellow, jumbo' }, ad: { product: 'Yellow', package: '3 lb bag' } },
};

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

// The national ad price named for a food, if stores advertise it widely. The typical week of the past two months
// decides, so a page does not switch to another kind of price after one quiet week.
export function nationalAd(groups, rule) {
  const s = rule && groups.find((g) => g.retail && /^national$/i.test(g.market) && g.product === rule.product && g.package === rule.package);
  const counts = s?.observations.filter(priced).slice(-AD_WEEKS).map((r) => r.evidence?.store_count ?? 0) ?? [];
  return counts.length && median(counts) >= MIN_AD_STORES ? s : null;
}
