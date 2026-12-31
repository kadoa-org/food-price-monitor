import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { createGunzip, gzipSync } from 'node:zlib';
import { buildDiffusion, buildIndex, indexSummary } from '../src/index-calc.mjs';
import { WEIGHTS, WEIGHTS_SOURCE, stratumOf } from '../src/cpi-weights.mjs';
import { CANDY_SERIES, buildCandy, candyCsv, candyHeadline, parseBls } from '../src/candy.mjs';
import { HALLOWEEN_TITLE, buildHalloween, halloweenCsv } from '../src/halloween.mjs';
import { COST_FILES, FRED_SERIES, buildCandyCosts, candyCostsCsv, parseFred } from '../src/candyCosts.mjs';
import { ALL_ITEMS, FOOD_AT_HOME, FOOD_INFLATION_FILES, FOOD_INFLATION_FOODS, FOOD_INFLATION_SLUG, GROCERY_STRATA, MIX_PAIRS, buildFoodInflation, foodInflationCsv, foodInflationHeadline } from '../src/foodInflation.mjs';
import { GROCERY_CATEGORIES, GROCERY_FILES, GROCERY_FOODS, GROCERY_INDEXES, buildGroceries, category, groceriesCsv, groceryHeadline, longMonth } from '../src/groceries.mjs';
import { midpoint, BASE, addDays, curated, familyFor, marketKey, newsFamilies, groupSeries, markonNews, movers, nearest, priced, reports, summarize, usdaNews, isRetail, unitLabel, quoteShort } from '../src/model.mjs';
import { HEADLINES, headlineOf, isIndexable, perUnit, perUnitLabel, perUnitQuote, pickHeadline, pickStore } from '../src/headline.mjs';
import { cityRows, nationalAd, pickNational } from '../src/national.mjs';
import { existsSync } from 'node:fs';
import { MENU_SLUG, MENU_TITLE, buildMenu, menuCsv } from '../src/menuCalories.mjs';
import { PROTEIN_FILES, PROTEIN_SLUG, PROTEIN_TITLE, buildProtein, proteinCsv } from '../src/protein.mjs';
import { JUICE_SLUG, JUICE_TITLE, buildJuice, juiceCsv } from '../src/orangeJuice.mjs';
import { BREAD_SLUG, BREAD_TITLE, breadCsv, buildBread } from '../src/breadWheat.mjs';
import { SODA_SLUG, SODA_TITLE, buildSoda, sodaCsv } from '../src/sodaPrices.mjs';
import { VALUE_SLUG, VALUE_TITLE, buildFoodValue, foodValueCsv } from '../src/foodValue.mjs';
import { SHRINK_SLUG, buildShrinkflation, shrinkflationCsv, shrinkflationTitle } from '../src/shrinkflation.mjs';
import { FARM_BUREAU_BLS_FILES, THANKSGIVING_SLUG, THANKSGIVING_SOURCES, buildThanksgiving, compareFarmBureau, thanksgivingCsv, thanksgivingPageTitle, turkeyNow } from '../src/thanksgiving.mjs';

const root = resolve(import.meta.dirname, '..');
// Sent to BLS and FRED, which refuse requests without a User-Agent. A generic name, never a person's contact.
const AGENT = 'Kadoa datasets research bot';
// The dataset pipeline lives outside this repository; point FOOD_PRICES_DATASET_DIR at its folder (a local .env works).
const dataset = process.env.FOOD_PRICES_DATASET_DIR;
if (!dataset) throw new Error('FOOD_PRICES_DATASET_DIR is not set; it must point at the food-prices dataset pipeline folder');
const pointer = JSON.parse(await readFile(join(dataset, 'exports/latest.json'), 'utf8'));
if (!/^[a-zA-Z0-9_.-]+$/.test(pointer.path)) throw new Error('Invalid export pointer');
const dir = join(dataset, 'exports', pointer.path);
const manifest = JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8'));
// Streams the gzip NDJSON export. Every food commodity becomes a page; the six curated ones are featured.
const rows = [];
// The Thanksgiving insight reads three grocery ad reports and the wholesale turkey report whole, including foods that
// have no commodity page.
const thanksgivingRows = [];
const familyByCommodity = new Map();
let total = 0;
for await (const line of createInterface({ input: createReadStream(join(dir, manifest.files.ndjson)).pipe(createGunzip()), crlfDelay: Infinity })) {
  if (!line) continue;
  total++;
  const row = JSON.parse(line);
  if (THANKSGIVING_SOURCES.includes(row.source_id)) thanksgivingRows.push(row);
  if (!familyByCommodity.has(row.commodity)) familyByCommodity.set(row.commodity, familyFor(row.commodity));
  if (familyByCommodity.get(row.commodity)) rows.push(row);
}
const wanted = new Map([...familyByCommodity.entries()].filter(([, f]) => f).map(([c, f]) => [c, f.slug]));
// Retail-only commodities have no price history to chart, so they get no page.
const wholesaleCommodities = new Set(rows.filter((r) => !isRetail(r.market_stage)).map((r) => r.commodity));
const families = [...curated, ...[...new Map([...familyByCommodity.values()].filter((f) => f?.auto && f.matches.some((m) => wholesaleCommodities.has(m))).map((f) => [f.slug, f])).values()].sort((a, b) => a.name.localeCompare(b.name))];
if (total !== manifest.rows) throw new Error(`Export row count mismatch: ${total} lines, manifest says ${manifest.rows}`);

