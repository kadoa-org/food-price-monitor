import { foodPricer } from './protein.mjs';

// What a dollar buys, food by food: calories and grams of protein as eaten. It prices the protein insight's foods
// (proteinFoods.json) the same way, plus the everyday foods that hold little protein (valueFoods.json: flour, sugar,
// fats, fruit). A food named in both lists uses its valueFoods.json entry: tofu is USDA's firm tofu here, while the
// survey entry the protein insight uses holds soft tofu.
export const VALUE_SLUG = 'calories-and-protein-per-dollar';
export const VALUE_TITLE = 'Calories and protein per dollar by food';
export const DAY = 2000; // calories, the reference on US food labels

export function buildFoodValue({ foods: listed, prices, indexes }) {
  const foods = [...new Map(listed.map((f) => [f.name, f])).values()];
  const { month, per100g } = foodPricer({ foods, prices, indexes });
  const rows = [], missing = [];
  for (const f of foods) {
    const price = per100g(f);
    if (!price) { missing.push(f.name); continue; }
    rows.push({ name: f.name, group: f.group, kcal: f.kcal / price, protein: f.protein / price, per100g: price, kcalPer100g: f.kcal, proteinPer100g: f.protein, day: (DAY * price) / f.kcal, estimate: !f.price.bls });
  }
  if (rows.length < foods.length / 2) throw new Error(`BLS prices ${rows.length} of ${foods.length} foods`);
  return { month, rows: rows.sort((a, b) => b.kcal - a.kcal), missing };
}

export function foodValueCsv(v) {
  return ['food,group,calories_per_usd,protein_g_per_usd,price_usd_per_100g_as_eaten,calories_per_100g_as_eaten,protein_g_per_100g_as_eaten,cost_usd_per_2000_calories,price_basis',
    ...v.rows.map((r) => [r.name, r.group, r.kcal.toFixed(0), r.protein.toFixed(1), r.per100g.toFixed(3), r.kcalPer100g, r.proteinPer100g, r.day.toFixed(2), r.estimate ? 'USDA store price adjusted with the CPI' : `BLS average price ${v.month}`].join(','))].join('\n') + '\n';
}
