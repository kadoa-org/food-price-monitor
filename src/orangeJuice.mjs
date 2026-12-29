// Orange juice: Florida's orange harvest, where US juice comes from, and what it costs in stores and on the commodity
// market. orangeJuice.json is built by scripts/orangeJuice.mjs from USDA, Florida Department of Citrus, BLS and IMF data.
import formerGroves from './formerGroves.json' with { type: 'json' };

export const JUICE_SLUG = 'us-orange-production';
export const JUICE_TITLE = "Florida's orange harvest is down 95% since 2004";
export const JUICE_COLOURS = { juice: '#D55E00', other: '#0072B2', grey: '#6f777b' };
const BASE_YEAR = '2019';
// What the land that was a citrus grove on 2004 maps is used for on the latest ones, with each use's share of the lost acres.
// Method: 2004 citrus polygons of the three water districts, merged where they overlap, laid over the 2020-23 state land
// use map on a 30 m grid.
export const FORMER_GROVES = { ...formerGroves, uses: formerGroves.uses.map((u) => ({ ...u, share: (u.acres / formerGroves.lostAcres) * 100 })) };

// A season runs from fall to summer and is written 2025–26. Charts place it at the year it ends.
export const season = (year) => `${year}–${String((year + 1) % 100).padStart(2, '0')}`;
const change = (to, from) => (to / from - 1) * 100;
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

// Each month's price against the average of 2019, the last full year before prices moved.
function sinceBase(points) {
  const base = mean(points.filter(([m]) => m.startsWith(BASE_YEAR)).map((p) => p[1]));
  return { base, points: points.map(([m, v]) => [m, change(v, base)]), latest: { month: points.at(-1)[0], value: points.at(-1)[1], change: change(points.at(-1)[1], base) } };
}

export function buildJuice(d) {
  const harvest = d.harvest.map((r) => ({ ...r, yield: (r.boxes * 1000) / r.acres, share: (r.tons / r.us) * 100 }));
  const supply = d.supply.map((r) => ({ ...r, share: (r.imports / (r.imports + r.made)) * 100 }));
  const [first] = d.retail;
  const retail = d.retail.map((r) => ({ ...r, atGroceries: first.all * (r.groceries / first.groceries) }));
  const now = harvest.at(-1), before = harvest.find((r) => r.year === 2003), last = retail.at(-1);
  const market = sinceBase(d.market), can = sinceBase(d.can), oranges = sinceBase(d.oranges);
  const peak = d.market.reduce((a, b) => (b[1] > a[1] ? b : a));
  return {
    harvest, supply, retail, market, can, oranges, prices: { can: d.can, oranges: d.oranges, market: d.market }, baseYear: BASE_YEAR,
    figures: {
      now, before, boxes: change(now.boxes, before.boxes), acres: change(now.acres, before.acres), yield: change(now.yield, before.yield),
      priceRise: change(last.all, first.all), groceryRise: change(last.groceries, first.groceries),
      // The first season from which imports stayed above US production.
      crossed: supply[supply.findLastIndex((r) => r.imports <= r.made) + 1].year,
      peak: { month: peak[0], value: peak[1], fall: change(d.market.at(-1)[1], peak[1]) },
      canSincePeak: change(d.can.at(-1)[1], d.can.find(([m]) => m === peak[0])[1]),
    },
  };
}

export function juiceCsv(j) {
  const rows = [
    ...j.harvest.flatMap((r) => [['Florida orange harvest', season(r.year), r.boxes, 'million 90-pound boxes'], ['Florida bearing orange acres', season(r.year), r.acres, 'thousand acres'], ['Florida yield', season(r.year), r.yield.toFixed(1), 'boxes per acre'], ['Florida orange harvest by weight', season(r.year), r.tons, 'thousand tons'], ['California orange harvest by weight', season(r.year), r.california, 'thousand tons'], ['US orange harvest by weight', season(r.year), r.us, 'thousand tons'], ['Florida share of US oranges', season(r.year), r.share.toFixed(1), 'percent by weight']]),
    ...j.supply.flatMap((r) => [['US orange juice production', season(r.year), r.made, 'million gallons'], ['US orange juice imports', season(r.year), r.imports, 'million gallons'], ['US orange juice supply per person', season(r.year), r.perPerson, 'gallons']]),
    ...j.retail.flatMap((r) => [['Retail price, all orange juice', season(r.year), r.all, 'dollars per gallon'], ['Retail price, not from concentrate', season(r.year), r.fresh, 'dollars per gallon'], ['Retail price, from concentrate', season(r.year), r.recon, 'dollars per gallon'], ['Retail price, frozen concentrate', season(r.year), r.frozen, 'dollars per gallon']]),
    ...j.prices.can.map(([m, v]) => ['Store price, frozen orange juice concentrate', m, v, 'dollars per 16 ounces']),
    ...j.prices.oranges.map(([m, v]) => ['Store price, navel oranges', m, v, 'dollars per pound']),
    ...j.prices.market.map(([m, v]) => ['Commodity market price, orange juice', m, v, 'dollars per pound']),
    ...FORMER_GROVES.uses.map((u) => [`Former citrus groves, ${u.name.toLowerCase()}`, FORMER_GROVES.mapYears, u.acres, 'acres']),
  ];
  return `measure,period,value,unit\n${rows.map(([name, ...rest]) => [`"${name}"`, ...rest].join(',')).join('\n')}\n`;
}
