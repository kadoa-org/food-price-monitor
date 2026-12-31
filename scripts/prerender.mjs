import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { createServer } from 'vite';
import { longMonth } from '../src/groceries.mjs';
import { headlineDescription, headlineTitle } from '../src/headline.mjs';
import { download, fileUrl, pageFiles, sourceLink } from '../src/model.mjs';
const root = resolve(import.meta.dirname, '..'); const dist = join(root, 'dist/food-prices');
const SITE = 'https://www.kadoa.com';
const template = await readFile(join(dist, 'index.html'), 'utf8');
// Data comes from the local pipeline output when present, otherwise from the published run on the CDN (Vercel builds).
const CDN = process.env.BUNNY_CDN_BASE || 'https://kadoa-datasets.b-cdn.net';
const local = join(root, 'public/data');
let dataPath = '/food-prices/data'; let sharedPath = dataPath; let load; let fileOf = null; let runId = 'local';
if (process.env.DATA_SOURCE !== 'cdn' && existsSync(join(local, 'routes.json'))) {
  load = async (name) => JSON.parse(await readFile(join(local, `${name}.json`), 'utf8'));
} else {
  // The pointer is read from Bunny storage with a read-only password when available (never cached), otherwise from
  // the CDN edge. Data files come from the CDN either way; run folders are immutable so caching cannot mix runs.
  const storageKey = process.env.BUNNY_STORAGE_READONLY_KEY;
  const pointerUrl = storageKey
    ? `https://${process.env.BUNNY_STORAGE_HOST || 'ny.storage.bunnycdn.com'}/${process.env.BUNNY_STORAGE_ZONE || 'kadoa-datasets'}/food-prices/latest.json`
    : `${CDN}/food-prices/latest.json?v=${Date.now()}`;
  const res = await fetch(pointerUrl, { headers: storageKey ? { AccessKey: storageKey } : { 'Cache-Control': 'no-cache' } });
  if (!res.ok) throw new Error(`Cannot read data pointer (${storageKey ? 'storage' : 'CDN'}): HTTP ${res.status}`);
  const pointer = await res.json(); runId = pointer.runId; dataPath = `${CDN}${pointer.base}`; sharedPath = `${CDN}${pointer.shared ?? pointer.base}`;
  console.log(`Building from published run ${pointer.runId} (${pointer.lastDate}) via ${storageKey ? 'storage' : 'CDN'} pointer`);
  // The run folder holds only the run's index: every file it published, by name, to its content-addressed path.
  const index = await fetch(`${CDN}${pointer.index}`).then((r) => { if (!r.ok) throw new Error(`Cannot read run index: HTTP ${r.status}`); return r.json(); });
  fileOf = (rel) => { if (!index.files[rel]) throw new Error(`Run ${pointer.runId} has no ${rel}`); return `${CDN}${index.files[rel]}`; };
  load = async (name) => { const r = await fetch(fileOf(`${name}.json`)); if (!r.ok) throw new Error(`Cannot read ${name}: HTTP ${r.status}`); return r.json(); };
}
const routes = await load('routes');
const server = await createServer({ root, server: { middlewareMode: true }, appType: 'custom' });
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fmt = (n) => Number(n).toLocaleString('en-US');
const absolute = (path) => (path.startsWith('http') ? path : SITE + path);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (iso) => { const [y, m, d] = iso.split('-'); return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`; };
// Search results cut titles at about 60 characters and descriptions at about 155, so each text is written in versions from
// full to short and the first that fits is used.
const fit = (max, ...options) => { const text = options.find((t) => t && t.length <= max); if (!text) throw new Error(`No version fits ${max} characters: ${options.at(-1)}`); return text; };
const ORG = { '@type': 'Organization', name: 'Kadoa', url: SITE };
const PUBLIC_DOMAIN = 'https://www.usa.gov/government-works';
const pct = (v) => `${v.toFixed(1)}%`;
// Insight titles for search, where the page's own headline is too long, and their descriptions.
const INSIGHT_SEO = {
  'us-soda-prices': (p) => { const f = p.soda.figures; return { title: ['Why Soda Got More Expensive: 12-Pack Prices Since 2018'], description: [`A 12-pack of soda cost $${f.now.toFixed(2)} on average over the past year, up ${Math.round(f.rise)}% from $${f.base.toFixed(2)} in ${p.soda.baseYear}. Costs, Coca-Cola and PepsiCo price increases, and tariffs. Free CSV.`], keywords: ['soda prices', '12-pack of soda price', 'why is soda so expensive'] }; },
  'wheat-share-of-bread-price': (p) => { const { now, base } = p.bread.figures; return { title: ['Wheat Prices vs. Bread Prices: How Much of a Loaf Is Wheat?'], description: [`The wheat in a pound of white bread was worth ${Math.round(now.wheat * 100)} cents in ${now.year}, as in ${base.year}. Bread went from $${base.price.toFixed(2)} to $${now.price.toFixed(2)}. Charts and free CSV.`], keywords: ['wheat price vs bread price', 'bread prices', 'cost of wheat in bread'] }; },
  'us-orange-production': (p) => ({ title: ["Florida's Orange Harvest and US Orange Juice Prices"], description: [`Florida's orange harvest fell ${Math.round(-p.juice.figures.boxes)}% from ${Math.round(p.juice.figures.before.boxes)} million boxes in 2003–04 to ${Math.round(p.juice.figures.now.boxes)} million. Groves, imports and juice prices in charts. Free CSV.`], keywords: ['Florida orange production', 'Florida orange harvest', 'orange juice prices'] }),
  'fast-food-calories': (p) => ({ title: ['Calories in Fast Food Menu Items by Chain'], description: [`Calories in ${fmt(p.menu.items)} menu items at ${p.menu.menus.length} US fast food chains, from Subway to Taco Bell, and what changed since 2017. Charts, table and free CSV.`], keywords: ['fast food calories', 'calories by fast food chain', 'menu calories'] }),
  'calories-and-protein-per-dollar': (p) => ({ title: ["Calories and Protein per Dollar at Trader Joe's"], description: p.value && [`Most calories per dollar at Trader Joe's: ${p.value.rows.slice(0, 3).map((r) => `${r.name.toLowerCase()} (${fmt(Math.round(r.kcal))})`).join(', ')}. ${fmt(p.value.products.length)} products compared. Free CSV.`], keywords: ["Trader Joe's calories per dollar", 'cheapest calories', 'protein per dollar'] }),
  'protein-cost-by-food': (p) => ({ title: ['Cheapest Protein Sources: Cost per 30 g for 48 US Foods'.replace('48', p.protein?.rows.length ?? 48)], description: p.protein && [`30 grams of protein costs least from ${p.protein.rows.slice(0, 3).map((r) => `${r.name.toLowerCase()} ($${r.cost.toFixed(2)})`).join(', ')}. Protein density and cost for ${p.protein.rows.length} foods.`], keywords: ['cheapest protein sources', 'cost per gram of protein', 'protein density'] }),
  'shrinkflation-2026': (p) => ({ title: ['Shrinkflation 2026: How Much It Added to US Grocery Prices'], description: p.shrink && [`Smaller packs added ${p.shrink.food.added.toFixed(1)} points to the ${Math.round(p.shrink.food.published)}% rise in US grocery prices since 2019. Shares by aisle, from BLS and GAO data.`], keywords: ['shrinkflation', 'shrinkflation 2026', 'grocery shrinkflation data'] }),
  'thanksgiving-prices': (p) => ({ title: [p.title, `Thanksgiving Dinner Cost ${p.turkey?.year ?? ''}: Survey vs. Grocery Prices`.replace('  ', ' ')], description: p.turkey && [p.turkey.farmBureau && `The Farm Bureau put Thanksgiving dinner for 10 at $${p.turkey.farmBureau.total.price.toFixed(2)} in ${p.turkey.year}, up ${p.turkey.farmBureau.total.change}%. How grocery ads and government prices compare.`, 'Turkey and Thanksgiving food prices in US grocery ads against a year earlier, and what turkey costs wholesale.'], keywords: ['thanksgiving dinner cost 2026', 'turkey prices 2026', 'wholesale turkey price'] }),
  'food-prices-against-inflation-since-2019': (p) => ({ title: [p.title, 'US Grocery Prices Since 2019 Against Inflation'], description: p.foodInflation && [`US grocery prices rose ${Math.round(p.foodInflation.foodAtHome)}% from ${longMonth(p.foodInflation.from)} to ${longMonth(p.foodInflation.to)}, all prices ${Math.round(p.foodInflation.inflation)}%. ${p.foodInflation.strata.length} food categories compared, from BLS data.`], keywords: ['food inflation', 'grocery prices since 2019'] }),
  'grocery-prices-october-2026': (p) => { const c = (n) => p.groceries.categories.find((x) => x.name === n).change; return { title: [p.title, 'US Food Prices in October 2026'], description: p.groceries && [`US food prices rose ${pct(c('All food'))} in October 2026: groceries ${pct(c('Groceries'))}, eating out ${pct(c('Eating out'))}, beef ${pct(c('Beef'))}. Charts and free CSV from BLS data.`], keywords: ['food prices october 2026', 'cpi october 2026 food'] }; },
  'halloween-candy': (p) => ({ title: ['Why Is Candy So Expensive This Halloween?'], description: p.costs && [`US candy prices are up ${pct(p.costs.figures.candy.year)} on a year ago, though cocoa import prices are down ${Math.round(-p.costs.figures.cocoa.fromPeak)}% from their peak. What drives the gap, in charts.`], keywords: ['why is candy so expensive', 'halloween candy prices', 'cocoa prices'] }),
  'candy-prices': (p) => ({ title: [p.title, 'Candy Prices Against Inflation Since 1997'], description: p.candy && [`From 1997 to 2022 US candy prices rose ${Math.round(p.candy.longRun.candyBefore)}% and all prices ${Math.round(p.candy.longRun.allBefore)}%. Since then candy is up ${Math.round(p.candy.longRun.candyAfter)}%, all prices ${Math.round(p.candy.longRun.allAfter)}%.`], keywords: ['candy prices', 'candy inflation'] }),
};
// The title, description, canonical address and structured data of a page, and the day its content last changed where
// that is known (the newest report it shows, or the day an insight was published).
function seo(page, path, image) {
  const c = page.common; const canonical = `${SITE}${path}`;
  const crumbs = [{ name: 'US Food Price Monitor', url: `${SITE}/food-prices` }];
  let title, description, ld, lastmod = null;
  if (page.kind === 'home') {
    lastmod = c.lastDate;
    title = 'US Food Prices: Wholesale and Store Prices, Updated Daily';
    description = fit(155, `US food prices to ${day(c.lastDate)}: wholesale prices for ${page.breadth.total} foods, store prices for staples and weekly grocery ads, from USDA and BLS. Charts and CSV.`, 'US wholesale, store and grocery ad food prices from USDA and BLS, updated daily, with charts and free CSV downloads.');
    ld = [{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'US Food Price Monitor', url: canonical, description, publisher: ORG }];
  } else if (page.kind === 'commodity') {
    const s = page.summary, short = page.title.replace(/ prices$/, ''), h = page.headlines;
    lastmod = s.lastDate;
    title = headlineTitle(short, h); description = headlineDescription(short, h);
    crumbs.push({ name: 'Commodities', url: `${SITE}/food-prices/commodities` }, { name: s.name, url: canonical });
    const publishers = [...new Set([h.trade, h.ad, h.store].filter(Boolean).map((x) => sourceLink(x.source_id).href))];
    ld = [{ '@context': 'https://schema.org', '@type': 'Dataset', name: `${short} prices in the United States`, description: description.length >= 50 ? description : `${description} Price history for every market and product.`, url: canonical, keywords: [`${short.toLowerCase()} prices`, `${short.toLowerCase()} price chart`], temporalCoverage: `${s.firstDate}/${s.lastDate}`, spatialCoverage: 'United States', license: PUBLIC_DOMAIN, isBasedOn: publishers, creator: ORG, dateModified: s.lastDate, distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: absolute(fileUrl(c, download(s.slug))) }] }];
  } else if (page.kind === 'commodities') {
    lastmod = c.lastDate;
    title = `US Food Prices by Commodity: ${fmt(page.items.length)} Foods`;
    description = `Latest US price, date and change over a year for ${fmt(page.items.length)} foods, from fruit and vegetables to meat, eggs and dairy. USDA and BLS data.`;
    crumbs.push({ name: 'Commodities', url: canonical });
    ld = [{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Commodities', url: canonical, numberOfItems: page.items.length, itemListElement: page.items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, url: `${SITE}/food-prices/commodity/${it.slug}` })) }];
  } else if (page.kind === 'retail') {
    lastmod = page.week;
    title = fit(60, page.week && `US Grocery Ad Prices, Week Ending ${day(page.week)}`, 'US Grocery Ad Prices by Region');
    description = fit(155, `What US supermarkets advertised for produce, meat and eggs${page.week ? ` in the week ending ${day(page.week)}` : ''}, by region, against a week and a year earlier. USDA survey.`);
    crumbs.push({ name: 'Retail prices', url: canonical });
    ld = [{ '@context': 'https://schema.org', '@type': 'WebPage', name: title, url: canonical, description, ...(page.week ? { dateModified: page.week } : {}) }];
  } else if (page.kind === 'candy') {
    const f = page.candy?.figures;
    title = 'Candy Prices: US Price Index Against Inflation and Pay';
    description = fit(155, f && `US candy prices are up ${Math.round(f.candySince)}% since August 2019, all consumer prices ${Math.round(f.allSince)}% and hourly pay ${Math.round(f.wagesSince)}%. Monthly BLS index with free CSV.`, 'The US price index for candy and chewing gum from BLS, against all consumer prices and hourly pay.');
    crumbs.push({ name: 'Candy prices', url: canonical });
    ld = [{ '@context': 'https://schema.org', '@type': 'Dataset', name: 'US candy and chewing gum price index (BLS CPI)', description, url: canonical, keywords: ['candy prices', 'candy price index', 'candy inflation'], spatialCoverage: 'United States', license: PUBLIC_DOMAIN, isBasedOn: 'https://www.bls.gov/cpi/', creator: ORG }];
  } else if (page.kind === 'insights') {
    title = 'Food Price Insights: Charts and Analysis';
    lastmod = page.insights[0].published;
    description = `${page.insights.length} analyses of US food prices from USDA and BLS data: protein cost, shrinkflation, Thanksgiving dinner, candy and grocery inflation.`;
    crumbs.push({ name: 'Insights', url: canonical });
    ld = [{ '@context': 'https://schema.org', '@type': 'ItemList', name: title, url: canonical, numberOfItems: page.insights.length, itemListElement: page.insights.map((i, n) => ({ '@type': 'ListItem', position: n + 1, name: i.title, url: `${SITE}/food-prices/insights/${i.slug}` })) }];
  } else if (page.kind === 'insight') {
    const text = INSIGHT_SEO[page.slug]?.(page) ?? {};
    lastmod = page.published;
    title = fit(60, ...(text.title ?? [page.title])); description = fit(155, ...(text.description || []), page.summary, page.summary.split(/(?<=\.) /)[0], `${title}.`);
    crumbs.push({ name: 'Insights', url: `${SITE}/food-prices/insights` }, { name: page.title, url: canonical });
    ld = [{ '@context': 'https://schema.org', '@type': 'Article', headline: page.title, description, url: canonical, mainEntityOfPage: canonical, image: [image], datePublished: page.published, ...(text.keywords ? { keywords: text.keywords } : {}), author: ORG, publisher: ORG }];
  } else if (page.kind === 'about') {
    title = 'About the US Food Price Data: Sources and Methods';
    description = 'Where the food prices come from, what wholesale, store and grocery ad prices mean, and how gaps, misprints and corrections are handled.';
    crumbs.push({ name: 'About the data', url: canonical });
    ld = [{ '@context': 'https://schema.org', '@type': 'WebPage', name: title, url: canonical, description }];
  } else {
    title = 'Page Not Found: US Food Price Monitor'; description = 'This address has no page. Find a food in the list of all commodities.'; ld = [];
  }
  if (crumbs.length > 1) ld.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((cr, i) => ({ '@type': 'ListItem', position: i + 1, name: cr.name, item: cr.url })) });
  return { title: fit(60, title), description: fit(155, description), canonical, ld, lastmod };
}
// The insight feed kadoa.com/insights reads, one entry per insight page.
const insightFeed = (list) => ({ version: 1, site: { key: 'food-prices', name: 'US Food Price Monitor', url: `${SITE}/food-prices` }, items: list });
try {
  const { render } = await server.ssrLoadModule('/src/render.jsx');
  const entries = [], feed = [];
  const write = async (page, path, file, { index = true } = {}) => {
    // Every insight has its own link preview from scripts/ogInsights.mjs; other pages share the site card, which a
    // published run carries and a local build takes from public/.
    const image = page.kind !== 'insight' && !fileOf ? `${SITE}/food-prices/og-image.png` : absolute(page.kind === 'notfound' ? fileOf('og-image.png') : fileUrl(page.common, page.kind === 'insight' ? `og-${page.slug}.png` : 'og-image.png'));
    const { title, description, canonical, ld, lastmod } = seo(page, path, image);
    const known = page.kind !== 'notfound';
    const head = `<meta property="og:type" content="${page.kind === 'insight' ? 'article' : 'website'}"/><meta property="og:site_name" content="US Food Price Monitor"/><meta property="og:title" content="${esc(title)}"/><meta property="og:description" content="${esc(description)}"/>${known ? `<meta property="og:url" content="${canonical}"/>` : ''}<meta property="og:image" content="${image}"/><meta property="og:image:width" content="1200"/><meta property="og:image:height" content="630"/><meta name="twitter:card" content="summary_large_image"/><meta name="twitter:title" content="${esc(title)}"/><meta name="twitter:description" content="${esc(description)}"/><meta name="twitter:image" content="${image}"/><meta name="robots" content="${index ? 'index,follow,max-image-preview:large' : 'noindex,follow'}"/><script defer src="/food-prices/visit.js"></script>${ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o).replaceAll('<', '\\u003c')}</script>`).join('')}`;
    const html = template.replace(/<title>.*?<\/title>/, () => `<title>${esc(title)}</title>`).replace(/<meta name="description" content="[^"]*"\s*\/>/, () => `<meta name="description" content="${esc(description)}"/>`).replace(/<link rel="canonical" href="[^"]*"\s*\/>/, () => (known ? `<link rel="canonical" href="${canonical}"/>` : '')).replace('</head>', () => `${head}</head>`).replace('<div id="root"></div>', () => `<div id="root">${render(page)}</div><script id="page-data" type="application/json">${JSON.stringify(page).replaceAll('<', '\\u003c')}</script>`);
    for (const f of file) { await mkdir(dirname(f), { recursive: true }); await writeFile(f, html); }
    return { title, description, canonical, image, lastmod };
  };
  for (const route of routes) {
    const page = await load(route.key); page.common = { ...page.common, dataPath, sharedPath };
    if (fileOf) page.common.files = Object.fromEntries(pageFiles(page).map((rel) => [rel, fileOf(rel)]));
    const dir = join(dist, route.path.replace(/^\/food-prices\/?/, ''));
    const out = await write(page, route.path, [join(dir, 'index.html'), ...(route.key === 'home' ? [] : [`${dir}.html`])], { index: !route.noindex });
    if (!route.noindex) entries.push({ path: route.path, key: route.key, lastmod: out.lastmod });
    if (page.kind === 'insight') { const { format } = (await load('insights')).insights.find((i) => i.slug === page.slug); feed.push({ slug: page.slug, url: out.canonical, title: page.title, description: out.description, image: out.image, format, published: page.published }); }
  }
  // Vercel answers an address without a page with this file and status 404.
  await write({ kind: 'notfound', key: null, title: 'Page not found', common: { dataPath, sharedPath, ...(fileOf ? { files: { 'commodities.json': fileOf('commodities.json') } } : {}) } }, '/food-prices/404', [join(root, 'dist/404.html')], { index: false });
  await writeFile(join(dist, 'insights.json'), `${JSON.stringify(insightFeed(feed), null, 2)}\n`);
  // What this build shows, for the daily health check: compare runId and lastDate with the published pointer.
  const { common } = await load('home');
  await writeFile(join(dist, 'build.json'), `${JSON.stringify({ runId, lastDate: common.lastDate, dataGeneratedAt: common.generatedAt, sourceRun: common.sourceRun, builtAt: new Date().toISOString(), pages: routes.length, indexed: entries.length })}\n`);
  // Only pages meant for search, each with the date of its newest data. A page without a known date has none.
  await writeFile(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map((r) => `  <url><loc>${SITE}${r.path}</loc>${r.lastmod ? `<lastmod>${r.lastmod}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
  await writeFile(join(dist, 'robots.txt'), `# Served under /food-prices/. The site-wide robots.txt at ${SITE}/robots.txt should list:\n# Sitemap: ${SITE}/food-prices/sitemap.xml\nUser-agent: *\nAllow: /\nSitemap: ${SITE}/food-prices/sitemap.xml\n`);
  console.log(`Prerendered ${routes.length} pages (${entries.length} indexed) with titles, descriptions, structured data and sitemap`);
} finally { await server.close(); }
