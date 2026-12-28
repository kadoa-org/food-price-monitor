import React from 'react';
import { DataTable } from './kit';
import { ChartCard, SectionHeading } from './Figures';
import { CandyLines, YearLegend, YearLines } from './CandyChart';
import { download, fileUrl, monthLabel } from './model.mjs';
import { longMonth } from './groceries.mjs';
import { BREAD_COLOURS as C, BREAD_SLUG } from './breadWheat.mjs';

// Bread and wheat: how little of a loaf's price is wheat, how the two prices moved, and what else a bakery pays for.
const external = (href, text) => <a href={href} target="_blank" rel="noreferrer">{text}</a>;
const usd = (v) => `$${v.toFixed(2)}`;
const cents = (v) => `${Math.round(v * 100)} cents`;
const pct = (v) => `${Math.round(Math.abs(v))}%`;
const signed = (v) => `${v > 0 ? '+' : ''}${Math.round(v)}%`;

// One bar per cost, on a scale from zero, with overall inflation as the dashed line across the rows.
function CostBars({ costs, inflation }) {
  const at = (v) => `${(v / Math.max(...costs.map((c) => c.change))) * 100}%`;
  return <div className="ranking bread-costs">
    <div className="ranking__row ranking__row--label" aria-hidden="true"><span /><span className="ranking__track"><span className="ranking__cpi-label" style={{ left: at(inflation) }}>Overall inflation {signed(inflation)}</span></span><span /></div>
    <ol className="ranking__list grocery-ranking">
      {costs.map((c) => <li className="ranking__row" key={c.key}>
        <span className="ranking__name">{c.name}</span>
        <span className="ranking__track">
          <span className="ranking__bar" style={{ left: 0, width: at(c.change), background: c.key === 'wheat' ? C.wheat : C.bread }} />
          <span className="ranking__cpi" style={{ left: at(inflation) }} aria-hidden="true" />
        </span>
        <span className="ranking__value">{signed(c.change)}</span>
      </li>)}
    </ol>
  </div>;
}

