// Bread and wheat: what the wheat in a pound of white bread is worth, how both prices moved, and what else a bakery pays
// for. breadWheat.json is built by scripts/breadWheat.mjs from USDA ERS and BLS data.
export const BREAD_SLUG = 'wheat-share-of-bread-price';
export const BREAD_TITLE = 'Wheat makes up about 3% of the price of bread';
export const BREAD_COLOURS = { wheat: '#D55E00', bread: '#0072B2', rest: '#a9cbe0' };
const BASE_YEAR = '2019';
const COSTS = [['diesel', 'Diesel'], ['trucking', 'Long-distance trucking'], ['gas', 'Natural gas'], ['pay', 'Bakery pay per hour'], ['electricity', 'Electricity']];

const change = (to, from) => (to / from - 1) * 100;
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

// Each month's price against the average of 2019, the last full year before prices moved.
function sinceBase(prices) {
  const base = mean(prices.filter(([m]) => m.startsWith(BASE_YEAR)).map((p) => p[1]));
  const [month, value] = prices.at(-1);
  return { prices, points: prices.map(([m, v]) => [m, change(v, base)]), latest: { month, value, change: change(value, base) } };
}

export function buildBread(d) {
  const loaf = d.loaf.map((r) => ({ ...r, rest: r.price - r.wheat, share: (r.wheat / r.price) * 100 }));
  const bread = sinceBase(d.bread), wheat = sinceBase(d.wheat);
  const [peakMonth, peakValue] = d.wheat.reduce((a, b) => (b[1] > a[1] ? b : a));
  const cost = (key) => ({ month: d.costs[key].month, change: change(d.costs[key].value, d.costs[key].base) });
  const year = (y) => loaf.find((r) => r.year === y);
  return {
    loaf, bread, wheat, baseYear: BASE_YEAR,
    costs: [...COSTS.map(([key, name]) => ({ key, name, ...cost(key) })), { key: 'wheat', name: 'Wheat', month: wheat.latest.month, change: wheat.latest.change }].sort((a, b) => b.change - a.change),
    inflation: cost('all'),
    figures: {
      now: loaf.at(-1), base: year(Number(BASE_YEAR)), high: year(Number(peakMonth.slice(0, 4))), first: loaf[0],
      range: [Math.min(...loaf.map((r) => r.share)), Math.max(...loaf.map((r) => r.share))],
      // Both prices since the month wheat peaked.
      peak: { month: peakMonth, wheat: change(wheat.latest.value, peakValue), bread: change(bread.latest.value, d.bread.find(([m]) => m === peakMonth)[1]) },
    },
  };
}

export function breadCsv(b) {
  const rows = [
    ...b.loaf.flatMap((r) => [['Store price of white bread', r.year, r.price, 'dollars per pound'], ['Farm value of the wheat in white bread', r.year, r.wheat, 'dollars per pound of bread'], ['Wheat share of the price of white bread', r.year, r.share.toFixed(2), 'percent']]),
    ...b.bread.prices.map(([m, v]) => ['Average store price of white bread', m, v, 'dollars per pound']),
    ...b.wheat.prices.map(([m, v]) => ['Producer price of wheat', m, v, 'index 1982=100']),
    ...[...b.costs, { name: 'All consumer prices', ...b.inflation }].map((c) => [`${c.name} against its ${b.baseYear} average`, c.month, c.change.toFixed(1), 'percent change']),
  ];
  return `measure,period,value,unit\n${rows.map(([name, ...rest]) => [`"${name}"`, ...rest].join(',')).join('\n')}\n`;
}
