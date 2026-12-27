// Checks the prepared data against the pipeline's export before anything is published, and the built pages against both.
//   bun scripts/checkData.mjs           data only (part of `bun run publish`)
//   bun scripts/checkData.mjs --pages   the built pages in dist too (after `bun run build`)
//   add --sources to compare the prices on the pages with the publishers' own files: BLS and ERS downloads, and USDA's
//   Market News API (needs USDA_API_KEY or ~/.config/kadoa/usda-api-key, as the pipeline does)
//   add --published to fail when an address the live run has would disappear without a redirect
// Every mismatch is listed and the exit code is 1.
import { createReadStream, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { createGunzip } from 'node:zlib';
import { isToday, perUnit, perUnitLabel, priceStatus } from '../src/headline.mjs';
import { REDIRECTS, dateLabel, monthLabel, pageFiles, priced, quote, quoteShort, unitLabel } from '../src/model.mjs';

const AGENT = 'Kadoa datasets research bot';
const root = resolve(import.meta.dirname, '..'), data = join(root, 'public/data');
const flag = (name) => process.argv.includes(`--${name}`);
const problems = [];
const bad = (path, text) => problems.push(`${path}: ${text}`);
const load = async (name) => JSON.parse(await readFile(join(data, name), 'utf8'));
const dataset = process.env.FOOD_PRICES_DATASET_DIR;
if (!dataset) throw new Error('FOOD_PRICES_DATASET_DIR is not set');
const pointer = JSON.parse(await readFile(join(dataset, 'exports/latest.json'), 'utf8'));
const dir = join(dataset, 'exports', pointer.path), manifest = JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8'));

// 1. Every page the site lists has its data and every file it links to.
const routes = await load('routes.json'), pages = [];
for (const route of routes) {
  if (!existsSync(join(data, `${route.key}.json`))) { bad(route.path, 'has no page data'); continue; }
  const page = await load(`${route.key}.json`); pages.push({ route, page });
  // The link preview card is taken from public/ until it is published.
  for (const rel of pageFiles(page)) if (!existsSync(join(data, rel)) && !(rel === 'og-image.png' && existsSync(join(root, 'public/og-image.png')))) bad(route.path, `needs ${rel}, which the data build did not write`);
}
if (pages.length && pages[0].page.common.sourceRun !== manifest.runId) bad('/', `data was built from ${pages[0].page.common.sourceRun}, the newest export is ${manifest.runId}`);
const vercel = JSON.parse(await readFile(join(root, 'vercel.json'), 'utf8'));
for (const [from, to] of Object.entries(REDIRECTS)) {
  if (!vercel.redirects.some((r) => r.source === `/food-prices/commodity/${from}` && r.destination === `/food-prices/commodity/${to}`)) bad(`/food-prices/commodity/${from}`, 'merged page has no redirect in vercel.json');
  if (!routes.some((r) => r.key === `commodity/${to}`)) bad(`/food-prices/commodity/${from}`, `redirects to ${to}, which has no page`);
}

// 2. Every headline price against the export: figure, date, unit, publisher, and what the page calls it.
// A median across cities is worked out here, so it is checked by recomputing it; the city's quote behind it is checked instead.
const headlines = pages.flatMap(({ route, page }) => (page.kind === 'commodity' ? Object.entries({ ...page.headlines, ...(page.cityQuote ? { [page.cityQuote.kind]: page.cityQuote } : {}) }).filter(([, h]) => h).map(([kind, h]) => ({ path: route.path, page, kind, h })) : []));
const page = (kind) => pages.find((p) => p.page.kind === kind)?.page;
const retail = page('retail')?.rows ?? [], featured = page('home')?.featured ?? [];
const wanted = new Set([...headlines.map(({ h }) => h.seriesId), ...retail.map((r) => r.id), ...featured.map((f) => f.benchmark.id)]), rows = new Map();
for await (const line of createInterface({ input: createReadStream(join(dir, manifest.files.ndjson)).pipe(createGunzip()), crlfDelay: Infinity })) {
  const id = /"series_id":"([^"]+)"/.exec(line)?.[1];
  if (id && wanted.has(id)) rows.set(id, [...(rows.get(id) ?? []), JSON.parse(line)]);
}
const same = (a, b) => (a ?? null) === (b ?? null);
for (const { route, page } of pages.filter((p) => p.page.cities)) {
  const { rows: cities, date } = page.cities, h = page.headlines.trade, sorted = cities.map((c) => c.price).sort((a, b) => a - b), m = sorted.length;
  const middle = (sorted[Math.floor((m - 1) / 2)] + sorted[Math.floor(m / 2)]) / 2;
  if (m < 3 || h.date !== date || Math.abs(h.price.advertised_average - middle) > 0.0051) bad(route.path, `median ${h.price.advertised_average} of ${date} is not the middle of ${sorted.join(', ')}`);
  for (const c of cities) { const list = await load(`commodity/${page.summary.slug}.series.json`), s = list.find((x) => x.id === c.seriesId); if (!s?.market.startsWith(c.city) || s.package !== page.cities.package) bad(route.path, `${c.city} points to ${s?.market}, ${s?.package}`); }
}
const asOf = manifest.generatedAt.slice(0, 10);
const STAGES = { trade: ['Terminal', 'Shipping Point', 'Point of Sale - Eggs', 'Point of Sale - Poultry'], ad: ['Retail - Specialty Crops', 'Retail - Livestock/Poultry/Egg'], store: ['Retail - Consumer'] };
for (const { path, page, kind, h } of headlines) {
  const list = (rows.get(h.seriesId) ?? []).sort((a, b) => a.date.localeCompare(b.date)), row = list.find((r) => r.date === h.date);
  if (!row) { bad(path, `${kind} price of ${h.date} is not in the export`); continue; }
  for (const key of ['low', 'high', 'advertised_average']) if (!same(h.price[key], row[key])) bad(path, `${kind} ${key} ${h.price[key]} is ${row[key]} in the export`);
  const newer = list.filter((r) => r.date > h.date && priced(r) && !page.initialObservations.some((o) => o.date === r.date && (o.suspect || o.ambiguous)));
  if (newer.length) bad(path, `${kind} price is from ${h.date}, the export has ${newer.at(-1).date}`);
  if (h.source_id !== row.source_id || !STAGES[kind].includes(row.market_stage)) bad(path, `${kind} price comes from ${row.source_id}, ${row.market_stage}`);
  const sold = /^(per |each$)/i.test(row.dimensions.unit_sales ?? '') ? row.dimensions.unit_sales : null;
  if (h.unit !== unitLabel(row.package, sold)) bad(path, `unit "${h.unit}" for package "${row.package}"`);
  const per = perUnit({ package: row.package, sold, dimensions: row.dimensions });
  if (Boolean(per) !== Boolean(h.per) || (per && (h.per.label !== perUnitLabel(per) || Math.abs((h.per.price.low ?? h.per.price.advertised_average ?? h.per.price.high) * per.count - (row.low ?? row.advertised_average ?? row.high)) > 1e-6))) bad(path, `price per piece or pound does not follow from "${row.package}"`);
  if (h.status !== priceStatus(h.source_id, h.date, asOf) || h.today !== isToday(h.source_id, h.date, asOf)) bad(path, `status ${h.status} does not fit a price of ${h.date}`);
}

