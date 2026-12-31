import React from 'react';
import { DataTable } from './kit';
import { ChartCard, SectionHeading } from './Figures';
import { CandyLines, YearLegend } from './CandyChart';
import { download, fileUrl, monthLabel } from './model.mjs';
import { longMonth } from './groceries.mjs';
import { COST_NAMES, SODA_COLOURS as C, SODA_SLUG } from './sodaPrices.mjs';

// Soda: a 12-pack of cans against grocery inflation, the same soda in cans and in 2-liter bottles, and why prices rose.
const external = (href, text) => <a href={href} target="_blank" rel="noreferrer">{text}</a>;
const usd = (v) => `$${v.toFixed(2)}`;
const pct = (v) => `${Math.round(Math.abs(v))}%`;
const cents = (v) => `${Math.round(v)}¢`;
const signed = (v) => (v === undefined ? '' : `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1)}%`);
const tariffSteps = [{ from: 'June 4, 2025', rate: '50%' }, { from: 'March 12, 2025', rate: '25%' }, { from: 'March 23, 2018', rate: '10%' }];

// Two bars a year, one for each company, with the value above each bar.
function PriceBars({ rows, companies }) {
  const max = Math.max(...rows.flatMap((r) => companies.map((c) => r[c.key])));
  return <div className="price-bars" role="img" aria-label={`Price change on the year before. ${companies.map((c) => `${c.label}: ${rows.map((r) => `${r.year} ${r[c.key]}%`).join(', ')}`).join('. ')}.`}>
    {rows.map((r) => <div className="price-bars__year" key={r.year}>
      <div className="price-bars__pair">{companies.map((c) => <span key={c.key} style={{ height: `${(r[c.key] / max) * 100}%`, background: c.colour }}><b>{r[c.key]}<i>%</i></b></span>)}</div>
      <span className="price-bars__label">{r.year}</span>
    </div>)}
  </div>;
}

