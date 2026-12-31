// Link previews for every food price insight, from the built page data, with the shared layout in og-insight.mjs. Each
// image goes next to the page data as og-<slug>.png, so it is published with the run it describes. Every insight in
// insights.json needs a builder here, because prerender points each insight page at its og-<slug>.png.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { renderOgImages } from './og-insight.mjs';
import { PORTION } from '../src/protein.mjs';
import { valueGroup } from '../src/foodValue.mjs';

const root = resolve(import.meta.dirname, '..');
const data = join(root, 'public/data');
const load = (name) => JSON.parse(readFileSync(join(data, `${name}.json`), 'utf8'));
// The candy chart's colours (CANDY_COLOURS in CandyChart.jsx).
const ORANGE = '#f46a25', BLUE = '#12436d', GREY = '#505a5f';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const month = (ym) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const pct = (v) => `${v > 0 ? '+' : ''}${Math.round(v)}%`;

const builders = {
  'us-soda-prices': (page) => {
    const f = page.soda.figures;
    return {
      title: page.title, source: 'BLS average prices',
      key: `Average US store price of a 12-pack of soda, all brands. Past year: ${month(f.from)} to ${month(f.to)}.`,
      rows: [{ label: String(page.soda.baseYear), value: f.base, text: `$${f.base.toFixed(2)}`, colour: '#a9cbe0' }, { label: 'Past year', value: f.now, text: `$${f.now.toFixed(2)}`, colour: '#0072B2' }],
    };
  },
  'wheat-share-of-bread-price': (page) => {
    const { now } = page.bread.figures;
    return {
      title: page.title, source: 'USDA',
      key: `A pound of white bread in US stores, ${now.year}.`,
      rows: [{ label: 'Store price', value: now.price, text: `$${now.price.toFixed(2)}`, colour: '#0072B2' }, { label: 'Wheat in it', value: now.wheat, text: `${Math.round(now.wheat * 100)}¢`, colour: '#D55E00' }],
    };
  },
  'us-orange-production': (page) => {
    const { harvest } = page.juice;
    return {
      title: page.title, source: 'USDA',
      key: 'Million boxes of oranges picked in Florida each season.',
      lines: { from: '1980–81', to: '2025–26', series: [{ label: 'million boxes', values: harvest.map((r) => r.boxes), text: String(Math.round(harvest.at(-1).boxes)), colour: '#D55E00' }] },
    };
  },
  'fast-food-calories': (page) => {
    // The five chains with the largest items, all of them mains.
    const short = { 'El Diablo - Triple': 'Triple El Diablo', 'Triple Whopper with Bacon & Cheese': 'Triple Whopper', 'Big Breakfast with Hotcakes': 'Big Breakfast', 'Footlong Meatball Pepperoni': 'Meatball footlong', 'Spicy Angus Cheesesteak Half Pound': 'Half pound cheesesteak' };
    return {
      title: page.title, source: "Chains' nutrition pages",
      key: 'Calories in the largest item, by chain, December 2026.',
      rows: [...page.menu.menus].sort((a, b) => b.top.kcal - a.top.kcal).slice(0, 5).map((c) => ({ label: short[c.top.name] ?? c.top.name, value: c.top.kcal, text: c.top.kcal.toLocaleString('en-US'), colour: '#0072B2' })),
    };
  },
  'calories-and-protein-per-dollar': (page) => {
    const v = page.value;
    // Five foods every reader knows, from the page's own ranking.
    const rows = v.rows.filter((r) => ['Flour', 'Spaghetti', 'Black beans', 'Potatoes', 'Ground beef'].includes(r.name));
    return {
      title: page.title, source: "Trader Joe's website; USDA FoodData Central",
      key: `Calories that one dollar buys, ${month(v.month)}.`,
      rows: rows.map((r) => ({ label: r.name, value: r.kcal, text: Math.round(r.kcal).toLocaleString('en-US'), colour: valueGroup(r).colour })),
    };
  },
  'protein-cost-by-food': (page) => {
    const p = page.protein, dollars = (v) => (v < 0.995 ? `${Math.round(v * 100)}¢` : `$${v.toFixed(2)}`);
    // Five foods every reader knows, all priced by BLS, from the page's own ranking.
    const rows = p.rows.filter((r) => ['Dried beans', 'Eggs', 'Chicken breast', 'Ground beef', 'Sirloin steak'].includes(r.name));
    return {
      title: `Cost of ${PORTION} grams of protein, by food`, source: 'BLS average prices; USDA FoodData Central',
      // The bars show cost only, so the card names that rather than the page's two measures.
      key: `US average prices, ${month(p.month)}.`,
      rows: rows.map((r) => ({ label: r.name, value: r.cost, text: dollars(r.cost), colour: { legume: '#CC79A7', dairy: '#0072B2' }[r.group] ?? '#D55E00' })),
    };
  },
  'shrinkflation-2026': (page) => {
    const sh = page.shrink, top = sh.ranked[0];
    // The concentrated effect against the overall one, the two numbers the headline sets against each other.
    return {
      title: page.title, source: 'BLS consumer price index; GAO',
      key: `Share of the price rise since ${month(sh.from)} that came from smaller packs.`,
      figures: [{ value: `${Math.round(top.share)}%`, label: 'Toilet paper and paper towels', colour: ORANGE }, { value: `${Math.round(sh.food.share)}%`, label: 'All food at home', colour: GREY }],
    };
  },
  'thanksgiving-prices': (page) => {
    const t = page.turkey, n = t.years.at(-1);
    const day = new Date(n.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
    const cents = (v) => (v < 1 ? `${Math.round(v * 100)}¢` : `$${v.toFixed(2)}`);
    // The two prices the headline sets against each other.
    return {
      title: page.title, source: 'USDA turkey report and grocery ad surveys',
      key: `Frozen turkey per pound, week ending ${day}.`,
      figures: [{ value: cents(n.wholesale), label: 'Wholesale, frozen turkey hen', colour: '#12436d' }, { value: cents(n.ad), label: 'Grocery ads, frozen turkey', colour: '#f46a25' }],
    };
  },
  'food-prices-against-inflation-since-2019': (page) => {
    const f = page.foodInflation;
    // The basket against all prices, and how much of grocery spending ran ahead of inflation.
    return {
      title: page.title, source: 'BLS consumer price index',
      key: `Change from ${month(f.from)} to ${month(f.to)}. Share of grocery spending in categories that rose faster than inflation.`,
      figures: [{ value: pct(f.foodAtHome), label: 'Groceries', colour: '#d4351c' }, { value: pct(f.inflation), label: 'All prices', colour: GREY }, { value: `${Math.round(f.fasterShare)}%`, label: 'Spending above inflation', colour: '#0b0c0c' }],
    };
  },
  'grocery-prices-october-2026': (page) => {
    const g = page.groceries, cat = (n) => g.categories.find((c) => c.name === n);
    const one = (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}%`;
    // Three figures fit the card: all food, and the two rises the headline names.
    return {
      title: page.title, source: 'BLS consumer price index',
      key: `Change from ${month(g.prev)} to ${month(g.month)}, seasonally adjusted.`,
      figures: [{ value: one(cat('All food').change), label: 'All food', colour: GREY }, { value: one(cat('Beef').change), label: 'Beef', colour: '#d4351c' }, { value: one(cat('Fresh vegetables').change), label: 'Fresh vegetables', colour: '#d4351c' }],
    };
  },
  'halloween-candy': (page) => {
    const h = page.halloween, f = h.figures, c = page.costs;
    // The page asks why candy costs more; the preview shows the answer in two numbers, candy up and cocoa down.
    if (c) return {
      title: page.title, source: 'BLS consumer and import price indexes',
      key: `Change from ${month(`${Number(c.month.slice(0, 4)) - 1}${c.month.slice(4)}`)} to ${month(c.month)}. Cocoa import prices peaked in ${month(c.figures.cocoa.peak.month)}.`,
      figures: [{ value: pct(c.figures.candy.year), label: 'Candy prices', colour: BLUE }, { value: pct(c.figures.cocoa.year), label: 'Cocoa import prices', colour: '#7b4f2c' }],
    };
    return {
      title: page.title, source: 'NRF Halloween survey; BLS consumer price index',
      key: `Change from September ${h.since} to ${h.to}: candy prices, planned candy spending per person celebrating, and all prices.`,
      figures: [{ value: pct(f.since.candy), label: 'Candy prices', colour: BLUE }, { value: pct(f.since.spend), label: 'Candy budget', colour: ORANGE }, { value: pct(f.since.all), label: 'All prices', colour: GREY }],
    };
  },
  'candy-prices': (page) => {
    const c = page.candy, l = c.longRun;
    const years = Number(l.split.slice(0, 4)) - Number(l.from.slice(0, 4));
    const before = Math.round(l.candyBefore) === Math.round(l.allBefore)
      ? `both rose ${Math.round(l.candyBefore)}%`
      : `candy rose ${Math.round(l.candyBefore)}% and all prices ${Math.round(l.allBefore)}%`;
    return {
      title: page.title, source: 'BLS consumer price index',
      key: `Price change from ${month(l.split)} to ${month(c.month)}. In the ${years} years before, ${before}.`,
      figures: [{ value: pct(l.candyAfter), label: 'Candy and gum', colour: ORANGE }, { value: pct(l.allAfter), label: 'All consumer prices', colour: GREY }],
    };
  },
};

const images = load('insights').insights.map(({ slug }) => {
  const build = builders[slug];
  if (!build) throw new Error(`No link preview for insight ${slug}; add a builder to scripts/ogInsights.mjs`);
  const page = load(`insights/${slug}`), out = join(data, `og-${slug}.png`);
  // The page's source was down (no downloads were written): its card carries the title alone.
  return page.downloads.length ? { out, ...build(page) } : { out, title: page.title, source: 'USDA and BLS', key: page.summary, figures: [] };
});
// Headless Chrome now and then fails to start on a busy machine. That must not stop a data update, so each card gets
// three tries.
for (const image of images) for (let attempt = 1; ; attempt++) {
  try { renderOgImages({ name: 'US Food Price Monitor', icon: '🥕', url: 'kadoa.com/food-prices' }, [image]); break; } catch (error) { if (attempt === 3) throw error; }
}
