export const BASE = '/food-prices';
// kadoa.com strips trailing slashes, so every internal link is written without one.
export const HOME = BASE;
// Data files live under the site in development and under a published run folder (proxied to the CDN) in production.
export const dataPath = (common) => common?.dataPath ?? `${BASE}/data`;
// Series files sit at fixed paths shared across runs, named by content version; page files belong to one run.
export const sharedPath = (common) => common?.sharedPath ?? dataPath(common);
export const seriesUrl = (common, s) => `${sharedPath(common)}/series/${s.id}.${s.v}.json`;
// A published run keeps every other data file at a content-addressed path, listed per page in common.files; locally
// they sit under the data folder by name.
export const fileUrl = (common, rel) => common?.files?.[rel] ?? `${dataPath(common)}/${rel}`;
export const download = (slug) => `downloads/${slug}.csv.gz`;
// The data files a page links to or fetches after load, besides its own page file and series files. The build maps
// exactly these into common.files and fails on one the run does not have, so a file missing here breaks the build
// rather than a link.
export function pageFiles(page) {
  const files = ['commodities.json', page.kind === 'insight' ? `og-${page.slug}.png` : 'og-image.png'];
  if (page.kind === 'commodity') files.push(`commodity/${page.summary.slug}.series.json`, download(page.summary.slug), 'cpi.json');
  // An insight or the candy page lists the downloads its data build could make (page.downloads): a source that was down
  // costs the page one chart and its file, never the whole site.
  files.push(...(page.downloads ?? []).map(download));
  return files;
}
export const DAY = 86400000;
export const curated = [
  { slug: 'onions', name: 'Onions', singular: 'Onion', emoji: '🧅', news: /\bonions?\b/i, matches: ['Onions, Dry'], description: 'Dry onions by variety, size, origin and package.' },
  { slug: 'potatoes', name: 'Potatoes', singular: 'Potato', emoji: '🥔', news: /\bpotato(es)?\b/i, matches: ['Potatoes'], description: 'Russet, red, yellow and white potatoes by growing region, size and package.' },
  { slug: 'tomatoes', name: 'Tomatoes', singular: 'Tomato', emoji: '🍅', news: /\btomato(es)?\b|\bromas?\b/i, matches: ['Tomatoes', 'Tomatoes, Plum Type', 'Tomatoes, Cherry', 'Tomatoes, Grape Type'], description: 'Round, plum, cherry and grape tomatoes, kept as separate products.' },
  { slug: 'lettuce', name: 'Lettuce', singular: 'Lettuce', emoji: '🥬', news: /\blettuce\b|\biceberg\b|\bromaine\b|\bgreen leaf\b|\bred leaf\b|\bbutter lettuce\b/i, matches: ['Lettuce', 'Lettuce, Romaine', 'Lettuce, Mesculin Mix', 'Lettuce, Green Leaf', 'Lettuce, Boston', 'Lettuce, Iceberg', 'Lettuce, Frisee', 'Lettuce, Red Leaf'], description: 'Iceberg, romaine and leaf lettuce by origin and package.' },
  { slug: 'avocados', name: 'Avocados', singular: 'Avocado', emoji: '🥑', news: /\bavocados?\b|\bhass\b/i, matches: ['Avocados'], description: 'Hass and greenskin avocados by origin, size and package.' },
  { slug: 'strawberries', name: 'Strawberries', singular: 'Strawberry', emoji: '🍓', news: /\bstrawberr(y|ies)\b/i, matches: ['Strawberries'], description: 'Strawberries by origin and package.' },
  { slug: 'eggs', name: 'Eggs', singular: 'Egg', emoji: '🥚', featured: false, news: /\beggs?\b/i, matches: ['Shell Eggs', 'Egg', 'Eggs'], description: 'Shell eggs by size, colour and housing: New York volume prices to retail buyers and the national weighted index, in dollars per dozen.' },
  { slug: 'beef', name: 'Beef', singular: 'Beef', emoji: '🥩', featured: false, news: /\bbeef\b|\bcattle\b/i, matches: ['Beef'], description: 'Beef cuts advertised in US supermarket weekly ads, by region, weighted by store count.' },
  { slug: 'pork', name: 'Pork', singular: 'Pork', emoji: '🥓', featured: false, news: /\bpork\b|\bhogs?\b/i, matches: ['Pork'], description: 'Pork cuts advertised in US supermarket weekly ads, by region, weighted by store count.' },
  { slug: 'chicken', name: 'Chicken', singular: 'Chicken', emoji: '🍗', featured: false, ads: true, news: /\bchicken\b|\bbroilers?\b/i, matches: ['Chicken'], description: 'Chicken cuts advertised in US supermarket weekly ads, by region, weighted by store count.' },
  { slug: 'turkey', name: 'Turkey', singular: 'Turkey', emoji: '🦃', featured: false, ads: true, news: /\bturkeys?\b/i, matches: ['Turkey'], description: 'Whole turkeys and turkey cuts: national wholesale prices and US supermarket weekly ads.' },
];
export const families = curated;
// Decorative lines USDA quotes alongside food. Never published.
export const NONFOOD = new Set(['Corn Stalks', 'Ornamental Corn', 'Ornamental Gourds', 'Straw Bales', 'N/A']);
export const slugify = (name) => name.toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
// Commodities that name the same food under two titles share one page: USDA's bell peppers and the BLS sweet pepper
// price, or the BLS price for all ham and for boneless ham. The page that goes redirects to the one that stays
// (REDIRECTS, written into vercel.json).
const MERGED = [
  { slug: 'peppers-bell-type', name: 'Bell peppers', matches: ['Peppers, Bell Type', 'Peppers'] },
  { slug: 'beans-round-green-type', name: 'Green beans', matches: ['Beans, Round Green Type', 'Beans, Green'] },
  { slug: 'ham', name: 'Ham', matches: ['Ham', 'All Ham (Excluding Canned Ham and Luncheon Slices)'] },
  { slug: 'all-pork-chops', name: 'Pork chops', matches: ['Chops', 'All Pork Chops'] },
  { slug: 'ground-beef', name: 'Ground beef', matches: ['Ground beef', 'All uncooked ground beef'] },
  { slug: 'steak', name: 'Steak', matches: ['Steak', 'All Uncooked Beef Steaks'] },
];
export const REDIRECTS = { peppers: 'peppers-bell-type', 'beans-green': 'beans-round-green-type', 'all-ham': 'ham', chops: 'all-pork-chops', 'all-uncooked-ground-beef': 'ground-beef', 'all-uncooked-beef-steaks': 'steak' };
// Names as people write them. USDA files foods as "Peppers, Jalapeno" and "Squash, Acorn"; the rule turns those around,
// and the list holds the names a rule cannot fix.
const NAMES = {
  'All Other Pork (Excluding Canned Ham and Luncheon Slices)': 'Other pork cuts', 'All Uncooked Beef Roasts': 'Beef roasts', 'All Uncooked Other Beef (Excluding Veal)': 'Other beef cuts', 'All soft drinks': 'Soft drinks', 'American processed cheese': 'American cheese',
  Beans: 'Dried beans', Corn: 'Canned corn', Chops: 'Pork chops', 'Apples Processed': 'Apple cider', 'Carambola - Star Fruit': 'Star fruit', 'Malanga/ Yautia': 'Malanga', 'Uglifruit/ Uniqfruit': 'Ugli fruit', 'Upland/ Winter Cress': 'Upland cress', 'Sour Orange Citrus': 'Sour oranges', 'Epasote (Epazote)': 'Epazote', 'Dry Eschallot': 'Shallots', 'Blood Orange': 'Blood oranges', 'Meyer Lemon': 'Meyer lemons', 
  'Beans, Haricot Vert (French Type)': 'Haricots verts', 'Beans, Half Runners': 'Half runner beans', 'Beans, Dragon Tongue': 'Dragon tongue beans', 'Lettuce, Mache': 'Mache', 'Lettuce, Mizuna': 'Mizuna', 'Lettuce, Oak Leaf, Green': 'Green oak leaf lettuce', 'Lettuce, Oak Leaf, Red': 'Red oak leaf lettuce',
  'Greens, Kale': 'Kale', 'Greens, Kohlrabi': 'Kohlrabi', 'Greens, Swiss Chard': 'Swiss chard', 'Greens, Broccoli Rabe (Rappini)': 'Broccoli rabe', 'Greens, Huauzontle': 'Huauzontle', 'Greens, Turnip Tops': 'Turnip greens',
  'Onions, Dry': 'Onions', 'Peas, Blackeye': 'Black-eyed peas', 'Peas, English': 'English peas', 'Peppers, Ajie': 'Ajie peppers', 'Peppers, Cherry Hot': 'Hot cherry peppers', 'Peppers, Finger Hot': 'Hot finger peppers', 'Peppers, Mixed Mini Sweet Types': 'Mini sweet peppers', 'Peppers, Thai Chili Hots': 'Thai chili peppers', 'Peppers, Yellow Chile': 'Yellow chile peppers',
  'Squash, Zucchini': 'Zucchini', 'Squash, Round Zucchini': 'Round zucchini', 'Squash, Yellow Crookneck/Straightneck': 'Yellow crookneck and straightneck squash', 'Melon, Santa Claus (Piel de Sapo)': 'Santa Claus melon', 'Yams (Names)': 'Yams', Pummelo: 'Pummelos',
};
const PROPER = /^(Hami|Juan|Canary|Korean|Kentucky|Anaheim|Fresno|Hungarian|Hubbard|Thai|Santa|Meyer|Swiss|Chinese|Brussels|Jerusalem|Dau|Italian|English|American|Crenshaw|Galia|Gaya|Lolla|Boston)\b/;
export function displayName(commodity) {
  if (NAMES[commodity]) return NAMES[commodity];
  const [group, ...rest] = commodity.replace(/\s*\(.*?\)/g, '').split(', ');
  const text = rest.length ? `${rest.join(' ').replace(/ types?$/i, '')} ${group.toLowerCase()}` : group;
  const [first, ...words] = text.split(' ');
  return [first, ...words.map((w) => (PROPER.test(w) ? w : w.toLowerCase()))].join(' ').replace(/^./, (c) => c.toUpperCase());
}
// The form that goes before "prices": "Lemon prices", "Green bean prices", "Cherry prices".
const KEEP_PLURAL = /(greens|asparagus|citrus|cress|dates|chives|haricots verts|batatas|molasses|cookies|grits|us|ss|is)$/i;
export const singularName = (name) => (name === 'Cookies' ? 'Cookie' : KEEP_PLURAL.test(name) ? name : name.replace(/leaves$/i, 'leaf').replace(/ies$/, 'y').replace(/(o|sh|ch)es$/, '$1').replace(/s$/, ''));
const escapeRe = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Every commodity USDA quotes becomes a family; curated ones merge sub-commodities and carry an emoji.
export function autoFamily(commodity) {
  const words = commodity.replace(/\(.*?\)/g, ' ').split(/[\s,/]+/).filter((w) => w && !/^(type|types|dry)$/i.test(w));
  const pattern = words.map((w) => `(?=.*\\b${escapeRe(w.toLowerCase().replace(/s$/, ''))}s?\\b)`).join('');
  const name = displayName(commodity);
  return { slug: slugify(commodity), name, singular: singularName(name), matches: [commodity], description: `${name} by market, product and package.`, news: new RegExp(`^${pattern}`, 'i'), auto: true };
}
const merged = MERGED.map((m) => ({ ...autoFamily(m.matches[0]), ...m, singular: singularName(m.name), description: `${m.name} by market, product and package.` }));
export const familyFor = (commodity) => curated.find((f) => f.matches.includes(commodity)) ?? merged.find((f) => f.matches.includes(commodity)) ?? (NONFOOD.has(commodity) ? null : autoFamily(commodity));
// USDA report metadata for the about page. IDs match sources.json in the dataset pipeline.
export const reports = {
  'usda-2393': { name: 'Idaho Falls shipping point onions and potatoes', stage: 'Shipping Point', cadence: 'Daily' },
  'usda-2316': { name: 'New York wholesale onions and potatoes', stage: 'Terminal', cadence: 'Daily' },
  'usda-2292': { name: 'Chicago wholesale onions and potatoes', stage: 'Terminal', cadence: 'Daily' },
  'usda-2308': { name: 'Los Angeles wholesale onions and potatoes', stage: 'Terminal', cadence: 'Daily' },
  'usda-2315': { name: 'New York wholesale vegetables', stage: 'Terminal', cadence: 'Daily' },
  'usda-2391': { name: 'Fresno shipping point vegetables', stage: 'Shipping Point', cadence: 'Daily, in season' },
  'usda-2390': { name: 'Fresno shipping point fruit', stage: 'Shipping Point', cadence: 'Daily, in season' },
  'usda-3324': { name: 'US retail produce promotions', stage: 'Retail - Specialty Crops', cadence: 'Weekly' },
  'usda-2314': { name: 'New York wholesale fruit', stage: 'Terminal', cadence: 'Daily' },
  'usda-2290': { name: 'Chicago wholesale fruit', stage: 'Terminal', cadence: 'Daily' },
  'usda-2291': { name: 'Chicago wholesale vegetables', stage: 'Terminal', cadence: 'Daily' },
  'usda-2306': { name: 'Los Angeles wholesale fruit', stage: 'Terminal', cadence: 'Daily' },
  'usda-2307': { name: 'Los Angeles wholesale vegetables', stage: 'Terminal', cadence: 'Daily' },
  'usda-2277': { name: 'Atlanta wholesale fruit', stage: 'Terminal', cadence: 'Daily' },
  'usda-2278': { name: 'Atlanta wholesale vegetables', stage: 'Terminal', cadence: 'Daily' },
  'usda-2279': { name: 'Atlanta wholesale onions and potatoes', stage: 'Terminal', cadence: 'Daily' },
  'usda-2285': { name: 'Boston wholesale fruit', stage: 'Terminal', cadence: 'Daily' },
  'usda-2286': { name: 'Boston wholesale vegetables', stage: 'Terminal', cadence: 'Daily' },
  'usda-2287': { name: 'Boston wholesale onions and potatoes', stage: 'Terminal', cadence: 'Daily' },
  'usda-2318': { name: 'Philadelphia wholesale fruit', stage: 'Terminal', cadence: 'Daily' },
  'usda-2319': { name: 'Philadelphia wholesale vegetables', stage: 'Terminal', cadence: 'Daily' },
  'usda-2320': { name: 'Philadelphia wholesale onions and potatoes', stage: 'Terminal', cadence: 'Daily' },
  'usda-2734': { name: 'New York shell eggs', stage: 'Terminal', cadence: 'Daily' },
  'usda-2843': { name: 'National shell egg index', stage: 'Terminal', cadence: 'Daily' },
  'usda-2757': { name: 'US grocery store egg features', stage: 'Retail - Livestock/Poultry/Egg', cadence: 'Weekly' },
  'usda-3228': { name: 'US grocery store beef features', stage: 'Retail - Livestock/Poultry/Egg', cadence: 'Weekly' },
  'usda-2868': { name: 'US grocery store pork features', stage: 'Retail - Livestock/Poultry/Egg', cadence: 'Weekly' },
  'usda-2756': { name: 'US grocery store chicken features', stage: 'Retail - Livestock/Poultry/Egg', cadence: 'Weekly' },
  'usda-2867': { name: 'US grocery store turkey features', stage: 'Retail - Livestock/Poultry/Egg', cadence: 'Weekly' },
  'usda-3647': { name: 'National wholesale turkey', stage: 'Point of Sale - Poultry', cadence: 'Weekly' },
  'bls-ap': { name: 'BLS average prices, US city average', stage: 'Retail - Consumer', cadence: 'Monthly' },
  'ers-wholesale': { name: 'USDA ERS wholesale prices', stage: 'Terminal', cadence: 'Monthly' },
};
// Where a price comes from, by publisher: BLS and ERS prices are not USDA Market News quotes.
export const sourceLink = (id) => (id === 'usda-terminal' ? { name: 'USDA Market News, terminal market reports', href: 'https://mymarketnews.ams.usda.gov/' } : id === 'bls-ap' ? { name: 'US Bureau of Labor Statistics, average prices', href: 'https://www.bls.gov/cpi/factsheets/average-prices.htm' } : id === 'ers-wholesale' ? { name: 'USDA Economic Research Service, wholesale prices', href: 'https://www.ers.usda.gov/data-products/livestock-and-meat-domestic-data' } : { name: `USDA Market News, ${reports[id]?.name ?? id}`, href: `https://mymarketnews.ams.usda.gov/viewReport/${id.replace('usda-', '')}` });
export const RETAIL = 'Retail - Specialty Crops';
export const RETAIL_STAGES = new Set(['Retail - Specialty Crops', 'Retail - Livestock/Poultry/Egg']);
export const STORE = 'Retail - Consumer';
export const isRetail = (stage) => RETAIL_STAGES.has(stage);
export const stageName = (s) => ({ 'Shipping Point': 'Shipping point', Terminal: 'Wholesale', 'Point of Sale - Eggs': 'Wholesale', 'Point of Sale - Poultry': 'Wholesale', 'Retail - Specialty Crops': 'Retail promotion', 'Retail - Livestock/Poultry/Egg': 'Retail promotion', 'Retail - Consumer': 'Store price' }[s] ?? s);
// USDA writes 'N/A' and 'None' for attributes that do not apply; neither is a fact worth showing.
// Short market caption for dense layouts: "New York wholesale", "Idaho Falls shipping point".
export const shortMarket = (market, stage) => `${market.replace(/ FOB SC$/, '').replace(/ \(FR\)/, '').replace(/ Terminal Market$/, '')} ${stage.toLowerCase()}`;
export const clean = (v) => (v && v !== 'N/A' && v !== 'None' ? String(v) : '');
// USDA writes varieties and districts in capitals. Title case them for reading; leave mixed-case values alone.
const SMALL = new Set(['and', 'of', 'the', 'or', 'in', 'through', 'to', 'type']);
export const titleCase = (v) => { const text = clean(v); if (text !== text.toUpperCase() || !/[A-Z]/.test(text)) return text; return text.toLowerCase().replace(/[a-z][a-z']*/g, (w, i) => (i && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1))); };
export const number = (n) => new Intl.NumberFormat('en-US').format(n);
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = (n) => (n === null || n === undefined ? 'Not quoted' : usd.format(n));
// Compact form for dense tables: cents are dropped when every figure in the quote is a whole dollar, never otherwise,
// so "$60 to $62" and "$40.50 to $42.50" but not "$40.5 to $42.5".
const usdWhole = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 });
export function quoteShort(row) {
  const values = row.advertised_average !== null && row.advertised_average !== undefined ? [row.advertised_average] : [row.low, row.high].filter((v) => v !== null && v !== undefined);
  if (!values.length) return 'Not quoted';
  const fmt = values.every(Number.isInteger) ? (n) => usdWhole.format(n) : money;
  if (values.length === 1 && row.low !== null && row.high === null && row.advertised_average == null) return `${fmt(row.low)} low`;
  if (values.length === 1 && row.high !== null && row.low === null && row.advertised_average == null) return `${fmt(row.high)} high`;
  return values[0] === values.at(-1) ? fmt(values[0]) : `${fmt(values[0])} to ${fmt(values[1])}`;
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dateLabel = (s) => { const [y, m, d] = s.split('-'); return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`; };
// "28 December 2026", the date on an insight card.
const LONG_DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const longDate = (iso) => LONG_DATE.format(new Date(iso));
export const monthLabel = (s) => { const [y, m] = s.split('-'); return `${MONTHS[Number(m) - 1]} ${y}`; };
export const addDays = (iso, days) => new Date(Date.parse(iso) + days * DAY).toISOString().slice(0, 10);
// The unit a price is for, in words: "per 50 lb sack", "per carton of 12 1-lb film bags", "per lb". USDA sometimes quotes
// a package by another unit ("PER LB" for a 30 lb container), given as `sold`, which then is the unit.
const CONTAINERS = /\b(cartons|crates|flats|sacks|containers|bags|bundles|bins|baskets|lugs)\b/g;
const BLS_UNITS = { doz: 'dozen', 'gal.': 'gallon', '1/2 gal.': 'half gallon', 'lb.': 'lb' };
export function unitLabel(pkg, sold) {
  if (sold) return sold.toLowerCase();
  if (!pkg || pkg === 'N/A') return 'per package';
  const plain = pkg.replace(/ \([^)]*\)/g, '');
  if (/^(per|each)\b/i.test(plain)) return plain;
  if (BLS_UNITS[plain]) return `per ${BLS_UNITS[plain]}`;
  // What the price buys is the outer container; anything packed inside it follows "of".
  const inner = plain.search(/ \d+ \d[\d/.-]*-(lb|oz|kg|pint|quart|gallon)\b/);
  const outer = (inner > 0 ? plain.slice(0, inner) : plain).replace(CONTAINERS, (w) => w.slice(0, -1)).replace(/([a-z])\/([a-z])/g, '$1 or $2').replace(/^(\w+) (\d) layer\b/, '$2-layer $1').replace(/ oz\.$/, ' oz');
  return `per ${outer}${inner > 0 ? ` of${plain.slice(inner)}` : ''}`;
}
// A quote is the reported range or the retail advertised average. It uses "to" instead of a dash, which reads aloud clearly.
export function quote(row) {
  if (row.advertised_average !== null && row.advertised_average !== undefined) return money(row.advertised_average);
  if (row.low !== null && row.high !== null) return row.low === row.high ? money(row.low) : `${money(row.low)} to ${money(row.high)}`;
  if (row.low !== null) return `${money(row.low)} low only`;
  if (row.high !== null) return `${money(row.high)} high only`;
  return 'Not quoted';
}
export const priced = (row) => row && !row.ambiguous && !row.suspect && (row.advertised_average !== null || row.low !== null || row.high !== null);
// Sub-commodities such as "Lettuce, Iceberg" keep their distinguishing word in the product label.
export function productLabel(d, commodity, plain = commodity) {
  // A BLS item is named by its specification ("Milk, fresh, whole, fortified, per gal."), so two milks stay two products.
  if (d.item_code && d.item) return d.item.replace(/, per .*$/, '');
  // The turkey report names the cut; the same cut is reported as sold and as offered, for home and for export.
  if (d.market_type === 'Point of Sale - Poultry' && clean(d.item)) return [clean(d.item), clean(d.class).toLowerCase(), clean(d.size), clean(d.condition).toLowerCase(), clean(d.description) && !d.item.includes(d.description) ? clean(d.description).toLowerCase() : '', clean(d.grade) === 'Pet Food' ? 'pet food' : '', clean(d.environment) === 'Conventional' ? '' : clean(d.environment).toLowerCase(), d.trade_status === 'Export' ? 'export' : '', d.offer === 'Yes' ? 'asking price' : ''].filter(Boolean).join(', ');
  const organic = ['Y', 'Yes'].includes(d.organic) ? 'Organic' : '';
  const kind = commodity !== plain && commodity.includes(', ') ? commodity.split(', ').slice(1).join(' ') : '';
  return [kind, titleCase(d.var ?? d.variety), clean(d.type), clean(d.section) && d.section !== d.type ? clean(d.section) : '', clean(d.properties), clean(d.item_size), clean(d.class), clean(d.color), clean(d.egg_type), clean(d.package_size), clean(d.environment) === 'Conventional' ? '' : clean(d.environment), clean(d.grade), organic, clean(d.qualifier), clean(d.repack) && 'Repacked', clean(d.appearance), clean(d.condition) === 'Fresh' ? '' : clean(d.condition)]
    .filter(Boolean).join(', ') || commodity;
}
// The unit USDA names for the price when it is not the package: "PER LB", "PER MELON".
const soldBy = (d) => (/^(per |each$)/i.test(d.unit_sales ?? '') ? d.unit_sales : null);
export const originLabel = (d) => titleCase(clean(d.district)) || titleCase(clean(d.origin)) || '';
// A quote far outside the ones around it is a misprint in the source (a $23 carton printed as $232). It stays in the
// history and the download as published, but no headline, change or range uses it. The rule, for wholesale and shipping
// point quotes only since ad prices do swing this much: a high more than five times its own low, or a price, however many
// reports in a row repeat it (up to ten), at least five times the median of the three before it and of the three after
// it, or at most a fifth. With quotes on one side only, eight times. Neighbours more than 45 days away do not count.
const SUSPECT = { factor: 5, oneSided: 8, repeats: 10, days: 45 };
const median = (v) => { const s = [...v].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
export function flagSuspects(observations) {
  const rows = observations.filter(priced);
  const far = (value, list, factor) => { const m = median(list); return value / m >= factor || value / m <= 1 / factor; };
  const flagged = new Set(rows.filter((r) => r.low !== null && r.high !== null && r.low > 0 && r.high / r.low >= SUSPECT.factor));
  const clean = rows.filter((r) => !flagged.has(r) && midpoint(r) > 0);
  for (let i = 0, j; i < clean.length; i = j + 1) {
    for (j = i; j + 1 < clean.length && midpoint(clean[j + 1]) === midpoint(clean[i]);) j++;
    if (j - i >= SUSPECT.repeats) continue;
    const near = (r, date) => Math.abs(Date.parse(r.date) - Date.parse(date)) <= SUSPECT.days * DAY;
    const before = clean.slice(Math.max(0, i - 3), i).filter((r) => near(r, clean[i].date)).map(midpoint), after = clean.slice(j + 1, j + 4).filter((r) => near(r, clean[j].date)).map(midpoint);
    const value = midpoint(clean[i]);
    const wrong = before.length && after.length ? far(value, before, SUSPECT.factor) && far(value, after, SUSPECT.factor) : before.length + after.length === 3 && far(value, [...before, ...after], SUSPECT.oneSided);
    if (wrong) for (const r of clean.slice(i, j + 1)) flagged.add(r);
  }
  return flagged.size ? observations.map((r) => (flagged.has(r) ? { ...r, suspect: true } : r)) : observations;
}
export function groupSeries(rows, plain) {
  const map = new Map();
  for (const row of rows) { let group = map.get(row.series_id); if (!group) { group = { id: row.series_id, rows: [] }; map.set(group.id, group); } group.rows.push(row); }
  return [...map.values()].map((group) => {
    const byDate = Map.groupBy(group.rows, (r) => r.date);
    // Two records for one product and date cannot be resolved; they are shown as a conflict, never averaged.
    const reported = [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, items]) => items.length === 1 ? items[0] : { ...items[0], low: null, high: null, mostly_low: null, mostly_high: null, advertised_average: null, comment: null, ambiguous: true });
    const observations = isRetail(reported[0].market_stage) || reported[0].market_stage === STORE ? reported : flagSuspects(reported);
    const latest = observations.at(-1); const d = latest.dimensions;
    return { id: group.id, source_id: latest.source_id, dimensions: d, market: titleCase(latest.market), stage: stageName(latest.market_stage), retail: isRetail(latest.market_stage), sold: soldBy(d), origin: originLabel(d), package: latest.package, product: productLabel(d, latest.commodity, plain ?? latest.commodity), commodity: latest.commodity, firstDate: observations[0].date, lastDate: latest.date, count: observations.length, latest, observations };
  }).sort((a, b) => b.lastDate.localeCompare(a.lastDate) || b.count - a.count || a.id.localeCompare(b.id));
}
export const marketKey = (s) => `${s.stage}: ${s.market}${s.origin ? ', ' + s.origin : ''}`;
// The product to show after a reader picks another market, origin or package: the one most like the product they were
// reading, and quoted lately. `pool` is ordered newest and most quoted first, which settles a tie.
export function closestSeries(pool, current) {
  const newest = pool.reduce((d, s) => (s.lastDate > d ? s.lastDate : d), '');
  const score = (s) => (s.lastDate >= addDays(newest, -14) ? 8 : 0) + (s.product === current.product ? 4 : 0) + (s.package === current.package ? 2 : 0) + (s.origin === current.origin ? 1 : 0);
  return pool.reduce((best, s) => (score(s) > score(best) ? s : best), pool[0]);
}
// Nearest priced observation to a target date, within a tolerance. Weekly retail needs a wider window than daily reports.
export function nearest(observations, target, tolerance) {
  let best = null;
  for (const row of observations) {
    if (!priced(row)) continue;
    const gap = Math.abs(Date.parse(row.date) - Date.parse(target));
    if (gap <= tolerance * DAY && (!best || gap < Math.abs(Date.parse(best.date) - Date.parse(target)))) best = row;
  }
  return best;
}
// The midpoint of a quoted range is used only for percentage changes, and every page says so.
export const midpoint = (r) => (r.advertised_average !== null && r.advertised_average !== undefined ? r.advertised_average : r.low !== null && r.high !== null ? (r.low + r.high) / 2 : r.low ?? r.high);
export function pctChange(now, then) {
  if (!priced(now) || !priced(then)) return null;
  const a = midpoint(then), b = midpoint(now);
  return a ? ((b - a) / a) * 100 : null;
}
export const pctLabel = (p) => (p === null || p === undefined ? '' : p === 0 ? '0%' : `${p > 0 ? '+' : '-'}${Math.abs(p).toFixed(Math.abs(p) < 10 ? 1 : 0)}%`);
// Longest stretch without a quote in the trailing year, so a sparkline gap can be named.
// How often a series reports, as the median interval between its observations. A daily USDA quote comes back
// around 1, a weekly ad report 7, a monthly BLS average about 30.
export function cadenceDays(rows) {
  const dates = rows.map((r) => Date.parse(r.date)).sort((a, b) => a - b);
  if (dates.length < 3) return 1;
  const steps = dates.slice(1).map((d, i) => (d - dates[i]) / DAY).filter((d) => d > 0).sort((a, b) => a - b);
  if (!steps.length) return 1;
  return steps[Math.floor(steps.length / 2)];
}
// A hole is a silence long enough to be unusual for this series, not a fixed number of days.
export const gapThreshold = (rows) => Math.max(7, Math.round(cadenceDays(rows) * 2.5));
export function longestGap(rows, minDays = 14) {
  let best = null; let previous = null;
  for (const r of rows) { if (previous && (Date.parse(r.date) - Date.parse(previous)) / DAY > minDays && (!best || Date.parse(r.date) - Date.parse(previous) > Date.parse(best.to) - Date.parse(best.from))) best = { from: previous, to: r.date }; previous = r.date; }
  return best;
}
export function summarize(series) {
  const rows = series.observations; const latest = [...rows].reverse().find(priced) ?? rows.at(-1);
  const tol = series.retail ? 4 : 4;
  const weekAgo = nearest(rows, addDays(latest.date, -7), 3);
  const monthAgo = nearest(rows, addDays(latest.date, -28), tol);
  const yearAgo = nearest(rows, addDays(latest.date, -364), series.retail ? 4 : 7);
  const yearRows = rows.filter((r) => priced(r) && r.date > addDays(latest.date, -365));
  // A series that publishes one figure a day rather than a range (the egg index, retail ads, BLS store prices)
  // has its low and high in that figure; reading only low/high reported no range at all for them.
  const lowOf = (r) => r.low ?? r.high ?? r.advertised_average; const highOf = (r) => r.high ?? r.low ?? r.advertised_average;
  const yearLow = yearRows.reduce((b, r) => (lowOf(r) !== null && (!b || lowOf(r) < lowOf(b)) ? r : b), null);
  const yearHigh = yearRows.reduce((b, r) => (highOf(r) !== null && (!b || highOf(r) > highOf(b)) ? r : b), null);
  return { latest, weekAgo, monthAgo, yearAgo, weekChange: pctChange(latest, weekAgo), monthChange: pctChange(latest, monthAgo), yearChange: pctChange(latest, yearAgo), gap: longestGap(yearRows), yearLow, yearHigh, yearReports: yearRows.length, sparkline: yearRows.map((r) => ({ date: r.date, low: r.low, high: r.high, advertised_average: r.advertised_average })) };
}
// Where a monthly price stands in its past five years: the range, and the share of the other months that were cheaper.
// Null with less than four years of months, which could not tell a high price from a short memory.
export function fiveYears(rows) {
  const all = rows.filter(priced), latest = all.at(-1);
  const months = latest ? all.filter((r) => r.date > addDays(latest.date, -5 * 365)) : [];
  if (months.length < 48) return null;
  const now = midpoint(latest), others = months.slice(0, -1).map(midpoint), low = Math.min(now, ...others), high = Math.max(now, ...others);
  const share = Math.round((others.filter((v) => v < now).length / others.length) * 100);
  return { low, high, note: now === high ? 'Now at the highest' : now === low ? 'Now at the lowest' : `Now above ${share}% of months` };
}
// The seasonal reference band: for the same weeks in every previous year we hold (weekday-aligned, 52-week shifts),
// the lowest low and the highest high. An envelope, not an average, so no price is invented.
// Weekly aggregation for sparklines: one bar per Monday-to-Sunday week with the week's lowest low, highest high and
// mean average, so a 300px panel shows about 52 steps instead of 250 daily points.
export function weekly(rows) {
  const weeks = new Map();
  for (const r of rows) {
    const d = new Date(r.date); const day = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - day);
    const key = d.toISOString().slice(0, 10); const w = weeks.get(key) ?? { date: key, low: null, high: null, sum: 0, n: 0 };
    if (typeof r.low === 'number') w.low = w.low === null ? r.low : Math.min(w.low, r.low);
    if (typeof r.high === 'number') w.high = w.high === null ? r.high : Math.max(w.high, r.high);
    if (typeof r.advertised_average === 'number') { w.sum += r.advertised_average; w.n++; }
    weeks.set(key, w);
  }
  return [...weeks.values()].sort((x, y) => x.date.localeCompare(y.date)).map(({ date, low, high, sum, n }) => ({ date, low, high, advertised_average: n ? sum / n : null }));
}
// Kept for callers that want exactly last year.
export function yearEarlier(rows, startDate, endDate) {
  return rows.filter((r) => r.date >= addDays(startDate, -364) && r.date <= addDays(endDate, -364)).map((r) => ({ ...r, date: addDays(r.date, 364) }));
}
export function pageKey(path) {
  const cleanPath = path.replace(/\/$/, '');
  if (cleanPath === BASE) return 'home';
  if (cleanPath === `${BASE}/about`) return 'about';
  if (cleanPath === `${BASE}/retail`) return 'retail';
  if (cleanPath === `${BASE}/commodities`) return 'commodities';
  if (cleanPath === `${BASE}/candy`) return 'candy';
  if (cleanPath === `${BASE}/insights`) return 'insights';
  const insight = new RegExp(`^${BASE}/insights/([a-z0-9-]+)$`).exec(cleanPath);
  if (insight) return `insights/${insight[1]}`;
  const m = new RegExp(`^${BASE}/commodity/([a-z0-9-]+)$`).exec(cleanPath);
  return m ? `commodity/${m[1]}` : null;
}
// Which published commodities a Markon article covers, judged from its own commodity list and signals.
export function newsFamilies(article, list = families) {
  const names = [...(article.commodities ?? []), ...(article.signals ?? []).map((s) => s.commodity)];
  return list.filter((f) => names.some((n) => f.news.test(n))).map((f) => f.slug);
}
export const directionWord = (d) => ({ rising: 'Prices rising', falling: 'Prices falling', stable: 'Prices stable', mixed: 'Prices mixed' }[d] ?? '');
// Plain-language reason for a gap in a chart window.
export function gapNote(rows, startDate, endDate, monthly = false) {
  const inWindow = rows.filter((r) => (!startDate || r.date >= startDate) && (!endDate || r.date <= endDate));
  const priceable = inWindow.filter(priced);
  const gap = longestGap(priceable, gapThreshold(priceable));
  if (!gap) return null;
  const days = Math.round((Date.parse(gap.to) - Date.parse(gap.from)) / DAY);
  // Why a series goes quiet depends on who publishes it: USDA stops quoting a product when its growing region
  // stops shipping, while a monthly average is simply not published for every item every month.
  const reason = monthly ? 'Not published every month for every item.' : 'USDA quotes a product only while its growing region is shipping.';
  return `No prices from ${dateLabel(gap.from)} to ${dateLabel(gap.to)}, ${days} days. ${reason}`;
}

// USDA report comments become news when they change. Rows are one district/market and commodity, ordered by date.
const mode = (values) => { const counts = new Map(); for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1); return [...counts.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))[0]?.[0] ?? null; };
const toneText = (t) => (t ? String(t).toLowerCase().replace(/^market\s+/, '').replace(/\.$/, '').trim() : '');
const sentence = (label, v) => (v ? `${label} ${String(v).toLowerCase().replace(/\.$/, '')}.` : '');
// A tone is steady when every part of it is: "organic about steady; others steady".
const steady = (t) => t.split(/[,;]|\. /).every((part) => /\bsteady$/.test(part.trim()));
// The reports are written in capitals, so names are given theirs back: states, countries, growing areas and the named
// varieties. Two-letter states only where the letters are not also a word.
const PROPER_NAMES = ['alabama', 'arizona', 'arkansas', 'california', 'colorado', 'connecticut', 'delaware', 'florida', 'georgia', 'hawaii', 'idaho', 'illinois', 'indiana', 'kentucky', 'louisiana', 'maine', 'maryland', 'massachusetts', 'michigan', 'minnesota', 'mississippi', 'missouri', 'montana', 'nebraska', 'nevada', 'new jersey', 'new mexico', 'new york', 'north carolina', 'south carolina', 'north dakota', 'dakota', 'ohio', 'oklahoma', 'oregon', 'pennsylvania', 'tennessee', 'texas', 'vermont', 'virginia', 'washington', 'wisconsin',
  'argentina', 'australia', 'belgium', 'brazil', 'canada', 'chile', 'china', 'colombia', 'costa rica', 'dominican republic', 'ecuador', 'egypt', 'guatemala', 'holland', 'honduras', 'israel', 'italy', 'jamaica', 'mexico', 'morocco', 'netherlands', 'new zealand', 'nicaragua', 'panama', 'peru', 'puerto rico', 'south africa', 'spain', 'turkey', 'uruguay', 'british columbia', 'ontario', 'quebec', 'prince edward island', 'baja', 'imperial valley', 'salinas', 'yuma',
  'ambrosia', 'braeburn', 'cortland', 'cosmic crisp', 'empire', 'envy', 'fuji', 'gala', 'golden delicious', 'granny smith', 'honeycrisp', 'jonagold', 'mcintosh', 'pink lady', 'red delicious', 'bartlett', 'bosc', 'comice', "d'anjou", 'burbank', 'norkotah', 'hass', 'maradol', 'tommy atkins', 'ataulfo', 'navel', 'valencia', 'minneola', 'murcott'];
const NAME_WORDS = new RegExp(`\\b(${[...PROPER_NAMES].sort((a, b) => b.length - a.length).join('|')})(s?)\\b`, 'g');
const toneHeadline = (t) => t.replace(/[,;.]?\s*(and )?(all )?others? (about |generally |mostly )?steady$/, '').replace(/\s{2,}/g, ' ')
  .replace(NAME_WORDS, (m) => m.replace(/(^|[\s'])([a-z])/g, (x, a, b) => a + b.toUpperCase())).replace(/\b(ny|nj|pa|wa|ca|fl|mi|mn|wi|nc|tx)\b/g, (m) => m.toUpperCase()).replace(/\bu\.?s\.? ?one\b/g, 'U.S. One').replace(/\bu\.s\./g, 'U.S.').replace(/\bsize ([ab])( and [ab])?\b/g, (m) => m.replace(/\b[ab]\b/g, (x) => x.toUpperCase()));
export function usdaNews(rows, family, cutoff, sourceUrl) {
  // A terminal market report carries one tone comment for the whole market, so its rows group by market; the origin
  // in `district` is where the produce came from, not a reporting place. Shipping point reports are written per
  // growing district, so there the district is the place.
  const placeOf = (r) => (r.market_stage === 'Terminal' ? '' : (r.dimensions.district ?? ''));
  // Monthly averages from BLS and ERS are not market reports: a month between two of them is not a season starting.
  const groups = Map.groupBy(rows.filter((r) => !isRetail(r.market_stage) && !/^(bls|ers)-/.test(r.source_id)), (r) => `${r.source_id}|${r.market}|${placeOf(r)}|${r.commodity}`);
  const items = [];
  for (const [key, list] of groups) {
    const byDate = Map.groupBy(list, (r) => r.date);
    let previousTone = null; let prevDate = null;
    for (const date of [...byDate.keys()].sort()) {
      const day = byDate.get(date); const e = (f) => mode(day.map((r) => r.evidence?.[f]).filter(Boolean));
      const tone = toneText(e('market_tone_comments')), supply = e('supply_tone_comments'), demand = e('demand_tone_comments'), comment = e('commodity_comments');
      const remark = mode(day.map((r) => r.comment).filter(Boolean)) ?? '';
      const last = /\b(last|final) report\b/i.test(`${comment ?? ''} ${remark}`);
      const resumed = prevDate && Date.parse(date) - Date.parse(prevDate) > 14 * DAY;
      // News is a price that moved, a seasonal start or a final report. A market that is steady, or steady again, and
      // rewordings of supply and demand notes are not.
      const toneChanged = tone && previousTone !== null && tone !== previousTone && !steady(tone);
      const first = day[0]; const place = titleCase(placeOf(first)) || first.market.replace(/ Terminal Market$/, '');
      // A page can cover several commodities; the ones beside its main one are named, so two reports from a market differ.
      const name = first.commodity === (family.matches?.[0] ?? first.commodity) ? family.name : first.commodity;
      if (date >= cutoff && (resumed || last || toneChanged)) {
        const headline = last ? 'final report of the season' : resumed ? `quotes resume${tone && !steady(tone) ? `, ${toneHeadline(tone)}` : ''}` : toneHeadline(tone);
        items.push({ id: `usda-${key}-${date}`.replace(/[^a-z0-9-]+/gi, '-'), date, source: 'USDA', families: [family.slug], title: `${name}, ${place}: ${headline}`, url: sourceUrl(first.source_id), text: [sentence('Supply', supply), sentence('Demand', demand), comment && !last ? String(comment).trim().replace(/([^.])$/, '$1.') : ''].filter(Boolean).join(' '), notes: [] });
      }
      previousTone = tone || previousTone; prevDate = date;
    }
  }
  return items;
}
// "UPDATE: STRAWBERRIES" becomes "Strawberries update"; "FROM THE FIELDS: WEST COAST HEAT UPDATE" keeps its series name.
export function markonTitle(raw) {
  const t = raw.trim();
  const m = /^(UPDATE SUMMARY|FROM THE FIELDS|UPDATE)\s*:\s*(.+)$/i.exec(t);
  if (!m) return titleCase(t) || t;
  const rest = titleCase(m[2]) || m[2];
  const kind = m[1].toUpperCase();
  return kind === 'UPDATE' ? `${rest} update` : kind === 'UPDATE SUMMARY' ? `Weekly summary, ${rest.replace(/^Week of /i, 'week of ')}` : `From the fields: ${rest}`;
}
export function markonNews(article) {
  return { id: `markon-${article.id}`, date: article.publicationDate, source: 'Markon', families: newsFamilies(article), title: markonTitle(article.title), url: article.url, text: article.summary, notes: article.signals.map((sig) => ({ commodity: sig.commodity, text: `${sig.region ? `${sig.region}: ` : ''}${[directionWord(sig.priceDirection), sig.supplyCondition, sig.qualityCondition].filter(Boolean).join('. ')}`, quote: sig.evidenceQuote })) };
}
// The one or two sentences the page opens with, conclusion first.
export function findingSentence(featured) {
  const moved = featured.filter((f) => f.benchmark.yearChange !== null && f.benchmark.yearChange !== undefined);
  if (!moved.length) return null;
  const up = moved.filter((f) => f.benchmark.yearChange > 0).length; const n = moved.length;
  const words = ['none', 'one', 'two', 'three', 'four', 'five', 'six'];
  const count = up === n ? `All ${words[n]}` : up === 0 ? 'None of the six' : `${words[up][0].toUpperCase()}${words[up].slice(1)} of the ${words[n]}`;
  const first = `${count} cost${up === 1 ? 's' : ''} more than a year ago.`;
  const top = moved.reduce((a, b) => (Math.abs(b.benchmark.yearChange) > Math.abs(a.benchmark.yearChange) ? b : a));
  const pct = Math.abs(top.benchmark.yearChange);
  const second = pct < 10 ? 'No commodity moved more than 10%.' : `${top.summary.name} ${top.benchmark.yearChange > 0 ? 'rose' : 'fell'} most, by ${pctLabel(pct).replace('+', '')}.`;
  return `${first} ${second}`;
}

// Biggest weekly moves among wholesale and shipping point benchmarks. A benchmark qualifies when it was quoted this
// week and a week earlier and has been quoted steadily over the past month, so a thin product that gets one quote a
// season cannot top the list. Retail ad averages are excluded: their week-to-week swings reflect the ad mix, not the price.
export function movers(entries, lastDate, limit = 5, minRecent = 8) {
  const eligible = entries.filter((e) => !e.retail && e.weekChange !== null && e.weekChange !== undefined && (e.date ?? e.latest.date) >= addDays(lastDate, -3) && e.recent >= minRecent);
  const sorted = [...eligible].sort((a, b) => b.weekChange - a.weekChange);
  return { rising: sorted.filter((e) => e.weekChange > 0).slice(0, limit), falling: sorted.filter((e) => e.weekChange < 0).reverse().slice(0, limit) };
}
