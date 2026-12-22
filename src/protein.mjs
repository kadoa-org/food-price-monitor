import { parseBls } from './candy.mjs';

// Protein density against the cost of protein, food by food. proteinFoods.json (built by food-prices/protein/build.py
// in the dataset pipeline from USDA data) says what each food contains as eaten and where its price comes from:
// - price.bls: the current BLS average price of the food as sold. Its cost uses the protein in the food as sold, since
//   cooking changes a food's weight but barely its protein.
// - price.per100g: USDA's 2017-2018 store price per 100 g as eaten, moved to today with the food's own price index.
// - price.perLb: USDA's 2023 store price per pound as sold, moved to today the same way.
export const PROTEIN_SLUG = 'protein-cost-by-food';
export const PROTEIN_TITLE = "Food's protein density vs. cost of protein";
export const PROTEIN_FILES = { prices: 'ap/ap.data.3.Food', indexes: 'cu/cu.data.11.USFoodBeverage' };
export const PORTION = 30; // grams of protein
const LB = 453.592;
const MAX_AGE_MONTHS = 3;

const monthsBetween = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5)) - Number(a.slice(5));
const round = (v, d) => Number(v.toFixed(d));
const median = (list) => { const s = [...list].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// What 100 g of each food costs today, as eaten: from the BLS price of the food as sold, which prices the protein it
// holds, or from a USDA price moved to today. A food without `proteinSold` is eaten as sold, apart from the peel or core
// that `yield` leaves out. `carried` moves any 2017-2018 USDA price with the price index given. Shared with foodValue.mjs.
export function foodPricer({ foods, prices, indexes }) {
  const ids = (key) => foods.map((f) => f.price[key]).filter(Boolean);
  const ap = parseBls(prices, ids('bls')), cpi = parseBls(indexes, [...ids('cpi'), ...ids('check')]);
  const month = [...ap.values(), ...cpi.values()].flatMap((s) => [...s.keys()]).sort().at(-1);
  if (!month) throw new Error('BLS has no prices for these foods');
  // The latest value, unless BLS stopped publishing the series.
  const latest = (series) => { const m = [...series.keys()].sort().at(-1); return m && monthsBetween(m, month) < MAX_AGE_MONTHS ? series.get(m) : null; };
  const change = (id, years) => {
    const series = cpi.get(id), now = latest(series);
    const base = [...series].filter(([m]) => years.includes(m.slice(0, 4))).map(([, v]) => v);
    return now && base.length ? now / (base.reduce((a, b) => a + b, 0) / base.length) : null;
  };
  const carried = (id, per100g) => { const k = change(id, ['2017', '2018']); return k && per100g * k; };
  // Grams as eaten that a price as sold buys, by the protein that survives cooking or by the edible share.
  const eaten = (f, grams) => (f.price.proteinSold ? (grams * f.price.proteinSold) / f.protein : grams * (f.price.yield ?? 1));
  const per100g = (f) => {
    const p = f.price;
    if (p.bls) { const now = latest(ap.get(p.bls)); return now && (now * 100) / eaten(f, p.grams); }
    if (p.perLb) { const k = change(p.cpi, [String(p.year)]); return k && (p.perLb * k * 100) / eaten(f, LB); }
    return carried(p.cpi, p.per100g);
  };
  return { month, per100g, carried };
}

export function buildProtein({ foods, prices, indexes }) {
  const { month, per100g, carried } = foodPricer({ foods, prices, indexes });
  const portion = (f, price) => price && (price * PORTION) / f.protein;
  const costOf = (f) => portion(f, per100g(f));
  const rows = [], missing = [], checks = [];
  for (const f of foods) {
    const cost = costOf(f);
    if (!cost) { missing.push(f.name); continue; }
    rows.push({ name: f.name, group: f.group, per100g: f.protein, per100kcal: round((f.protein / f.kcal) * 100, 1), kcal: f.kcal, cost: round(cost, 2), estimate: !f.price.bls });
    // How far USDA's price moved to today lands from the BLS price, for the foods that have both.
    const estimate = f.price.bls && f.plate2018 && portion(f, carried(f.price.check, f.plate2018));
    if (estimate) checks.push({ name: f.name, gap: Math.round((estimate / cost - 1) * 100) });
  }
  if (rows.length < foods.length / 2) throw new Error(`BLS prices ${rows.length} of ${foods.length} foods`);
  rows.sort((a, b) => a.cost - b.cost);
  checks.sort((a, b) => a.gap - b.gap);
  return { month, rows, missing, check: { median: median(checks.map((c) => c.gap)), foods: checks } };
}

export function proteinCsv(p) {
  return ['food,group,protein_g_per_100g_as_eaten,protein_g_per_100_kcal,kcal_per_100g,cost_usd_per_30g_protein,price_basis',
    ...p.rows.map((r) => [r.name, r.group, r.per100g, r.per100kcal, r.kcal, r.cost, r.estimate ? 'USDA store price adjusted with the CPI' : `BLS average price ${p.month}`].join(','))].join('\n') + '\n';
}

// Places a name beside each dot: right, left, above or below, whichever is free. Dots are obstacles, so a name never
// covers one, and `blocked` holds other boxes to keep clear, such as the axis labels; a name with no free spot is left out and shows on hover. Earlier points get first pick.
export function placeLabels(points, { width, height, size, r, blocked = [] }) {
  const boxes = [...points.map((p) => ({ x0: p.x - r, x1: p.x + r, y0: p.y - r, y1: p.y + r })), ...blocked];
  const hits = (b, i) => b.x0 < 0 || b.x1 > width || b.y0 < 0 || b.y1 > height || boxes.some((o, j) => j !== i && b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
  return points.map((p, i) => {
    const w = p.name.length * size * 0.54, h = size, g = r + 4;
    const spots = [
      { anchor: 'start', x: p.x + g, y: p.y }, { anchor: 'end', x: p.x - g, y: p.y },
      { anchor: 'middle', x: p.x, y: p.y - g - h / 2 }, { anchor: 'middle', x: p.x, y: p.y + g + h / 2 },
      { anchor: 'start', x: p.x + r, y: p.y - g - 2 }, { anchor: 'start', x: p.x + r, y: p.y + g + 2 },
      { anchor: 'end', x: p.x - r, y: p.y - g - 2 }, { anchor: 'end', x: p.x - r, y: p.y + g + 2 },
    ];
    for (const s of spots) {
      const x0 = s.anchor === 'start' ? s.x : s.anchor === 'end' ? s.x - w : s.x - w / 2;
      const box = { x0, x1: x0 + w, y0: s.y - h / 2, y1: s.y + h / 2 };
      if (!hits(box, i)) { boxes.push(box); return s; }
    }
    return null;
  });
}
