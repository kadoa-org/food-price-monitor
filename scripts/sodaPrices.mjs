// Turns the raw downloads behind the soda insight into src/sodaPrices.json. Run it when a month is added:
//   bun scripts/sodaPrices.mjs <folder>
// The folder holds the FRED copies of the BLS series below, each as <series>.csv.
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const SERIES = {
  cans: 'APU0000FN1102', // all soft drinks, 12-pack of 12-ounce cans, dollars per 12 ounces
  bottle: 'APU0000FN1101', // all soft drinks, 2-liter bottle, dollars per 2 liters
  groceries: 'CUUR0000SAF11', // CPI, food at home
  all: 'CPIAUCNS', // CPI, all items
  metalCans: 'WPU1031', // producer prices from here on: metal cans and can components
  aluminum: 'WPU102501', // aluminum mill shapes (sheet, plate, foil and the like)
  bottles: 'PCU326160326160', // plastic bottles
  sweeteners: 'WPU02540107', // corn sweeteners, high-fructose corn syrup among them
  worldAluminum: 'PALUMUSDM', // the IMF's world price of aluminum, dollars a tonne
};
const dir = resolve(process.argv[2] ?? '.');
const out = {};
for (const [key, id] of Object.entries(SERIES)) {
  const points = (await readFile(join(dir, `${id}.csv`), 'utf8')).trim().split('\n').slice(1).map((l) => l.trim().split(',')).filter(([, v]) => v).map(([d, v]) => [d.slice(0, 7), Number(v)]);
  if (points.filter(([m]) => m.startsWith('2019')).length !== 12) throw new Error(`${id}: 2019 is incomplete`);
  out[key] = points.filter(([m]) => m >= '2018-04'); // the first month of both soft drink prices
}
await writeFile(resolve(import.meta.dirname, '../src/sodaPrices.json'), `${JSON.stringify(out)}\n`);
console.log(JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.at(-1)]))));