// The product a price is for: every word of its label must stand in the source row (or the food's own name).
const words = (v) => v.toLowerCase().match(/[a-z0-9]+/g) ?? [];
for (const { path, page: { summary }, kind, h } of headlines) {
  const row = rows.get(h.seriesId)?.find((r) => r.date === h.date); if (!row) continue;
  // A flag reads as its name (organic: Y), and "repack" says where it was repacked (Local, Enroute).
  const source = new Set(words(`${Object.entries(row.dimensions).map(([key, v]) => (key === 'repack' && v !== 'N/A' ? 'repacked' : /^y(es)?$/i.test(v) ? key : v)).join(' ')} ${row.commodity} ${summary.name} ${summary.singular} ${row.package}`));
  const extra = words(h.product).filter((w) => !source.has(w));
  if (extra.length) bad(path, `${kind} label "${h.product}" has ${extra.join(', ')}, which the source row does not say`);
}
// The other pages that quote prices: the overview, the list of foods and the grocery ads.
const bySlug = new Map(pages.filter((p) => p.page.kind === 'commodity').map((p) => [p.page.summary.slug, p.page]));
for (const f of featured) { const h = [...Object.values(bySlug.get(f.summary.slug)?.headlines ?? {}), bySlug.get(f.summary.slug)?.cityQuote].find((x) => x?.seriesId === f.benchmark.id), l = f.benchmark.latest; if (!h || h.date !== l.date || !['low', 'high', 'advertised_average'].every((k) => same(h.price[k], l[k]))) bad('/', `${f.summary.name} differs from its own page`); }
for (const r of page('home')?.ads?.rows ?? []) { const h = bySlug.get(r.slug)?.headlines.ad; if (!h || h.date !== r.date || (h.per?.price ?? h.price).advertised_average !== r.price || (h.per?.label ?? h.unit) !== r.unit) bad('/', `ad price of ${r.name} differs from its own page`); }
for (const item of page('commodities')?.items ?? []) {
  const p = bySlug.get(item.slug), l = item.latest;
  // The list shows the very price the food's page opens on.
  const lead = [...Object.values(p?.headlines ?? {}), p?.cityQuote].filter((h) => h && h.seriesId === p.initialSeriesId);
  if (lead.length && !lead.some((h) => h.date === l.date && h.source_id === item.source_id && h.status === item.status && ['low', 'high', 'advertised_average'].every((k) => same(h.price[k], l[k])))) bad('/commodities', `${item.name} differs from its own page`);
}
for (const r of retail) {
  const list = rows.get(r.id)?.filter((x) => x.date === r.date) ?? [], row = list[0];
  // USDA sometimes files two prices for one item and week; the page then shows none.
  if (new Set(list.map((x) => x.advertised_average)).size > 1) { if (r.price !== null) bad('/retail', `${r.product}, ${r.region}: ${r.price}, the export has two prices`); continue; }
  if (row?.advertised_average !== r.price || (row.dimensions.store_count ?? row.evidence?.store_count ?? null) != r.stores) bad('/retail', `${r.product}, ${r.region}: ${r.price} from ${r.stores} stores, export ${row?.advertised_average}`);
}

