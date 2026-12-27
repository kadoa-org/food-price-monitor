import React, { useEffect, useState } from 'react';
import { Button, DataTable, GitHubButton, LiveBadge, NavBar, PhaseBanner, SearchInput, Section, SiteFooter, SiteHeader, Tag } from './kit';
import CommandPalette from './CommandPalette';
import { BASE, HOME, addDays, midpoint, download, closestSeries, fileUrl, seriesUrl, dateLabel, families, gapNote, money, monthLabel, number, pctLabel, quote, quoteShort, reports, shortMarket, sourceLink, summarize, unitLabel } from './model.mjs';
import { headlineDate, headlineSentence, perUnit, perUnitLabel, perUnitQuote, priceName, priceStatus } from './headline.mjs';
import { NATIONAL_SOURCE } from './national.mjs';
import PriceChart from './PriceChart';
import ComparisonChart, { COMPARISON_COLOURS } from './ComparisonChart';
import { ChangeTag, ChartCard, FilterSelect, KeyFigures, SectionHeading, ShowMore } from './Figures';
import BandChart from './BandChart';
import { StapleChart, StapleRanking, monthTime, stapleScales } from './StaplesChart';
import EvidenceDialog from './EvidenceDialog';
import AboutPage from './AboutPage';
import { CANDY_COLOURS, CandyLegend, CandyLines, CandyYears, YearLegend, YearLines, monthName } from './CandyChart';
import { HORIZONS, horizonStart, rebase } from './candy.mjs';
import { longMonth } from './groceries.mjs';
import { FOOD_INFLATION_SLUG } from './foodInflation.mjs';
import { MIN_TURKEY_STORES, THANKSGIVING_SLUG, WHOLESALE_WEEKS } from './thanksgiving.mjs';
import TurkeyChart from './TurkeyChart';
import DinnerItems from './DinnerItems';
import SurveyCompare from './SurveyCompare';
import { BLS_URL, GAO_URL, SHRINK_SLUG } from './shrinkflation.mjs';
import { DENSITY, ProteinRanking, ProteinScatter, groupOf, proteinPrice } from './ProteinChart';
import { PORTION, PROTEIN_SLUG } from './protein.mjs';
import { DayRanking, ValueScatter, grams, priceTag } from './FoodValueChart';
import { DAY, VALUE_SLUG } from './foodValue.mjs';
import { DishChanges, ItemSquares, signed as signedCalories } from './MenuCaloriesChart';
import { HALF_DAY, KINDS, MENU_SLUG, shortName } from './menuCalories.mjs';
import JuiceInsight from './JuiceInsight';
import { JUICE_SLUG } from './orangeJuice.mjs';
import { ItemsAndSales, ShareOfRise, SizeChanges } from './ShrinkCharts';

