// Which price a commodity page leads with, and what that price means.
//
// The rule, in order, over the wholesale and shipping point products of a commodity:
//  1. Only standard products: not organic, not repacked, no quality defect, no trader's note in the product name.
//  2. Only products quoted within the publisher's normal interval, those in the newest reports first, and with both ends
//     of the range, so a headline is never an old price or half a quote.
//  3. The most quoted variety over the past year, then its most quoted package, then its most quoted size.
//  4. Within those, the market and origin with a price 4 weeks and a year earlier, then the most reports.
// Each step falls back to the wider pool when nothing is left. HEADLINES holds the reviewed exceptions, where the most
// quoted product is not the one people mean by the name.
import { DAY, addDays, dateLabel, monthLabel, nearest, priced, quote, quoteShort, unitLabel } from './model.mjs';

// How long a source normally takes between prices, in days, counted from the date the price is for. Daily USDA reports
// pause for weekends and holidays; the weekly ad surveys close on a Thursday or Friday and appear within days; BLS and
// ERS date a month by its last day and publish about two weeks into the next one, so a price is up to 48 days old
// just before its successor appears, and one month can be missing without the series having ended.
export const sourceInterval = (sourceId) => (/^(bls|ers)-/.test(sourceId) ? 80 : WEEKLY.has(sourceId) ? 21 : 14);
const WEEKLY = new Set(['usda-3324', 'usda-2757', 'usda-3228', 'usda-2868', 'usda-2756', 'usda-2867', 'usda-3647']);
// A price can be called today's only when it is a daily quote no older than a long weekend.
export const isToday = (sourceId, date, asOf) => sourceInterval(sourceId) === 14 && age(date, asOf) <= 4;
const age = (date, asOf) => Math.round((Date.parse(asOf) - Date.parse(date)) / DAY);
// Current: within the interval. Paused: older, usually out of season. Discontinued: no price for more than a year.
export const DISCONTINUED_DAYS = 365;
export const priceStatus = (sourceId, date, asOf) => { const days = age(date, asOf); return days <= sourceInterval(sourceId) ? 'current' : days <= DISCONTINUED_DAYS ? 'paused' : 'discontinued'; };

const set = (v) => Boolean(v) && v !== 'N/A' && v !== 'None';
// "none - occas higher" and "few lower" are remarks about the day's quotes; a product carrying one is not the standard one.
export const isStandard = (s) => {
  const d = s.dimensions;
  return !['Y', 'Yes'].includes(d.organic) && !set(d.repack) && !set(d.qualifier) && !set(d.condition) && !(set(d.quality) && !/fine|good/i.test(d.quality)) && !/^(fair|ordinary|poor)/i.test(d.appearance ?? '') && !/^(ordinary|fair|poor)/i.test(d.cond ?? '');
};
// A product's kind: the food, its variety and colour, without size, grade or package.
export const kindOf = (s) => [s.commodity, s.dimensions.var ?? s.dimensions.variety, s.dimensions.properties].filter(set).join(' ');
const sizeOf = (s) => (set(s.dimensions.item_size) ? s.dimensions.item_size : '');