export default function BreadInsight({ page }) {
  const b = page.bread, f = b.figures, { month } = b.bread.latest;
  const loafLines = [{ key: 'wheat', label: 'Wheat', colour: C.wheat }, { key: 'rest', label: 'Everything else', colour: C.rest }].map((l) => ({ ...l, points: b.loaf.map((r) => [r.year, r[l.key]]) }));
  const loafTip = (v, year, key) => (key === 'wheat' ? `${(v * 100).toFixed(1)} cents (${b.loaf.find((r) => r.year === year).share.toFixed(1)}%)` : usd(v));
  const priceLines = [{ key: 'bread', label: 'White bread', colour: C.bread, points: b.bread.points }, { key: 'wheat', label: 'Wheat', colour: C.wheat, points: b.wheat.points }];
  const breadAt = new Map(b.bread.prices), wheatAt = new Map(b.wheat.prices);
  const diesel = b.costs.find((c) => c.key === 'diesel');
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">A pound of white bread cost {usd(f.now.price)} in US stores in {f.now.year}. Farmers got about {cents(f.now.wheat)} for the wheat in it, the same as in {f.base.year}, when bread cost {usd(f.base.price)}.</p></div>
    <ChartCard
      id="bread-loaf-title"
      title="What the wheat in a pound of white bread is worth"
      description={`Average US store price per pound, by year. Wheat's share has stayed between ${pct(f.range[0])} and ${pct(f.range[1])} since ${f.first.year}.`}
      tabs={[
        { label: 'Chart', content: <><YearLegend lines={loafLines} /><YearLines lines={loafLines} stacked dots={false} steps={[1]} value={(v) => (v ? usd(v) : '$0')} tip={loafTip} heading={String} label={`In ${f.now.year} a pound of white bread cost ${usd(f.now.price)}, of which wheat was ${cents(f.now.wheat)}. In ${f.first.year} it cost ${usd(f.first.price)}, of which wheat was ${cents(f.first.wheat)}.`} /></> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={[...b.loaf].reverse()} rowKey={(r) => r.year} columns={[
          { key: 'year', header: 'Year', render: (r) => r.year },
          { key: 'price', header: 'Bread, per pound', align: 'right', render: (r) => usd(r.price) },
          { key: 'wheat', header: 'Wheat in it', align: 'right', render: (r) => `${(r.wheat * 100).toFixed(1)}¢` },
          { key: 'share', header: 'Wheat share', align: 'right', render: (r) => `${r.share.toFixed(1)}%` },
        ]} /> },
        { label: 'Download', content: <><p className="download-intro">Every figure on this page, by year or month, as a gzipped CSV.</p><a className="dk-btn" href={fileUrl(page.common, download(BREAD_SLUG))} download>Download CSV (gzip)</a></> },
      ]}
    />
    <ChartCard
      id="bread-prices-title"
      title="Wheat and bread prices since 2015"
      description={`Change from the ${b.baseYear} average. In ${longMonth(month)}, wheat was up ${pct(b.wheat.latest.change)} and bread ${pct(b.bread.latest.change)}. Since wheat peaked in ${longMonth(f.peak.month)}, after Russia invaded Ukraine, wheat is down ${pct(f.peak.wheat)} and bread is up ${pct(f.peak.bread)}.`}
      tabs={[
        { label: 'Chart', content: <><YearLegend lines={priceLines} /><CandyLines lines={priceLines} steps={[100]} label={`Against the ${b.baseYear} average, wheat is up ${pct(b.wheat.latest.change)} and white bread ${pct(b.bread.latest.change)} in ${longMonth(month)}.`} /></> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={[...b.wheat.prices].reverse()} rowKey={([m]) => m} columns={[
          { key: 'm', header: 'Month', render: ([m]) => monthLabel(m) },
          { key: 'bread', header: 'Bread, per pound', align: 'right', render: ([m]) => (breadAt.has(m) ? usd(breadAt.get(m)) : '–') },
          { key: 'wheat', header: 'Wheat, price index', align: 'right', render: ([m]) => wheatAt.get(m).toFixed(1) },
        ]} /> },
      ]}
    />
    <ChartCard
      id="bread-costs-title"
      title="Other costs of making and delivering bread"
      description={`Change from the ${b.baseYear} average to ${longMonth(diesel.month)}. Fuel prices swing a lot, and most of the rise in diesel came in 2026.`}
      tabs={[
        { label: 'Chart', content: <CostBars costs={b.costs} inflation={b.inflation.change} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={[...b.costs, { key: 'all', name: 'All consumer prices', ...b.inflation }]} rowKey={(r) => r.key} columns={[
          { key: 'name', header: 'Cost', render: (r) => r.name },
          { key: 'month', header: 'Latest month', align: 'right', render: (r) => monthLabel(r.month) },
          { key: 'change', header: `Change from ${b.baseYear}`, align: 'right', render: (r) => signed(r.change) },
        ]} /> },
      ]}
    />
    <section className="juice-why">
      <SectionHeading>Why cheaper wheat hasn’t made bread cheaper</SectionHeading>
      <p>There isn’t much wheat in the price to begin with. From {f.high.year} to {f.now.year} the wheat in a pound of bread fell from {cents(f.high.wheat)} to {cents(f.now.wheat)}. Even if stores had passed on all of it, bread would be only {cents(f.high.wheat - f.now.wheat)} cheaper.</p>
      <p>In practice they pass on part of it. A {external('https://www.ers.usda.gov/amber-waves/2011/june/food-commodity-cost-pass-through', 'USDA study')} of prices from 2000 to 2008 found that bread took on 16% to 21% of a typical change in the price of flour, mostly within four months.</p>
    </section>
    <section className="insight-notes">
      <SectionHeading>About the data</SectionHeading>
      <ul>
        <li>Sources: USDA {external('https://www.ers.usda.gov/data-products/price-spreads-from-farm-to-consumer', 'price spreads from farm to consumer')} for the wheat in bread. BLS for prices of {external('https://fred.stlouisfed.org/series/APU0000702111', 'white bread')}, {external('https://fred.stlouisfed.org/series/WPU0121', 'wheat')}, {external('https://fred.stlouisfed.org/series/WPU057303', 'diesel')}, {external('https://fred.stlouisfed.org/series/PCU484121484121', 'trucking')}, industrial {external('https://fred.stlouisfed.org/series/WPU0553', 'natural gas')} and {external('https://fred.stlouisfed.org/series/WPU0543', 'electricity')}, for {external('https://data.bls.gov/timeseries/CEU3231180008', 'bakery pay')}, and for {external('https://fred.stlouisfed.org/series/CPIAUCNS', 'overall inflation')}.</li>
        <li>USDA counts 0.6 pounds of flour in a pound of bread and values its wheat at the price farmers get, less what mills earn from bran and other by-products. Milling and baking are part of everything else.</li>
        <li>The yearly figures end in {f.now.year}. Wheat has cost more on average in 2026, which would put its share at about 3% again.</li>
        <li>The cost chart shows how much each price rose, not how much it added to a loaf. USDA doesn’t publish that split for bread.</li>
        <li>Bakery pay covers production workers at bakeries and tortilla makers, up to {longMonth(b.costs.find((c) => c.key === 'pay').month)}. The latest producer prices are preliminary.</li>
        <li>BLS published no bread price for October 2025 because of the government shutdown, so the line joins September to November.</li>
      </ul>
    </section>
  </>;
}