// 3. What the built pages say.
let read = 0;
if (flag('pages')) {
  const text = (html) => html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#x27;', "'").replace(/\s+/g, ' ');
  for (const { route, page } of pages) {
    const file = join(root, 'dist', route.path, 'index.html');
    if (!existsSync(file)) { bad(route.path, 'has no built page'); continue; }
    const html = await readFile(file, 'utf8'), title = /<title>(.*?)<\/title>/.exec(html)[1], description = /name="description" content="([^"]*)"/.exec(html)[1], body = text(html.slice(html.indexOf('<div id="root">')));
    read++;
    if (/noindex/.test(/name="robots" content="([^"]*)"/.exec(html)[1]) !== Boolean(route.noindex)) bad(route.path, 'robots tag does not follow the index rule');
    if (page.kind !== 'commodity') { if (/\btoday\b/i.test(`${title} ${description}`)) bad(route.path, 'says "today"'); continue; }
    const shown = Object.values(page.headlines).filter(Boolean);
    const lede = /<p class="lede">([\s\S]*?)<\/p>/.exec(html)[1];
    // A page opens on one price; the others sit in the table under the chart.
    const opening = shown.filter((x) => x.seriesId === page.initialSeriesId);
    if (shown.length && opening.length !== 1) bad(route.path, 'does not open on one of its headline prices');
    for (const h of opening) {
      // The opening line gives the price per pound or piece where the package states it, the figures give the package price.
      const figure = quote(h.per?.price ?? h.price).replace(/ (low|high) only$/, ''), when = /^(bls|ers)-/.test(h.source_id) ? monthLabel(h.date) : dateLabel(h.date);
      const name = { store: 'store price', ad: 'ad price', trade: 'wholesale|shipping point|quoted' }[h.kind];
      for (const [what, value] of [['price', figure], ['unit', h.per?.label ?? h.unit], ['date', when]]) if (!text(lede).includes(value)) bad(route.path, `opening text lacks the ${h.kind} ${what} ${value}`);
      if (!new RegExp(name, 'i').test(lede)) bad(route.path, `opening text does not say it is a ${h.kind} price`);
    }
    for (const h of shown) if (![h.price, h.per?.price].filter(Boolean).some((p) => body.includes(quoteShort(p)))) bad(route.path, `figures lack ${quoteShort(h.price)}`);
    const said = description.match(/\$[\d,.]*\d/g) ?? [], known = new Set(shown.flatMap((h) => [h.price, h.per?.price].filter(Boolean).flatMap((p) => quote(p).match(/\$[\d,.]*\d/g))));
    if (shown.length && !said.length) bad(route.path, 'description has no price');
    for (const v of said) if (!known.has(v)) bad(route.path, `description says ${v}, which is not a headline price`);
    for (const v of title.match(/\$[\d,.]*\d/g) ?? []) if (![...known].some((k) => Number(k.slice(1).replaceAll(',', '')) === Number(v.slice(1).replaceAll(',', '')))) bad(route.path, `title says ${v}, which is not a headline price`);
    if (/\btoday\b/i.test(`${title} ${description} ${lede}`) && !shown.some((h) => h.today)) bad(route.path, 'says "today" without a price of the day');
    if (shown.every((h) => h.source_id === 'bls-ap') && /USDA wholesale/i.test(`${title} ${description} ${body}`)) bad(route.path, 'calls a BLS store price USDA wholesale');
  }
}