const recentCount = (s, lastDate) => s.observations.filter((r) => priced(r) && r.date > addDays(lastDate, -365) && r.date <= lastDate).length;
const narrow = (list, test) => { const kept = list.filter(test); return kept.length ? kept : list; };
// Keeps the group of series with the most reports over the past year, by the given key.
function mostQuoted(list, key, lastDate) {
  const totals = new Map();
  for (const s of list) totals.set(key(s), (totals.get(key(s)) ?? 0) + recentCount(s, lastDate));
  const top = [...totals].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))[0][0];
  return list.filter((s) => key(s) === top);
}
export function pickHeadline(groups, lastDate, override) {
  let pool = groups.filter((s) => s.observations.some(priced));
  if (!pool.length) return groups[0];
  if (override) { const named = pool.filter(override); if (named.length) pool = named; }
  pool = narrow(pool, (s) => priceStatus(s.source_id, s.observations.findLast(priced).date, lastDate) === 'current');
  // Out of season nothing is current: then only the products quoted last, within a month of the final quote.
  const newest = pool.map((s) => s.observations.findLast(priced).date).sort().at(-1);
  pool = pool.filter((s) => s.observations.findLast(priced).date >= addDays(newest, -30));
  pool = narrow(pool, (s) => age(s.observations.findLast(priced).date, lastDate) <= Math.max(4, sourceInterval(s.source_id) - 10));
  pool = narrow(pool, isStandard);
  pool = narrow(pool, (s) => { const r = s.observations.findLast(priced); return r.advertised_average !== null || (r.low !== null && r.high !== null); });
  pool = narrow(pool, (s) => !s.sold || s.sold === 'PER LB');
  pool = mostQuoted(pool, kindOf, lastDate);
  pool = mostQuoted(pool, (s) => s.package, lastDate);
  pool = mostQuoted(pool, sizeOf, lastDate);
  const last = (s) => s.observations.findLast(priced).date;
  const comparable = (s) => (nearest(s.observations, addDays(last(s), -28), 4) ? 1 : 0) + (nearest(s.observations, addDays(last(s), -364), 7) ? 1 : 0);
  return pool.map((s) => ({ s, c: comparable(s), n: recentCount(s, lastDate), l: last(s) })).sort((a, b) => b.c - a.c || b.n - a.n || b.l.localeCompare(a.l) || a.s.id.localeCompare(b.s.id))[0].s;
}

// Reviewed exceptions, one line of reason each. `series` narrows the products the rule chooses from; `store` names the
// BLS item shown as the store price when the food has several or files it under another name.
const national = (s) => /^national$/i.test(s.market);
export const HEADLINES = {
  // National ad averages: beef, pork and chicken have no wholesale report in the dataset.
  beef: { series: (s) => national(s) && /^Ground Beef 80-89%, Ground, 1-2 Lbs$/.test(s.product), store: '703112' },
  pork: { series: (s) => national(s) && /^Sliced Bacon, Processed, 1-2 Lbs$/.test(s.product), store: '704111' },
  chicken: { series: (s) => national(s) && /^Breast, Boneless\/Skinless/.test(s.product), store: '706111' },
  // A whole bird as sold at wholesale, not the trimmings and mechanically separated meat the same report prices.
  turkey: { series: (s) => s.source_id === 'usda-3647' && s.dimensions.item === 'Whole Young' && s.dimensions.class === 'Hen' && s.dimensions.condition === 'Frozen' && s.dimensions.trade_status === 'Domestic' && s.dimensions.offer === 'No' },
  // The large white dozen, the size in the BLS price; the national index also quotes loose eggs by the case.
  eggs: { series: (s) => s.market === 'New York' && /^Large, White/.test(s.product), store: '708111' },
  // Yellow jumbo onions and iceberg lettuce are the supermarket standard.
  onions: { series: (s) => /yellow/i.test(s.product) && /^jumbo$/i.test(s.dimensions.item_size) && s.package === '50 lb sacks' },
  lettuce: { series: (s) => s.commodity === 'Lettuce, Iceberg', store: '712211' },
  // Mature greens are the round field tomato of the BLS price; the 25 lb carton allows a price per pound.
  tomatoes: { series: (s) => s.dimensions.variety === 'MATURE GREENS' && s.package === '25 lb cartons loose' },
  'peppers-bell-type': { series: (s) => s.dimensions.properties === 'Green' && s.package === '1 1/9 bushel cartons' },
  // The 40 lb container has a price per pound; a bushel of peppers has no fixed weight.
  'peppers-jalapeno': { series: (s) => s.package === '40 lb containers' && s.dimensions.properties === 'Green' },
  'sweet-potatoes': { series: (s) => /orange/i.test(s.product) && s.dimensions.grade === 'U.S. One' },
  'corn-sweet': { series: (s) => s.dimensions.item_size === '4 dozen' },
  watermelons: { series: (s) => s.package === '24 inch bins' && s.sold === 'PER MELON' && /seedless/i.test(s.product) },
  milk: { store: '709112' },
  bread: { store: '702111' },
  'ground-beef': { store: '703112' },
  steak: { store: '703613' },
  ham: { store: '704312' },
  'all-pork-chops': { store: 'FD3101' },
  'all-soft-drinks': { store: 'FN1101' },
  sugar: { store: '715211' },
};

