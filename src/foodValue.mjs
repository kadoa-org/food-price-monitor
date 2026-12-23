import { placeLabels } from './protein.mjs';

// What a dollar buys at Trader Joe's: calories and grams of protein, from the price, package size and Nutrition Facts on
// its website. scripts/traderJoes.mjs works the figures out and writes traderJoes.json; this module shapes them for the page.
export const VALUE_SLUG = 'calories-and-protein-per-dollar';
export const VALUE_TITLE = "Calories and protein per dollar at Trader Joe's";
export const DAY = 2000; // calories, the reference on US food labels

// Three groups carry the chart, and every other food is grey. The colours stay apart under colour blindness.
export const VALUE_GROUPS = [
  { name: 'Grains', keys: ['grain'], colour: '#0072B2' },
  { name: 'Beans, soy and nuts', keys: ['legume'], colour: '#CC79A7' },
  { name: 'Meat, fish, eggs and dairy', keys: ['meat', 'dairy'], colour: '#D55E00' },
  { name: 'Other foods', keys: ['produce', 'fat', 'meal'], colour: '#8a9196' },
];
export const valueGroup = (r) => VALUE_GROUPS.find((g) => g.keys.includes(r.group));

export function buildFoodValue({ store, month, listed, products }) {
  // The chart's foods carry a short name; the table and the download hold every product.
  const rows = products.filter((p) => p.food).map((p) => ({ ...p, name: p.food, product: p.name, day: DAY / p.kcal }));
  return { store, month, listed, rows, products: products.map(({ food, group, ...p }) => p) };
}

export function foodValueCsv(v) {
  const cell = (t) => (/[",]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t);
  return ['product,aisle,price_usd,package_size,calories_per_usd,protein_g_per_usd,nutrition_source',
    ...v.products.map((p) => [cell(p.name), cell(p.aisle), p.price.toFixed(2), p.size, p.kcal.toFixed(0), p.protein.toFixed(1), p.usda ? `USDA FoodData Central ${p.usda}` : 'Product label'].join(','))].join('\n') + '\n';
}

// The dot nearest a point on the drawing, if one is within reach; and the next dot for the arrow keys, left to right.
export function nearestDot(points, x, y, reach) {
  const [best] = points.map((p) => ({ p, d: Math.hypot(p.x - x, p.y - y) })).sort((a, b) => a.d - b.d);
  return best && best.d <= reach ? best.p.name : null;
}
export function stepDot(points, name, key) {
  const line = [...points].sort((a, b) => a.x - b.x), i = line.findIndex((p) => p.name === name), last = line.length - 1;
  if (key === 'End') return line[last].name;
  if (key === 'Home' || i < 0) return line[0].name;
  return line[Math.min(last, Math.max(0, i + (key === 'ArrowRight' || key === 'ArrowUp' ? 1 : -1)))].name;
}

// The scatter's geometry: both axes on log scales, so every doubling is the same step. Foods with under FLOOR grams of
// protein per dollar sit in a band at the foot, since a log scale has no zero.
export const FLOOR = 1;
const TICKS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
export function valueLayout(rows, { width, height, r, size, top = 40, bottom = 52, left = 40, right = 24, band = 40, sparse = false }) {
  const shown = rows.filter((d) => d.protein >= FLOOR), low = rows.length > shown.length;
  const xs = rows.map((d) => d.kcal), foot = height - bottom - (low ? band : 0);
  const x0 = Math.log(Math.min(...xs) * 0.9), x1 = Math.log(Math.max(...xs) * 1.05);
  const y0 = Math.log(FLOOR), y1 = Math.log(Math.max(...shown.map((d) => d.protein)) * 1.1);
  const x = (v) => left + ((Math.log(v) - x0) / (x1 - x0)) * (width - left - right);
  const y = (v) => foot - ((Math.log(v) - y0) / (y1 - y0)) * (foot - top);
  const within = (v, a, b) => Math.log(v) >= a && Math.log(v) <= b, few = (v) => !sparse || /^1/.test(v);
  const ticks = { x: TICKS.filter((v) => within(v, x0, x1) && few(v)), y: TICKS.filter((v) => within(v, y0, y1)) };
  // Foods far from the middle of the scale, the extremes readers look for, pick their label spots first.
  const order = [...rows].sort((a, b) => Math.abs(Math.log(b.kcal / 275)) - Math.abs(Math.log(a.kcal / 275)));
  const points = order.map((row) => ({ row, name: row.name, x: x(row.kcal), y: row.protein >= FLOOR ? y(row.protein) : foot + band / 2 }));
  const blocked = ticks.y.map((v) => ({ x0: 0, x1: size * 0.6 * String(v).length + 4, y0: y(v) - 5 - size, y1: y(v) - 3 }));
  const spots = placeLabels(points, { width, height: height - bottom, size, r, blocked });
  return { x, y, foot, bottomY: height - bottom, ticks, low, points: points.map((p, i) => ({ ...p, spot: spots[i] })) };
}