// Market news merges two sources: USDA's own report comments (public domain, derived from the price records) and
// Markon crop updates from the Kadoa workflow (optional; attributed, short quotes only, never in downloads).
const newsPath = join(dataset, 'exports/news.json');
const newsFile = existsSync(newsPath) ? JSON.parse(await readFile(newsPath, 'utf8')) : null;
const markonItems = (newsFile?.articles ?? []).map((a) => ({ ...markonNews(a), families: newsFamilies(a, families) })).filter((a) => a.families.length);
const feed = [...markonItems];
const sourceUrl = (sourceId) => `https://mymarketnews.ams.usda.gov/viewReport/${sourceId.replace('usda-', '')}`;
const data = join(root, 'public/data');
await rm(data, { recursive: true, force: true });
for (const sub of ['commodity', 'series', 'downloads']) await mkdir(join(data, sub), { recursive: true });
const cell = (v) => { const text = typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? ''); return `"${(/^[=+@\-\t\r]/.test(text) ? "'" + text : text).replaceAll('"', '""')}"`; };
// Flat CSV: the product attributes people filter on become columns instead of a JSON blob.
const csvFields = ['date', 'period_start', 'period_end', 'commodity', 'market_stage', 'market', 'district', 'origin', 'variety', 'properties', 'size', 'grade', 'organic', 'qualifier', 'package', 'currency', 'low', 'high', 'mostly_low', 'mostly_high', 'advertised_average', 'comment', 'series_id', 'report_id'];
const flat = (r) => ({ ...r, district: r.dimensions.district, origin: r.dimensions.origin, variety: r.dimensions.var ?? r.dimensions.variety, properties: r.dimensions.properties, size: r.dimensions.item_size ?? r.dimensions.size, grade: r.dimensions.grade, organic: r.dimensions.organic, qualifier: r.dimensions.qualifier, report_id: r.source_id.replace('usda-', '') });
const na = (v) => (v === 'N/A' ? '' : v);
const toCsv = (list) => [csvFields.join(','), ...list.map((r) => { const f = flat(r); return csvFields.map((k) => cell(na(f[k]))).join(','); })].join('\n') + '\n';
// Page payloads carry a slim series list; product attributes travel with the series file, fetched on demand.
const meta = (s) => ({ id: s.id, v: s.v, source_id: s.source_id, market: s.market, stage: s.stage, origin: s.origin, package: s.package, ...(s.sold ? { sold: s.sold } : {}), product: s.product, lastDate: s.lastDate, latest: { date: s.latest.date, low: s.latest.low, high: s.latest.high, advertised_average: s.latest.advertised_average } });
// Series files carry only what changes per report; product attributes live once on the series. The observation id is
// derivable and unused by the site, reporting periods are written only when they differ from the report date, a null
// comment is omitted, and the report title moves to the series file because it never changes within a series.
const compact = ({ date, period_start, period_end, low, high, mostly_low, mostly_high, advertised_average, comment, ambiguous, suspect, cities, evidence }) => {
  const { report_title, ...rest } = evidence ?? {};
  return { date, ...(period_start !== date || period_end !== date ? { period_start, period_end } : {}), low, high, mostly_low, mostly_high, advertised_average, ...(comment ? { comment } : {}), ...(ambiguous ? { ambiguous } : {}), ...(suspect ? { suspect } : {}), ...(cities ? { cities } : { evidence: rest }) };
};
const seriesFile = (group) => JSON.stringify({ dimensions: group.dimensions, report_title: group.latest.evidence?.report_title ?? null, observations: compactAll(group.observations) });
// Series files live at fixed CDN paths shared across runs and are re-uploaded only when they change, so the file name
// carries a content version: the edge caches each version for a month and a changed file is a new path.
const version = (body) => createHash('sha256').update(body).digest('hex').slice(0, 12);
const compactAll = (list) => list.map(compact);
const lastDate = rows.map((r) => r.date).sort().at(-1);
const firstDate = rows.map((r) => r.date).sort()[0];
const newsCutoff = addDays(lastDate, -90);
// Prices are judged current or old as of the day this data was built, not the day of the newest report.
const asOf = manifest.generatedAt.slice(0, 10);
const common = { generatedAt: manifest.generatedAt, sourceRun: manifest.runId, lastDate, firstDate, totalRows: rows.length, datasetRows: manifest.rows, news: { markon: newsFile ? { fetchedAt: newsFile.fetchedAt, articles: markonItems.length, latest: markonItems[0]?.date ?? null } : null, since: newsCutoff } };
// Inputs of the Halloween candy insight, typed in from NRF's yearly releases and collected from a large US retailer with Kadoa.
const nrf = JSON.parse(await readFile(join(root, 'data/halloween/nrf-candy.json'), 'utf8'));
const shop = JSON.parse(await readFile(join(root, 'data/halloween/retailer-2026-10-25.json'), 'utf8'));
// BLS flat files, each fetched once per run: the all-items file feeds both the staples' inflation line and the candy
// index. A failed fetch stays failed for the run, so both consumers report it.
const blsFiles = new Map();
function blsText(path) {
  if (!blsFiles.has(path)) {
    blsFiles.set(path, fetch(`https://download.bls.gov/pub/time.series/${path}`, {
      // No Accept header: BLS answers 406 to text/plain for these files.
      headers: { 'User-Agent': AGENT },
      signal: AbortSignal.timeout(120_000),
    }).then((response) => { if (!response.ok) throw new Error(`BLS ${path} HTTP ${response.status}`); return response.text(); }));
  }
  return blsFiles.get(path);
}
// Halloween candy: NRF's planned candy spending per person celebrating (data/halloween, typed in from NRF's yearly
// releases) against the same BLS candy and all-items series each September, plus one day of retailer prices collected
// with Kadoa. BLS is the part that can fail, so it degrades like the candy block: logged, and the page says so.
let halloween = null;
try {
  const [food, allItems] = await Promise.all([blsText('cu/cu.data.11.USFoodBeverage'), blsText('cu/cu.data.1.AllItems')]);
  halloween = buildHalloween({ spend: nrf.values, candy: parseBls(food, [CANDY_SERIES.candy]).get(CANDY_SERIES.candy), all: parseBls(allItems, [CANDY_SERIES.all]).get(CANDY_SERIES.all), shop });
  await writeFile(join(data, 'downloads', 'halloween-candy.csv.gz'), gzipSync(halloweenCsv(halloween.rows)));
  console.error(JSON.stringify({ step: 'halloween', status: 'ok', ...halloween.figures }));
} catch (error) {
  console.error(JSON.stringify({ step: 'halloween', status: 'unavailable', error: error.message }));
}
// Why candy costs more, for the same insight: BLS's cost chain from cocoa imports to candy on the shelf, and IMF cocoa
// and sugar prices from FRED. Both sources sit outside the dataset, so like BLS above a failure is logged and the page
// drops those charts rather than failing the publish.
let costs = null;
try {
  const files = [...new Set(Object.values(COST_FILES))];
  const [texts, fred] = await Promise.all([
    Promise.all(files.map(blsText)),
    fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${Object.values(FRED_SERIES).join(',')}`, { headers: { 'User-Agent': AGENT }, signal: AbortSignal.timeout(60_000) })
      .then((response) => { if (!response.ok) throw new Error(`FRED HTTP ${response.status}`); return response.text(); }),
  ]);
  const bls = new Map(files.flatMap((f, i) => [...parseBls(texts[i], Object.keys(COST_FILES).filter((id) => COST_FILES[id] === f))]));
  costs = buildCandyCosts({ bls, fred: parseFred(fred, Object.values(FRED_SERIES)) });
  await writeFile(join(data, 'downloads', 'candy-costs.csv.gz'), gzipSync(candyCostsCsv(costs.rows)));
  console.error(JSON.stringify({ step: 'candy-costs', status: 'ok', month: costs.month, cocoa: costs.cocoa.month, sugar: costs.sugar.month, candyYear: costs.figures.candy.year, cocoaYear: costs.figures.cocoa.year }));
} catch (error) {
  console.error(JSON.stringify({ step: 'candy-costs', status: 'unavailable', error: error.message }));
}
// October 2026 food prices, for its insight: the month's change in the food indexes of the CPI release, the ten
// staples straight from the BLS average price file, which BLS updates on CPI day, and the food at home and away from
// home indexes. Like the candy blocks, a failure is logged and
// the page says the figures could not be loaded, rather than failing the daily publish.
let groceries = null;
try {
  const [prices, indexes] = await Promise.all([blsText(GROCERY_FILES.prices), blsText(GROCERY_FILES.indexes)]);
  groceries = buildGroceries({ prices: parseBls(prices, GROCERY_FOODS.map((f) => f.id)), indexes: parseBls(indexes, [...GROCERY_INDEXES, ...GROCERY_CATEGORIES].map((i) => i.id)) });
  await writeFile(join(data, 'downloads', 'grocery-prices-october-2026.csv.gz'), gzipSync(groceriesCsv(groceries)));
  console.error(JSON.stringify({ step: 'groceries', status: 'ok', month: groceries.month, compare: groceries.compare, categories: groceries.categories.map((c) => `${c.name} ${c.change}`) }));
} catch (error) {
  console.error(JSON.stringify({ step: 'groceries', status: 'unavailable', error: error.message }));
}
// Thanksgiving: wholesale turkey against its price in grocery ads, and the foods on a Thanksgiving table in this week's
// ads against the same week before Thanksgiving last year. Built from this run's export, so a week too thin to compare drops the insight for the run rather than
// failing the build.
let turkey = null;
try {
  turkey = buildThanksgiving(thanksgivingRows);
  // The Farm Bureau comparison needs BLS; without it the card drops and the rest of the insight stays.
  try {
    const fb = JSON.parse(await readFile(join(root, 'data/thanksgiving/farm-bureau-2026.json'), 'utf8'));
    const [prices, indexes] = await Promise.all([blsText(FARM_BUREAU_BLS_FILES.prices), blsText(FARM_BUREAU_BLS_FILES.indexes)]);
    const bls = new Map([...parseBls(prices, ['APU0000709112', 'APU0000702111']), ...parseBls(indexes, ['CUUR0000SAF11'])]);
    turkey.farmBureau = compareFarmBureau(turkey, fb, bls);
    console.error(JSON.stringify({ step: 'thanksgiving-farm-bureau', status: 'ok', blsMonth: turkey.farmBureau.blsMonth, rows: turkey.farmBureau.rows.map((r) => `${r.measure} ${r.change}% vs ${r.survey}%`) }));
  } catch (error) {
    console.error(JSON.stringify({ step: 'thanksgiving-farm-bureau', status: 'unavailable', error: error.message }));
  }
  await writeFile(join(data, 'downloads', `${THANKSGIVING_SLUG}.csv.gz`), gzipSync(thanksgivingCsv(turkey)));
  console.error(JSON.stringify({ step: 'thanksgiving', status: 'ok', week: turkey.latest, against: turkey.previous, turkey: turkeyNow(turkey), dropped: turkey.dropped, foods: turkey.foods.map((f) => `${f.name} ${f.change}%`) }));
} catch (error) {
  console.error(JSON.stringify({ step: 'thanksgiving', status: 'unavailable', error: error.message }));
}
// Fast food calories: the chains' menus as collected (src/menuItems.json), fixed until menu-nutrition/build.py runs again.
// Orange juice: yearly and monthly figures committed with the site, rebuilt by scripts/orangeJuice.mjs.
const juice = buildJuice(JSON.parse(await readFile(join(root, 'src/orangeJuice.json'), 'utf8')));
await writeFile(join(data, 'downloads', `${JUICE_SLUG}.csv.gz`), gzipSync(juiceCsv(juice)));
// Bread and wheat: the same, rebuilt by scripts/breadWheat.mjs.
const bread = buildBread(JSON.parse(await readFile(join(root, 'src/breadWheat.json'), 'utf8')));
await writeFile(join(data, 'downloads', `${BREAD_SLUG}.csv.gz`), gzipSync(breadCsv(bread)));
// Soda: the same, rebuilt by scripts/sodaPrices.mjs.
const soda = buildSoda(JSON.parse(await readFile(join(root, 'src/sodaPrices.json'), 'utf8')));
await writeFile(join(data, 'downloads', `${SODA_SLUG}.csv.gz`), gzipSync(sodaCsv(soda)));
const menu = buildMenu(JSON.parse(await readFile(join(root, 'src/menuItems.json'), 'utf8')));
await writeFile(join(data, 'downloads', `${MENU_SLUG}.csv.gz`), gzipSync(menuCsv(menu)));
console.error(JSON.stringify({ step: 'menu-calories', status: 'ok', chains: menu.menus.length, items: menu.items, compared: menu.pairs.length }));
// Protein cost: USDA's fixed food table (src/proteinFoods.json) priced with the current BLS average prices and indexes.
let protein = null;
try {
  const [{ foods }, prices, indexes] = await Promise.all([readFile(join(root, 'src/proteinFoods.json'), 'utf8').then(JSON.parse), blsText(PROTEIN_FILES.prices), blsText(PROTEIN_FILES.indexes)]);
  protein = buildProtein({ foods, prices, indexes });
  await writeFile(join(data, 'downloads', `${PROTEIN_SLUG}.csv.gz`), gzipSync(proteinCsv(protein)));
  console.error(JSON.stringify({ step: 'protein', status: 'ok', month: protein.month, foods: protein.rows.length, missing: protein.missing, medianGap: protein.check.median }));
} catch (error) {
  console.error(JSON.stringify({ step: 'protein', status: 'unavailable', error: error.message }));
}
// Calories and protein per dollar at Trader Joe's, from the committed run in src/traderJoes.json (scripts/traderJoes.mjs).
let value = null;
try {
  value = buildFoodValue(JSON.parse(await readFile(join(root, 'src/traderJoes.json'), 'utf8')));
  await writeFile(join(data, 'downloads', `${VALUE_SLUG}.csv.gz`), gzipSync(foodValueCsv(value)));
  console.error(JSON.stringify({ step: 'food-value', status: 'ok', month: value.month, foods: value.rows.length, products: value.products.length }));
} catch (error) {
  console.error(JSON.stringify({ step: 'food-value', status: 'unavailable', error: error.message }));
}
// Shrinkflation: the dataset pipeline's BLS comparison (shrinkflation/data.py writes exports/shrinkflation.json) and GAO's fixed figures. A missing or
// unreadable file drops the insight for the run rather than failing the build.
let shrink = null;
try {
  shrink = buildShrinkflation(JSON.parse(await readFile(join(dataset, 'exports', 'shrinkflation.json'), 'utf8')));
  await writeFile(join(data, 'downloads', `${SHRINK_SLUG}.csv.gz`), gzipSync(shrinkflationCsv(shrink)));
  console.error(JSON.stringify({ step: 'shrinkflation', status: 'ok', to: shrink.to, food: shrink.food, top: shrink.ranked.slice(0, 3).map((r) => `${r.name} ${r.share}%`) }));
} catch (error) {
  console.error(JSON.stringify({ step: 'shrinkflation', status: 'unavailable', error: error.message }));
}
// Grocery prices since October 2019 against overall inflation, for its insight: the food categories of the CPI, the
// food at home and all-items indexes, and the BLS average prices, each file fetched once for the run. A failure is
// logged and the page says so.
let foodInflation = null;
try {
  const [prices, food, all] = await Promise.all([FOOD_INFLATION_FILES.prices, FOOD_INFLATION_FILES.food, FOOD_INFLATION_FILES.all].map(blsText));
  const indexes = new Map([...parseBls(food, [FOOD_AT_HOME, ...GROCERY_STRATA.map((s) => s.id)]), ...parseBls(all, [ALL_ITEMS])]);
  foodInflation = buildFoodInflation({ prices: parseBls(prices, [...new Set([...FOOD_INFLATION_FOODS, ...MIX_PAIRS].map((f) => f.id ?? f.price))]), indexes });
  await writeFile(join(data, 'downloads', `${FOOD_INFLATION_SLUG}.csv.gz`), gzipSync(foodInflationCsv(foodInflation)));
  console.error(JSON.stringify({ step: 'food-inflation', status: 'ok', foodAtHome: foodInflation.foodAtHome.toFixed(2), inflation: foodInflation.inflation.toFixed(2), strata: foodInflation.strata.length, fasterCount: foodInflation.fasterCount, fasterShare: foodInflation.fasterShare.toFixed(1), foods: foodInflation.foods.length }));
} catch (error) {
  console.error(JSON.stringify({ step: 'food-inflation', status: 'unavailable', error: error.message }));
}
const GROCERY_SLUG = 'grocery-prices-october-2026';
const groceryTitle = groceries ? groceryHeadline(groceries) : 'US food prices in October 2026';
// The newest insight, announced in a banner under the navigation on every other page until the date given, as on the
// energy monitor. Decided here, before any page is written, so every page and its prerender carry it. The banner shows
// the insight's own title, so the link reads the same as the page it opens.
const ANNOUNCE = { slug: SODA_SLUG, until: '2027-01-31', text: SODA_TITLE };
if (new Date().toISOString().slice(0, 10) <= ANNOUNCE.until) common.announce = { key: `insights/${ANNOUNCE.slug}`, href: `${BASE}/insights/${ANNOUNCE.slug}`, title: ANNOUNCE.text };

const featured = [];
const moverCandidates = [];
const index = [];
const retailSeries = [];
// An ad average from a handful of stores says little: a 17-store item moves with one chain's promotion. The table lists
// such items after the rest and gives no change for them. The national bar is the one the Thanksgiving insight uses.
const MIN_AD_STORES = { national: 500, region: 100 };
// One row per advertised item and region for a given week, with the same-week comparisons USDA readers expect.
const retailRow = ({ s, family }, week) => {
  const latest = s.observations.findLast((o) => o.date <= week);
  if (!latest || latest.date !== week) return null;
  const weekAgo = nearest(s.observations, addDays(latest.date, -7), 3);
  const yearAgo = nearest(s.observations, addDays(latest.date, -364), 4);
  const price = latest.advertised_average; const yearPrice = yearAgo?.advertised_average ?? null;
  return { id: s.id, slug: family.slug, family: family.name, commodity: s.commodity, product: s.product, package: s.package, region: s.market, date: latest.date, price, stores: latest.evidence?.store_count ?? null, weekAgo: weekAgo?.advertised_average ?? null, yearAgo: yearPrice, yearChange: price && yearPrice ? ((price - yearPrice) / yearPrice) * 100 : null, count: s.count, ...((latest.evidence?.store_count ?? 0) < (/^national$/i.test(s.market) ? MIN_AD_STORES.national : MIN_AD_STORES.region) ? { few: true } : {}) };
};
// One benchmark per commodity is the basket: the product USDA quotes most consistently for that food, so the
// index tracks 291 foods rather than 69,000 packs of the same few.
const basket = [];
const breadthRows = [], storeRows = [], adRows = [];
// The ten foods with the largest weight in the CPI that BLS also prices on its own (relative importance, December
// 2025), by BLS average price item code. These are the prices a shopper actually pays, so they answer "is my
// grocery bill going up" in a way wholesale cartons cannot.
// No staple is also a wholesale benchmark on the home page: a store price next to a single market's wholesale quote
// for the same food reads as a contradiction when the two are different prices on different clocks.
const STAPLES = { 'FN1101': 'Soft drinks', '706111': 'Chicken', '710212': 'Cheese', 'FC3101': 'Beef steaks', '703112': 'Ground beef', '717311': 'Coffee', '709112': 'Whole milk', '702111': 'Bread', '701312': 'Rice', '708111': 'Eggs' };
// Staples are charted as the change since August 2019, the last months before the pandemic moved food prices, so the
// chart shows how far each price has come rather than one year's move measured from wherever it happened to be.
// A food BLS first priced later (coffee starts in October 2019) is measured from its first month.
const STAPLES_FROM = '2019-08-01';
// Every BLS average-price food with a price for each month since August 2019, for the staples ranking, which has
// room for far more rows than the ten small charts. Short names, because BLS names are specifications ("Steak,
// sirloin, USDA Choice, boneless"). Aggregates that repeat a listed item are left out (all uncooked ground beef,
// all ham, milk low-fat next to whole milk, soft drinks by the can next to the 2-liter bottle), so no food counts
// twice; the staples keep their chart names.
const RANKING = {
  ...STAPLES,
  // Beside American cheese, and chicken breast, two staple names need their specification to stay distinct.
  '710212': 'Cheddar cheese', '706111': 'Whole chicken',
  '703213': 'Chuck roast', '703613': 'Sirloin steak', '703511': 'Round steak', '703311': 'Round roast', '703111': 'Ground chuck',
  '703432': 'Beef for stew', '715211': 'Sugar', '718311': 'Potato chips', '712211': 'Iceberg lettuce', 'FL2101': 'Romaine lettuce',
  '702421': 'Cookies', 'FF1101': 'Chicken breast', 'FJ4101': 'Yogurt', '711415': 'Strawberries', '710411': 'Ice cream',
  '712112': 'Potatoes', '714233': 'Dried beans', '710211': 'American cheese', '701111': 'Flour', '704312': 'Boneless ham',
  '704212': 'Pork chops', '711411': 'Grapefruit', '711311': 'Oranges', '704111': 'Bacon', '706212': 'Chicken legs',
  '701322': 'Pasta', '711211': 'Bananas', '712311': 'Tomatoes', '711412': 'Lemons', 'FS1101': 'Butter',
};
// A food whose first price since the common month came more than two months later is not comparable over the period.
const RANKING_LATEST_BASE = '2019-10-31';
// Store vs wholesale: the BLS item and the wholesale source for the same product, from the month the BLS data starts.
const COMPARISONS = { eggs: { storeItem: '708111', wholesaleSource: 'ers-wholesale', product: 'Grade A large eggs' } };
const COMPARISON_FROM = '2019-01-01';
// A BLS series can appear under more than one commodity page, so each item code is counted once.
const stapleRows = new Map();
const rankingRows = new Map();
const summaries = [];
const slugs = families.map((f) => f.slug);
if (new Set(slugs).size !== slugs.length) throw new Error(`Two families share a slug: ${slugs.filter((s, i) => slugs.indexOf(s) !== i).join(', ')}`);
const byFamily = Map.groupBy(rows, (r) => wanted.get(r.commodity));
// Every BLS store price, for a food whose store price sits under another commodity (beef: ground beef).
const storeSeries = groupSeries(rows.filter((r) => r.source_id === 'bls-ap'));
for (const family of families) {
  const familyRows = byFamily.get(family.slug) ?? [];
  if (!familyRows.length) throw new Error(`No source data for ${family.name}`);
  const groups = groupSeries(familyRows, family.matches[0]);
  feed.push(...usdaNews(familyRows, family, newsCutoff, sourceUrl));
  for (const group of groups) { const body = seriesFile(group); group.v = version(body); await writeFile(join(data, 'series', `${group.id}.${group.v}.json`), body); }
  for (const group of groups.filter((g) => g.source_id === 'bls-ap' && RANKING[g.dimensions?.item_code] && !rankingRows.has(g.dimensions.item_code))) {
    const code = group.dimensions.item_code;
    const base = group.observations.find((o) => o.date >= STAPLES_FROM && o.advertised_average > 0);
    if (!base || base.date > RANKING_LATEST_BASE || !(group.latest.advertised_average > 0)) continue;
    rankingRows.set(code, {
      name: RANKING[code], slug: family.slug, seriesId: group.id, staple: Boolean(STAPLES[code]), date: group.latest.date,
      change: Number(((group.latest.advertised_average / base.advertised_average - 1) * 100).toFixed(2)),
    });
  }
  for (const group of groups.filter((g) => g.source_id === 'bls-ap' && STAPLES[g.dimensions?.item_code] && !stapleRows.has(g.dimensions.item_code))) {
    const latest = group.latest; const yearAgo = nearest(group.observations, addDays(latest.date, -365), 5);
    if (!yearAgo?.advertised_average) continue;
    const monthly = group.observations.filter((o) => o.date >= STAPLES_FROM && o.advertised_average > 0);
    const base = monthly[0];
    if (!base) continue;
    const pct = (price) => Number(((price / base.advertised_average - 1) * 100).toFixed(2));
    stapleRows.set(group.dimensions.item_code, {
      slug: family.slug, seriesId: group.id, name: STAPLES[group.dimensions.item_code], date: latest.date, price: latest.advertised_average,
      yearAgo: yearAgo.advertised_average, yearChange: (latest.advertised_average / yearAgo.advertised_average - 1) * 100,
      baseDate: base.date, basePrice: base.advertised_average, change: pct(latest.advertised_average), unit: unitLabel(group.package),
      points: monthly.map((o) => [o.date.slice(0, 7), pct(o.advertised_average), o.advertised_average]),
    });
  }
  // Store and wholesale prices for the same food, both monthly, so a page can chart what shoppers paid against what
  // wholesalers were paid. Only foods with a pair listed in COMPARISONS get one.
  const pair = COMPARISONS[family.slug];
  const storeGroup = pair && groups.find((g) => g.source_id === 'bls-ap' && g.dimensions?.item_code === pair.storeItem && g.dimensions?.area_code === '0000');
  const wholesaleGroup = pair && groups.find((g) => g.source_id === pair.wholesaleSource);
  const monthly = (g) => g.observations.filter((o) => o.date >= COMPARISON_FROM && o.advertised_average > 0).map((o) => [o.date.slice(0, 7), o.advertised_average]);
  if (pair && (!storeGroup || !wholesaleGroup)) throw new Error(`Comparison for ${family.name} is missing its ${storeGroup ? 'wholesale' : 'store'} series`);
  const comparison = pair ? { store: monthly(storeGroup), wholesale: monthly(wholesaleGroup), storeSeriesId: storeGroup.id, wholesaleSeriesId: wholesaleGroup.id, package: storeGroup.package, product: pair.product } : null;
  const csv = toCsv(familyRows);
  // A page offers wholesale and store prices, and the weekly ad prices too where a family asks for them or has nothing else.
  const trade = groups.filter((g) => !g.retail && g.stage !== 'Store price');
  const ads = groups.filter((g) => g.retail);
  const retailOnly = !groups.some((g) => !g.retail);
  const wholesale = retailOnly || family.ads ? [...groups] : groups.filter((g) => !g.retail);
  if (!wholesale.length) throw new Error(`No series for ${family.name}`);
  // The prices the page leads with (src/headline.mjs): wholesale, or national ads for meat, and the BLS store price. The
  // benchmark is the first of them, charted when the page opens.
  const rule = HEADLINES[family.slug] ?? {};
  const store = pickStore(rule.store ? storeSeries : groups, asOf, rule.store);
  const lead = trade.length ? pickHeadline(trade, lastDate, rule.series) : retailOnly || family.ads ? pickHeadline(ads, lastDate, rule.series) : null;
  const benchmark = lead ?? groups.find((g) => g.id === store?.id) ?? pickHeadline(groups, lastDate);
  const leadHeadline = headlineOf(benchmark, asOf), storeHeadline = store && store.id !== benchmark.id ? headlineOf(store, asOf) : null;
  // Beef and pork take their store price from ground beef and bacon, so its history is offered on their pages too.
  if (storeHeadline && !groups.includes(store)) { const body = seriesFile(store); store.v = version(body); await writeFile(join(data, 'series', `${store.id}.${store.v}.json`), body); }
  // The page opens on a national price where the food has one (src/national.mjs), and the overview and the food list show
  // the same one. The benchmark, one city's quote, stands in where there is none.
  const national = pickNational(family.slug, groups, benchmark, asOf, (g) => createHash('sha256').update(`national/${family.slug}/${g.product}/${g.package}/${g.sold ?? ''}`).digest('hex'));
  const usMedian = national?.series ?? null, usAd = nationalAd(family.slug, ads, asOf);
  if (usMedian) { const body = seriesFile(usMedian); usMedian.v = version(body); await writeFile(join(data, 'series', `${usMedian.id}.${usMedian.v}.json`), body); }
  const offered = [...wholesale, ...[storeHeadline && store, usMedian, usAd].filter((s) => s && !wholesale.some((w) => w.id === s.id))];
  const ownStore = storeHeadline && store;
  const opening = ownStore || usAd || usMedian || benchmark;
  const headlines = { trade: null, ad: null, store: storeHeadline, ...(leadHeadline ? { [leadHeadline.kind]: leadHeadline } : {}), ...(usMedian ? { trade: headlineOf(usMedian, asOf) } : {}), ...(usAd ? { ad: headlineOf(usAd, asOf) } : {}) };
  // Every kind of price side by side, each with its own change over a year, and the cities behind the wholesale median.
  // A city's own quote stands in for the median only while it is current.
  const sideBySide = [ownStore, usAd ?? (headlines.ad && benchmark), usMedian ?? (leadHeadline?.kind === 'trade' && leadHeadline.status === 'current' && benchmark)].filter(Boolean);
  const prices = ownStore || usAd || usMedian ? sideBySide.map((s) => ({ ...headlines[s.retail ? 'ad' : s.stage === 'Store price' ? 'store' : 'trade'], yearChange: summarize(s).yearChange })) : null;
  const cities = usMedian && { product: usMedian.product, package: usMedian.package, date: usMedian.lastDate, rows: cityRows(groups, national.benchmark, usMedian.lastDate, national.rule) };
  const dates = familyRows.map((r) => r.date).sort();
  const summary = { slug: family.slug, name: family.name, singular: family.singular, description: family.description, curated: !family.auto, emoji: family.emoji ?? null, rows: familyRows.length, seriesCount: wholesale.length, markets: new Set(wholesale.map((s) => `${s.stage}/${s.market}`)).size, stages: [...new Set(wholesale.map((s) => s.stage))].sort(), firstDate: dates[0], lastDate: dates.at(-1), retailSeries: ads.length, retailOnly, indexable: isIndexable(Object.values(headlines), groups.reduce((n, g) => n + g.observations.filter(priced).length, 0)), priceDate: leadHeadline?.date ?? null };
  summaries.push(summary);
  const wholesalePrice = usMedian ?? benchmark, bench = summarize(wholesalePrice), openingHeadline = headlineOf(opening, asOf), shown = summarize(opening);
  const entry = { summary, benchmark: { ...meta(wholesalePrice), retail: wholesalePrice.retail, per: headlineOf(wholesalePrice, asOf)?.per ?? null, ...bench, latest: compact(bench.latest), monthAgo: bench.monthAgo && compact(bench.monthAgo), yearAgo: bench.yearAgo && compact(bench.yearAgo), yearLow: bench.yearLow && compact(bench.yearLow), yearHigh: bench.yearHigh && compact(bench.yearHigh) } };
  // One price a week since 2019 for the line on an overview card, in the unit the card quotes.
  const cardPoints = (x, per) => { const weeks = new Map(); for (const r of x.observations) { const v = midpoint((per && perUnitQuote(r, per)) || r); if (r.date >= '2019-01-01' && typeof v === 'number') weeks.set(Math.floor(Date.parse(r.date) / 604_800_000), [r.date, Number(v.toFixed(3))]); } return [...weeks.values()].sort((a, b) => a[0].localeCompare(b[0])); };
  if (!family.auto && family.featured !== false) featured.push({ ...entry, points: cardPoints(wholesalePrice, perUnit(wholesalePrice)) });
  // Counts and movers are about wholesale prices of the past weeks: no store prices, no ads, nothing out of season.
  const isLive = leadHeadline?.kind === 'trade' && leadHeadline.status === 'current';
  if (isLive) basket.push({ ...benchmark, family: family.name });
  if (isLive && typeof bench.monthChange === 'number') breadthRows.push({ slug: family.slug, name: family.name, change: bench.monthChange });
  if (isLive) {
    // A median of other cities than a week ago would show a change nobody was charged, so it is not a move.
    const sameCities = !usMedian || bench.weekAgo?.cities === bench.latest.cities;
    const per = perUnit(wholesalePrice), each = (row) => (row ? (per && perUnitQuote(row, per)) || compact(row) : null);
    moverCandidates.push({ slug: family.slug, name: family.name, market: wholesalePrice.market, stage: wholesalePrice.stage, unit: per ? perUnitLabel(per) : unitLabel(wholesalePrice.package, wholesalePrice.sold), retail: wholesalePrice.retail, date: bench.latest.date, latest: each(bench.latest), weekAgo: each(bench.weekAgo), weekChange: sameCities ? bench.weekChange : null, recent: wholesalePrice.observations.filter((r) => priced(r) && r.date > addDays(lastDate, -30)).length });
  }
  // A store price borrowed from another food's page is counted there.
  if (store && groups.includes(store)) { const x = summarize(store); storeRows.push({ slug: family.slug, name: family.name, date: x.latest.date, change: typeof x.yearChange === 'number' ? x.yearChange : null }); }
  if (usAd) { const x = summarize(usAd), h = headlines.ad; adRows.push({ slug: family.slug, name: family.name, product: usAd.product, date: h.date, price: (h.per?.price ?? h.price).advertised_average, unit: h.per?.label ?? h.unit, yearChange: x.yearChange ?? null, stores: x.latest.evidence?.store_count ?? null, points: cardPoints(usAd, perUnit(usAd)) }); }
  index.push({ slug: family.slug, name: family.name, curated: !family.auto, product: opening.product, market: opening.market, stage: opening.stage, package: opening.package, sold: opening.sold, source_id: opening.source_id, status: openingHeadline?.status ?? null, per: openingHeadline?.per ?? null, latest: compact(shown.latest), yearAgo: shown.yearAgo && compact(shown.yearAgo), yearChange: shown.yearChange, matches: family.matches });
  await writeFile(join(data, 'commodity', `${family.slug}.json`), JSON.stringify({ kind: 'commodity', key: `commodity/${family.slug}`, title: `${family.singular} prices`, summary, headlines, ...(prices ? { prices, cities, cityQuote: leadHeadline } : {}), series: offered.filter((x) => marketKey(x) === marketKey(opening)).map(meta), seriesTotal: offered.length, initialSeriesId: opening.id, initialDimensions: opening.dimensions, initialReportTitle: opening.latest.evidence?.report_title ?? null, initialObservations: compactAll(opening.observations), comparison, common }));
  // The full product list loads after first paint; potatoes alone has close to 4,000 products.
  await writeFile(join(data, 'commodity', `${family.slug}.series.json`), JSON.stringify(offered.map(meta)));
  // Gzipped on disk rather than at upload time. These are the heaviest thing the site publishes, 758 MB of CSV
  // across 332 commodities with potatoes alone at 81 MB, and they compress by 86 per cent. Sending them raw made
  // a daily publish a gigabyte of upload, which is what kept failing on an ordinary connection.
  await writeFile(join(data, 'downloads', `${family.slug}.csv.gz`), gzipSync(csv));
  for (const s of groups.filter((g) => g.retail)) retailSeries.push({ s, family });
}
const sortFeed = (list) => [...list].sort((a, b) => b.date.localeCompare(a.date) || (a.source === 'Markon' ? -1 : 1) || a.title.localeCompare(b.title));
const familyFeed = (slug) => sortFeed(feed.filter((i) => i.families.includes(slug) && i.date >= newsCutoff)).slice(0, 30).map((i) => ({ ...i, notes: i.notes.filter((n) => !n.commodity || families.find((f) => f.slug === slug).news.test(n.commodity)) }));
for (const family of families) {
  const path = join(data, 'commodity', `${family.slug}.json`);
  const page = JSON.parse(await readFile(path, 'utf8'));
  await writeFile(path, JSON.stringify({ ...page, news: familyFeed(family.slug), common: { ...page.common, news: common.news } }));
}
// USDA publishes the weekly retail reports one by one through Friday, so a run that lands mid-release sees a new week
// holding only the first report (eggs alone on 2 October). The current week is the latest one with at least half
// the rows of the fullest recent week; a partial week shows up once the rest of its reports are in.
const retailCounts = [...Map.groupBy(retailSeries.flatMap(({ s }) => s.observations.filter((o) => o.date >= addDays(lastDate, -42)).map((o) => o.date)), (d) => d)].map(([date, list]) => [date, list.length]).sort(([a], [b]) => b.localeCompare(a));
const fullest = Math.max(0, ...retailCounts.slice(0, 5).map(([, n]) => n));
const retailWeek = retailCounts.find(([, n]) => n >= fullest / 2)?.[0] ?? null;
const currentRetail = (retailWeek ? retailSeries.map((x) => retailRow(x, retailWeek)).filter(Boolean) : []).sort((a, b) => a.family.localeCompare(b.family) || (b.stores ?? 0) - (a.stores ?? 0) || a.product.localeCompare(b.product));
const regions = [...new Set(currentRetail.map((r) => r.region))].sort((a, b) => (a === 'National' ? -1 : b === 'National' ? 1 : a.localeCompare(b)));
// The headline counts foods rather than averaging them. A count of how many rose and fell cannot be wrong in the
// way an unweighted average can: every figure in it is a comparison a reader can check on that commodity's page.
const breadth = {
  window: '4 weeks',
  asOf: lastDate,
  total: breadthRows.length,
  rose: breadthRows.filter((r) => r.change > 0).length,
  fell: breadthRows.filter((r) => r.change < 0).length,
  unchanged: breadthRows.filter((r) => r.change === 0).length,
};
// What shoppers pay leads the page: how many foods cost more in stores than a year earlier, and the largest move each way.
// Only foods priced in the latest month count, and only those with a price a year earlier.
const storeMonth = storeRows.map((r) => r.date).sort().at(-1) ?? null;
const storeMoves = storeRows.filter((r) => r.date === storeMonth && r.change !== null).sort((a, b) => b.change - a.change);
breadth.store = storeMoves.length ? { month: storeMonth, total: storeMoves.length, rose: storeMoves.filter((r) => r.change > 0).length, fell: storeMoves.filter((r) => r.change < 0).length, riser: storeMoves[0].change > 0 ? storeMoves[0] : null, faller: storeMoves.at(-1).change < 0 ? storeMoves.at(-1) : null } : null;
// Store staples against August 2019. Only the latest BLS month counts, so a staple BLS stopped publishing
// cannot sit in the headline with a stale price.
const staplesMonth = [...stapleRows.values()].map((r) => r.date).sort().at(-1) ?? null;
const staples = [...stapleRows.values()].filter((r) => r.date === staplesMonth);
// In CPI weight order, heaviest first. Spelled out because an object puts numeric keys like '706111' first, in number order.
const stapleOrder = ['Soft drinks', 'Chicken', 'Cheese', 'Beef steaks', 'Ground beef', 'Coffee', 'Whole milk', 'Bread', 'Rice', 'Eggs'];
staples.sort((a, b) => stapleOrder.indexOf(a.name) - stapleOrder.indexOf(b.name));
// Overall inflation over the same months, for the reference line in the staples ranking: CPI-U, all items, U.S. city
// average, not seasonally adjusted (CUUR0000SA0), from the BLS flat files the dataset's average prices come from.
// It is context, not a price, so a failure is a named degraded state: logged, and the ranking shows no line and says
// so, rather than failing the daily publish.
async function overallInflation(fromYm, toYm) {
  const values = parseBls(await blsText('cu/cu.data.1.AllItems'), ['CUUR0000SA0']).get('CUUR0000SA0');
  const from = values.get(fromYm), to = values.get(toYm);
  if (!from || !to) throw new Error(`CPI missing for ${!from ? fromYm : toYm}`);
  // The monthly index ships as its own file for the dashed inflation line on the store price charts.
  await writeFile(join(data, 'cpi.json'), JSON.stringify({ series: 'CUUR0000SA0', months: [...values].filter(([ym]) => ym >= '2019-01').sort(([a], [b]) => a.localeCompare(b)) }));
  return { series: 'CUUR0000SA0', from: fromYm, to: toYm, change: Number(((to / from - 1) * 100).toFixed(2)) };
}
let cpi = null;
// Store price charts fetch this file, so it always exists; with BLS down it is empty and they draw no inflation line.
await writeFile(join(data, 'cpi.json'), JSON.stringify({ series: 'CUUR0000SA0', months: [] }));
if (staplesMonth) {
  try {
    cpi = await overallInflation(STAPLES_FROM.slice(0, 7), staplesMonth.slice(0, 7));
    console.error(JSON.stringify({ step: 'cpi', status: 'ok', ...cpi }));
  } catch (error) {
    console.error(JSON.stringify({ step: 'cpi', status: 'unavailable', error: error.message }));
  }
}
// Candy prices (BLS CPI, candy and chewing gum) against all prices and pay, for the candy page and its insight. Like the
// inflation line it comes from BLS rather than the dataset, so a failure is a named degraded state: logged, and both
// pages say the figures could not be loaded, rather than failing the daily publish. The routes stay, so links hold.
let candy = null;
try {
  const [food, allItems, earnings] = await Promise.all([blsText('cu/cu.data.11.USFoodBeverage'), blsText('cu/cu.data.1.AllItems'), blsText('ce/ce.data.05b.TotalPrivate.AllEmployeeHoursAndEarnings')]);
  candy = buildCandy({
    candy: parseBls(food, [CANDY_SERIES.candy]).get(CANDY_SERIES.candy),
    all: parseBls(allItems, [CANDY_SERIES.all]).get(CANDY_SERIES.all),
    wages: parseBls(earnings, [CANDY_SERIES.wages]).get(CANDY_SERIES.wages),
  });
  await writeFile(join(data, 'downloads', 'candy-prices.csv.gz'), gzipSync(candyCsv(candy.rows)));
  console.error(JSON.stringify({ step: 'candy', status: 'ok', month: candy.month, ...candy.figures }));
} catch (error) {
  console.error(JSON.stringify({ step: 'candy', status: 'unavailable', error: error.message }));
}
// Insights: one page per analysis, newest first, so a link (Reddit, a newsletter) opens the chart with its own title.
// Each page carries only the data its own view needs. A published page keeps its address: when its source is down the
// page stays and says so (data null). `published` is the day the page first went live, `format` how the insights hub
// files it.
const sentenceList = (items) => items.join(', ').replace(/, ([^,]*)$/, ' and $1');
const INSIGHTS = [
  { slug: SODA_SLUG, published: '2026-12-31', format: 'chart', title: SODA_TITLE, summary: 'What a 12-pack of soda costs in US stores since 2018, against packaging costs, Coca-Cola and PepsiCo price increases, and aluminum tariffs.', data: { soda } },
  { slug: BREAD_SLUG, published: '2026-12-28', format: 'chart', title: BREAD_TITLE, summary: 'What the wheat in a pound of white bread is worth since 2000, how wheat and bread prices moved, and what else bakeries pay more for.', data: { bread } },
  { slug: JUICE_SLUG, published: '2026-12-27', format: 'chart', title: JUICE_TITLE, summary: "Florida's orange harvest since 1980, where US orange juice comes from now, and what juice and oranges cost in stores.", data: { juice } },
  { slug: VALUE_SLUG, published: '2026-12-23', format: 'chart', title: VALUE_TITLE, summary: "The calories and grams of protein a dollar buys at Trader Joe's, from flour to spinach, at the prices on its website in December 2026.", data: { value } },
  { slug: MENU_SLUG, published: '2026-12-22', format: 'chart', title: MENU_TITLE, summary: `Calories in ${menu.items.toLocaleString('en-US')} menu items at ${menu.menus.length} US fast food chains, and how ${menu.pairs.length} dishes changed since 2017.`, data: { menu } },
  { slug: PROTEIN_SLUG, published: '2026-12-21', format: 'chart', title: PROTEIN_TITLE, summary: protein ? `Protein content of ${protein.rows.length} foods against what 30 grams of that protein cost, from ${protein.rows[0].name.toLowerCase()} to ${protein.rows.at(-1).name.toLowerCase()}, at current US prices.` : 'Protein content of common foods against what 30 grams of that protein cost.', data: { protein } },
  { slug: SHRINK_SLUG, published: '2026-11-21', format: 'research', title: shrink ? shrinkflationTitle(shrink) : 'Shrinkflation in US grocery prices', summary: shrink ? `How much smaller packs added to US grocery prices since 2019, by aisle, from BLS and GAO data: about ${Math.round(shrink.food.share)}% overall, ${Math.round(shrink.ranked[0].share)}% for toilet paper and paper towels.` : 'How much smaller packs added to US grocery prices since 2019.', data: { shrink } },
  { slug: THANKSGIVING_SLUG, published: '2026-11-20', format: 'research', title: turkey ? thanksgivingPageTitle(turkey) : 'Thanksgiving dinner prices', summary: `The Farm Bureau's dinner survey against grocery ads and government prices for the same foods, and what turkey costs wholesale and in US grocery ads.`, data: { turkey } },
  { slug: FOOD_INFLATION_SLUG, published: '2026-11-12', format: 'chart', title: foodInflation ? foodInflationHeadline(foodInflation) : 'US grocery prices since 2019, compared with inflation', summary: foodInflation ? `Food categories making up ${Math.round(foodInflation.fasterShare)}% of grocery spending rose faster than inflation; ${sentenceList(foodInflation.strata.slice(-3).reverse().map((c) => c.name.toLowerCase()))} rose least.` : 'All 53 grocery categories in the CPI since October 2019, against overall inflation.', data: { foodInflation } },
  { slug: GROCERY_SLUG, published: '2026-11-11', format: 'chart', title: groceryTitle, summary: groceries ? `Over the month, beef rose ${category(groceries, 'Beef').change.toFixed(1)}%, fresh vegetables ${category(groceries, 'Fresh vegetables').change.toFixed(1)}% and eating out ${category(groceries, 'Eating out').change.toFixed(1)}%.` : 'October 2026 food prices from BLS.', data: { groceries } },
  // The slug stays, so links already shared keep working; the page now answers the question in its title.
  { slug: 'halloween-candy', published: '2026-10-25', format: 'research', title: HALLOWEEN_TITLE, downloads: [...(halloween ? ['halloween-candy'] : []), ...(costs ? ['candy-costs'] : [])], summary: costs ? `Cocoa costs have fallen since early 2025, yet candy prices are up ${costs.figures.candy.year.toFixed(1)}% on a year ago. Here is why.` : halloween ? `Since ${halloween.since}, candy prices rose ${Math.round(halloween.figures.since.candy)}% and planned candy spending per person ${Math.round(halloween.figures.since.spend)}%.` : 'Planned Halloween candy spending against candy prices since 2010.', data: { halloween, costs } },
  { slug: 'candy-prices', published: '2026-10-13', format: 'chart', title: candy ? candyHeadline(candy.longRun) : 'Candy prices against inflation', summary: 'Candy matched inflation from 1997 to 2022, then pulled ahead.', data: { candy } },
].map((i) => ({ downloads: Object.values(i.data)[0] ? [i.slug] : [], ...i }));
await mkdir(join(data, 'insights'), { recursive: true });
await writeFile(join(data, 'candy.json'), JSON.stringify({ kind: 'candy', key: 'candy', title: 'Candy prices', common, downloads: candy ? ['candy-prices'] : [], candy }));
await writeFile(join(data, 'insights.json'), JSON.stringify({ kind: 'insights', key: 'insights', title: 'Insights', common, insights: INSIGHTS.map(({ data, downloads, ...i }) => i) }));
for (const { data: payload, ...i } of INSIGHTS) await writeFile(join(data, 'insights', `${i.slug}.json`), JSON.stringify({ kind: 'insight', key: `insights/${i.slug}`, slug: i.slug, title: i.title, published: i.published, summary: i.summary, downloads: i.downloads, common, ...payload }));
// Only foods priced in the latest month are ranked, like the staples, so nothing sits in the ranking with a stale price.
const ranking = [...rankingRows.values()].filter((r) => r.date === staplesMonth).map(({ date, ...r }) => r).sort((a, b) => b.change - a.change);
console.error(JSON.stringify({ step: 'ranking', foods: ranking.length, listed: Object.keys(RANKING).length }));
breadth.staples = staples.length ? { month: staplesMonth, from: STAPLES_FROM.slice(0, 7), cpi, ranking, total: staples.length, higher: staples.filter((r) => r.change > 0).length, items: staples } : null;
if (staples.length !== Object.keys(STAPLES).length) console.error(JSON.stringify({ step: 'staples', status: 'partial', found: staples.map((r) => r.name) }));
// Half a year of the weekly share rising is enough to see a turn without the chart becoming the page.
breadth.trend = buildDiffusion(basket).slice(-26);
// Weighted by CPI category, the way BLS combines its basic indexes. Not shown on the site yet: it is kept in the
// data so it can be checked against the official figures before it earns a place on the page.
const { base: indexBase, points: indexPoints } = buildIndex(basket, { weights: WEIGHTS, stratumOf: (s) => stratumOf(s.family) });
const unweightedPoints = buildIndex(basket).points;
const priceIndex = { base: indexBase, weights: WEIGHTS_SOURCE, summary: indexSummary(indexPoints), points: indexPoints.slice(-105), unweighted: unweightedPoints.slice(-105) };
console.error(JSON.stringify({ step: 'index', base: indexBase, weeks: indexPoints.length, latest: priceIndex.summary }));
// The store prices that moved most over the year, five each way.
const storeRanked = storeRows.filter((r) => r.date === breadth.store?.month && r.change !== null).sort((a, b) => b.change - a.change);
const storeMovers = { up: storeRanked.filter((r) => r.change > 0).slice(0, 5), down: storeRanked.filter((r) => r.change < 0).slice(-5) };
await writeFile(join(data, 'home.json'), JSON.stringify({ kind: 'home', key: 'home', title: 'US Food Price Monitor', common, breadth: { ...breadth, staples: breadth.staples && { ...breadth.staples, ranking: undefined }, movers: storeMovers }, index: priceIndex, featured: featured.map(({ benchmark: { sparkline, ...benchmark }, ...f }) => ({ ...f, benchmark })), insights: INSIGHTS.slice(0, 3).map(({ slug, title, summary, published }) => ({ slug, title, summary, published })), movers: movers(moverCandidates, lastDate), ads: { week: retailWeek, rows: adRows.sort((a, b) => (b.stores ?? 0) - (a.stores ?? 0)).slice(0, 6) }, news: sortFeed([...sortFeed(feed.filter((i, n) => i.source === 'Markon' && feed.findIndex((x) => x.title === i.title && x.date === i.date) === n)).slice(0, 3), ...sortFeed(feed.filter((i) => i.source === 'USDA')).slice(0, 3)]).map(({ notes, ...i }) => i) }));
await writeFile(join(data, 'retail.json'), JSON.stringify({ kind: 'retail', key: 'retail', title: 'Retail prices', common, staples: breadth.staples, week: retailWeek, regions, rows: currentRetail }));
const sources = manifest.sources.map((s) => ({ ...s, ...(reports[s.source_id] ?? { name: s.source_id, stage: 'Unknown', cadence: 'Unknown' }), reportId: s.source_id.replace('usda-', ''), commodities: s.commodities.length }));
await writeFile(join(data, 'about.json'), JSON.stringify({ kind: 'about', key: 'about', title: 'About the data', common, sources, commodityCount: families.length, commodities: summaries.filter((c) => c.curated) }));
await writeFile(join(data, 'commodities.json'), JSON.stringify({ kind: 'commodities', key: 'commodities', title: 'Commodities', common, items: index }));
await writeFile(join(data, 'routes.json'), JSON.stringify([{ path: BASE, key: 'home' }, { path: `${BASE}/commodities`, key: 'commodities' }, ...summaries.map((f) => ({ path: `${BASE}/commodity/${f.slug}`, key: `commodity/${f.slug}`, ...(f.indexable ? {} : { noindex: true }) })), { path: `${BASE}/retail`, key: 'retail' }, { path: `${BASE}/candy`, key: 'candy' }, { path: `${BASE}/insights`, key: 'insights' }, ...INSIGHTS.map((i) => ({ path: `${BASE}/insights/${i.slug}`, key: `insights/${i.slug}` })), { path: `${BASE}/about`, key: 'about' }]));
console.log(JSON.stringify({ indexable: summaries.filter((s) => s.indexable).length, news: feed.length, markon: markonItems.length, rows: rows.length, datasetRows: manifest.rows, commodities: summaries.length, retailRows: currentRetail.length, sourceRun: manifest.runId, lastDate }));