// The price per pound, per bunch or each behind a package price, only where the package states it: a net weight ("25 lb
// cartons"), a count of weighed packs ("cartons 12 1-lb film bags") or a count of pieces ("24s", "4 dozen"). A bushel, a
// weight range, a half carton or a tray size ("56 size") does not say how much is inside, so it gets none.
const KG = 2.20462;
const SMALLER = { lb: ['lb', 1], oz: ['lb', 1 / 16], kg: ['lb', KG], pint: ['pint', 1], quart: ['quart', 1], gallon: ['gallon', 1] };
export function perUnit(s) {
  if (s.sold || !s.package) return null;
  const pkg = s.package.toLowerCase();
  const packs = /^(?:cartons|flats|crates|containers|sacks|baled|flat cartons) (\d+) (\d+(?:\.\d+)?)-(lb|oz|kg|pint|quart|gallon)\b/.exec(pkg);
  if (packs) { const [name, factor] = SMALLER[packs[3]]; return { unit: name, count: Number(packs[1]) * Number(packs[2]) * factor }; }
  const pounds = /^\d+(?:\.\d+)? kg\/(\d+(?:\.\d+)?) lb\b/.exec(pkg) ?? /^\d+(?:\.\d+)? kg \((\d+(?:\.\d+)?) lb\)/.exec(pkg) ?? /^(\d+(?:\.\d+)?) (?:lb|pound)\b/.exec(pkg);
  if (pounds) return Number(pounds[1]) === 1 ? null : { unit: 'lb', count: Number(pounds[1]) };
  const kilos = /^(\d+(?:\.\d+)?) kg\b/.exec(pkg);
  if (kilos) return { unit: 'lb', count: Number(kilos[1]) * KG };
  if (!/^(cartons|crates|flats|flat cartons|containers|\d+\/\d+ bushel cartons)/.test(pkg) || /^(1\/2|2\/3) cartons|\d (lb|oz|kg)\b|film bags/.test(pkg)) return null;
  const size = s.dimensions?.item_size ?? '';
  const count = /^(?:bunched |film bags )?(\d+)s\b(?!-)/.exec(size)?.[1] ?? (/^(\d+) dozen$/.exec(size) ? Number(/^(\d+)/.exec(size)[1]) * 12 : null);
  if (!count) return null;
  return { unit: /bunched/.test(`${pkg} ${size}`) ? 'bunch' : 'each', count: Number(count) };
}
export const perUnitQuote = (row, per) => {
  if (!per || !priced(row)) return null;
  const part = (v) => (v === null || v === undefined ? null : v / per.count);
  return { low: part(row.low), high: part(row.high), advertised_average: part(row.advertised_average) };
};
export const perUnitLabel = (per) => (per.unit === 'each' ? 'each' : `per ${per.unit}`);

// The BLS store price that goes with a food: the item named above, or the one with the most months; only one BLS still
// publishes. Null when the food has none.
export function pickStore(groups, asOf, code) {
  const pool = groups.filter((s) => s.source_id === 'bls-ap' && (!code || s.dimensions?.item_code === code) && s.observations.some(priced) && priceStatus(s.source_id, s.observations.findLast(priced).date, asOf) === 'current');
  return pool.sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))[0] ?? null;
}

// One headline price, as every page, title and description states it. `kind` is trade (wholesale and shipping point),
// ad (supermarket weekly ads) or store (BLS average store price).
export function headlineOf(series, asOf) {
  const latest = series.observations.findLast(priced);
  if (!latest) return null;
  const per = perUnit(series), each = perUnitQuote(latest, per);
  return {
    kind: series.stage === 'Store price' ? 'store' : series.retail ? 'ad' : 'trade',
    seriesId: series.id, source_id: series.source_id, product: series.product, market: series.market, stage: series.stage,
    package: series.package, sold: series.sold ?? null, date: latest.date,
    price: { low: latest.low, high: latest.high, advertised_average: latest.advertised_average },
    unit: unitLabel(series.package, series.sold),
    per: per && each ? { ...per, label: perUnitLabel(per), price: each } : null,
    status: priceStatus(series.source_id, latest.date, asOf), today: isToday(series.source_id, latest.date, asOf),
  };
}
// Whether a commodity page belongs in search results: it has a price from the past year, and at least ten reports in
// all, so the page has a history to show. The others stay online, marked noindex, and leave the sitemap.
export const MIN_REPORTS = 10;
export const isIndexable = (headlines, reports) => headlines.some((h) => h && h.status !== 'discontinued') && reports >= MIN_REPORTS;