// 4. The same prices in the publishers' own files.
const checked = { bls: 0, usda: 0 };
if (flag('sources')) {
  const get = async (url, headers = {}) => { const r = await fetch(url, { headers: { 'User-Agent': AGENT, ...headers }, signal: AbortSignal.timeout(120_000) }); if (!r.ok) throw new Error(`${url} HTTP ${r.status}`); return r; };
  const bls = new Map((await (await get('https://download.bls.gov/pub/time.series/ap/ap.data.3.Food')).text()).split('\n').slice(1).map((l) => l.split('\t').map((v) => v.trim())).map(([id, year, period, value]) => [`${id} ${year}-${period?.slice(1)}`, value]));
  for (const { path, h } of headlines.filter((x) => x.h.source_id === 'bls-ap')) {
    const row = rows.get(h.seriesId).find((r) => r.date === h.date), value = bls.get(`APU${row.dimensions.area_code}${row.dimensions.item_code} ${h.date.slice(0, 7)}`);
    checked.bls++; if (Number(value) !== h.price.advertised_average) bad(path, `BLS file says ${value} for ${h.date.slice(0, 7)}, page ${h.price.advertised_average}`);
  }
  const key = process.env.USDA_API_KEY?.trim() || (await readFile(process.env.USDA_API_KEY_FILE || join(homedir(), '.config/kadoa/usda-api-key'), 'utf8')).trim();
  const authorization = `Basic ${Buffer.from(`${key}:`).toString('base64')}`, reports = JSON.parse(await readFile(join(dataset, 'sources.json'), 'utf8'));
  const { normalize } = await import(join(dataset, 'normalize.ts'));
  for (const [id, list] of Map.groupBy(headlines.filter((x) => x.h.source_id.startsWith('usda-')), (x) => `${x.h.source_id} ${x.h.date}`)) {
    const [source_id, date] = id.split(' '), source = reports.find((r) => `usda-${r.id}` === source_id), [y, m, d] = date.split('-');
    // A weekly report is filed under its own date, a few days after the week it covers.
    const later = new Date(Date.parse(date) + 7 * 86400000).toISOString().slice(0, 10).split('-'), window = source.dateField === 'report_date' && !source.dateFrom && source.id !== 3647 ? `${m}/${d}/${y}` : `${m}/${d}/${y}:${later[1]}/${later[2]}/${later[0]}`;
    const body = await (await get(`https://marsapi.ams.usda.gov/services/v1.2/reports/${source.id}/${encodeURIComponent(source.section ?? 'Report Details')}?${new URLSearchParams({ q: `${source.dateField}=${window}` })}`, { Authorization: authorization })).json();
    const official = Map.groupBy(body.results.map((r) => normalize(r, source.id, { market_type: source.stage, dateFrom: source.dateFrom })), (r) => `${r.series_id} ${r.date}`);
    for (const { path, h } of list) {
      const found = official.get(`${h.seriesId} ${date}`) ?? []; checked.usda++;
      if (!found.some((r) => ['low', 'high', 'advertised_average'].every((k) => same(r[k], h.price[k])))) bad(path, `USDA report ${source.id} of ${date} has ${found.length ? found.map((r) => quote(r)).join(', ') : 'no such row'}, page ${quote(h.price)}`);
    }
  }
}

// 5. No address of the live run may vanish without a redirect.
if (flag('published')) {
  const cdn = process.env.BUNNY_CDN_BASE || 'https://kadoa-datasets.b-cdn.net', json = async (url) => (await fetch(url)).json();
  const live = await json(`${cdn}/food-prices/latest.json?v=${Date.now()}`), index = await json(`${cdn}${live.index}`);
  const now = new Set(routes.map((r) => `${r.key}.json`));
  for (const file of Object.keys(index.files).filter((f) => /^(commodity|insights)\/[a-z0-9-]+\.json$/.test(f))) if (!now.has(file) && !REDIRECTS[file.slice('commodity/'.length, -'.json'.length)]) bad(`/food-prices/${file.slice(0, -5)}`, 'is live today and has no page in this data');
}
console.log(JSON.stringify({ pages: pages.length, headlines: headlines.length, retailRows: retail.length, builtPagesRead: read, ...(flag('sources') ? { checkedAgainst: checked } : {}), mismatches: problems.length }));
for (const p of problems.slice(0, 50)) console.error(p);
if (problems.length) process.exit(1);