const url = (slug) => `${BASE}/commodity/${slug}`;
// The file is gzipped: a full history runs to tens of megabytes as plain CSV, and compressing it is what keeps a
// daily publish to minutes rather than a gigabyte of upload. The label says so rather than surprising anyone.
function Download({ slug, common, children = 'Download CSV (gzip)' }) { return <a className="dk-btn" href={fileUrl(common, download(slug))} download>{children}</a>; }
export function Shell({ page, children }) {
  const kind = page?.kind;
  const announce = page?.common?.announce;
  const [search, setSearch] = useState(false);
  useEffect(() => { const onKey = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch((o) => !o); } }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, []);
  return <><a className="skip-link" href="#main-content">Skip to content</a>
    <SiteHeader brand="🥕 US Food Price Monitor" brandHref={HOME} brandSuffix={<a href="https://www.kadoa.com" target="_blank" rel="noreferrer" className="dk-header-link">by Kadoa</a>} right={<span className="header-right"><LiveBadge>Updated daily</LiveBadge><GitHubButton repo="kadoa-org/food-price-monitor" /><Button inverse onClick={() => setSearch(true)} aria-label="Search (Cmd+K)">Search <kbd className="header-kbd">⌘K</kbd></Button></span>} />
    <CommandPalette open={search} onClose={() => setSearch(false)} url={fileUrl(page?.common, 'commodities.json')} />
    <NavBar collapse items={[{ href: HOME, label: 'Overview', active: kind === 'home' }, { href: `${BASE}/commodities`, label: 'Commodities', active: kind === 'commodity' || kind === 'commodities' }, { href: `${BASE}/retail`, label: 'Retail prices', active: kind === 'retail' }, { href: `${BASE}/insights`, label: 'Insights', active: kind === 'insights' || kind === 'insight' || kind === 'candy' }, { href: `${BASE}/about`, label: 'About the data', end: true, active: kind === 'about' }]} />
    {/* The newest insight, on every page but its own; the data build decides what and until when. */}
    {announce && page.key !== announce.key && <PhaseBanner tag="New" label="Insight:" href={announce.href}>{announce.title}</PhaseBanner>}
    <main id="main-content" className="dk-container main">{children}</main><SiteFooter current="food-prices" /></>;
}
export function Loading({ error = false }) {
  return <Shell><div role={error ? 'alert' : 'status'}>{error ? 'This page could not be loaded. Check the address or return to the overview.' : 'Loading food prices…'}</div>{error ? <p><a href={HOME}>Return to the overview</a></p> : <div className="skeleton" aria-hidden="true"><div className="skeleton-title" /><div className="skeleton-line" /><div className="skeleton-chart" /></div>}</Shell>;
}
function Panel({ f, common }) {
  const b = f.benchmark; const start = addDays(common.lastDate, -365);
  return <article className="panel">
    <div className="panel-head">
      <div><a href={url(f.summary.slug)}>{f.summary.name}</a><span className="panel-market">{shortMarket(b.market, b.stage)}</span></div>
      {b.yearAgo && <div className="panel-delta" title={`A year earlier: ${quote(b.yearAgo)}, ${dateLabel(b.yearAgo.date)}`}><ChangeTag value={b.yearChange} /><span className="panel-market">past year</span></div>}
    </div>
    <div className="panel-price"><span className="panel-value">{quote(b.latest)}</span><span className="panel-sub">{unitLabel(b.package, b.sold)}</span></div>
    {/* Plotted as the change from the year-ago quote the tag above compares against, so the line ends where the tag says. */}
    <BandChart rows={b.sparkline} startDate={start} endDate={common.lastDate} name={f.summary.name.toLowerCase()} base={b.yearAgo ? midpoint(b.yearAgo) : null} />
  </article>;
}
function Change({ value }) {
  if (value === null || value === undefined) return <span className="dk-hint">No comparison</span>;
  const dir = value > 0 ? 'up' : value < 0 ? 'down' : '';
  return <span className={`change change--${dir}`}>{dir && <span className={`tri ${dir === 'down' ? 'tri--down' : ''}`} aria-hidden="true" />}{pctLabel(value)}</span>;
}
// One full-width table, sorted by change, so the biggest rise is the first row and the biggest fall the last. Every
// row holds the same six facts on one or two lines, so rows share a height and the eye can run down each column.
function MoversTable({ movers }) {
  const rows = [...movers.rising, ...movers.falling].sort((a, b) => b.weekChange - a.weekChange);
  const columns = [
    { key: 'name', header: 'Commodity', render: (r) => <a className="cell-link" href={url(r.slug)}>{r.name}</a> },
    { key: 'weekAgo', header: 'Last week', align: 'right', hideBelow: 'sm', render: (r) => <span className="cell-nowrap">{quote(r.weekAgo)}</span> },
    { key: 'latest', header: 'This week', align: 'right', render: (r) => <span className="cell-nowrap">{quote(r.latest)}</span> },
    { key: 'weekChange', header: 'Change', align: 'right', render: (r) => <Change value={r.weekChange} /> },
  ];
  return <DataTable rows={rows} columns={columns} rowKey={(r) => r.slug} empty="No benchmark moved this week." />;
}
// The home page headlines, chosen from reader interviews: which way wholesale prices are heading and the two foods
// moving most, all over the same four weeks so one line of context covers the row. Foods lead and percentages
// follow, because a reader remembers "sweet corn doubled" and not "100 per cent". The price index is deliberately
// absent: it did not track the official figures closely enough to headline.
function HomeHeadlines({ breadth }) {
  if (!breadth?.total) return null;
  const { rose, fell, riser, faller, asOf } = breadth;
  const moved = rose + fell;
  const share = moved ? rose / moved : null;
  // Within five points of even is called mixed: a 52 to 48 split is not a direction.
  const direction = share === null ? null : share >= 0.55 ? 'Mostly rising' : share <= 0.45 ? 'Mostly falling' : 'Mixed';
  const mover = (m, label) => m && { label, title: `USDA wholesale, 4 weeks to ${dateLabel(asOf)}`, value: <a href={`${BASE}/commodity/${m.slug}`}>{m.name}</a>, note: <ChangeTag value={m.change} size="small" /> };
  return <KeyFigures
    context={`At wholesale, ${rose} foods rose and ${fell} fell over the 4 weeks to ${dateLabel(asOf)}.`}
    items={[
      direction && { label: 'Wholesale, past 4 weeks', title: `USDA wholesale quotes, each food's benchmark against 4 weeks earlier, to ${dateLabel(asOf)}`, value: direction, note: `${rose} foods up, ${fell} down` },
      mover(riser, 'Largest rise, 4 weeks'),
      mover(faller, 'Largest fall, 4 weeks'),
    ]}
  />;
}
// Grocery staples on their own, because they run on a different clock: BLS publishes store prices monthly. They are
// charted as the change since August 2019, before the pandemic moved food prices, because a year-on-year figure
// measures each food from wherever it happened to be a year ago; readers of the first draft asked for exactly this.
const stapleUnit = (unit) => (/doz/.test(unit) ? 'dozen' : /gal/.test(unit) ? 'gallon' : /2 lit/.test(unit) ? '2 liters' : 'lb');
function Staples({ staples }) {
  if (!staples?.items?.length || !staples.items[0].points) return null;
  const items = staples.items;
  const scales = stapleScales(items);
  const from = monthTime(staples.from), to = monthTime(staples.month);
  const columns = [
    { key: 'name', header: 'Food', render: (r) => <a className="cell-link" href={r.seriesId ? `${url(r.slug)}?series=${r.seriesId}` : url(r.slug)}>{r.name}</a> },
    { key: 'basePrice', header: monthLabel(staples.from), align: 'right', render: (r) => money(r.basePrice) },
    { key: 'price', header: monthLabel(staples.month), align: 'right', render: (r) => money(r.price) },
    { key: 'change', header: 'Change', align: 'right', render: (r) => <Change value={r.change} /> },
    { key: 'yearChange', header: 'Past year', align: 'right', hideBelow: 'sm', render: (r) => <Change value={r.yearChange} /> },
  ];
  return <ChartCard
    id="staples-title"
    title={`Grocery prices since ${staples.from.slice(0, 4)}`}
    description={`Percent change in average US store prices since ${monthLabel(staples.from)}, for the ${items.length} foods with the largest weight in the Consumer Price Index.`}
    date={`Up to and including ${monthLabel(staples.month)}`}
    tabs={[
      { label: 'Chart', content: <ul className="staples__grid">
        {items.map((r) => <li className="staples__item" key={r.name}>
          <div className="staples__head">
            {/* Opens the food's page on this exact store price series, not the page's default wholesale benchmark. */}
            <a href={r.seriesId ? `${url(r.slug)}?series=${r.seriesId}` : url(r.slug)}>{r.name}</a>
            <ChangeTag value={r.change} size="small" />
          </div>
          <span className="staples__price">{money(r.price)} <span className="staples__unit">a {stapleUnit(r.unit)}, from {money(r.basePrice)} in {monthLabel(r.baseDate.slice(0, 7))}</span></span>
          <StapleChart item={r} scale={scales.get(r.name)} from={from} to={to} />
        </li>)}
      </ul> },
      staples.ranking?.length > 0 && { label: 'Ranking', content: <ShowMore total={staples.ranking.length} initial={15} noun="foods">{(n) => <StapleRanking ranking={staples.ranking} limit={n} cpi={staples.cpi} href={(r) => (r.seriesId ? `${url(r.slug)}?series=${r.seriesId}` : url(r.slug))} />}</ShowMore> },
      { label: 'Tabular data', short: 'Tabular', content: <ShowMore total={items.length} initial={15} noun="foods">{(n) => <DataTable rows={items.slice(0, n)} columns={columns} rowKey={(r) => r.name} />}</ShowMore> },
    ]}
    footer={<p className="chart-note">Source: <a href="https://www.bls.gov/cpi/factsheets/average-prices.htm" target="_blank" rel="noreferrer">BLS average prices</a>, US city average.</p>}
  />;
}
function Overview({ page }) {
  const { common, featured, retail } = page;
  const panels = [...featured].sort((a, b) => (b.benchmark.yearChange ?? -Infinity) - (a.benchmark.yearChange ?? -Infinity));
  const featuredSlugs = new Set(featured.map((f) => f.summary.slug));
  const seen = new Set(); const retailRows = retail.rows.filter((r) => featuredSlugs.has(r.slug) && (seen.has(r.family) ? false : (seen.add(r.family), true)));
  const retailColumns = [
    { key: 'item', header: 'Item', render: (r) => <><a className="cell-link" href={url(r.slug)}>{r.family}</a><span className="cell-note">{r.product === r.commodity ? '' : r.product}</span></> },
    { key: 'price', header: 'Ad price', align: 'right', render: (r) => money(r.price) },
    { key: 'yearAgo', header: 'A year earlier', align: 'right', hideBelow: 'sm', render: (r) => money(r.yearAgo) },
    { key: 'yearChange', header: 'Change, 1 year', align: 'right', render: (r) => <Change value={r.yearAgo === null ? null : r.yearChange} /> },
    { key: 'stores', header: 'Stores', align: 'right', hideBelow: 'sm', render: (r) => (r.stores === null ? '' : number(r.stores)) },
  ];
  return <>
    <div className="title-block"><h1 className="dk-h1">US Food Price Monitor</h1><p className="lede">Daily US food prices, wholesale and retail, from USDA and BLS.</p></div>
    <HomeHeadlines breadth={page.breadth} />
    <Staples staples={page.breadth?.staples} />
    <section className="benchmarks">
      <SectionHeading description="Daily wholesale quotes for one benchmark product per food, each against a year earlier, from USDA." date={`Up to and including ${dateLabel(common.lastDate)}`}>Wholesale benchmarks</SectionHeading>
      <div className="board">{panels.map((f) => <Panel key={f.summary.slug} f={f} common={common} />)}</div>
      <p className="benchmarks__more"><a href={`${BASE}/commodities`}>All commodities</a></p>
    </section>
    {page.movers && (page.movers.rising.length > 0 || page.movers.falling.length > 0) && <Section title="Biggest moves this week" hint="Wholesale benchmarks, compared with a week earlier.">
      <MoversTable movers={page.movers} />
    </Section>}
    <Section title="Retail prices" hint="What US supermarkets advertised this week, averaged across stores." right={<a href={`${BASE}/retail`}>All items and regions</a>}>
      <DataTable rows={retailRows} columns={retailColumns} rowKey={(r) => r.id} empty="No retail report this week." />
    </Section>
    <Section title="Market news"><NewsList items={page.news.slice(0, 6)} compact /></Section>
  </>;
}
function NewsList({ items, showFamilies = false, showNotes = false, compact = false }) {
  return <ul className={`news-list${compact ? ' news-list--compact' : ''}`}>{items.map((a) => <li key={a.id}>
    <div className="news-head"><span className="news-source">{a.source}</span><a href={a.url} target="_blank" rel="noreferrer">{a.title}</a><span className="dk-hint news-date">{dateLabel(a.date).replace(/ \d{4}$/, '')}</span></div>
    {a.text && !compact && <p className="news-summary">{a.text}</p>}
    {showFamilies && a.source === 'Markon' && a.families.length > 0 && <p className="news-tags">{a.families.map((slug) => <a key={slug} href={url(slug)} className="dk-tag dk-tag--grey">{families.find((f) => f.slug === slug).name}</a>)}</p>}
    {showNotes && a.notes?.length > 0 && <ul className="news-signals">{a.notes.map((n, i) => <li key={i}>{n.text}{n.quote ? <> <q>{n.quote}</q></> : ''}</li>)}</ul>}
  </li>)}</ul>;
}
function NewsSection({ items, common, slug }) {
  if (!items?.length) return null;
  return <Section title="Market news" hint={slug ? 'USDA market tone changes and Markon crop updates.' : undefined}>
    <NewsList items={items.slice(0, slug ? 10 : items.length)} showFamilies={!slug} showNotes={!!slug} />
  </Section>;
}
const RANGES = [['30', '30 days'], ['365', '1 year'], ['all', 'All']];
// The price is the default: the page is about what the food costs, and the figures above the chart already give the changes.
const MEASURES = [['price', 'Price'], ['change', 'Percent change']];
// A monthly series has one point in 30 days, so it offers the windows that hold enough of them to read.
const MONTHLY_RANGES = [['365', '1 year'], ['1825', '5 years'], ['all', 'All']];
// One option is not a choice, so it gets no menu; the line above the figures names it. `partial` keeps the menu in place
// while the full list is still loading.
function Choice({ label, value, options, onChange, partial = false, className = '' }) {
  if (options.length < 2 && !partial) return null;
  return <label className={className || undefined}>{label}<select value={value} title={options.find((o) => o.value === value)?.label} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;
}
const marketLabel = (s) => priceName(s).replace(/^US store price$/, 'US stores').replace(/ ad price$/, ' ads').replace(/ price$/, '');
function Commodity({ page }) {
  // A link can ask for a particular series with ?series=<id>, as the grocery staples do for their store prices.
  const [requested] = useState(() => (typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('series')));
  const initial = page.series.find((s) => s.id === requested) ?? page.series.find((s) => s.id === page.initialSeriesId);
  const [seriesId, setSeriesId] = useState(initial.id); const [showFilters, setShowFilters] = useState(false);
  const [range, setRange] = useState('365'); const [measure, setMeasure] = useState('price'); const [evidence, setEvidence] = useState(null); const [visible, setVisible] = useState(25); const [sort, setSort] = useState({ key: 'date', dir: 'desc' });
  const [history, setHistory] = useState({ id: initial.id, rows: page.initialObservations, dimensions: page.initialDimensions, reportTitle: page.initialReportTitle, error: false });
  // The page ships only the products of the initial market; the full list arrives after first paint.
  const [allSeries, setAllSeries] = useState(page.series);
  useEffect(() => { if (page.seriesTotal <= page.series.length) return; const controller = new AbortController(); fetch(fileUrl(page.common, `commodity/${page.summary.slug}.series.json`), { signal: controller.signal }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))).then(setAllSeries).catch(() => {}); return () => controller.abort(); }, [page]);
  // The requested series may sit in a market the page did not ship up front; select it once the full list arrives.
  useEffect(() => {
    if (!requested || seriesId === requested) return;
    if (allSeries.some((s) => s.id === requested)) setSeriesId(requested);
  }, [allSeries, requested]);
  // The selected product decides what every menu shows; each menu narrows the one after it.
  const selected = allSeries.find((s) => s.id === seriesId) ?? initial;
  const isMedian = selected.source_id === NATIONAL_SOURCE;
  const partial = allSeries.length < page.seriesTotal;
  const inMarket = allSeries.filter((s) => s.stage === selected.stage && s.market === selected.market);
  const inOrigin = inMarket.filter((s) => s.origin === selected.origin);
  const options = inOrigin.filter((s) => s.package === selected.package);
  const choices = (pool, key, label) => [...new Map(pool.map((s) => [key(s), label(s)]))].map(([value, text]) => ({ value, label: text })).sort((a, b) => a.label.localeCompare(b.label));
  const select = (pool) => { if (!pool.length) return; setSeriesId(closestSeries(pool, selected).id); setVisible(25); };
  useEffect(() => { if (history.id === selected.id) return; const controller = new AbortController(); fetch(seriesUrl(page.common, selected), { signal: controller.signal }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }).then((file) => setHistory({ id: selected.id, rows: file.observations, dimensions: file.dimensions, reportTitle: file.report_title, error: false })).catch((error) => { if (error.name !== 'AbortError') setHistory({ id: selected.id, rows: [], dimensions: {}, reportTitle: null, error: true }); }); return () => controller.abort(); }, [selected.id, history.id]);
  const pending = history.id !== selected.id;
  // The national egg index reports one value per day rather than a low and a high; retail ads do too.
  const monthly = selected.source_id.startsWith('bls-') || selected.source_id.startsWith('ers-');
  // Store prices (BLS, monthly) get a dashed comparison: the first price on the chart grown with all consumer prices,
  // so it moves with the period chosen. A month without a CPI figure (BLS skipped October 2025) takes the month before.
  const [cpi, setCpi] = useState(null);
  useEffect(() => { if (!monthly || cpi) return undefined; const controller = new AbortController(); fetch(fileUrl(page.common, 'cpi.json'), { signal: controller.signal }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))).then((f) => setCpi(new Map(f.months))).catch(() => {}); return () => controller.abort(); }, [monthly, cpi]);
  const retail = selected.stage === 'Retail promotion' || (!pending && history.rows.length > 0 && history.rows.every((r) => r.low === null && r.high === null));
  const series = { ...selected, observations: history.rows };
  const summary = pending || !history.rows.length ? null : summarize(series);
  const endDate = summary ? summary.latest.date : selected.lastDate;
  const startDate = range === 'all' ? null : addDays(endDate, -Number(range));
  const filtered = pending ? [] : history.rows.filter((r) => !startDate || r.date >= startDate);
  const sorted = [...filtered].sort((a, b) => { const av = a[sort.key], bv = b[sort.key]; if (av == null) return bv == null ? 0 : 1; if (bv == null) return -1; return (typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv))) * (sort.dir === 'asc' ? 1 : -1); });
  const columns = [
    { key: 'date', header: 'Report date', sortable: true, render: (r) => dateLabel(r.date) },
    ...(retail ? [{ key: 'advertised_average', header: selected.stage === 'Retail promotion' ? 'Advertised average' : isMedian ? 'Median' : 'Average', sortable: true, align: 'right', render: (r) => (r.ambiguous ? 'Conflicting records' : money(r.advertised_average)) }] : [{ key: 'low', header: 'Low', sortable: true, align: 'right', render: (r) => (r.ambiguous ? 'Conflicting records' : money(r.low)) },
    { key: 'high', header: 'High', sortable: true, align: 'right', render: (r) => (r.ambiguous ? '' : money(r.high)) }]),
    ...(isMedian ? [{ key: 'cities', header: 'Cities', align: 'right', render: (r) => r.cities }] : [{ key: 'mostly_low', header: 'Most sales', align: 'right', hideBelow: 'sm', render: (r) => (r.mostly_low === null && r.mostly_high === null ? '' : [r.mostly_low, r.mostly_high].filter((v) => v !== null).map(money).join(' to ')) },
    { key: 'comment', header: 'Note', hideBelow: 'md', render: (r) => [r.suspect && 'Likely misprint in the source, left out of the figures and chart', r.comment].filter(Boolean).join('. ') },
    { key: 'source', header: 'Source', render: (r) => <button className="text-button" onClick={() => setEvidence(r)} aria-label={`View the source record for ${dateLabel(r.date)}`}>View</button> }]),
  ];
  const unit = unitLabel(selected.package, selected.sold);
  const inflation = (() => {
    // Over a year inflation barely moves the line, so it is drawn only on the five-year and full views.
    if (!monthly || !cpi || range === '365') return null;
    const rows = filtered.filter((r) => typeof midpoint(r) === 'number');
    const months = [...cpi.keys()].sort();
    const at = (d) => { const m = d.slice(0, 7); return cpi.get(m) ?? cpi.get(months.filter((x) => x < m).at(-1)); };
    if (rows.length < 2 || !at(rows[0].date)) return null;
    const base = midpoint(rows[0]), c0 = at(rows[0].date);
    return rows.map((r) => [r.date, Number(((base * at(r.date)) / c0).toFixed(3))]);
  })();
  const gap = pending ? null : gapNote(history.rows, startDate, endDate, monthly);
  const per = perUnit({ ...selected, dimensions: history.dimensions });
  const each = summary && perUnitQuote(summary.latest, per);
  const isCurrent = priceStatus(selected.source_id, selected.lastDate, page.common.lastDate) === 'current';
  // One price under the title: the one the page opens on, or the national store price where this page has it, otherwise
  // every price there is.
  const { store: storeLead, trade, ad } = page.headlines;
  const leads = page.prices ? page.prices.slice(0, 1) : storeLead && !storeLead.slug ? [storeLead] : [storeLead, trade, ad].filter(Boolean);
  // The tables under the chart open a price in the figures and the chart above them.
  const open = (id) => { setSeriesId(id); setVisible(25); document.getElementById('selected-price')?.scrollIntoView({ block: 'start' }); };
  return <>
    <div className="hero detail-hero"><div><h1 className="dk-h1">{page.title}</h1><p className="lede">{leads.length ? leads.map((h, i) => <React.Fragment key={h.seriesId}>{i > 0 && ' '}{h.slug ? <a href={`${url(h.slug)}?series=${h.seriesId}`}>{headlineSentence(h)}</a> : headlineSentence(h)}</React.Fragment>) : `USDA has listed ${page.summary.name.toLowerCase()} without giving a price.`}</p></div></div>
    {/* The menus pick the product; the heading, the figures and the chart below all follow it. */}
    {page.seriesTotal > 1 && <div className="product-filters">
      <button type="button" className="dk-btn product-filters__toggle" aria-expanded={showFilters} aria-controls="product-filters" onClick={() => setShowFilters((o) => !o)}>Change market or product</button>
      <div id="product-filters" className={`filters${showFilters ? ' filters--open' : ''}`}>
        <Choice label="Market" value={priceName(selected)} partial={partial} options={choices(allSeries, priceName, marketLabel)} onChange={(v) => select(allSeries.filter((s) => priceName(s) === v))} />
        <Choice label="Origin" partial={partial && Boolean(selected.origin)} value={selected.origin ?? ''} options={choices(inMarket, (s) => s.origin ?? '', (s) => s.origin || 'Not stated')} onChange={(v) => select(inMarket.filter((s) => (s.origin ?? '') === v))} />
        <Choice label="Package" value={selected.package} options={choices(inOrigin, (s) => s.package, (s) => s.package)} onChange={(v) => select(inOrigin.filter((s) => s.package === v))} />
        <Choice className="product-select" label="Product" value={selected.id} options={options.map((s) => ({ value: s.id, label: `${s.product}${priceStatus(s.source_id, s.lastDate, page.common.lastDate) !== 'current' ? ` (last quoted ${dateLabel(s.lastDate)})` : ''}` }))} onChange={(v) => { setSeriesId(v); setVisible(25); }} />
      </div>
    </div>}
    {/* One row of figures above the chart card: where the price is, how it moved, and its range over the year. The row keeps
        its place while another product loads. */}
    <div id="selected-price">{(pending || summary) && <KeyFigures heading={priceName(selected)} context={`${isMedian && summary ? `Median of ${summary.latest.cities} cities: ` : ''}${[selected.product, selected.origin, unit].filter(Boolean).join(', ')}.`} items={[
      { label: `${isCurrent ? 'Latest' : 'Last'} price${summary ? `, ${monthly ? monthLabel(summary.latest.date) : dateLabel(summary.latest.date)}` : ''}`, value: summary ? quoteShort(summary.latest) : '–', note: summary && (each ? `${quote(each).replace(/ (low|high) only$/, '')} ${perUnitLabel(per)}` : unit) },
      { label: selected?.stage === 'Store price' ? 'Month change' : '4-week change', value: summary?.monthAgo ? <ChangeTag value={summary.monthChange} /> : '–', note: summary && (summary.monthAgo ? `From ${quoteShort(summary.monthAgo)}` : 'No price to compare') },
      { label: 'Year change', value: summary?.yearAgo ? <ChangeTag value={summary.yearChange} /> : '–', note: summary && (summary.yearAgo ? `From ${quoteShort(summary.yearAgo)}` : 'No price to compare') },
      { label: '12-month range', value: summary?.yearLow && summary.yearHigh ? quoteShort({ low: summary.yearLow.low ?? summary.yearLow.high ?? summary.yearLow.advertised_average, high: summary.yearHigh.high ?? summary.yearHigh.low ?? summary.yearHigh.advertised_average, advertised_average: null }) : '–', note: summary && 'Lowest and highest' },
    ]} />}</div>
    <ChartCard
      id="chart-title"
      title="Price history"
      date={`Up to and including ${monthly ? monthLabel(selected.lastDate) : dateLabel(selected.lastDate)}`}
      tabs={[
        { label: 'Chart', content: <>
          <div className="chart-filters">
            <FilterSelect value={range} options={monthly ? MONTHLY_RANGES : RANGES} onChange={(v) => { setRange(v); setVisible(25); }} />
            <FilterSelect label="Show as" value={measure} options={MEASURES} onChange={setMeasure} />
          </div>
          <div className="chart-legend" aria-hidden="true"><span className="chart-legend__item"><span className="chart-legend__swatch" />{isMedian ? 'Median price' : retail ? 'Average price' : 'Middle of the quoted range'}</span>{gap && <span className="chart-legend__item"><span className="chart-legend__swatch chart-legend__swatch--gap" />No quotes</span>}{inflation && <span className="chart-legend__item"><span className="chart-legend__swatch chart-legend__swatch--inflation" />With inflation</span>}</div>
          {pending ? <div className="chart-loading" role="status">Loading price history…<div className="skeleton-chart" aria-hidden="true" /></div> : history.error ? <div role="alert" className="chart-empty">Price history could not be loaded. <button className="text-button" onClick={() => setHistory({ id: '', rows: [], dimensions: {}, error: false })}>Retry</button></div> : <PriceChart rows={filtered} startDate={startDate ?? filtered[0]?.date} endDate={endDate} unit={unit} yTitle={`Price, ${unit}`} measure={measure} inflation={inflation} />}
          {gap && <p className="chart-gap-note">{isMedian ? gap.replace(/ USDA quotes a product only.*$/, ' Fewer than three cities quoted this product.') : gap}</p>}
        </> },
        { label: 'Tabular data', short: 'Tabular', content: <>
          <p className="dk-hint table-intro">{pending ? 'Loading' : `${number(filtered.length)} reports in this period, ${unit}.`}</p>
          <DataTable rows={sorted.slice(0, visible)} columns={columns} rowKey={(r) => r.date} sort={sort} onSort={(key) => { setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' })); setVisible(25); }} empty={pending ? 'Loading…' : history.error ? 'History could not be loaded.' : 'No reports in this period.'} />
          {sorted.length > visible && <div className="table-more"><Button onClick={() => setVisible((n) => n + 50)}>Show more</Button><span className="dk-hint">Showing {visible} of {number(sorted.length)}</span></div>}
        </> },
        { label: 'Download', content: <>
          <p className="download-intro">Every report for {page.summary.name.toLowerCase()} in this dataset, {dateLabel(page.summary.firstDate)} to {dateLabel(page.summary.lastDate)}: {number(page.summary.seriesCount)} {page.summary.seriesCount === 1 ? 'product' : 'products'} in {page.summary.markets} {page.summary.markets === 1 ? 'market' : 'markets'}, as a gzipped CSV.</p>
          <Download slug={page.summary.slug} common={page.common} />
        </> },
      ]}
      footer={<p className="chart-note">Source: <a href={sourceLink(selected.source_id).href} target="_blank" rel="noreferrer">{sourceLink(selected.source_id).name}</a>.</p>}
    />
    {page.prices?.length > 1 && <PriceKinds prices={page.prices} onOpen={open} />}
    {page.cities && <CityPrices cities={page.cities} median={page.headlines.trade} medianChange={page.prices.at(-1).yearChange} onOpen={open} />}
    {page.comparison && <ComparisonCard comparison={page.comparison} />}
    <NewsSection items={page.news} common={page.common} slug={page.summary.slug} />
    {evidence && <EvidenceDialog row={evidence} series={{ ...selected, commodity: selected.commodity ?? page.summary.name, dimensions: history.dimensions ?? {}, reportTitle: history.reportTitle }} onClose={() => setEvidence(null)} />}
  </>;
}
const changeCell = (v) => (v === null || v === undefined ? '–' : <ChangeTag value={v} size="small" />);
// What shoppers pay, what supermarkets advertise and what wholesalers pay for the food, each with its own date.
function PriceKinds({ prices, onOpen }) {
  return <Section title="Store, ad and wholesale prices">
    <DataTable plain rows={prices} rowKey={(h) => h.kind} columns={[
      { key: 'name', header: 'Price', render: (h) => <><button className="text-button" onClick={() => onOpen(h.seriesId)}>{priceName(h)}</button><span className="cell-note">{h.product}{h.per && `, ${h.unit.replace(/^per /, '')}`}</span></> },
      { key: 'price', header: 'Latest', align: 'right', render: (h) => <>{quoteShort(h.per?.price ?? h.price)}<span className="cell-note">{h.per?.label ?? h.unit}</span></> },
      { key: 'year', header: 'Year change', align: 'right', render: (h) => changeCell(h.yearChange) },
      { key: 'date', header: 'Date', align: 'right', hideBelow: 'sm', render: headlineDate },
    ]} />
  </Section>;
}
// The cities behind the median, so a reader can check it and see how far their market is from the middle.
function CityPrices({ cities, median, medianChange, onOpen }) {
  const rows = [{ city: `Median of ${cities.rows.length} cities`, price: median.price.advertised_average, date: median.date, yearChange: medianChange, seriesId: median.seriesId }, ...cities.rows];
  return <Section title="Wholesale prices by city" hint={`${cities.product}, ${median.unit}.`}>
    <DataTable plain rows={rows} rowKey={(r) => r.city} columns={[
      { key: 'city', header: 'City', render: (r) => <button className="text-button" onClick={() => onOpen(r.seriesId)}>{r.city}</button> },
      { key: 'price', header: 'Price', align: 'right', render: (r) => money(r.price) },
      ...(median.per ? [{ key: 'per', header: median.per.label.replace(/^./, (c) => c.toUpperCase()), align: 'right', render: (r) => money(r.price / median.per.count) }] : []),
      { key: 'year', header: 'Year change', align: 'right', render: (r) => changeCell(r.yearChange) },
      { key: 'date', header: 'Date', align: 'right', hideBelow: 'sm', render: (r) => dateLabel(r.date) },
    ]} />
  </Section>;
}
// What shoppers paid against what wholesalers were paid, monthly, on one chart. The card has a fixed id so other
// pages and posts can link straight to it.
function ComparisonCard({ comparison }) {
  const { store, wholesale } = comparison;
  const unit = unitLabel(comparison.package);
  const months = [...new Set([...store, ...wholesale].map(([m]) => m))].sort();
  const storeBy = new Map(store), wholesaleBy = new Map(wholesale);
  const rows = months.map((m) => ({ month: m, store: storeBy.get(m) ?? null, wholesale: wholesaleBy.get(m) ?? null })).reverse();
  const swatch = (key) => <span className="chart-legend__swatch" style={{ background: COMPARISON_COLOURS[key] }} />;
  const [visible, setVisible] = useState(24);
  return <div id="wholesale-vs-store"><ChartCard
    id="wholesale-vs-store-title"
    title="Wholesale vs store prices"
    description={`${comparison.product}, ${unit}, monthly averages.`}
    date={`Up to and including ${monthLabel(months.at(-1))}`}
    tabs={[
      { label: 'Chart', content: <>
        <div className="chart-legend" aria-hidden="true"><span className="chart-legend__item">{swatch('store')}Store price</span><span className="chart-legend__item">{swatch('wholesale')}Wholesale price</span></div>
        <ComparisonChart store={store} wholesale={wholesale} unit={unit} />
      </> },
      { label: 'Tabular data', short: 'Tabular', content: <>
        <DataTable rows={rows.slice(0, visible)} rowKey={(r) => r.month} columns={[
          { key: 'month', header: 'Month', render: (r) => monthLabel(r.month) },
          { key: 'store', header: 'Store', align: 'right', render: (r) => (r.store === null ? '–' : money(r.store)) },
          { key: 'wholesale', header: 'Wholesale', align: 'right', render: (r) => (r.wholesale === null ? '–' : money(r.wholesale)) },
          { key: 'gap', header: 'Difference', align: 'right', render: (r) => { if (r.store === null || r.wholesale === null) return '–'; const d = r.store - r.wholesale; return `${d < 0 ? '-' : ''}${money(Math.abs(d))}`; } },
        ]} />
        {rows.length > visible && <div className="table-more"><Button onClick={() => setVisible((n) => n + 48)}>Show more</Button><span className="dk-hint">Showing {visible} of {number(rows.length)}</span></div>}
      </> },
    ]}
    footer={<p className="chart-note">Sources: <a href="https://www.bls.gov/cpi/factsheets/average-prices.htm" target="_blank" rel="noreferrer">US Bureau of Labor Statistics, average prices</a> (store); <a href="https://www.ers.usda.gov/data-products/livestock-and-meat-domestic-data" target="_blank" rel="noreferrer">USDA Economic Research Service, wholesale prices</a> (wholesale, combined regional).</p>}
  /></div>;
}
function Commodities({ page }) {
  const [query, setQuery] = useState(''); const [stage, setStage] = useState('all'); const [sort, setSort] = useState({ key: 'name', dir: 'asc' });
  const q = query.trim().toLowerCase();
  const rows = page.items.filter((c) => (stage === 'all' || c.stages.includes(stage)) && (!q || c.name.toLowerCase().includes(q) || c.matches.some((m) => m.toLowerCase().includes(q)) || c.product.toLowerCase().includes(q)));
  const priceDate = (c) => c.latest.date;
  const value = (c, key) => key === 'name' ? c.name : key === 'yearChange' ? (c.yearChange ?? -Infinity) : key === 'priceDate' ? priceDate(c) : key === 'latest' ? (midpoint(c.latest) ?? -Infinity) : c[key];
  const sorted = [...rows].sort((a, b) => { const av = value(a, sort.key), bv = value(b, sort.key); return (typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv))) * (sort.dir === 'asc' ? 1 : -1); });
  const columns = [
    { key: 'name', header: 'Commodity', sortable: true, render: (c) => <><a className="cell-link" href={url(c.slug)}>{c.name}</a><span className="cell-note dk-hide-sm">{c.product}. {c.market}</span></> },
    { key: 'stage', header: 'Price type', hideBelow: 'sm', render: (c) => c.stages.join(', ') },
    { key: 'seriesCount', header: 'Products', align: 'right', sortable: true, hideBelow: 'md', render: (c) => number(c.seriesCount) },
    { key: 'latest', header: 'Latest quote', align: 'right', sortable: true, render: (c) => <><span className="cell-quote">{quote(c.latest)}</span><span className="cell-note">{unitLabel(c.package, c.sold)}</span></> },
    { key: 'yearChange', header: 'Change, 1 year', align: 'right', sortable: true, render: (c) => <Change value={c.yearAgo ? c.yearChange : null} /> },
    { key: 'priceDate', header: 'Price date', sortable: true, render: (c) => <><span className="cell-nowrap">{/^(bls|ers)-/.test(c.source_id) ? monthLabel(priceDate(c)) : dateLabel(priceDate(c))}</span>{c.status === 'discontinued' && <span className="cell-note">Discontinued</span>}</> },
  ];
  return <>
    <div className="hero"><div><h1 className="dk-h1">Commodities</h1><p className="lede">{number(page.items.length)} commodities, each with its own page of markets, products and history.</p></div></div>
    <div className="dk-toolbar"><SearchInput value={query} onChange={setQuery} placeholder="Search commodities" width={280} /><label className="toolbar-select">Price type <select value={stage} onChange={(e) => setStage(e.target.value)}><option value="all">All</option><option value="Shipping point">Shipping point</option><option value="Wholesale">Wholesale</option><option value="Store price">Store price</option></select></label><span className="dk-hint">{number(sorted.length)} of {number(page.items.length)}</span></div>
    <DataTable rows={sorted} columns={columns} rowKey={(c) => c.slug} sort={sort} onSort={(key) => setSort((s) => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }))} empty="No commodity matches that search." />
    <p className="dk-hint" style={{ marginTop: 10 }}>The price shown is the most quoted standard product of each food, or the one people mean by its name. Change compares the middle of the range with the report closest to 52 weeks earlier.</p>
  </>;
}
function Retail({ page }) {
  const [region, setRegion] = useState(page.regions[0] ?? 'National'); const [sort, setSort] = useState({ key: 'yearChange', dir: 'desc' });
  const rows = page.rows.filter((r) => r.region === region);
  const few = rows.filter((r) => r.few).length;
  // Items without a year-earlier price have no change and sort last whichever way the column is sorted.
  const sortValue = (r, key) => (key === 'yearChange' ? (r.yearAgo === null || r.few ? null : r.yearChange) : key === 'product' ? (r.product === r.commodity ? r.commodity : r.product) : r[key]);
  const sorted = [...rows].sort((a, b) => { if (Boolean(a.few) !== Boolean(b.few)) return a.few ? 1 : -1; const av = sortValue(a, sort.key), bv = sortValue(b, sort.key); if (av == null) return bv == null ? 0 : 1; if (bv == null) return -1; return (typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv))) * (sort.dir === 'asc' ? 1 : -1); });
  const columns = [
    { key: 'family', header: 'Commodity', render: (r) => <a className="cell-link" href={url(r.slug)}>{r.family}</a> },
    { key: 'product', header: 'Item', render: (r) => (r.product === r.commodity ? r.commodity : r.product) },
    { key: 'package', header: 'Package', hideBelow: 'sm', render: (r) => r.package },
    { key: 'price', header: 'Ad price', align: 'right', render: (r) => money(r.price) },
    { key: 'weekAgo', header: 'Week earlier', align: 'right', hideBelow: 'sm', render: (r) => money(r.weekAgo) },
    { key: 'yearAgo', header: 'A year earlier', align: 'right', hideBelow: 'sm', render: (r) => money(r.yearAgo) },
    { key: 'yearChange', header: 'Change, 1 year', align: 'right', render: (r) => (r.few ? <span className="dk-hint">Few stores</span> : <Change value={r.yearAgo === null ? null : r.yearChange} />) },
    { key: 'stores', header: 'Stores', align: 'right', hideBelow: 'sm', render: (r) => (r.stores === null ? '' : number(r.stores)) },
  ];
  return <>
    <div className="hero"><div><h1 className="dk-h1">Retail prices</h1><p className="lede">Sale prices in US supermarket weekly ads, averaged across stores, from USDA's survey of the major grocery chains.</p>{page.week && <p className="dk-hint">Week ending {dateLabel(page.week)}.</p>}</div></div>
    <div className="filters filters--single"><label>Region<select value={region} onChange={(e) => setRegion(e.target.value)}>{page.regions.map((r) => <option key={r}>{r}</option>)}</select></label></div>
    <Section title={`${region}`} hint={`${number(rows.length)} items advertised this week.${few ? ` The ${number(few)} advertised by few stores (under ${region === 'National' ? '500' : '100'}) come last, without a change.` : ''}`}>
      <DataTable rows={sorted} columns={columns} rowKey={(r) => r.id} sort={sort} onSort={(key) => setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }))} empty="Nothing advertised in this region this week." />
    </Section>
  </>;
}
const CANDY_LABELS = { candy: 'Candy and gum', all: 'All prices', wages: 'Hourly pay' };
// One plain line: readers who want the series ids find them in the download.
const CandySource = ({ pay = true }) => <p className="chart-note">Source: BLS <a href="https://www.bls.gov/cpi/" target="_blank" rel="noreferrer">consumer price index</a>{pay ? <> and <a href="https://www.bls.gov/ces/" target="_blank" rel="noreferrer">average hourly earnings</a></> : ''}, not seasonally adjusted.</p>;
const candyDownload = (common) => <><p className="download-intro">Every month since December 1997: the candy and all-items price indexes and, from 2006, average hourly pay, as a gzipped CSV.</p><a className="dk-btn" href={fileUrl(common, download('candy-prices'))} download>Download CSV (gzip)</a></>;
const Unavailable = () => <p role="alert">Candy prices could not be loaded from BLS in this update.</p>;
// Year-on-year change for each calendar year, as a chart card; the candy page and the insight share it.
function CandyYearsCard({ c }) {
  return <ChartCard
    id="candy-years-title"
    title="Candy prices each year"
    description={`Change in candy prices over twelve months to ${monthName(c.month)}, against all consumer prices.`}
    date={`Up to and including ${monthLabel(c.month)}`}
    tabs={[{ label: 'Chart', content: <ShowMore total={c.years.length} initial={12} noun="years">{(n) => <CandyYears years={c.years} month={c.month} limit={n} />}</ShowMore> },
      { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={c.years} rowKey={(r) => r.year} columns={[
        { key: 'year', header: 'Year', render: (r) => `${monthName(c.month)} ${r.year}` },
        { key: 'candy', header: 'Candy', align: 'right', render: (r) => <Change value={r.candy} /> },
        { key: 'all', header: 'All prices', align: 'right', render: (r) => <Change value={r.all} /> },
      ]} /> }]}
    footer={<CandySource pay={false} />}
  />;
}
// The candy page: BLS's candy price index against all prices and pay since the site's common base month, refreshed with
// each CPI release. The story behind it lives on the insight page, so this one stays a page of figures.
// How a chart title names its range: a rolling window by its length, a fixed start by its year.
const rangeWords = (horizon, start) => (horizon === '1' ? 'over the past year' : /^(5|10|20)$/.test(horizon) ? `over the past ${horizon} years` : `since ${start.slice(0, 4)}`);
const RangeSelect = ({ value, onChange }) => <div className="chart-filters"><FilterSelect label="Time range" value={value} options={HORIZONS} onChange={onChange} /></div>;
function Candy({ page }) {
  const c = page.candy;
  // Opens on the headline figures' base month, so the chart ends where they say.
  const [horizon, setHorizon] = useState('2019');
  const head = <div className="title-block"><h1 className="dk-h1">Candy prices</h1><p className="lede">The US price index for candy and chewing gum, against all consumer prices and pay, from BLS.</p></div>;
  if (!c) return <>{head}<Unavailable /></>;
  const f = c.figures;
  const yearAgo = `${Number(c.month.slice(0, 4)) - 1}${c.month.slice(4)}`;
  // Each range is measured from its own first month; pay drops out of the ranges that start before BLS published it.
  const start = horizonStart(c.rows, c.month, horizon);
  const series = rebase(c.rows, start);
  const pay = series.some((r) => r[3] !== null);
  const keys = pay ? ['candy', 'all', 'wages'] : ['candy', 'all'];
  const last = series.findLast((r) => r[1] !== null && r[2] !== null);
  const rows = [...series].reverse();
  return <>
    {head}
    <KeyFigures items={[
      f.candyYear !== null && { label: 'Candy, past year', value: <ChangeTag value={f.candyYear} />, note: `${monthLabel(yearAgo)} to ${monthLabel(c.month)}. All prices ${pctLabel(f.allYear)}` },
      { label: `Candy since ${monthLabel(f.since)}`, value: <ChangeTag value={f.candySince} />, note: `${monthLabel(f.since)} to ${monthLabel(c.month)}. All prices ${pctLabel(f.allSince)}, pay ${pctLabel(f.wagesSince)}` },
      { label: 'Work time for the same candy', value: <ChangeTag value={f.workSince} />, note: `Since ${monthLabel(f.since)}, at average hourly pay` },
    ]} />
    <ChartCard
      id="candy-since-title"
      title={`Candy prices ${rangeWords(horizon, start)}`}
      description={`Percent change since ${monthLabel(start)}.${pay ? '' : ' Pay is left out: BLS publishes it from 2006.'}`}
      date={`Up to and including ${monthLabel(c.month)}`}
      tabs={[
        { label: 'Chart', content: <>
          <RangeSelect value={horizon} onChange={setHorizon} />
          <CandyLegend keys={keys} labels={CANDY_LABELS} />
          <CandyLines key={horizon} lines={keys.map((k, i) => ({ key: k, label: CANDY_LABELS[k], points: series.map((r) => [r[0], r[i + 1]]) }))}
            label={`Since ${monthLabel(start)}, candy prices rose ${pctLabel(last[1])} and all prices ${pctLabel(last[2])}${pay && last[3] !== null ? `, hourly pay ${pctLabel(last[3])}` : ''}.`} />
        </> },
        { label: 'Tabular data', short: 'Tabular', content: <ShowMore key={horizon} total={rows.length} initial={24} noun="months">{(n) => <DataTable rows={rows.slice(0, n)} rowKey={(r) => r[0]} columns={[
          { key: 'month', header: 'Month', render: (r) => monthLabel(r[0]) },
          { key: 'candy', header: 'Candy', align: 'right', render: (r) => (r[1] === null ? '–' : pctLabel(r[1])) },
          { key: 'all', header: 'All prices', align: 'right', render: (r) => (r[2] === null ? '–' : pctLabel(r[2])) },
          ...(pay ? [{ key: 'wages', header: 'Hourly pay', align: 'right', render: (r) => (r[3] === null ? '–' : pctLabel(r[3])) }] : []),
        ]} />}</ShowMore> },
        { label: 'Download', content: candyDownload(page.common) },
      ]}
      footer={<CandySource pay={pay} />}
    />
    <CandyYearsCard c={c} />
    <p className="candy-more"><a href={`${BASE}/insights/candy-prices`}>Why candy pulled away from inflation in 2023</a></p>
  </>;
}
// ── Insights: an index of cards (the energy and congress monitors' layout), and one page per analysis.
function InsightsIndex({ page }) {
  return <>
    <div className="title-block"><h1 className="dk-h1">Insights</h1><p className="lede">Analysis built on the monitor's USDA and BLS data.</p></div>
    <ul className="insight-cards">{page.insights.map((i) => <li className="insight-card" key={i.slug}><h2 className="insight-card__title"><a href={`${BASE}/insights/${i.slug}`}>{i.title}</a></h2><p className="insight-card__desc">{i.summary}</p></li>)}</ul>
  </>;
}
// Each insight page has its own view; the data build gives each only the data it needs.
function Insight({ page }) {
  // The source was down when this page's data was built; the page keeps its address and says so.
  if ([page.protein, page.value, page.shrink, page.turkey].includes(null)) return <><div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">{page.summary}</p></div><p role="alert">The figures for this page could not be loaded in this update. They return with the next one.</p></>;
  if (page.slug === JUICE_SLUG) return <JuiceInsight page={page} />;
  if (page.slug === MENU_SLUG) return <MenuInsight page={page} />;
  if (page.slug === PROTEIN_SLUG) return <ProteinInsight page={page} />;
  if (page.slug === VALUE_SLUG) return <FoodValueInsight page={page} />;
  if (page.slug === SHRINK_SLUG) return <ShrinkInsight page={page} />;
  if (page.slug === THANKSGIVING_SLUG) return <TurkeyInsight page={page} />;
  if (page.slug === FOOD_INFLATION_SLUG) return <FoodInflationInsight page={page} />;
  if (page.slug === 'grocery-prices-october-2026') return <GroceryInsight page={page} />;
  return page.slug === 'halloween-candy' ? <HalloweenInsight page={page} /> : <CandyInsight page={page} />;
}
// ── Protein: how much protein each food holds against what 30 grams of it cost, from BLS prices and USDA nutrition data.
const andList = (names) => names.join(', ').replace(/, ([^,]*)$/, ' and $1');
// The dearest and cheapest foods that are mostly protein, for the lede. 20 g per 100 g is about what cooked meat holds.
const DENSE = 20;
function proteinLede(p) {
  const [a, b] = p.rows, dense = p.rows.filter((r) => r.per100g >= DENSE), top = dense.at(-1);
  return `${a.name} and ${b.name.toLowerCase()} are the cheapest protein of ${p.rows.length} foods, at ${proteinPrice(a.cost)} and about ${proteinPrice(b.cost)} for ${PORTION} grams. Among foods that are at least ${DENSE}% protein, ${andList(dense.slice(0, 3).map((r) => r.name.toLowerCase()))} cost least and ${top.name.toLowerCase()} costs most, at ${proteinPrice(top.cost)}.`;
}
function ProteinInsight({ page }) {
  const p = page.protein;
  // ?per=calories opens the chart on that measure, so it can be linked to.
  const [density, setDensity] = useState('weight');
  useEffect(() => { if (new URLSearchParams(window.location.search).get('per') === 'calories') setDensity('calories'); }, []);
  const choose = (v) => { setDensity(v); const u = new URL(window.location.href); if (v === 'calories') u.searchParams.set('per', v); else u.searchParams.delete('per'); window.history.replaceState(null, '', u); };
  const far = p.check.foods.filter((f) => f.gap >= 100), near = p.check.foods.filter((f) => f.gap < 100);
  const signed = (v) => (v < 0 ? `${-v}% below` : `${v}% above`);
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">{proteinLede(p)}</p></div>
    <ChartCard
      id="protein-scatter-title"
      title={`Protein per ${DENSITY[density].label} and the cost of ${PORTION} grams of protein`}
      description={`US prices, ${monthYear(p.month)}. Foods to the right hold more protein, foods lower down cost less for the same protein. ${PORTION} grams is what about 100 grams (3.5 oz) of cooked chicken breast holds.`}
      tabs={[
        { label: 'Chart', content: <><FilterSelect label="Measure protein per" value={density} options={Object.entries(DENSITY).map(([v, d]) => [v, d.label])} onChange={choose} /><ProteinScatter rows={p.rows} density={density} label={`Protein per ${DENSITY[density].label} against the cost of ${PORTION} grams of protein for ${p.rows.length} foods; the Tabular data tab lists every value`} /></> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={p.rows} rowKey={(r) => r.name} columns={[
          { key: 'name', header: 'Food', render: (r) => r.name },
          { key: 'cost', header: `Cost of ${PORTION} g protein`, align: 'right', render: (r) => proteinPrice(r.cost) },
          { key: 'per100g', header: 'Protein per 100 g', align: 'right', render: (r) => `${r.per100g.toFixed(1)} g` },
          { key: 'per100kcal', header: 'Per 100 calories', align: 'right', hideBelow: 'sm', render: (r) => `${r.per100kcal.toFixed(1)} g` },
          { key: 'group', header: 'Group', hideBelow: 'sm', render: (r) => groupOf(r).name },
          { key: 'estimate', header: 'Price', hideBelow: 'sm', render: (r) => (r.estimate ? 'Estimate' : 'BLS') },
        ]} /> },
        { label: 'Download', content: <><p className="download-intro">Every food's protein, calories and cost of {PORTION} grams of protein, and where its price comes from, as a gzipped CSV.</p><a className="dk-btn" href={fileUrl(page.common, download(PROTEIN_SLUG))} download>Download CSV (gzip)</a></> },
      ]}
    />
    <ChartCard
      id="protein-ranking-title"
      title={`Cost of ${PORTION} grams of protein, by food`}
      description={`US prices, ${monthYear(p.month)}, cheapest first. Outlined bars are estimated prices.`}
      tabs={[{ label: 'Chart', content: <ShowMore total={p.rows.length} initial={20} noun="foods">{(n) => <ProteinRanking rows={p.rows.slice(0, n)} max={p.rows.slice(0, n).at(-1).cost} />}</ShowMore> }]}
    />
    <section className="insight-notes">
      <SectionHeading>About the data</SectionHeading>
      <ul>
        <li>Sources: BLS {external('https://www.bls.gov/cpi/factsheets/average-prices.htm', 'average prices')}, USDA {external('https://www.ers.usda.gov/data-products/purchase-to-plate', 'Purchase to Plate')} store prices for 2017 and 2018, USDA {external('https://www.ers.usda.gov/data-products/fruit-and-vegetable-prices', 'vegetable prices')} for lentils, and USDA {external('https://fdc.nal.usda.gov/', 'FoodData Central')} for protein and calories.</li>
        <li>Protein is measured in the food as eaten: beans, lentils, pasta, rice and oatmeal are cooked in water, meat and fish are cooked without the bone, and textured soy protein is soaked.</li>
        <li>Filled dots use the current BLS national average price. BLS does not price the foods with hollow dots, so their USDA store price is moved to today with the price index for that type of food.</li>
        <li>Estimates tend to run high. Tested on {p.check.foods.length} foods that BLS also prices, they landed between {signed(near[0].gap)} and {signed(near.at(-1).gap)} the BLS price{far.length ? `, and at more than double it for ${andList(far.map((f) => f.name.toLowerCase()))}` : ''}, with a median of {signed(p.check.median)}.</li>
        <li>These are average prices, so sales, store brands and bulk packs can cost much less.</li>
        <li>Protein quality is not adjusted for. Most plant proteins hold less of one or more essential amino acids than meat, eggs, dairy or soy.</li>
        <li>Protein powder, tempeh and seitan are left out because no public national price covers them on their own.</li>
      </ul>
    </section>
  </>;
}
// ── Food value: the calories and grams of protein a dollar buys at Trader Joe's.
const calories = (v) => Math.round(v).toLocaleString('en-US');
function valueLede(v) {
  const [first] = v.rows, last = v.rows.at(-1), beef = v.rows.find((r) => r.name === 'Ground beef');
  const topProtein = v.rows.reduce((a, b) => (b.protein > a.protein ? b : a));
  const both = topProtein === first ? ` and ${grams(first.protein)} of protein` : `. ${topProtein.name} gives the most protein, ${grams(topProtein.protein)}`;
  return `At Trader Joe's, a dollar of ${first.name.toLowerCase()} buys about ${calories(first.kcal)} calories${both}.${beef ? ` A dollar of ground beef buys ${calories(beef.kcal)} calories and ${grams(beef.protein)} of protein` : ''}, and a dollar of ${last.name.toLowerCase()} ${calories(last.kcal)} calories.`;
}
function FoodValueInsight({ page }) {
  const v = page.value;
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">{valueLede(v)}</p></div>
    <ChartCard
      id="value-scatter-title"
      title="Calories and grams of protein that one dollar buys"
      description={`${v.rows.length} well-known foods at the prices on Trader Joe's website, ${monthYear(v.month)}. Both scales are logarithmic: each gridline is at least double the last.`}
      tabs={[
        { label: 'Chart', content: <ValueScatter rows={v.rows} label={`Calories per dollar against grams of protein per dollar for ${v.rows.length} foods; the Tabular data tab lists every product`} /> },
        { label: 'Tabular data', short: 'Tabular', content: <><p className="download-intro">All {calories(v.products.length)} products we could work out, most calories per dollar first.</p><DataTable rows={v.products} rowKey={(r) => `${r.name}|${r.size}|${r.price}`} columns={[
          { key: 'name', header: 'Product', render: (r) => r.name },
          { key: 'price', header: 'Price', hideBelow: 'sm', render: (r) => priceTag(r) },
          { key: 'aisle', header: 'Aisle', hideBelow: 'sm', render: (r) => r.aisle },
          { key: 'kcal', header: 'Calories per $1', align: 'right', render: (r) => calories(r.kcal) },
          { key: 'protein', header: 'Protein per $1', align: 'right', render: (r) => grams(r.protein) },
        ]} /></> },
        { label: 'Download', content: <><p className="download-intro">Every product's price, package size, and calories and protein per dollar, as a gzipped CSV.</p><a className="dk-btn" href={fileUrl(page.common, download(VALUE_SLUG))} download>Download CSV (gzip)</a></> },
      ]}
    />
    <ChartCard
      id="value-day-title"
      title={`Cost of ${calories(DAY)} calories, by food`}
      description={`Trader Joe's website prices, ${monthYear(v.month)}, cheapest first. ${calories(DAY)} calories is the daily reference on US food labels.`}
      tabs={[{ label: 'Chart', content: <ShowMore total={v.rows.length} initial={20} noun="foods">{(n) => <DayRanking rows={v.rows.slice(0, n)} max={v.rows.slice(0, n).at(-1).day} />}</ShowMore> }]}
    />
    <section className="insight-notes">
      <SectionHeading>About the data</SectionHeading>
      <ul>
        <li>Sources: prices, package sizes and Nutrition Facts from {external('https://www.traderjoes.com/home/products/category/food-8', "Trader Joe's website")}, collected with Kadoa in {monthYear(v.month)}, and USDA {external('https://fdc.nal.usda.gov/', 'FoodData Central')} for the {v.rows.filter((r) => r.usda).length} foods on the chart that the site lists without Nutrition Facts, such as flour, potatoes and bananas.</li>
        <li>Prices are those shown for the store in {v.store}, and Trader Joe's prices can differ from state to state.</li>
        <li>The chart shows the cheapest plain version of each food that the site lists, plus a few of the store's best known products, so the eggs are pasture raised and the chicken breast is organic.</li>
        <li>Calories and protein are counted for the food as sold: rice, pasta and lentils dry, and meat raw, with the fat that would cook out.</li>
        <li>{calories(v.products.length)} of the {calories(v.listed)} products on the site are in the table; the others have no Nutrition Facts, have no calories, are sold with the bone, or have a label that does not match the package size.</li>
        <li>Labels round their figures, and protein listed as less than 1 gram counts as none.</li>
        <li>Cheap calories are not a diet: the chart leaves out vitamins, fibre and protein quality. The {external(`${BASE}/insights/${PROTEIN_SLUG}`, 'protein insight')} compares protein at national average prices.</li>
      </ul>
    </section>
  </>;
}
// ── Fast food calories: every item on the chains' menus today, and the dishes sold in both 2017 and now.
const kcalText = (v) => Math.round(v).toLocaleString('en-US');
// The lede opens on a dish everyone knows; a menu without it opens on the figure alone.
function menuLede(m) {
  const bigMac = m.menus.find((c) => c.name === "McDonald's")?.items.find((i) => i.name === 'Big Mac'), times = bigMac ? Math.floor((m.top.kcal - 1) / bigMac.kcal) : 0;
  const macs = times === 1 ? ', more than a Big Mac' : times > 1 ? `, more than ${['two', 'three', 'four'][times - 2] ?? times} Big Macs` : '';
  return `The ${shortName(m.top)} at ${m.top.chain} has ${kcalText(m.top.kcal)} calories${macs}. It is one of ${m.over} items with ${kcalText(HALF_DAY)} or more, and all of them are mains. The ${shortName(m.topOther)} at ${m.topOther.chain} comes close, with ${kcalText(m.topOther.kcal)}. At ${m.hero.name}, ${m.hero.up} of the ${m.hero.items.length} dishes we could compare have more calories than they did in 2017.`;
}
function MenuInsight({ page }) {
  const m = page.menu, subway = m.menus.some((c) => c.name === 'Subway');
  const items = m.menus.flatMap((c) => c.items.map((i) => ({ ...i, chain: c.name }))).sort((a, b) => b.kcal - a.kcal);
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">{menuLede(m)}</p></div>
    <ChartCard
      id="menu-today-title"
      title="Menu items by calories, at each chain"
      description={`Each square is a menu item, ${kcalText(m.items)} in all, December 2026. Chains are ranked by their median main.`}
      tabs={[
        { label: 'Chart', content: <ItemSquares menus={m.menus} pairs={m.pairs} label={`Calories in ${kcalText(m.items)} menu items at ${m.menus.length} chains; the Tabular data tab lists every item`} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={items} rowKey={(r) => `${r.chain}|${r.name}`} columns={[
          { key: 'name', header: 'Item', render: (r) => r.name },
          { key: 'chain', header: 'Chain', render: (r) => r.chain },
          { key: 'kind', header: 'Kind', hideBelow: 'sm', render: (r) => KINDS[r.kind] },
          { key: 'kcal', header: 'Calories', align: 'right', render: (r) => kcalText(r.kcal) },
        ]} /> },
        { label: 'Download', content: <><p className="download-intro">Every menu item with its calories, and its 2017 calories where the comparison below covers it, as a gzipped CSV.</p><a className="dk-btn" href={fileUrl(page.common, download(MENU_SLUG))} download>Download CSV (gzip)</a></> },
      ]}
    />
    <ChartCard
      id="menu-change-title"
      title="Calories in 2017 and now, by dish"
      description={`The ${m.pairs.length} dishes sold under the same name and size in January 2017 and December 2026, largest change first.`}
      tabs={[
        { label: 'Chart', content: <DishChanges m={m} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={m.pairs} rowKey={(r) => `${r.chain}|${r.item}`} columns={[
          { key: 'item', header: 'Dish', render: (r) => r.item },
          { key: 'chain', header: 'Chain', render: (r) => r.chain },
          { key: 'then', header: '2017', align: 'right', hideBelow: 'sm', render: (r) => kcalText(r.then) },
          { key: 'now', header: '2026', align: 'right', render: (r) => kcalText(r.now) },
          { key: 'change', header: 'Change', align: 'right', render: (r) => signedCalories(r.change) },
        ]} /> },
      ]}
    />
    <section className="insight-notes">
      <SectionHeading>About the data</SectionHeading>
      <ul>
        <li>Sources: the US nutrition pages of {m.menus.map((c, i) => <React.Fragment key={c.name}>{i ? (i === m.menus.length - 1 ? ' and ' : ', ') : ''}{external(c.source, c.name)}</React.Fragment>)}, and {external('https://data.cityofnewyork.us/Health/MenuStat/qgc5-ecnb', 'MenuStat')} for January 2017.</li>
        <li>Combos, kids' meals, family sizes, orders of 15 or more pieces, sauces and toppings are left out.</li>
        <li>Drinks are shown in one size, usually medium, without beer and wine, and those with under 5 calories are left out. Shakes and frozen treats count as desserts and are shown in every size a chain lists.</li>
        {subway && <li>Subway's guide lists no drinks. Its footlongs are counted as two 6-inch servings, as the guide says to, which raises its median. KFC sells single pieces of chicken as mains, which lowers its own.</li>}
        {m.menus.some((c) => c.name === 'Jack in the Box') && <li>Six Jack in the Box breakfast dishes, such as the Supreme Croissant, are left out because its nutrition guide and its product pages give very different calories.</li>}
        <li>The comparison with 2017 leaves out items where cheese, dressing or syrup seems to be counted in only one of the two years: all of Subway, salads at Chick-fil-A and Wendy's, pancakes, French toast sticks and McDonald's Big Breakfast. Jack's Spicy Chicken and the Homestyle Ranch Chicken Club at Jack in the Box are out too, because the chain's own figures for them do not agree.</li>
        <li>A change can come from a new recipe, a new portion size or a new lab analysis. The chains do not say which.</li>
      </ul>
    </section>
  </>;
}
// ── Shrinkflation report: what smaller packs added to each packaged category's price rise since 2019 (BLS), GAO's
// finding that downsized products are few but big sellers, and downsized and upsized items each year.
const monthYear = (ym) => new Date(`${ym}-01`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
function ShrinkInsight({ page }) {
  const s = page.shrink, top = s.ranked[0], [snacks] = s.ranked.filter((r) => r.code === 'SEFT03');
  const paper = s.gao[0], latest = s.counts.at(-1), peak = s.counts.filter((r) => !r.partial).reduce((m, r) => (r.down > m.down ? r : m));
  const lede = `Since ${monthYear(s.from)}, smaller packs have added ${s.food.added.toFixed(1)} points to the ${Math.round(s.food.published)}% rise in grocery prices, about ${Math.round(s.food.share)}% of it. The effect is concentrated in a few aisles: ${Math.round(top.share)}% of the rise in toilet paper and paper towel prices${snacks ? ` and ${Math.round(snacks.share)}% for chips and snacks` : ''} came from smaller packs.`;
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">{lede}</p></div>
    <ChartCard
      id="shrink-share-title"
      title="Share of each price rise that came from smaller packs"
      description={`Packaged groceries and household goods, ${monthYear(s.from)} to ${monthYear(s.to)}.`}
      tabs={[
        { label: 'Chart', content: <ShareOfRise food={s.food} rows={s.ranked} label="Share of the price rise of each packaged category that came from smaller packs, with all food at home for scale" /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={[{ ...s.food, code: 'SAF11', name: 'All food at home' }, ...s.ranked]} rowKey={(r) => r.code} columns={[
          { key: 'name', header: 'Category', render: (r) => r.name },
          { key: 'published', header: 'Price rise', align: 'right', render: (r) => `${r.published.toFixed(1)}%` },
          { key: 'withoutSize', header: 'Without size changes', align: 'right', hideBelow: 'sm', render: (r) => `${r.withoutSize.toFixed(1)}%` },
          { key: 'added', header: 'Points added', align: 'right', render: (r) => r.added.toFixed(1) },
          { key: 'share', header: 'Share of rise', align: 'right', render: (r) => `${r.share.toFixed(0)}%` },
        ]} /> },
        { label: 'Download', content: <><p className="download-intro">Each category's price rise with and without size changes, the yearly counts of downsized and upsized items, and GAO's figures, as a gzipped CSV.</p><a className="dk-btn" href={fileUrl(page.common, download(SHRINK_SLUG))} download>Download CSV (gzip)</a></> },
      ]}
    />
    <ChartCard
      id="shrink-sales-title"
      title="Share of products downsized, and their share of sales, 2021 to 2023"
      description={`${paper.name}: ${paper.items.toFixed(1)}% of products were downsized, but they made up ${Math.round(paper.sales)}% of sales.`}
      tabs={[{ label: 'Chart', content: <ItemsAndSales rows={s.gao} label="For seven product categories, the share of products downsized from 2021 to 2023 and their share of sales" /> }]}
    />
    <ChartCard
      id="shrink-counts-title"
      title="Products downsized and upsized in the CPI sample, by year"
      description={`Downsizing peaked in ${peak.year} (${peak.down} items), fell in 2020 and 2021, and rose again from 2022. Since 2021, about ${Math.round(s.downPerUp)} products have shrunk for every one that grew.`}
      tabs={[{ label: 'Chart', content: <><SizeChanges rows={s.counts} label="Number of downsized and upsized products in the BLS consumer price index sample each year since 2015" />{latest.partial && <p className="chart-note">* {latest.year} through {monthYear(latest.through)}.</p>}</> }]}
    />
    <section className="insight-notes">
      <SectionHeading>About the data</SectionHeading>
      <ul>
        <li>Sources: the BLS consumer price index and its {external(BLS_URL, 'research index without product size changes')}, and GAO's {external(GAO_URL, 'July 2025 report on shrinkflation')}, which used NielsenIQ checkout data.</li>
        <li>Shrinkflation is already in official inflation: when a product in the CPI sample shrinks, BLS records its price per ounce or per sheet.</li>
        <li>What smaller packs added is the published index minus the research index; it is net, so products that grew pull it the other way.</li>
        <li>Goods sold by weight (meat, fish, eggs, fruit and vegetables) are left out, and categories where size changes moved the price by less than half a point are not ranked.</li>
        <li>GAO counts a product as downsized when a smaller size (by up to 20%) replaced the old one at a higher price per unit.</li>
        <li>The BLS sample is not designed to measure how often products change size, so the yearly counts show direction rather than frequency, and changes in recipe or quality are not measured.</li>
      </ul>
    </section>
  </>;
}
// ── Thanksgiving: what a frozen turkey costs wholesale against what grocery ads sell it for, week by week, then the
// foods on a Thanksgiving table in this week's ads against the same week before Thanksgiving last year.
const AD_REPORTS = [['https://mymarketnews.ams.usda.gov/viewReport/2867', 'turkey'], ['https://mymarketnews.ams.usda.gov/viewReport/2868', 'pork'], ['https://mymarketnews.ams.usda.gov/viewReport/3324', 'fruit and vegetables']];
const pieceMoney = (v) => (v < 1 ? `${Math.round(v * 100)}¢` : `$${v.toFixed(2)}`);
const longDay = (d) => new Date(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
const listWords = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
function TurkeyInsight({ page }) {
  const t = page.turkey;
  const now = t.years.at(-1), first = t.years[0], earlier = t.years.slice(0, -1);
  const weeksOut = Math.round(-t.day / 7);
  const same = earlier.every((y) => Math.abs(y.ad - now.ad) < 0.03);
  const words = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
  // The compared week moves as USDA publishes, so every "weeks before" phrase reads it from the data.
  const whenWords = weeksOut === 1 ? 'the week before' : `${(words[weeksOut] ?? String(weeksOut)).toLowerCase()} weeks before`;
  const fb = t.farmBureau;
  const matched = Math.abs(first.ad - first.wholesale) < 0.03;
  const turkeyLede = `${words[weeksOut] ?? weeksOut} ${weeksOut === 1 ? 'week' : 'weeks'} before Thanksgiving, US grocery ads priced a frozen whole turkey at ${pieceMoney(now.ad)} a pound${same ? `, as in ${listWords(earlier.map((y) => y.year))}` : ''}. ${matched ? `In ${first.year} that matched the wholesale price of a frozen turkey hen. Now the hen costs ${pieceMoney(now.wholesale)} wholesale` : `A frozen turkey hen costs ${pieceMoney(now.wholesale)} wholesale, up from ${pieceMoney(first.wholesale)} in ${first.year}`}, so ads price the bird at ${Math.abs(now.ad / now.wholesale - 0.5) < 0.06 ? "about half that" : `${Math.round((now.ad / now.wholesale) * 100)}% of that`}.`;
  // The lede is the Farm Bureau's answer; our own grocery data is offered as comparison, not as a second headline.
  const bird = fb?.items?.find((i) => i.key === 'turkey');
  const lede = fb && bird
    ? `A classic Thanksgiving dinner for 10 costs $${fb.total.price.toFixed(2)} in ${fb.year}, up $${(fb.total.price - fb.total.previous).toFixed(2)} (${((fb.total.price / fb.total.previous - 1) * 100).toFixed(1)}%) on last year, according to the American Farm Bureau Federation's annual survey. Turkey is the main reason: it rose ${((bird.price / bird.previous - 1) * 100).toFixed(0)}% and adds $${bird.diff.toFixed(2)} of the rise. Further down, for comparison, are the same foods in grocery ads and government price data.`
    : turkeyLede;
  const fbCard = fb && <ChartCard
      id="thanksgiving-farm-bureau-title"
      title="For comparison: the same foods in grocery ads and BLS prices"
      description="Change on last year. Where the two dots are far apart, the survey and the other prices disagree."
      tabs={[
        { label: 'Chart', content: <SurveyCompare fb={fb} label="Change on last year for six Thanksgiving foods: the Farm Bureau survey against grocery ad prices or BLS average prices" /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={fb.rows} rowKey={(r) => r.measure} columns={[
          { key: 'item', header: 'Farm Bureau item', render: (r) => r.item },
          { key: 'survey', header: 'Survey', align: 'right', render: (r) => pctLabel(r.survey) },
          { key: 'measure', header: 'Our measure', render: (r) => r.measure },
          { key: 'change', header: 'Change', align: 'right', render: (r) => pctLabel(r.change) },
        ]} /> },
      ]}
    />;
  const itemsCard = fb?.items && <ChartCard
      id="thanksgiving-dinner-title"
      title={`Thanksgiving dinner for 10, item by item, ${fb.year - 1} and ${fb.year}`}
      description={`The Farm Bureau's classic menu, up ${(((fb.total.price / fb.total.previous) - 1) * 100).toFixed(1)}%. Turkey rose most and, as the priciest item, adds $${fb.items.find((i) => i.key === 'turkey').diff.toFixed(2)} of the $${(fb.total.price - fb.total.previous).toFixed(2)}.`}
      tabs={[
        { label: 'Chart', content: <DinnerItems items={fb.items} total={fb.total} year={fb.year} label={`Price of each item on the Farm Bureau's Thanksgiving menu in ${fb.year - 1} and ${fb.year}, and the change in dollars`} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={fb.items} rowKey={(r) => r.key} columns={[
          { key: 'name', header: 'Item', render: (r) => r.name },
          { key: 'previous', header: String(fb.year - 1), align: 'right', render: (r) => `$${r.previous.toFixed(2)}` },
          { key: 'price', header: String(fb.year), align: 'right', render: (r) => `$${r.price.toFixed(2)}` },
          { key: 'diff', header: 'Change', align: 'right', render: (r) => `${r.diff > 0 ? '+' : r.diff < 0 ? '-' : ''}$${Math.abs(r.diff).toFixed(2)}` },
          { key: 'pct', header: '%', align: 'right', render: (r) => pctLabel(Number((((r.price / r.previous) - 1) * 100).toFixed(1))) },
        ]} /> },
      ]}
    />;
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">{lede}</p></div>
    {itemsCard}
    {fbCard}
    <ChartCard
      id="thanksgiving-turkey-title"
      title={`Frozen turkey per pound ${whenWords} Thanksgiving, in grocery ads and wholesale`}
      tabs={[
        { label: 'Chart', content: <TurkeyChart years={t.years} when={whenWords} label={`Price per pound of frozen turkey ${whenWords} each Thanksgiving: in grocery ads and wholesale`} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={[...t.weeks].reverse()} rowKey={(r) => r.date} columns={[
          { key: 'date', header: 'Week ending', render: (r) => `${longDay(r.date)}, ${r.date.slice(0, 4)}` },
          { key: 'wholesale', header: 'Wholesale', align: 'right', render: (r) => (r.wholesale === null ? 'No trades' : `$${r.wholesale.toFixed(2)}`) },
          { key: 'ad', header: 'In ads', align: 'right', render: (r) => (r.ad === null ? 'Too few ads' : `$${r.ad.toFixed(2)}`) },
          { key: 'stores', header: 'Stores advertising', align: 'right', hideBelow: 'sm', render: (r) => number(r.stores) },
        ]} /> },
        { label: 'Download', content: <><p className="download-intro">Every week's wholesale and advertised turkey price, and each Thanksgiving food's advertised price in both years, as a gzipped CSV.</p><a className="dk-btn" href={fileUrl(page.common, download(THANKSGIVING_SLUG))} download>Download CSV (gzip)</a></> },
      ]}
    />
    <ChartCard
      id="thanksgiving-foods-title"
      title="Thanksgiving foods in grocery ads, change on the same week last year"
      description={`Week ending ${longDay(t.latest)}, ${t.year}, against the same week before Thanksgiving in ${t.previousYear}.`}
      tabs={[
        { label: 'Chart', content: <GroceryRanking ranking={t.foods.map((f) => ({ name: `${f.name}, ${f.unit === 'lb' ? 'per lb' : f.unit}`, change: f.change }))} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={t.foods} rowKey={(r) => r.key} columns={[
          { key: 'name', header: 'Food', render: (r) => r.name },
          { key: 'unit', header: 'Price for', render: (r) => (r.unit === 'lb' ? '1 lb' : r.unit) },
          { key: 'previous', header: String(t.previousYear), align: 'right', render: (r) => `$${r.previous.toFixed(2)}` },
          { key: 'price', header: String(t.year), align: 'right', render: (r) => `$${r.price.toFixed(2)}` },
          { key: 'change', header: 'Change', align: 'right', render: (r) => pctLabel(r.change) },
          { key: 'stores', header: 'Stores advertising', align: 'right', hideBelow: 'sm', render: (r) => number(r.stores) },
        ]} /> },
      ]}
    />
    <section className="insight-notes">
      <SectionHeading>About the data</SectionHeading>
      <ul>
        <li>Sources: USDA's {external('https://mymarketnews.ams.usda.gov/viewReport/3647', 'national turkey report')} and its grocery ad surveys for {AD_REPORTS.map(([href, name], i) => <React.Fragment key={name}>{i ? (i === AD_REPORTS.length - 1 ? ' and ' : ', ') : ''}{external(href, name)}</React.Fragment>)}.</li>
        <li>Wholesale is a frozen Grade A turkey hen of 8 to 16 lb at the plant, before freight, which would widen the gap; it is the price USDA forecasts at a record $1.76 a pound on average for 2026, and toms of 16 to 24 lb trade within a few cents of it.</li>
        <li>The wholesale figure averages the weeks with trades in the {WHOLESALE_WEEKS} weeks to the compared week; the table has every week's price.</li>
        <li>The wholesale report covers negotiated trades only; much turkey is sold under contract, so a store's own cost can differ.</li>
        <li>Ad prices are store-weighted averages of advertised prices, not shelf prices; the table marks weeks with fewer than {number(MIN_TURKEY_STORES)} stores advertising frozen turkey, or with no wholesale trades.</li>
        <li>Each food in the grocery ad chart is one product, the same pack in both years, compared at the same number of days before Thanksgiving; our data starts in September 2024.</li>
        {fb && <li>The {external(fb.url, "Farm Bureau's survey")} is volunteer shoppers' shelf prices from the {fb.collected}; it is informal, not a statistical sample. Ad prices are the week ending {longDay(t.latest)}. BLS {external(BLS_PRICES, 'average prices')} and the food-at-home index are {longMonth(fb.blsMonth)} against a year earlier, the latest month with a year-earlier price since BLS priced nothing in October 2025. BLS does not price dinner rolls, so white bread stands in.</li>}
      </ul>
    </section>
  </>;
}
// ── Grocery prices since October 2019 against overall inflation. First the whole basket over time, then every one of
// the 53 food categories in it with its share of grocery spending, so a count of categories is never the measure,
// then the average prices of single foods in dollars, with each food counted once.
function FoodInflationInsight({ page }) {
  const f = page.foodInflation;
  if (!f) return <><div className="title-block"><h1 className="dk-h1">{page.title}</h1></div><p role="alert">Food prices could not be loaded from BLS in this update.</p><FoodInflationAbout /></>;
  const [from, to] = [longMonth(f.from), longMonth(f.to)];
  // Beef's four categories lead the ranking; the three slowest close it. Both read from the data, as the page is pinned.
  const beef = f.strata.filter((s) => /beef/i.test(s.name)).map((s) => s.change), low = f.strata.slice(-3);
  // Coffee shows the gap between the two measures most: its average price against its CPI category.
  const coffeePrice = f.foods.find((x) => x.name === 'Coffee'), coffeeIndex = f.strata.find((x) => x.name === 'Coffee');
  const lede = `Grocery prices rose ${Math.round(f.foodAtHome)}% since ${from}, a little more than all prices at ${Math.round(f.inflation)}%. Beef rose most, ${Math.round(Math.min(...beef))}% to ${Math.round(Math.max(...beef))}% depending on the cut; ${low.map((s) => s.name.toLowerCase()).reverse().join(', ').replace(/, ([^,]*)$/, ' and $1')} rose least. Nothing BLS prices got cheaper in dollars.`;
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">{lede}</p></div>
    <ChartCard
      id="food-inflation-path-title"
      title="Groceries and all prices"
      description={`Price change since ${from}: the CPI for food at home, which covers all groceries, and the CPI for all items.`}
      date={`Up to and including ${to}`}
      tabs={[{ label: 'Chart', content: <CandyLines lines={[
        { key: 'food', label: 'Groceries', colour: '#d4351c', points: f.path.map((r) => [r[0], r[1]]) },
        { key: 'all', label: 'All prices', points: f.path.map((r) => [r[0], r[2]]) },
      ]} label={`Since ${from}, grocery prices rose ${f.foodAtHome.toFixed(1)}% and all prices ${f.inflation.toFixed(1)}%.`} /> }]}
      footer={<p className="chart-note">Grocery prices jumped in spring 2020 and in 2022, opening a gap of 7 points by late 2022. Since 2023 they have risen more slowly than all prices, and the gap has narrowed to 2 points. October 2025 was not priced and is joined straight across.</p>}
    />
    <ChartCard
      id="food-inflation-strata-title"
      title="Price change by grocery category"
      description={`Price change from ${from} to ${to} for each of the ${f.strata.length} food categories in the CPI's grocery basket. The figure after each name is its share of grocery spending. The ${f.fasterCount} categories that rose faster than inflation make up ${Math.round(f.fasterShare)}% of spending.`}
      date={`Up to and including ${to}`}
      tabs={[
        { label: 'Chart', content: <InflationRanking rows={f.strata} inflation={f.inflation} share key="strata" note="Red bars rose faster than overall inflation, blue bars slower. The share is each category's part of grocery spending, from BLS weights for 2026." /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={f.strata} rowKey={(r) => r.id} columns={[
          { key: 'name', header: 'Category' },
          { key: 'share', header: 'Share of spending', align: 'right', render: (r) => `${r.share.toFixed(1)}%` },
          { key: 'change', header: `${from} to ${to}`, align: 'right', render: (r) => inflationPct(r.change, f.inflation) },
        ]} /> },
        { label: 'Download', content: <><p className="download-intro">Each category's change and share of spending, food at home, and each food's average price in {from} and {to}, as a gzipped CSV.</p><a className="dk-btn" href={fileUrl(page.common, download(FOOD_INFLATION_SLUG))} download>Download CSV (gzip)</a></> },
      ]}
    />
    <ChartCard
      id="food-inflation-prices-title"
      title="Price change by food"
      description={`Change in the US average price of ${f.foods.length} single foods, such as a pound of coffee or a dozen eggs, from ${from} to ${to}. ${f.foodsFaster} rose faster than inflation. Butter did not rise.`}
      date={`Up to and including ${to}`}
      tabs={[
        { label: 'Chart', content: <InflationRanking rows={f.foods} inflation={f.inflation} key="foods" note={`Average prices can rise faster than the matching CPI category: coffee's average price rose ${Math.round(coffeePrice.change)}%, the CPI for coffee ${Math.round(coffeeIndex.change)}%. Beef is ground beef and all steaks, BLS's totals across cuts. Your store and brand will differ from these national averages.`} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={f.foods} rowKey={(r) => r.id} columns={[
          { key: 'name', header: 'Food' },
          { key: 'from', header: from, align: 'right', render: (r) => `${usd(r.from)} a ${r.unit}` },
          { key: 'to', header: to, align: 'right', render: (r) => usd(r.to) },
          { key: 'change', header: 'Change', align: 'right', render: (r) => inflationPct(r.change, f.inflation) },
        ]} /> },
      ]}
    />
    <ChartCard
      id="food-inflation-mix-title"
      title="Average price against CPI category"
      description={`For ${f.mix.length} foods, the change in the average price (red) against the CPI for its category (blue), which prices the same products over time. The gap is the part the same-product price does not explain: brands, package sizes and specialty versions. ${f.mix.filter((m) => Math.abs(m.gap) <= 10).length} are within 10 points.`}
      date={`${from} to ${to}`}
      tabs={[
        { label: 'Chart', content: <MixChart rows={f.mix} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={f.mix} rowKey={(r) => r.id} columns={[
          { key: 'name', header: 'Food', render: (r) => (r.part ? `${r.name} (${r.part})` : r.name) },
          { key: 'paid', header: 'Average price', align: 'right', render: (r) => pctLabel(r.paid) },
          { key: 'same', header: 'CPI category', align: 'right', render: (r) => pctLabel(r.same) },
          { key: 'gap', header: 'Gap', align: 'right', render: (r) => pctLabel(r.gap) },
        ]} /> },
      ]}
    />
    <FoodInflationAbout />
  </>;
}
// Each food on one scale from zero: a dot for its CPI category (the same products over time) and one for its average
// price, joined, biggest gap first. The gap is a ratio, so it is printed rather than read off the line.
function MixChart({ rows }) {
  const max = Math.max(...rows.flatMap((r) => [r.paid, r.same]));
  const at = (v) => `${(Math.max(v, 0) / max) * 100}%`;
  return <div className="ranking mix-chart">
    <p className="mix-chart__legend"><span className="mix-chart__dot mix-chart__dot--same" /> CPI category, same products <span className="mix-chart__dot mix-chart__dot--paid" /> Average price</p>
    <ol className="ranking__list grocery-ranking">
      {rows.map((r) => <li className="ranking__row" key={`${r.id}${r.name}`}>
        <span className="ranking__name">{r.name}{r.part && <span className="ranking__share">*</span>}</span>
        <span className="ranking__track">
          <span className="mix-chart__link" style={{ left: at(Math.min(r.paid, r.same)), width: `${(Math.abs(r.paid - r.same) / max) * 100}%` }} />
          <span className="mix-chart__dot mix-chart__dot--same" style={{ left: at(r.same) }} />
          <span className="mix-chart__dot mix-chart__dot--paid" style={{ left: at(r.paid) }} />
        </span>
        <span className="ranking__value">{pctLabel(r.gap)}<span className="govuk-visually-hidden">{`: average price ${pctLabel(r.paid)}, CPI category ${pctLabel(r.same)}`}</span></span>
      </li>)}
    </ol>
    <p className="ranking__key">The figure on the right is the gap: how much more (or less) the average price rose than its CPI category. * The CPI category is wider than the single food; the table names what each one covers.</p>
  </div>;
}
// One decimal where rounding would put a row on the wrong side of the line (whole milk +31.5% against +31.2%).
const inflationPct = (v, inflation) => (Math.round(v) === 0 ? '0%' : `+${Math.abs(v - inflation) < 1.5 ? v.toFixed(1) : Math.round(v)}%`);
// Rows of { id, name, change, share? } on one scale from zero, with the dashed line at overall inflation.
function InflationRanking({ rows, inflation, share = false, note }) {
  const max = Math.max(...rows.map((x) => x.change), inflation);
  const at = (v) => `${(Math.max(v, 0) / max) * 100}%`;
  return <div className="ranking">
    <div className="ranking__row ranking__row--label" aria-hidden="true">
      <span /><span className="ranking__track"><span className="ranking__cpi-label" style={{ left: at(inflation) }}>Overall inflation {inflationPct(inflation, inflation)}</span></span><span />
    </div>
    <ol className="ranking__list grocery-ranking">
      {rows.map((r) => <li className="ranking__row" key={r.id}>
        <span className="ranking__name">{r.name}{share && <span className="ranking__share"> {r.share < 0.1 ? 'under 0.1' : r.share.toFixed(1)}%</span>}</span>
        <span className="ranking__track">
          <span className={`ranking__bar ranking__bar--${r.change > inflation ? 'faster' : 'slower'}`} style={{ left: 0, width: at(r.change) }} />
          <span className="ranking__cpi" style={{ left: at(inflation) }} aria-hidden="true" />
        </span>
        <span className="ranking__value">{inflationPct(r.change, inflation)}<span className="govuk-visually-hidden">{r.change > inflation ? ', faster than overall inflation' : ', slower than overall inflation'}</span></span>
      </li>)}
    </ol>
    <p className="ranking__key">{note}</p>
  </div>;
}
function FoodInflationAbout() {
  return <section className="insight-notes">
    <SectionHeading>About the data</SectionHeading>
    <ul>
      <li>Grocery prices are the CPI for food at home, which BLS builds from 53 food categories, each weighted by what households spend on it. That weighting is why the count of categories above or below inflation matters less than their share of spending.</li>
      <li>Shares of spending are from the BLS table of relative importance for December 2025, the weights for 2026. Weights change each year, so over seven years the index gives slightly different weights than these.</li>
      <li>Single foods are BLS {external(BLS_PRICES, 'average prices')} for the US city average, every food priced in both October 2019 and October 2026. BLS does not publish average prices for some foods, apples and oranges among them, in both months; their categories are in the chart above. Beef is shown as ground beef and all steaks, BLS's totals across the nine cuts it prices.</li>
      <li>An average price and a CPI category can tell different stories. The CPI follows the same products in the same stores over time and adjusts when one is replaced, so a shift in what is on the shelf does not move it. An average price is the plain average of what BLS priced that month, so a move toward pricier brands, smaller packages or specialty products raises it on top of real price changes. That is why coffee's average price more than doubled while the CPI for coffee rose by about half. BLS cautions against reading average prices as a replacement for the index. The last chart splits the two: the average price's rise is the CPI category's rise times a gap, which also includes any difference in what the two cover. Butter and lemons are left out of it, as their CPI categories are mostly margarine and oranges.</li>
      <li>Overall inflation is the CPI for all items over the same months. A food that rose less than inflation got cheaper in real terms, although its price went up. All figures are before adjusting for inflation and not seasonally adjusted; October is compared with October to keep seasonal foods comparable.</li>
      <li>These are national averages. Prices differ by region, store and brand, so a price in one store can be well above the average.</li>
    </ul>
  </section>;
}
// ── October 2026 food prices: the month's change in the CPI release's food indexes, then the same ten staples as the
// home page since August 2019, each with its own change over the month.
const BLS_PRICES = 'https://www.bls.gov/cpi/factsheets/average-prices.htm';
const BLS_RELEASE = 'https://www.bls.gov/news.release/cpi.nr0.htm';
function GroceryInsight({ page }) {
  const g = page.groceries;
  if (!g) return <><div className="title-block"><h1 className="dk-h1">{page.title}</h1></div><p role="alert">Food prices could not be loaded from BLS in this update.</p><GroceryAbout /></>;
  const cat = (name) => g.categories.find((c) => c.name === name).change;
  const one = (v) => `${Math.abs(v).toFixed(1)}%`;
  const [month, prev] = [longMonth(g.month).split(' ')[0], longMonth(g.prev).split(' ')[0]];
  const items = g.foods.map((f) => ({ ...f, change: f.since, baseDate: f.baseMonth }));
  const scales = stapleScales(items);
  const from = monthTime(g.from), to = monthTime(g.month);
  // Pinned to the October 2026 release, like the page: September's flat food index is its starting point.
  const lede = `After a flat September, food got pricier in October, at the store and at restaurants alike. Coffee was the exception, down ${one(cat('Coffee'))}.`;
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">{lede}</p></div>
    <ChartCard
      id="groceries-month-title"
      title={`What changed in ${month}`}
      description={`Change in US food prices from ${prev} to ${month} ${g.month.slice(0, 4)}, seasonally adjusted, for the food indexes in the BLS release. Totals in bold.`}
      date={`Up to and including ${longMonth(g.month)}`}
      tabs={[
        { label: 'Chart', content: <GroceryRanking ranking={g.categories} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={g.categories} rowKey={(r) => r.name} columns={[
          { key: 'name', header: 'Food', render: (r) => (r.total ? <strong>{r.name}</strong> : r.name) },
          { key: 'change', header: `${prev} to ${month}`, align: 'right', render: (r) => <Change value={r.change} /> },
        ]} /> },
        { label: 'Download', content: <><p className="download-intro">The month's change for each food index, and the ten foods' prices in {longMonth(g.month)}, {longMonth(g.prev)}, {longMonth(g.compare)} and since {longMonth(g.from)}, as a gzipped CSV.</p><a className="dk-btn" href={fileUrl(page.common, download('grocery-prices-october-2026'))} download>Download CSV (gzip)</a></> },
      ]}
    />
    <ChartCard
      id="groceries-since-title"
      title={`Grocery prices since ${g.from.slice(0, 4)}`}
      description={`Percent change in average US store prices since ${longMonth(g.from)}, for the 10 foods with the largest weight in the Consumer Price Index, and each price's change in ${month}.`}
      date={`Up to and including ${longMonth(g.month)}`}
      tabs={[{ label: 'Chart', content: <ul className="staples__grid">
        {items.map((r) => <li className="staples__item" key={r.name}>
          <div className="staples__head"><span className="staples__name">{r.name}</span><ChangeTag value={r.since} size="small" /></div>
          <span className="staples__price">{usd(r.price)} <span className="staples__unit">a {r.unit}, from {usd(r.basePrice)} in {monthLabel(r.baseMonth)}</span></span>
          <span className="staples__month">{pctLabel(r.monthChange)} in {month}</span>
          <StapleChart item={r} scale={scales.get(r.name)} from={from} to={to} />
        </li>)}
      </ul> }]}
      footer={<p className="chart-note">Coffee from October 2019, its first month. Eggs on their own scale. October 2025 was not priced and is joined straight across.</p>}
    />
    <GroceryAbout />
  </>;
}
// The month's categories on one scale, rises in red and falls in green; the totals in bold.
function GroceryRanking({ ranking }) {
  const values = [...ranking.map((r) => r.change), 0];
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const at = (v) => `${((v - min) / span) * 100}%`;
  return <ol className="ranking__list grocery-ranking">
    {ranking.map((r) => <li className={`ranking__row${r.total ? ' ranking__row--staple' : ''}`} key={r.name}>
      <span className="ranking__name">{r.name}</span>
      <span className="ranking__track">
        <span className={`ranking__bar ranking__bar--${r.change > 0 ? 'up' : 'down'}`} style={{ left: at(Math.min(0, r.change)), width: `${(Math.abs(r.change) / span) * 100}%` }} />
        <span className="ranking__zero" style={{ left: at(0) }} aria-hidden="true" />
      </span>
      <span className="ranking__value">{pctLabel(r.change)}</span>
    </li>)}
  </ol>;
}
function GroceryAbout() {
  return <section className="insight-notes">
    <SectionHeading>About the data</SectionHeading>
    <ul>
      <li>The month's changes are from the BLS {external(BLS_RELEASE, 'consumer price index')} release for October 2026: the food indexes, seasonally adjusted, as BLS reports changes over a month. BLS does not adjust limited service meals (fast food and takeout).</li>
      <li>Food prices are BLS {external(BLS_PRICES, 'average prices')} for the US city average, the same ten foods as the home page: the ones with the largest weight in the Consumer Price Index that BLS also prices on its own. They are not seasonally adjusted, so a price's change in the month can differ from its index. Chicken is whole chicken; cheese is cheddar.</li>
      <li>BLS collected no prices in October 2025, during the federal shutdown, so it publishes no 12-month change for October 2026. The longer view compares with September 2025, 13 months.</li>
      <li>Prices are not adjusted for inflation.</li>
    </ul>
  </section>;
}
function CandyInsight({ page }) {
  const c = page.candy;
  // Opens on the site's base month, August 2019, like the candy page and the grocery staples; the full range since 1997,
  // which the lede describes, is one choice away.
  const [horizon, setHorizon] = useState('2019');
  if (!c) return <><div className="title-block"><h1 className="dk-h1">{page.title}</h1></div><Unavailable /></>;
  const l = c.longRun;
  const start = horizonStart(c.rows, c.month, horizon);
  const series = rebase(c.rows, start);
  const last = series.findLast((r) => r[1] !== null && r[2] !== null);
  // One row a year, in the latest month's calendar month, plus the first month of the range.
  const rows = series.filter((r) => r[0].endsWith(c.month.slice(4)) || r[0] === start).reverse();
  return <>
    {/* Two sentences with the numbers; what is behind them is in About the data under the cards. */}
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">From {monthLabel(l.from)} to {monthLabel(l.split)}, US candy prices rose {Math.round(l.candyBefore)}%, the same as all consumer prices. Since then candy is up {Math.round(l.candyAfter)}%, against {Math.round(l.allAfter)}% for all prices.</p></div>
    <ChartCard
      id="candy-long-title"
      title={`Candy against all prices ${rangeWords(horizon, start)}`}
      description={`Percent change since ${monthLabel(start)}${horizon === 'all' ? ', when BLS started the candy index' : ''}.`}
      date={`Up to and including ${monthLabel(c.month)}`}
      tabs={[
        { label: 'Chart', content: <>
          <RangeSelect value={horizon} onChange={setHorizon} />
          <CandyLegend keys={['candy', 'all']} labels={CANDY_LABELS} />
          <CandyLines key={horizon} lines={[{ key: 'candy', label: CANDY_LABELS.candy, points: series.map((r) => [r[0], r[1]]) }, { key: 'all', label: CANDY_LABELS.all, points: series.map((r) => [r[0], r[2]]) }]}
            label={`Since ${monthLabel(start)}, candy prices rose ${pctLabel(last[1])} and all prices ${pctLabel(last[2])}.`} />
        </> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={rows} rowKey={(r) => r[0]} columns={[
          { key: 'month', header: 'Month', render: (r) => monthLabel(r[0]) },
          { key: 'candy', header: 'Candy', align: 'right', render: (r) => (r[1] === null ? '–' : pctLabel(r[1])) },
          { key: 'all', header: 'All prices', align: 'right', render: (r) => (r[2] === null ? '–' : pctLabel(r[2])) },
        ]} /> },
        { label: 'Download', content: candyDownload(page.common) },
      ]}
      footer={<CandySource pay={false} />}
    />
    <CandyYearsCard c={c} />
    <CandyAbout />
  </>;
}
// What is behind the rise, one source link per point, then how the index is measured. Researched 14 Oct 2026; the
// figures come from outside the dataset, so they carry their dates.
function CandyAbout() {
  return <section className="insight-notes">
    <SectionHeading>About the data</SectionHeading>
    <ul>
      <li><strong>Delayed cocoa shock.</strong> Cocoa prices hit a record in December 2024 and have since fallen by more than half. Makers like Hershey <a href="https://www.sec.gov/Archives/edgar/data/0000047111/000162828026050900/hsy-20260628.htm">buy 3 to 24 months ahead</a>, so those record costs still feed into 2026 prices, after increases of more than 10% in late 2025.</li>
      <li><strong>Protected US sugar.</strong> World sugar is well below its peak, but <a href="https://www.ers.usda.gov/topics/crops/sugar-and-sweeteners/policy">US import limits</a> keep US sugar near its record: $1.02 a pound in September 2026.</li>
      <li><strong>Real price rises, not trading up.</strong> BLS <a href="https://www.bls.gov/cpi/questions-and-answers.htm">prices the same products every month</a> and adjusts for smaller packs. The rise is not people buying pricier brands; the same candy costs more.</li>
      <li>Candy is the BLS consumer price index for candy and chewing gum, all prices the index for all items, both not seasonally adjusted.</li>
    </ul>
  </section>;
}
// ── Halloween candy: why candy costs more this Halloween, then what it costs. The cost chain carries Chart 1 of the BLS
// Monthly Labor Review article "Why is candy so expensive these days?" (September 2026) past November 2024, where the
// article's data stops; NRF's candy budgets and one day of retailer bag prices follow.
const BLS_ARTICLE = 'https://www.bls.gov/opub/mlr/2026/article/why-is-candy-so-expensive-these-days.htm';
const HALLOWEEN_LINES = [
  { key: 'spend', label: 'Candy budget per person', colour: CANDY_COLOURS.candy },
  { key: 'candy', label: 'Candy prices', colour: CANDY_COLOURS.wages },
  { key: 'all', label: 'All prices', colour: CANDY_COLOURS.all, dashed: true },
];
// From the cocoa bean to the candy aisle: the inputs in browns and the candy prices in blues, store prices in the same
// dark blue as candy prices in the budget chart above, so the two that fell and the two that kept rising read as groups.
const COST_LINES = [
  { key: 'cocoa', label: 'Cocoa imports', colour: '#7b4f2c' },
  { key: 'materials', label: 'Candy ingredients', colour: '#b9875a' },
  { key: 'makers', label: "Candy makers' prices", colour: '#6b9bd1' },
  { key: 'candy', label: 'Candy in stores', colour: CANDY_COLOURS.wages },
];
const SUGAR_LINES = [
  { key: 'us', label: 'US raw sugar', colour: CANDY_COLOURS.wages },
  { key: 'world', label: 'World raw sugar', colour: CANDY_COLOURS.all, dashed: true },
];
const usd = (v) => `$${v.toFixed(2)}`;
const dollars = (v) => `$${Math.round(v).toLocaleString('en-US')}`;
const cents = (v) => `${Math.round(v)}¢`;
const external = (href, text) => <a href={href} target="_blank" rel="noreferrer">{text}</a>;
function HalloweenInsight({ page }) {
  const h = page.halloween, c = page.costs;
  const head = (lede) => <div className="title-block"><h1 className="dk-h1">{page.title}</h1>{lede && <p className="lede">{lede}</p>}</div>;
  if (!h) return <>{head()}<p role="alert">Candy prices could not be loaded from BLS in this update.</p><HalloweenAbout /></>;
  const f = h.figures, since = f.since, round = (v) => Math.round(v);
  const linesFrom = (field, rows) => HALLOWEEN_LINES.map((l) => ({ ...l, points: rows.map((r) => [r.year, r[`${l.key}${field}`]]) }));
  const recent = h.rows.filter((r) => r.year >= h.since);
  const rows = [...h.rows].reverse();
  const chart = (lines, from, g) => <>
    <YearLegend lines={lines} />
    <YearLines lines={lines} label={`Since ${from}, planned candy spending per person rose ${pctLabel(g.spend)}, candy prices ${pctLabel(g.candy)} and all prices ${pctLabel(g.all)}.`} />
  </>;
  const day = dateLabel(h.date);
  // All prices over the same twelve months as candy, from the Septembers the budget chart already carries.
  const [prev, last] = h.rows.slice(-2);
  const allYear = last.year === prev.year + 1 ? (last.allCpi / prev.allCpi - 1) * 100 : null;
  const one = (v) => `${v.toFixed(1)}%`;
  // The story in the order of the page: what Halloween candy costs against what people budget, how fast it is still
  // rising, then why.
  const opening = `Candy costs ${round(since.candy)}% more than in ${h.since}, while Halloween candy budgets rose ${round(since.spend)}%.`;
  const lede = c
    ? `${opening} Prices are still climbing, up ${one(c.figures.candy.year)} in the past year${allYear !== null ? ` against ${one(allYear)} for all prices` : ''}. Cocoa is the main reason. Its price more than quadrupled to a record in early ${c.cocoa.peak.month.slice(0, 4)}. It has fallen by ${round(-c.cocoa.fromPeak)}% since, but candy makers lock in cocoa prices up to two years ahead, so the record costs are reaching the shelves now.`
    : opening;
  // The budget chart opens the story; the cost chain, the causes and sugar answer it.
  return <>
    {head(lede)}
    <ChartCard
      id="halloween-since-title"
      title={`Candy prices rose ${round(since.candy)}% since ${h.since}, Halloween candy budgets ${round(since.spend)}%`}
      description={`Planned candy spending per person celebrating went from $${round(since.spendFrom)} to $${round(f.spendTo)}. In the 2010s it was the other way round: budgets rose ${round(f.decade.spend)}%, prices ${round(f.decade.candy)}%. Change since September ${h.since}, or since ${h.from} on the second tab.`}
      tabs={[
        { label: `Since ${h.since}`, content: chart(linesFrom('Since', recent), h.since, since) },
        { label: `Since ${h.from}`, content: chart(linesFrom('Change', h.rows), h.from, f) },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={rows} rowKey={(r) => r.year} columns={[
          { key: 'year', header: 'Year', render: (r) => r.year },
          { key: 'spend', header: 'Budget', align: 'right', render: (r) => usd(r.spend) },
          { key: 'spendSince', header: <span className="th-wrap">{`Budget since ${h.since}`}</span>, align: 'right', render: (r) => (r.spendSince == null ? '–' : pctLabel(r.spendSince)) },
          { key: 'candySince', header: <span className="th-wrap">{`Candy prices since ${h.since}`}</span>, align: 'right', render: (r) => (r.candySince == null ? '–' : pctLabel(r.candySince)) },
          { key: 'candyChange', header: <span className="th-wrap">{`Candy prices since ${h.from}`}</span>, align: 'right', hideBelow: 'sm', render: (r) => pctLabel(r.candyChange) },
        ]} /> },
        { label: 'Download', content: <><p className="download-intro">Each year since {h.from}: planned candy spending per person, the candy and all-items price indexes for September, and the change since {h.from} and since {h.since}, as a gzipped CSV.</p><a className="dk-btn" href={fileUrl(page.common, download('halloween-candy'))} download>Download CSV (gzip)</a></> },
      ]}
      footer={<p className="chart-note">Source: {external('https://nrf.com/research-insights/holiday-data-and-trends/halloween', 'NRF Halloween survey')}; BLS {external('https://www.bls.gov/cpi/', 'consumer price index')}.</p>}
    />
    {c && <CostChain c={c} common={page.common} />}
    {c && <HalloweenWhy c={c} />}
    {c && <SugarCard c={c} />}
    <ChartCard
      id="halloween-bags-title"
      title="What a bag costs at a large US retailer this week"
      tabs={[
        { label: 'Products', content: <ul className="candy-bags">{h.products.map((p) => <li className="candy-bag" key={p.label}>
          <div className="candy-bag__img"><img src={`${BASE}/${p.img}`} alt="" width="600" height="600" loading="lazy" /></div>
          <h3 className="candy-bag__name">{p.label}</h3>
          <p className="candy-bag__price">{usd(p.price)}</p>
          <p className="candy-bag__size">{p.size}</p>
        </li>)}</ul> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={h.products} rowKey={(r) => r.label} columns={[
          { key: 'label', header: 'Product', render: (r) => r.label },
          { key: 'size', header: 'Size', hideBelow: 'sm', render: (r) => r.size },
          { key: 'price', header: 'Price', align: 'right', render: (r) => usd(r.price) },
        ]} /> },
      ]}
      footer={<p className="chart-note">Source: national online prices from a large US retailer, {day}, collected with {external('https://www.kadoa.com', 'Kadoa')}.</p>}
    />
    <HalloweenAbout h={h} c={c} />
  </>;
}
// The cost chain, from cocoa imports to candy in stores, as the change since December 2019; the cocoa price since 2000
// in dollars a ton is the second tab, for the record the lede names.
function CostChain({ c, common }) {
  const g = c.figures;
  const lines = COST_LINES.map((l) => ({ ...l, points: c.rows.map((r) => [r.month, r[l.key]]) }));
  const cocoa = [{ key: 'cocoa', label: 'Cocoa', colour: COST_LINES[0].colour, points: c.cocoa.rows }];
  const table = [...c.rows].reverse();
  return <ChartCard
    id="candy-costs-title"
    title="Cocoa costs fell, candy prices kept rising"
    description="Change since December 2019. The BLS article's version of this chart stops in November 2024."
    date={`Up to and including ${monthLabel(c.month)}`}
    tabs={[
      { label: 'From cocoa to candy', short: 'Cost chain', content: <>
        <YearLegend lines={COST_LINES} />
        <CandyLines lines={lines} label={`Since December 2019, cocoa import prices rose ${pctLabel(g.cocoa.since)}, candy ingredients ${pctLabel(g.materials.since)}, candy makers' prices ${pctLabel(g.makers.since)} and candy in stores ${pctLabel(g.candy.since)}. Over the past year cocoa imports changed ${pctLabel(g.cocoa.year)} and candy in stores ${pctLabel(g.candy.year)}.`} />
      </> },
      { label: 'Cocoa price since 2000', short: 'Cocoa', content: <>
        <CandyLines lines={cocoa} value={dollars} steps={[1000, 2000, 2500, 5000]} label={`Cocoa cost ${dollars(c.cocoa.peak.value)} a metric ton in ${monthLabel(c.cocoa.peak.month)}, its record, against at most ${dollars(c.cocoa.before2023)} from 2000 to 2022. In ${monthLabel(c.cocoa.month)} it was ${dollars(c.cocoa.latest)}.`} />
        <p className="chart-note">Monthly average, US dollars a metric ton. The futures record of $12,565 in December 2024 was a daily price.</p>
      </> },
      { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={table} rowKey={(r) => r.month} columns={[
        { key: 'month', header: 'Month', render: (r) => monthLabel(r.month) },
        ...COST_LINES.map((l) => ({ key: l.key, header: <span className="th-wrap">{l.label}</span>, align: 'right', hideBelow: l.key === 'materials' ? 'sm' : undefined, render: (r) => (r[l.key] === null ? '–' : pctLabel(r[l.key])) })),
      ]} /> },
      { label: 'Download', content: <><p className="download-intro">Each month since December 2019: the change in cocoa import prices, candy ingredient and candy maker prices, and candy prices in stores, as a gzipped CSV.</p><a className="dk-btn" href={fileUrl(common, download('candy-costs'))} download>Download CSV (gzip)</a></> },
    ]}
    footer={<p className="chart-note">Source: BLS {external('https://www.bls.gov/mxp/', 'import price index')} for cocoa and cocoa preparations, {external('https://www.bls.gov/ppi/', 'producer price indexes')} for confectionery materials and end products, and the {external('https://www.bls.gov/cpi/', 'consumer price index')} for candy and chewing gum, all not seasonally adjusted; cocoa price from the {external('https://fred.stlouisfed.org/series/PCOCOUSDM', 'IMF via FRED')}. Carries on Chart 1 of the BLS article {external(BLS_ARTICLE, '“Why is candy so expensive these days?”')}</p>}
  />;
}
function SugarCard({ c }) {
  const s = c.sugar;
  const lines = SUGAR_LINES.map((l, i) => ({ ...l, points: s.rows.map((r) => [r[0], r[i + 1]]) }));
  return <ChartCard
    id="candy-sugar-title"
    title={`US sugar costs ${s.ratio.toFixed(1)} times the world price`}
    description="Raw sugar, US cents a pound, monthly average since 2000."
    tabs={[{ label: 'Chart', content: <>
      <YearLegend lines={SUGAR_LINES} />
      <CandyLines lines={lines} value={cents} steps={[10, 20]} label={`In ${monthLabel(s.month)}, US raw sugar cost ${s.us} cents a pound and world raw sugar ${s.world} cents.`} />
    </> }]}
    footer={<p className="chart-note">Source: IMF via FRED, {external('https://fred.stlouisfed.org/series/PSUGAUSAUSDM', 'US (No. 16)')} and {external('https://fred.stlouisfed.org/series/PSUGAISAUSDM', 'world (No. 11)')} raw sugar. The US {external('https://www.ers.usda.gov/topics/crops/sugar-and-sweeteners/policy', 'sugar program')} limits imports, which keeps US prices above the world price.</p>}
  />;
}
// What is behind the chart, one source per point, the BLS article first. External figures carry their dates.
function HalloweenWhy({ c }) {
  const g = c.figures;
  return <section className="insight-notes insight-why">
    <SectionHeading>Why candy still costs more</SectionHeading>
    <ul>
      <li><strong>A cocoa shock.</strong> Côte d'Ivoire and Ghana grow over half the world's cocoa. Heat, drought, then heavy rain and crop disease cut world output by more than 13% in the 2023–24 season, and cocoa futures hit a record of $12,565 a ton in December 2024 ({external(BLS_ARTICLE, 'BLS')}). Futures fell to about $2,850 in March 2026 and climbed back to about $5,600 by late October on fears of an El Niño ({external('https://finance.yahoo.com/markets/commodities/articles/where-cocoa-prices-heading-2027-150045403.html', 'Barchart')}).</li>
      <li><strong>Bought ahead.</strong> Candy makers lock in cocoa prices long before the beans reach a bar: Hershey {external('https://www.sec.gov/Archives/edgar/data/0000047111/000162828026050900/hsy-20260628.htm', 'hedges 3 to 24 months ahead')}. Cocoa import prices peaked in {monthLabel(g.cocoa.peak.month)} and are down {Math.round(-g.cocoa.fromPeak)}% since, but what candy makers charge is close to its highest and up {g.makers.year.toFixed(1)}% on a year ago.</li>
      <li><strong>Halloween's turn.</strong> Hershey's 2025 price rise {external('https://www.today.com/today/amp/rcna220791', 'left out Halloween packs')}. In July 2026 it told investors to expect “high single-digit” seasonal price rises in the last quarter of the year ({external('https://www.fool.com/earnings/call-transcripts/2026/07/30/hershey-hsy-q2-2026-earnings-call-transcript/', 'earnings call')}).</li>
      <li><strong>Not tariffs on cocoa.</strong> Cocoa beans have been {external('https://www.whitehouse.gov/presidential-actions/2025/11/modifying-the-scope-of-the-reciprocal-tariff-with-respect-to-certain-agricultural-products/', 'exempt from US reciprocal tariffs')} since November 2025. Chocolate from the EU pays a {external('https://ustr.gov/sites/default/files/files/Press/Releases/2026/FLIP%20301%20Investigation%20Final%20Action%20FRN%207-23-26%20FINAL.pdf', '10% tariff')} since July 2026.</li>
      <li><strong>Protected sugar.</strong> The US sugar program limits imports, so US sugar costs about twice the world price. A drought in Mexico, the largest supplier, cut its shipments to the US in 2023–24 ({external(BLS_ARTICLE, 'BLS')}).</li>
      <li><strong>Smaller packs count as price rises.</strong> BLS adjusts for package size. Downsizing added 2.1% to candy and gum prices from January 2019 to October 2023 ({external(BLS_ARTICLE, 'BLS')}).</li>
    </ul>
  </section>;
}
function HalloweenAbout({ h, c }) {
  return <section className="insight-notes">
    <SectionHeading>About the data</SectionHeading>
    <ul>
      <li>The cost chain follows the BLS Monthly Labor Review article {external(BLS_ARTICLE, '“Why is candy so expensive these days?”')} by Natalie Ho (September 2026), which charts the same four indexes from December 2019 to November 2024.{c && ` Here they run to ${monthLabel(c.month)}.`} Cocoa imports is the import price index for cocoa and cocoa preparations; candy ingredients the producer price index for confectionery materials, such as cocoa products and sweeteners; candy makers' prices the one for confectionery end products. All are not seasonally adjusted.</li>
      {h && <li>The budget chart starts in September {h.since}, the last year before the price surge. From {h.from} both rose about the same, budgets {Math.round(h.figures.spend)}% and prices {Math.round(h.figures.candy)}%: budgets grew faster in the 2010s and prices caught up after {h.since}. Starting in 2019 or 2021 shows the same gap.</li>}
      <li>The NRF figures are what adults celebrating Halloween planned to spend on candy, not what they paid at the till. The 2026 survey asked 7,889 adults from September 1 to 9.</li>
      <li>Candy prices are the BLS consumer price index for candy and chewing gum, not seasonally adjusted. BLS counts a smaller pack at the same price as a price rise.</li>
      <li>Bag prices are national online prices from one day. Store prices and sales can differ.</li>
    </ul>
  </section>;
}
function NotFound() {
  return <><div className="title-block"><h1 className="dk-h1">Page not found</h1><p className="lede">This address has no page. The food may be listed under another name.</p></div>
    <ul className="not-found-links">{[[`${BASE}/commodities`, 'All foods and their latest prices'], [url('eggs'), 'Egg prices'], [url('beef'), 'Beef prices'], [url('chicken'), 'Chicken prices'], [`${BASE}/retail`, 'Grocery ad prices this week'], [`${BASE}/insights`, 'Insights'], [HOME, 'Overview']].map(([href, text]) => <li key={href}><a href={href}>{text}</a></li>)}</ul></>;
}
export default function App({ page }) {
  const View = { notfound: NotFound, home: Overview, commodity: Commodity, retail: Retail, commodities: Commodities, candy: Candy, insights: InsightsIndex, insight: Insight }[page.kind];
  return <Shell page={page}>{View ? <View page={page} /> : <AboutPage />}</Shell>;
}
