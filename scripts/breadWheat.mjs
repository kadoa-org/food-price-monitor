// Turns the raw downloads behind the bread and wheat insight into src/breadWheat.json. Run it when a source updates:
//   bun scripts/breadWheat.mjs <folder>
// The folder holds, under these names:
//   bread-spread.csv, flour-spread.csv   USDA ERS Price Spreads from Farm to Consumer: white pan bread, all-purpose flour
//   <series>.csv                         FRED copies of the BLS series in MONTHLY and COSTS
// Bakery pay (BLS CEU3231180008) is not on FRED, so it is typed in below from data.bls.gov/timeseries/CEU3231180008.
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const FLOUR = 0.5964; // pounds of flour in a pound of bread, from the ERS documentation
const SINCE = '2015-01', BASE = '2019';
const MONTHLY = { bread: 'APU0000702111', wheat: 'WPU0121' };
const COSTS = { diesel: 'WPU057303', trucking: 'PCU484121484121', gas: 'WPU0553', electricity: 'WPU0543', all: 'CPIAUCNS' };
const PAY = { base: [17.04, 17.14, 17.22, 17.24, 17.29, 17.31, 17.42, 17.59, 17.63, 17.68, 17.66, 17.79], latest: ['2026-10', 23.95] }; // dollars an hour: 2019 by month, then the latest

const dir = resolve(process.argv[2] ?? '.');
const text = (name) => readFile(join(dir, `${name}.csv`), 'utf8');
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
// "White pan bread, per pound",2000,Retail price (dollars/pound),0.93
const spread = async (name, attribute) => {
  const found = new Map([...(await text(name)).matchAll(/^"[^"]*",(\d{4}),([^,]*),([\d.]+)\s*$/gm)].filter((m) => m[2].startsWith(attribute)).map((m) => [Number(m[1]), Number(m[3])]));
  if (!found.size) throw new Error(`No ${attribute} in ${name}`);
  return found;
};
const monthly = async (id) => (await text(id)).trim().split('\n').slice(1).map((l) => l.trim().split(',')).filter(([, v]) => v).map(([d, v]) => [d.slice(0, 7), Number(v)]);
const base = (points) => { const year = points.filter(([m]) => m.startsWith(BASE)).map((p) => p[1]); if (year.length !== 12) throw new Error(`${BASE} is incomplete`); return mean(year); };

const retail = await spread('bread-spread', 'Retail price'), flour = await spread('flour-spread', 'Farm value');
const out = {
  loaf: [...retail].map(([year, price]) => ({ year, price: Number(price.toFixed(4)), wheat: Number((FLOUR * flour.get(year)).toFixed(5)) })), // dollars per pound of bread
  costs: {},
};
for (const [key, id] of Object.entries(MONTHLY)) out[key] = (await monthly(id)).filter(([m]) => m >= SINCE);
for (const [key, id] of Object.entries(COSTS)) { const p = await monthly(id); out.costs[key] = { month: p.at(-1)[0], base: Number(base(p).toFixed(4)), value: p.at(-1)[1] }; }
out.costs.pay = { month: PAY.latest[0], base: Number(mean(PAY.base).toFixed(4)), value: PAY.latest[1] };
await writeFile(resolve(import.meta.dirname, '../src/breadWheat.json'), `${JSON.stringify(out)}\n`);
console.log(JSON.stringify({ loaf: out.loaf.at(-1), bread: out.bread.at(-1), wheat: out.wheat.at(-1), costs: out.costs }));
