// Builds src/traderJoes.json, the data behind the calories and protein per dollar insight, from a Kadoa export of
// traderjoes.com (price, package size and Nutrition Facts of every food product at one store).
// Usage: node scripts/traderJoes.mjs <export.json> <YYYY-MM>
import { readFileSync, writeFileSync } from 'node:fs';

export const STORE = 'Ashburn, Virginia';
const GRAMS = { Oz: 28.3495, Lb: 453.592 }, ML = { 'Fl Oz': 29.5735, Pint: 473.176, Qt: 946.353 };
const number = (text, pattern) => { const m = text?.match(pattern); return m ? Number(m[1]) : null; };

// Meat sold with the bone is weighed with it, while its label describes the part you eat.
const BONE = /bone.?in|drumstick|spiral|shoulder rack|half turkey|spatchcock/i;
// The label's serving is what is left once oil, brine, shells or fat are gone, so the package weight says nothing about it.
const NET = /(?<!un)drained|edible|without shells|pan fried/i;

// How many of the label's servings a package holds, or null where the site's own figures contradict each other.
export function servingsIn(p) {
  const [, amount, unit] = p.packageSize?.match(/^([\d.]+)\s*(.+)$/) ?? [], serving = p.servingSize ?? '';
  const grams = number(serving, /([\d.]+)\s*g\b/), ml = number(serving, /([\d.]+)\s*ml\b/i), listed = number(p.servingsPerContainer, /([\d.]+)/);
  const weighed = GRAMS[unit] && grams ? (amount * GRAMS[unit]) / grams : ML[unit] && ml ? (amount * ML[unit]) / ml : null;
  // Multipacks of cups are listed as one serving, though the serving is one cup.
  if (weighed && /113g\)/.test(serving) && /yogurt/i.test(p.productName)) return weighed;
  if (NET.test(serving)) return listed;
  if (weighed && listed && Math.abs(weighed / listed - 1) > 0.15 && Math.abs(weighed - listed) > 0.6) return null;
  return weighed ?? listed;
}
// Some panels describe one piece while the serving is the whole pack.
const samePanel = (p) => !p.nutritionPanelLabel || /serving|seving|packaged|dry|dressing|container/i.test(p.nutritionPanelLabel) || (number(p.nutritionPanelLabel, /([\d.]+)\s*g\)/) ?? 0) === number(p.servingSize, /([\d.]+)\s*g\b/);

// Calories and grams of protein per dollar from the product's own label, or null where they cannot be worked out.
export function perDollar(p) {
  const price = p.price?.amount, servings = servingsIn(p), { calories } = p;
  if (!price || !servings || !calories || BONE.test(p.productName) || !samePanel(p)) return null;
  // Labels that say "less than 1 g" count as none.
  const protein = p.proteinGrams ?? (p.proteinText ? 0 : null), grams = number(p.servingSize, /([\d.]+)\s*g\b/);
  if (protein === null || protein * 4 > calories * 1.2 + 8 || (grams && calories / grams > 9.3)) return null;
  return { kcal: (servings * calories) / price, protein: (servings * protein) / price };
}

// The foods named on the chart, by product number: the plain, cheapest version of each staple, and a few of the store's best known products.
// `usda` is the food's FoodData Central entry, per 100 g, for products listed without Nutrition Facts.
export const FOODS = [
  ['093249', 'Flour', 'grain', { id: 168936, kcal: 364, protein: 10.3 }], ['084844', 'Spaghetti', 'grain'], ['052252', 'White rice', 'grain'],
  ['095764', 'Oats', 'grain'], ['060500', 'White bread', 'grain', { id: 174924, kcal: 266, protein: 8.85 }], ['077664', 'Mac & cheese', 'grain'],
  ['050765', 'Lentils', 'legume'], ['009636', 'Black beans', 'legume'], ['041911', 'Tofu', 'legume'],
  ['011999', 'Peanut butter', 'legume'], ['010009', 'Peanuts', 'legume'], ['007995', 'Almonds', 'legume'],
  ['062124', 'Pasture raised eggs', 'dairy'], ['080971', 'Organic milk', 'dairy'], ['042890', 'Cottage cheese', 'dairy'], ['095732', 'Greek yogurt', 'dairy'], ['081085', 'Mozzarella', 'dairy'],
  ['063550', 'Organic chicken breast', 'meat', { id: 171077, kcal: 120, protein: 22.5 }], ['055562', 'Ground chicken', 'meat'], ['055923', 'Ground beef', 'meat'], ['037855', 'Salmon', 'meat', { id: 175167, kcal: 208, protein: 20.4 }],
  ['099285', 'Canned tuna', 'meat'], ['071696', 'Shrimp', 'meat'],
  ['070120', 'Potatoes', 'produce', { id: 170026, kcal: 77, protein: 2.05 }], ['048053', 'Bananas', 'produce', { id: 173944, kcal: 89, protein: 1.09, grams: 118 }], ['070588', 'Carrots', 'produce', { id: 168568, kcal: 35, protein: 0.64 }],
  ['032603', 'Spinach', 'produce', { id: 168462, kcal: 23, protein: 2.86 }],
  ['006252', 'Butter', 'fat'], ['001437', 'Olive oil', 'fat'], ['027042', 'Sugar', 'fat'], ['091749', 'Potato chips', 'fat'],
  ['096761', 'Cookie butter', 'fat'], ['066563', 'Orange chicken', 'meal'], ['061524', 'Cauliflower gnocchi', 'meal'],
];

export function buildProducts(exported) {
  const chart = new Map(FOODS.map(([sku, food, group, usda]) => [sku, { food, group, usda }]));
  const rows = [], round = (v) => Math.round(v * 100) / 100;
  for (const p of exported) {
    const named = chart.get(p.sku), { usda } = named ?? {};
    const [, amount, unit] = p.packageSize?.match(/^([\d.]+)\s*(.+)$/) ?? [];
    const grams = usda && (usda.grams ?? amount * GRAMS[unit]);
    const value = usda ? { kcal: (usda.kcal * grams) / 100 / p.price.amount, protein: (usda.protein * grams) / 100 / p.price.amount } : perDollar(p);
    if (!value) continue;
    rows.push({ name: p.productName, aisle: p.parentCategory, price: p.price.amount, size: p.packageSize, kcal: round(value.kcal), protein: round(value.protein), ...(named && { food: named.food, group: named.group }), ...(usda && { usda: usda.id }) });
  }
  return rows.sort((a, b) => b.kcal - a.kcal);
}

if (import.meta.main) {
  const [file, month] = process.argv.slice(2), exported = JSON.parse(readFileSync(file, 'utf8')), products = buildProducts(exported);
  const named = products.filter((p) => p.food).map((p) => p.food), wrong = FOODS.map(([, food]) => food).filter((f) => named.filter((n) => n === f).length !== 1);
  if (wrong.length) throw new Error(`Not exactly one product for: ${wrong.join(', ')}`);
  writeFileSync(new URL('../src/traderJoes.json', import.meta.url), `{"store":${JSON.stringify(STORE)},"month":"${month}","listed":${exported.length},"products":[\n${products.map((p) => JSON.stringify(p)).join(',\n')}\n]}\n`);
  console.log(`${products.length} of ${exported.length} products, ${named.length} on the chart`);
}
