// Turns the raw downloads behind the orange juice insight into src/orangeJuice.json. Run it when a source updates:
//   bun scripts/orangeJuice.mjs <folder>
// The folder holds, under these names:
//   citrus.csv, supply.csv   USDA ERS Fruit and Tree Nuts Yearbook: citrus tables, and supply and availability tables
//   can.csv, oranges.csv     FRED copies of BLS average prices APU0000713111 and APU0000711311
//   market.csv               FRED PORANGUSDM, the IMF's orange price
//   groceries.csv            FRED CUUR0000SAF11, the BLS index for food at home
// Retail prices per gallon come from a PDF (Florida Department of Citrus, Florida Citrus Outlook 2026-27, table 14), so
// they are typed in below.
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const RETAIL = [ // season's first year, then dollars per gallon: all orange juice, not from concentrate, from concentrate, frozen; then million gallons sold
  [2017, 6.83, 7.92, 4.97, 5.07, 419.83], [2018, 7.03, 8.40, 4.88, 5.06, 394.24], [2019, 7.17, 8.62, 4.86, 5.13, 445.43],
  [2020, 7.37, 8.81, 4.86, 5.13, 427.62], [2021, 7.91, 9.48, 5.31, 5.33, 407.53], [2022, 8.81, 10.35, 6.82, 5.99, 357.38],
  [2023, 9.58, 10.46, 7.96, 7.55, 318.27], [2024, 11.07, 11.92, 9.38, 8.47, 287.56], [2025, 11.83, 12.90, 9.44, 8.53, 275.56],
];
const BOX = 90, TON = 2000; // pounds
const SINCE = '2019-01';

const dir = resolve(process.argv[2] ?? '.');
const text = (name) => readFile(join(dir, name), 'utf8');
// Every field in the ERS files is quoted, and some table names hold commas.
const rows = (csv) => { const [head, ...body] = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/).map((l) => [...l.matchAll(/"((?:[^"]|"")*)"|([^,]+)/g)].map((m) => (m[1] ?? m[2]).trim())); return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]]))); };
const table = (all, code, variable, place) => {
  const found = new Map(all.filter((r) => r.table_name.startsWith(`Table ${code}--`) && r.variable === variable && r.geographic_extent === place).map((r) => [Number(r.year_value.slice(0, 4)), Number(r.value)]));
  if (!found.size) throw new Error(`No ${variable} for ${place} in table ${code}`);
  return found;
};
const monthly = (csv) => csv.trim().split('\n').slice(1).map((l) => l.trim().split(',')).filter(([, v]) => v).map(([d, v]) => [d.slice(0, 7), Number(v)]);
const recent = (points) => points.filter(([m]) => m >= SINCE).map(([m, v]) => [m, Number(v.toFixed(4))]);

const citrus = rows(await text('citrus.csv')), supply = rows(await text('supply.csv'));
const tons = table(citrus, 'C-14', 'Production', 'Florida'), acres = table(citrus, 'C-13', 'Area bearing', 'Florida');
const california = table(citrus, 'C-14', 'Production', 'California'), us = table(citrus, 'C-14', 'Production', 'United States');
const made = table(supply, 'G-32', 'Production', 'United States'), imports = table(supply, 'G-32', 'Imports', 'United States');
const drunk = table(supply, 'G-32', 'Per capita availability', 'United States');
const groceries = new Map(monthly(await text('groceries.csv')));
const seasonIndex = (y) => { const v = Array.from({ length: 12 }, (_, i) => groceries.get(`${y + (i > 2)}-${String(((i + 9) % 12) + 1).padStart(2, '0')}`)).filter(Boolean); return v.reduce((a, b) => a + b, 0) / v.length; };

const out = {
  harvest: [...tons].map(([year, t]) => ({ year, boxes: Number(((t * TON) / BOX / 1000).toFixed(2)), acres: Number(acres.get(year).toFixed(1)), tons: Math.round(t), california: Math.round(california.get(year)), us: Math.round(us.get(year)) })), // million boxes, thousand acres, thousand tons
  supply: [...made].map(([year, v]) => ({ year, made: Number(v.toFixed(1)), imports: Number(imports.get(year).toFixed(1)), perPerson: Number(drunk.get(year).toFixed(2)) })), // million gallons, gallons
  retail: RETAIL.map(([year, all, fresh, recon, frozen, sold]) => ({ year, all, fresh, recon, frozen, sold, groceries: Number(seasonIndex(year).toFixed(2)) })),
  can: recent(monthly(await text('can.csv'))), oranges: recent(monthly(await text('oranges.csv'))), market: recent(monthly(await text('market.csv'))),
};
await writeFile(resolve(import.meta.dirname, '../src/orangeJuice.json'), `${JSON.stringify(out)}\n`);
console.log(JSON.stringify({ harvest: out.harvest.length, supply: out.supply.length, can: out.can.at(-1), oranges: out.oranges.at(-1), market: out.market.at(-1) }));
