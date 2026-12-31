// Soda: what a 12-pack of cans costs in US stores against grocery inflation, and against the same amount from a 2-liter
// bottle. sodaPrices.json is built by scripts/sodaPrices.mjs from BLS data.
export const SODA_SLUG = 'us-soda-prices';
export const SODA_TITLE = 'Why soda got more expensive';
export const SODA_COLOURS = { cans: '#0072B2', bottle: '#D55E00', groceries: '#505a5f', aluminum: '#0072B2', metalCans: '#D55E00', sweeteners: '#009E73', bottles: '#505a5f', pepsico: '#0072B2', cocaCola: '#D55E00' };
const BASE_YEAR = '2019', PACK = 12, BOTTLE_OUNCES = 67.6;
// Price change on the year before in North America, percent, from the annual results for 2020 to 2025: PepsiCo's
// effective net pricing for its drinks there and Coca-Cola's price/mix. Both cover all drinks, not just soda.
const COMPANY_PRICES = [[2020, 3, 2], [2021, 5, 7], [2022, 10, 12], [2023, 12, 8], [2024, 4, 10], [2025, 5, 5]].map(([year, pepsico, cocaCola]) => ({ year, pepsico, cocaCola }));
// The added tariff on aluminum from most countries: the month each rate began. Presidential proclamations 9704, 10895 and 10947.
const TARIFFS = [['2018-01', 0], ['2018-03', 10], ['2025-03', 25], ['2025-06', 50]], TARIFF_TO = '2026-12';
const COSTS = ['aluminum', 'metalCans', 'sweeteners', 'bottles'];

const change = (to, from) => (to / from - 1) * 100;
const mean = (points) => points.reduce((a, p) => a + p[1], 0) / points.length;
const year = (points, y) => mean(points.filter(([m]) => m.startsWith(String(y))));
// Soda is cheapest around the holidays, so recent prices are averaged over the last twelve months BLS published.
const lastYear = (points) => mean(points.slice(-12));

// The rate at the end of every month, so the table and the download need no dates explained.
function tariffMonths() {
  const out = [];
  for (let y = 2018, m = 1; ; m === 12 ? (y++, m = 1) : m++) {
    const month = `${y}-${String(m).padStart(2, '0')}`;
    out.push([month, TARIFFS.filter(([from]) => from <= month).at(-1)[1]]);
    if (month === TARIFF_TO) return out;
  }
}

export function buildSoda(d) {
  const pack = d.cans.map(([m, v]) => [m, v * PACK]);
  const canOunces = d.cans.map(([m, v]) => [m, v * 100]), bottleOunces = d.bottle.map(([m, v]) => [m, (v / BOTTLE_OUNCES) * 12 * 100]);
  const base = year(pack, BASE_YEAR), groceryBase = year(d.groceries, BASE_YEAR), priced = new Set(pack.map(([m]) => m));
  const since = (points) => change(lastYear(points.filter(([m]) => priced.has(m))), year(points, BASE_YEAR));
  return {
    baseYear: Number(BASE_YEAR), pack, bottle: d.bottle, canOunces, bottleOunces,
    atGroceries: d.groceries.filter(([m]) => priced.has(m)).map(([m, v]) => [m, base * (v / groceryBase)]),
    costs: Object.fromEntries(COSTS.map((k) => [k, d[k].map(([m, v]) => [m, change(v, year(d[k], BASE_YEAR))])])),
    companyPrices: COMPANY_PRICES, tariff: tariffMonths(),
    figures: {
      costsNow: Object.fromEntries(COSTS.map((k) => [k, change(lastYear(d[k]), year(d[k], BASE_YEAR))])),
      sinceTariffs: { aluminum: change(lastYear(d.aluminum), year(d.aluminum, 2024)), worldAluminum: change(lastYear(d.worldAluminum), year(d.worldAluminum, 2024)) },
      base, now: lastYear(pack), latest: pack.at(-1), from: pack.slice(-12)[0][0], to: pack.at(-1)[0],
      byYear: Object.fromEntries([2021, 2023].map((y) => [y, year(pack, y)])),
      rise: since(pack), bottleRise: since(d.bottle), groceryRise: since(d.groceries), inflation: since(d.all),
      ounces: { cans: lastYear(canOunces), bottle: lastYear(bottleOunces) },
      premium: { base: change(year(canOunces, BASE_YEAR), year(bottleOunces, BASE_YEAR)), now: change(lastYear(canOunces), lastYear(bottleOunces)) },
    },
  };
}

export const COST_NAMES = { aluminum: 'Aluminum', metalCans: 'Metal cans', sweeteners: 'Corn sweeteners', bottles: 'Plastic bottles' };

export function sodaCsv(s) {
  const rows = [
    ...s.pack.map(([m, v]) => ['12-pack of 12-ounce cans, average store price', m, v.toFixed(2), 'dollars']),
    ...s.atGroceries.map(([m, v]) => [`12-pack at its ${s.baseYear} average price plus grocery inflation`, m, v.toFixed(2), 'dollars']),
    ...s.bottle.map(([m, v]) => ['2-liter bottle, average store price', m, v, 'dollars']),
    ...s.canOunces.map(([m, v]) => ['Soda from a 12-pack', m, v.toFixed(1), 'cents per 12 ounces']),
    ...s.bottleOunces.map(([m, v]) => ['Soda from a 2-liter bottle', m, v.toFixed(1), 'cents per 12 ounces']),
    ...COSTS.flatMap((k) => s.costs[k].map(([m, v]) => [`${COST_NAMES[k]}, producer price`, m, v.toFixed(1), `percent change since the ${s.baseYear} average`])),
    ...s.companyPrices.flatMap((r) => [['PepsiCo drink prices in North America', r.year, r.pepsico, 'percent change on the year before'], ['Coca-Cola drink prices in North America', r.year, r.cocaCola, 'percent change on the year before']]),
    ...s.tariff.map(([m, v]) => ['Added tariff on aluminum from most countries, at the end of the month', m, v, 'percent']),
  ];
  return `measure,period,value,unit\n${rows.map(([name, ...rest]) => [`"${name}"`, ...rest.map((v) => (String(v).includes(',') ? `"${v}"` : v))].join(',')).join('\n')}\n`;
}