// "One end of the range" is a detail for the table; in a sentence the quoted figure stands on its own.
const plain = (row) => quote(row).replace(/ (low|high) only$/, '');
const short = (row) => quoteShort(row).replace(/ (low|high)$/, '');
const place = (h) => h.market.replace(/ FOB SC$/, '').replace(/ \((FR|FE)\)/, '').replace(/ Terminal Market$/, '');
const lower = (v) => v.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
const isMonthly = (h) => /^(bls|ers)-/.test(h.source_id);
export const headlineDate = (h) => (isMonthly(h) ? monthLabel(h.date) : dateLabel(h.date));
// What a price is, in words: "US store price", "Boston wholesale price". The line under the title, the market menu and the
// heading of the figures all use it, so a reader can match one to the other.
export function priceName({ stage, market }) {
  if (stage === 'Store price') return 'US store price';
  if (stage === 'Retail promotion') return market === 'National' ? 'US grocery ad price' : `${market} grocery ad price`;
  return `${place({ market })} ${stage.toLowerCase()} price`;
}
// The line a page opens with, one short sentence per headline price: per pound or piece where the package says how much
// it holds, otherwise per package. The product's grade and size stand with the figures below, not here.
export function headlineSentence(h) {
  const price = h.per ? `${plain(h.per.price)} ${h.per.label}` : `${plain(h.price)} ${h.unit}`;
  const when = h.kind === 'ad' ? `in the week to ${headlineDate(h)}` : `${isMonthly(h) ? 'in' : 'on'} ${headlineDate(h)}`;
  const name = priceName(h);
  if (h.status === 'current') return `${name}: ${price} ${when}.`;
  const note = h.status === 'discontinued' ? ' No longer published.' : isMonthly(h) || h.kind === 'ad' ? '' : ' It may be out of season.';
  return `Last ${/^US /.test(name) ? name : name.replace(/^National/, 'national')}: ${price} ${when}.${note}`;
}