export default function SodaInsight({ page }) {
  const s = page.soda, f = s.figures;
  const latest = longMonth(f.latest[0]);
  const packLines = [{ key: 'cans', label: '12-pack of soda', colour: C.cans, points: s.pack }, { key: 'groceries', label: 'At grocery inflation', colour: C.groceries, dashed: true, points: s.atGroceries }];
  const ounceLines = [{ key: 'cans', label: '12-pack of cans', colour: C.cans, points: s.canOunces }, { key: 'bottle', label: '2-liter bottle', colour: C.bottle, points: s.bottleOunces }];
  const costLines = Object.entries(s.costs).map(([key, points]) => ({ key, label: COST_NAMES[key], colour: C[key], points: points.filter(([m]) => m >= String(s.baseYear)) }));
  const costAt = Object.fromEntries(Object.entries(s.costs).map(([k, points]) => [k, new Map(points)]));
  const companies = [{ key: 'cocaCola', label: 'Coca-Cola', colour: C.cocaCola }, { key: 'pepsico', label: 'PepsiCo', colour: C.pepsico }];
  const atGroceries = new Map(s.atGroceries), bottle = new Map(s.bottle), bottleOunces = new Map(s.bottleOunces);
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">A 12-pack of soda cost {usd(f.now)} on average over the past year, up {pct(f.rise)} from {usd(f.base)} in {s.baseYear}. Grocery prices overall rose {pct(f.groceryRise)}. A 2-liter bottle went up {pct(f.bottleRise)}.</p></div>
    <ChartCard
      id="soda-pack-title"
      title="Average store price of a 12-pack of soda"
      description={`Twelve 12-ounce cans, all brands. Most of the rise came in 2022 and 2023, when the yearly average went from ${usd(f.byYear[2021])} to ${usd(f.byYear[2023])}. Had it followed grocery prices since ${s.baseYear}, a pack would have cost ${usd(s.atGroceries.at(-1)[1])} in ${latest}, not ${usd(f.latest[1])}.`}
      tabs={[
        { label: 'Chart', content: <><YearLegend lines={packLines} /><CandyLines lines={packLines} steps={[2.5]} value={usd} label={`A 12-pack of soda cost ${usd(f.base)} on average in ${s.baseYear} and ${usd(f.latest[1])} in ${latest}. At the pace of grocery prices it would cost ${usd(s.atGroceries.at(-1)[1])}.`} /></> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={[...s.pack].reverse()} rowKey={([m]) => m} columns={[
          { key: 'm', header: 'Month', render: ([m]) => monthLabel(m) },
          { key: 'pack', header: '12-pack', align: 'right', render: ([, v]) => usd(v) },
          { key: 'groceries', header: 'At grocery inflation', align: 'right', render: ([m]) => usd(atGroceries.get(m)) },
          { key: 'bottle', header: '2-liter bottle', align: 'right', render: ([m]) => usd(bottle.get(m)) },
        ]} /> },
        { label: 'Download', content: <><p className="download-intro">The figures behind every chart on this page, as a gzipped CSV.</p><a className="dk-btn" href={fileUrl(page.common, download(SODA_SLUG))} download>Download CSV (gzip)</a></> },
      ]}
    />
    <ChartCard
      id="soda-ounces-title"
      title="The same soda in cans and in 2-liter bottles"
      description={`Price of 12 ounces, by month. Over the past year that was ${cents(f.ounces.cans)} from a 12-pack and ${cents(f.ounces.bottle)} from a 2-liter bottle. Cans cost ${pct(f.premium.now)} more per ounce, up from ${pct(f.premium.base)} in ${s.baseYear}.`}
      tabs={[
        { label: 'Chart', content: <><YearLegend lines={ounceLines} /><CandyLines lines={ounceLines} steps={[25]} value={cents} label={`Twelve ounces of soda cost ${cents(f.ounces.cans)} from a 12-pack and ${cents(f.ounces.bottle)} from a 2-liter bottle over the past year.`} /></> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={[...s.canOunces].reverse()} rowKey={([m]) => m} columns={[
          { key: 'm', header: 'Month', render: ([m]) => monthLabel(m) },
          { key: 'cans', header: '12 oz from a 12-pack', align: 'right', render: ([, v]) => `${v.toFixed(1)}¢` },
          { key: 'bottle', header: '12 oz from a 2-liter', align: 'right', render: ([m]) => `${bottleOunces.get(m).toFixed(1)}¢` },
        ]} /> },
      ]}
    />
    <ChartCard
      id="soda-costs-title"
      title="Cost of packaging and sweeteners since 2019"
      description={<>Producer prices, change since the {s.baseYear} average. PepsiCo reported higher costs for {external('https://www.sec.gov/Archives/edgar/data/77476/000007747623000007/pep-20221231.htm', 'aluminum and plastic')} in 2022, then for {external('https://www.sec.gov/Archives/edgar/data/77476/000007747624000008/pep-20231230.htm', 'sweeteners and energy')} in 2023.</>}
      tabs={[
        { label: 'Chart', content: <><YearLegend lines={costLines} /><CandyLines lines={costLines} steps={[50]} label={`Over the past year, compared with ${s.baseYear}: ${costLines.map((l) => `${l.label} up ${pct(f.costsNow[l.key])}`).join(', ')}.`} /></> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={[...costLines[0].points].reverse()} rowKey={([m]) => m} columns={[
          { key: 'm', header: 'Month', render: ([m]) => monthLabel(m) },
          ...costLines.map((l) => ({ key: l.key, header: l.label, align: 'right', render: ([m]) => signed(costAt[l.key].get(m)) })),
        ]} /> },
      ]}
    />
    <ChartCard
      id="soda-companies-title"
      title="Coca-Cola and PepsiCo price increases"
      description={<>All their drinks in North America, percent change on the year before. Sales fell much less than prices rose: in 2023 {external('https://www.sec.gov/Archives/edgar/data/77476/000007747624000008/pep-20231230.htm', 'PepsiCo')} sold 4% less soda there, and {external('https://investors.coca-colacompany.com/news-events/press-releases/detail/1101/coca-cola-reports-fourth-quarter-and-full-year-2023-results', 'Coca-Cola')} 1% fewer drinks.</>}
      tabs={[
        { label: 'Chart', content: <><YearLegend lines={companies} /><PriceBars rows={s.companyPrices} companies={companies} /></> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={[...s.companyPrices].reverse()} rowKey={(r) => r.year} columns={[
          { key: 'year', header: 'Year', render: (r) => r.year },
          ...companies.map((c) => ({ key: c.key, header: c.label, align: 'right', render: (r) => `+${r[c.key]}%` })),
        ]} /> },
      ]}
    />
    <ChartCard
      id="soda-tariff-title"
      title="US tariff on imported aluminum"
      description={<>Added tariff on aluminum from most countries. Canada, the largest supplier, was mostly exempt from 2019 to March 2025. One economist {external('https://abcnews.com/Business/trumps-hike-steel-aluminum-tariffs-raise-prices/story?id=122410653', 'estimated')} that the 50% rate would add about 12 cents to a 12-pack. Aluminum cost {pct(f.sinceTariffs.aluminum)} more over the past year than in 2024, partly because the {external('https://fred.stlouisfed.org/series/PALUMUSDM', 'world price')} rose {pct(f.sinceTariffs.worldAluminum)}.</>}
      tabs={[
        { label: 'Chart', content: <CandyLines lines={[{ key: 'tariff', label: 'Tariff', colour: C.cans, stepped: true, points: s.tariff }]} steps={[10, 25]} value={(v) => `${v}%`} label="The tariff on aluminum from most countries was 10% from March 2018, 25% from March 2025 and 50% from June 2025." /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={tariffSteps} rowKey={(r) => r.from} columns={[
          { key: 'from', header: 'From', render: (r) => r.from },
          { key: 'rate', header: 'Tariff', align: 'right', render: (r) => r.rate },
        ]} /> },
      ]}
    />
    <section className="insight-reasons">
      <SectionHeading>Why the price on the shelf can look much higher</SectionHeading>
      <p>The average counts store brands and sale prices, not just name brands at full price. Stores also sell soda in multi-buy deals. At $11.99 a pack with “buy 3, get 3 free”, six packs cost $35.97, or $6.00 each. A shopper who wants only one pays twice that.</p>
    </section>
    <section className="insight-notes">
      <SectionHeading>About the data</SectionHeading>
      <ul>
        <li>Sources: BLS average prices for {external('https://fred.stlouisfed.org/series/APU0000FN1102', '12-packs')} and {external('https://fred.stlouisfed.org/series/APU0000FN1101', '2-liter bottles')}, both published since April 2018, the BLS {external('https://fred.stlouisfed.org/series/CUUR0000SAF11', 'grocery price index')}, and BLS producer prices for {external('https://fred.stlouisfed.org/series/WPU102501', 'aluminum')}, {external('https://fred.stlouisfed.org/series/WPU1031', 'metal cans')}, {external('https://fred.stlouisfed.org/series/PCU326160326160', 'plastic bottles')} and {external('https://fred.stlouisfed.org/series/WPU02540107', 'corn sweeteners')}. Company prices come from {external('https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0000077476&type=10-K', 'PepsiCo’s')} and {external('https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0000021344&type=8-K', 'Coca-Cola’s')} yearly results, and tariff rates from the {external('https://www.congress.gov/crs-product/IN12519', 'Congressional Research Service')}.</li>
        <li>BLS publishes the can price per 12 ounces. We multiply it by 12 to get a pack.</li>
        <li>“The past year” is the average of the 12 months from {longMonth(f.from)} to {longMonth(f.to)}. Soda is often cheaper around the holidays, so a single month can mislead.</li>
        <li>For items sold cheaper in quantity, BLS {external('https://www.bls.gov/opub/hom/homch17_a.htm', 'says')} it uses the price of the first multi-unit offer. Sales tax and card discounts most shoppers don’t use are left out.</li>
        <li>The mix of brands and stores behind an average price changes over time. BLS’s soft drink index, which adjusts for that, rose 45% from October 2019 to October 2026, against 33% for groceries.</li>
        <li>The companies’ price figures cover all their drinks, not just soda, and include deals and shifts in what people buy.</li>
        <li>BLS published no prices for October 2025 because of the government shutdown, so the lines join September to November.</li>
      </ul>
    </section>
  </>;
}