const titleWords = (v) => v.replace(/(^|[\s-])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(And|Of|For|In)\b/g, (w) => w.toLowerCase());
const slash = (label) => (label === 'each' ? ' Each' : label.replace(/^per (\d.*)$/, ' per $1').replace(/^per (?=[a-z])/, '/'));
// A price short enough for a title: per pound, dozen, piece and so on where there is one, otherwise per package.
const titlePrice = (h) => { const row = h.per?.price ?? h.price, label = (h.per?.label ?? h.unit).replace(/^(per [\d.-]+ (?:oz|lb)) (?:package|bag|mesh bag)$/, '$1'); return { figure: short(row), unit: label.length <= 14 ? slash(label) : '' }; };
const fits = (options, max) => options.find((t) => t && t.length <= max) ?? options.at(-1);
// Titles lead with the food and its price, since that is what people search for. The first that fits 60 characters wins.
export function headlineTitle(name, { trade, store, ad }) {
  const n = titleWords(name), live = (h) => (h?.status === 'current' ? h : null);
  const s = live(store), t = live(trade), a = live(ad), today = t?.today ? ' Today' : '';
  const [sp, tp, ap] = [s, t, a].map((h) => h && titlePrice(h));
  const where = t?.stage === 'Shipping point' ? 'at Farms' : 'Wholesale';
  // "Today" stands only beside a price of the day; the store price is a monthly average and carries its month.
  const month = s && monthLabel(s.date).split(' ')[0];
  // The price shoppers pay comes first, as on the page, and the wholesale price second.
  // Beside another price, a wholesale price whose unit does not fit would read as if it had the same unit.
  const wholesale = !tp?.unit ? [] : [t.today && ` ${where} Today`, ` ${where}`].filter(Boolean).flatMap((w) => [`${tp.figure}${tp.unit}${w}`, (sp ?? ap)?.unit === tp.unit && `${tp.figure}${w}`]).filter(Boolean);
  if (s && t) return fits([
    ...wholesale.map((w) => `${n} Prices: ${sp.figure}${sp.unit} in Stores (${month}), ${w}`),
    ...wholesale.map((w) => `${n} Prices: ${sp.figure}${sp.unit} in Stores, ${w}`),
    `${n} Prices: ${sp.figure}${sp.unit} in US Stores, ${headlineDate(s)}`, `${n} Prices`], 60);
  if (s && a) return fits([`${n} Prices: ${sp.figure}${sp.unit} in Stores, ${ap.figure}${ap.unit} in Ads`, `${n} Prices: ${sp.figure}${sp.unit} in Stores`, `${n} Prices`], 60);
  if (a && t) return fits([...wholesale.map((w) => `${n} Prices: ${ap.figure}${ap.unit} in Grocery Ads, ${w}`), ...wholesale.map((w) => `${n} Prices: ${ap.figure}${ap.unit} in Ads, ${w}`), `${n} Prices: ${ap.figure}${ap.unit} in Grocery Ads`, `${n} Prices`], 60);
  if (s) return fits([`${n} Prices: ${sp.figure}${sp.unit} in US Stores, ${headlineDate(s)}`, `${n} Prices: ${sp.figure}${sp.unit}, ${headlineDate(s)}`, `${n} Prices`], 60);
  if (t) return fits([`${n} Prices${today}: ${tp.figure}${tp.unit} ${where}, ${headlineDate(t)}`, `${n} Prices${today}: ${tp.figure}${tp.unit} ${where}`, `${n} Prices${today}: ${tp.figure} ${where}`, `${n} Prices${today}`], 60);
  if (a) return fits([`${n} Prices: ${ap.figure}${ap.unit} in US Grocery Ads, ${headlineDate(a)}`, `${n} Prices: ${ap.figure}${ap.unit} in Grocery Ads`, `${n} Prices`], 60);
  const old = trade ?? store ?? ad;
  return old ? fits([`${n} Prices: Last Quoted ${headlineDate(old)}`, `${n} Prices`], 60) : fits([`${n} Prices: No Price Quoted`, `${n} Prices`], 60);
}
// Descriptions state each price with its place and date, in 155 characters.
export function headlineDescription(name, { trade, store, ad }) {
  const parts = [store, ad, trade].filter(Boolean).sort((a, b) => Number(b.status === 'current') - Number(a.status === 'current'));
  if (!parts.length) return `${name} prices: USDA has listed this item without a price. Report dates and markets.`;
  // The product a price is for, unless it only repeats the food's name.
  const named = (h) => (h.product.toLowerCase().includes(name.toLowerCase()) && h.product.length <= name.length + 2 ? '' : ` for ${isMonthly(h) ? lower(h.product) : h.product}`);
  const text = (h, full, product) => {
    const price = `${plain(h.price)} ${h.unit}`, each = h.per ? ` (${plain(h.per.price)} ${h.per.label})` : '';
    const where = h.kind === 'store' ? 'in US stores' : h.kind === 'ad' ? 'in US grocery ads' : `${h.stage === 'Shipping point' ? 'at shipping point' : 'wholesale'}${h.market === 'National' ? '' : h.market === 'US' ? ', median of US cities' : `, ${place(h)}`}`;
    return `${h.status === 'current' ? '' : 'last price '}${full ? price + each : h.per ? `${plain(h.per.price)} ${h.per.label}` : price}${product ? named(h) : ''} ${where}, ${headlineDate(h)}`;
  };
  const tail = [' Price history chart and free CSV.', ' Chart and free CSV.', ''];
  const live = parts.filter((h) => h.status === 'current'), shown = live.length ? live : parts.slice(0, 1);
  const bodies = [shown.map((h) => text(h, true, true)), shown.map((h) => text(h, false, true)), shown.length > 1 ? null : shown.map((h) => text(h, true)), shown.map((h) => text(h, false)), [text(shown[0], false)]].filter(Boolean).map((list) => `${name} prices: ${list.join('; ')}.`);
  return fits(bodies.flatMap((b) => tail.map((t) => b + t)), 155);
}
