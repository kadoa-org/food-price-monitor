import React from 'react';
import { DataTable } from './kit';
import { ChartCard, SectionHeading } from './Figures';
import { CandyLines, YearLegend, YearLines } from './CandyChart';
import { download, fileUrl, monthLabel } from './model.mjs';
import { longMonth } from './groceries.mjs';
import { FORMER_GROVES, JUICE_COLOURS as C, JUICE_SLUG, season as years } from './orangeJuice.mjs';

// Orange juice: why Florida's harvest fell, where US juice comes from now, what it costs, and why stores and the
// commodity market have parted.
const external = (href, text) => <a href={href} target="_blank" rel="noreferrer">{text}</a>;
// The word joiner keeps a season on one line.
const season = (y) => years(y).replace('–', '–\u2060');
const usd = (v) => `$${v.toFixed(2)}`;
const whole = (v) => (Math.round(v) || 0).toLocaleString('en-US');
const pct = (v) => `${Math.round(Math.abs(v))}%`;
const seasonEnding = (y) => `${season(y - 1)} season`;
const byEnd = (rows, key) => rows.map((r) => [r.year + 1, r[key]]);

// What the former groves are used for now, largest first, as a share of the acres lost.
function LandBars({ uses }) {
  const most = Math.max(...uses.map((u) => u.acres));
  return <div className="ranking juice-land">
    <ol className="ranking__list grocery-ranking">
      {uses.map((u) => <li className="ranking__row" key={u.key}>
        <span className="ranking__name">{u.name}</span>
        <span className="ranking__track"><span className="ranking__bar" style={{ left: 0, width: `${(u.acres / most) * 100}%`, background: C.juice }} /></span>
        <span className="ranking__value">{pct(u.share)}</span>
      </li>)}
    </ol>
  </div>;
}

function Third({ title, note, rows, field, unit, steps }) {
  return <div>
    <h3>{title}</h3>
    <p>{note}</p>
    <YearLines className="chart--third" dots={false} steps={steps} value={whole} heading={seasonEnding} lines={[{ key: field, label: unit, colour: C.juice, points: byEnd(rows, field) }]} label={`${title}. ${note}`} />
  </div>;
}

export default function JuiceInsight({ page }) {
  const j = page.juice, f = j.figures, last = j.retail.at(-1), first = j.retail[0], supply = j.supply.at(-1), then = j.supply.find((r) => r.year === f.before.year);
  const tons = (v, places = 1) => (v / 1000).toFixed(places);
  const shareOf = (r, key) => pct((r[key] / r.us) * 100);
  const byState = j.harvest.map((r) => ({ ...r, others: r.us - r.tons - r.california }));
  const stateLines = [['tons', 'Florida', C.juice], ['california', 'California', C.other], ['others', 'Texas and Arizona', C.grey]].map(([key, label, colour]) => ({ key, label, colour, points: byState.map((r) => [r.year + 1, r[key] / 1000]) }));
  const stateTip = (v, end, key) => `${v.toFixed(2)} million tons (${shareOf(byState.find((r) => r.year + 1 === end), key)})`;
  const stateCell = (key) => (r) => `${tons(r[key], 2)} (${shareOf(r, key)})`;
  const fall = (year) => { const boxes = (y) => j.harvest.find((r) => r.year === y).boxes; return pct((1 - boxes(year) / boxes(year - 1)) * 100); };
  const supplyLines = [{ key: 'imports', label: 'Imported', colour: C.other, points: byEnd(j.supply, 'imports') }, { key: 'made', label: 'Made in the US', colour: C.juice, points: byEnd(j.supply, 'made') }];
  const priceLines = [{ key: 'all', label: 'Orange juice', colour: C.juice, points: byEnd(j.retail, 'all') }, { key: 'groceries', label: 'At grocery inflation', colour: C.grey, dashed: true, points: byEnd(j.retail, 'atGroceries') }];
  const marketLines = [{ key: 'market', label: 'Juice, commodity market', colour: C.other, points: j.market.points }, { key: 'can', label: 'Frozen juice, stores', colour: C.juice, points: j.can.points }, { key: 'oranges', label: 'Navel oranges, stores', colour: C.grey, points: j.oranges.points }];
  const months = [...new Set([...j.prices.market, ...j.prices.can, ...j.prices.oranges].map(([m]) => m))].sort().reverse();
  const at = (points, m) => { const p = points.find(([x]) => x === m); return p ? usd(p[1]) : '–'; };
  const harvest = [...j.harvest].reverse(), supplies = [...j.supply].reverse(), retail = [...j.retail].reverse();
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">We went down a bit of a rabbit hole on this after seeing the increase in orange juice prices over the past years. That rabbit hole led us to the drastic fall of the orange harvest in Florida: {whole(f.now.boxes)} million boxes last season, down from {whole(f.before.boxes)} million in {season(f.before.year)}. Likely causes are a citrus tree disease, hurricanes, and growers giving up (for various reasons).</p><p className="lede">It only took about 20 years to take out most of a crop the state had long been known for, and it hasn’t recovered (a {external('https://news.ufl.edu/2026/08/hlb-resistant-citrus-rootstock/', 'disease-resistant rootstock')} was approved in August 2026 though).</p></div>
    <ChartCard
      id="juice-harvest-title"
      title="Florida's orange harvest, acres and boxes per acre"
      description={`By the year each season ends. Since ${season(f.before.year)}, acres are down ${pct(f.acres)} and boxes per acre ${pct(f.yield)}. The drop in the 1980s followed a series of freezes.`}
      tabs={[
        { label: 'Chart', content: <div className="juice-trio">
          <Third title="Harvest, million boxes" note={`${whole(f.before.boxes)} in ${season(f.before.year)}, ${whole(f.now.boxes)} in ${season(f.now.year)}`} rows={j.harvest} field="boxes" unit="Million boxes" steps={[50, 100]} />
          <Third title="Orange groves, thousand acres" note={`${whole(f.before.acres)} in ${season(f.before.year)}, ${whole(f.now.acres)} in ${season(f.now.year)}`} rows={j.harvest} field="acres" unit="Thousand acres" steps={[100, 200, 250]} />
          <Third title="Boxes per acre" note={`${whole(f.before.yield)} in ${season(f.before.year)}, ${whole(f.now.yield)} in ${season(f.now.year)}`} rows={j.harvest} field="yield" unit="Boxes per acre" steps={[100, 200]} />
        </div> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={harvest} rowKey={(r) => r.year} columns={[
          { key: 'year', header: 'Season', render: (r) => season(r.year) },
          { key: 'boxes', header: 'Million boxes', align: 'right', render: (r) => r.boxes.toFixed(1) },
          { key: 'acres', header: 'Thousand acres', align: 'right', render: (r) => r.acres.toFixed(1) },
          { key: 'yield', header: 'Boxes per acre', align: 'right', render: (r) => whole(r.yield) },
        ]} /> },
        { label: 'Download', content: <><p className="download-intro">Every figure on this page, by season or month, as a gzipped CSV.</p><a className="dk-btn" href={fileUrl(page.common, download(JUICE_SLUG))} download>Download CSV (gzip)</a></> },
      ]}
    />
    <section className="juice-why">
      <SectionHeading>Possible causes</SectionHeading>
      <div className="juice-trio juice-causes">
        <div><h3>Tree diseases</h3><p>By 2006, {external('https://www.latimes.com/archives/la-xpm-2006-oct-05-fi-oranges5-story.html', 'about eight million orange trees')} had been cut down in a failed attempt to stop one disease, canker. Another, citrus greening, was found in Florida in 2005 and {external('https://www.aphis.usda.gov/plant-pests-diseases/citrus-diseases/citrus-greening-and-asian-citrus-psyllid', 'has no cure')}. Ten years later, {external('https://ask.ifas.ufl.edu/publication/FE983', 'growers estimated')} it had infected 80% of their trees and cut their yield by 41%.</p></div>
        <div><h3>Hurricanes</h3><p>The harvest fell {fall(2004)} in the season of the {external('https://www.ers.usda.gov/data-products/charts-of-note/109051', '2004 storms')}, {fall(2017)} with {external('https://www.ers.usda.gov/data-products/charts-of-note/87332', 'Irma in 2017')}, {fall(2022)} with {external('https://www.ers.usda.gov/data-products/charts-of-note/109051', 'Ian in 2022')} and {fall(2024)} with {external('https://www.ers.usda.gov/data-products/charts-of-note/112666', 'Milton in 2024')}.</p></div>
        <div><h3>Growers giving up</h3><p>Orange groves shrank from {whole(f.before.acres)},000 to {whole(f.now.acres)},000 acres. Alico, one of the largest growers, {external('https://ir.alicoinc.com/press-releases/detail/1424/alico-inc-announces-strategic-transformation-of', 'announced its exit')} in 2025, blaming citrus greening and the storms.</p></div>
      </div>
      <p>These causes overlap, so it’s hard to say how much of the decline each one explains.</p>
    </section>
    <ChartCard
      id="juice-land-title"
      title="What happened to Florida's former citrus groves"
      description="Share of the 490,000 acres that were citrus groves in 2004 but no longer were by the early 2020s. Solar farms cover 3%, and almost all of them were built in 2018 or later."
      tabs={[
        { label: 'Chart', content: <LandBars uses={FORMER_GROVES.uses} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={FORMER_GROVES.uses} rowKey={(r) => r.key} columns={[
          { key: 'name', header: 'Use of the land', render: (r) => r.name },
          { key: 'acres', header: 'Acres', align: 'right', render: (r) => r.acres.toLocaleString('en-US') },
          { key: 'share', header: 'Share', align: 'right', render: (r) => pct(r.share) },
        ]} /> },
      ]}
    />
    <ChartCard
      id="juice-states-title"
      title="US orange production by state"
      description={`Million tons, by the year each season ends. US production fell from ${tons(f.before.us)} million tons in ${season(f.before.year)} to ${tons(f.now.us)} million in ${season(f.now.year)}. Florida's share went from ${pct(f.before.share)} to ${pct(f.now.share)} and California's from ${shareOf(f.before, 'california')} to ${shareOf(f.now, 'california')}, though California's harvest is about the same size.`}
      tabs={[
        { label: 'Chart', content: <><YearLegend lines={stateLines} /><YearLines lines={stateLines} stacked dots={false} steps={[5]} value={(v) => String(v || 0)} tip={stateTip} heading={seasonEnding} label={`US orange production by state. In ${season(f.now.year)} Florida grew ${tons(f.now.tons)} million tons and California ${tons(f.now.california)} million of a US total of ${tons(f.now.us)} million.`} /></> },
        { label: 'Tabular data', short: 'Tabular', content: <><p className="download-intro">Million tons, with each state's share of the US total.</p><DataTable rows={[...byState].reverse()} rowKey={(r) => r.year} columns={[
          { key: 'year', header: 'Season', render: (r) => season(r.year) },
          { key: 'tons', header: 'Florida', align: 'right', render: stateCell('tons') },
          { key: 'california', header: 'California', align: 'right', render: stateCell('california') },
          { key: 'others', header: 'Texas and Arizona', align: 'right', hideBelow: 'sm', render: stateCell('others') },
          { key: 'us', header: 'US total', align: 'right', hideBelow: 'sm', render: (r) => tons(r.us, 2) },
        ]} /></> },
      ]}
    />
    <ChartCard
      id="juice-supply-title"
      title="US orange juice, made at home and imported"
      description={`Million gallons, by the year each season ends. Imports were ${pct(then.share)} of new supply in ${season(then.year)} and ${pct(supply.share)} in ${season(supply.year)}.`}
      tabs={[
        { label: 'Chart', content: <><YearLegend lines={supplyLines} /><YearLines lines={supplyLines} dots={false} steps={[600]} value={whole} heading={seasonEnding} label={`In ${season(supply.year)} the US imported ${whole(supply.imports)} million gallons of orange juice and made ${whole(supply.made)} million.`} /></> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={supplies} rowKey={(r) => r.year} columns={[
          { key: 'year', header: 'Season', render: (r) => season(r.year) },
          { key: 'made', header: 'Made in the US', align: 'right', render: (r) => whole(r.made) },
          { key: 'imports', header: 'Imported', align: 'right', render: (r) => whole(r.imports) },
          { key: 'share', header: 'Import share', align: 'right', render: (r) => pct(r.share) },
          { key: 'perPerson', header: 'Gallons per person', align: 'right', hideBelow: 'sm', render: (r) => r.perPerson.toFixed(1) },
        ]} /> },
      ]}
    />
    <ChartCard
      id="juice-price-title"
      title="Average store price of a gallon of orange juice"
      description={`From ${usd(first.all)} in ${season(first.year)} to ${usd(last.all)} in ${season(last.year)}. At the pace of grocery prices overall it would be ${usd(last.atGroceries)}.`}
      tabs={[
        { label: 'Chart', content: <><YearLegend lines={priceLines} /><YearLines lines={priceLines} steps={[2, 4, 5]} value={(v) => (v % 1 ? usd(v) : `$${v}`)} heading={seasonEnding} label={`A gallon of orange juice rose from ${usd(first.all)} to ${usd(last.all)}, ${pct(f.priceRise)}, while grocery prices rose ${pct(f.groceryRise)}.`} /></> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={retail} rowKey={(r) => r.year} columns={[
          { key: 'year', header: 'Season', render: (r) => season(r.year) },
          { key: 'all', header: 'All', align: 'right', render: (r) => usd(r.all) },
          { key: 'fresh', header: 'Not from concentrate', align: 'right', render: (r) => usd(r.fresh) },
          { key: 'recon', header: 'From concentrate', align: 'right', render: (r) => usd(r.recon) },
          { key: 'frozen', header: 'Frozen', align: 'right', hideBelow: 'sm', render: (r) => usd(r.frozen) },
        ]} /> },
      ]}
    />
    <ChartCard
      id="juice-market-title"
      title="Orange juice in stores and on the commodity market"
      description={`Price change from the ${j.baseYear} average. The market price has fallen ${pct(f.peak.fall)} since ${longMonth(f.peak.month)}. The store price of frozen juice rose another ${pct(f.canSincePeak)} by ${longMonth(j.can.latest.month)}.`}
      tabs={[
        { label: 'Chart', content: <><YearLegend lines={marketLines} /><CandyLines lines={marketLines} steps={[150]} alignEnds label={`Against the ${j.baseYear} average, the commodity price of orange juice is up ${pct(j.market.latest.change)}, frozen juice in stores ${pct(j.can.latest.change)} and navel oranges ${pct(j.oranges.latest.change)}.`} /></> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={months.map((m) => ({ m }))} rowKey={(r) => r.m} columns={[
          { key: 'm', header: 'Month', render: (r) => monthLabel(r.m) },
          { key: 'market', header: 'Juice, market (lb)', align: 'right', render: (r) => at(j.prices.market, r.m) },
          { key: 'can', header: 'Frozen juice (16 oz)', align: 'right', render: (r) => at(j.prices.can, r.m) },
          { key: 'oranges', header: 'Navel oranges (lb)', align: 'right', render: (r) => at(j.prices.oranges, r.m) },
        ]} /> },
      ]}
    />
    <section className="insight-notes">
      <SectionHeading>About the data</SectionHeading>
      <ul>
        <li>Sources: USDA {external('https://www.ers.usda.gov/data-products/fruit-and-tree-nuts-data/fruit-and-tree-nuts-yearbook-tables', 'fruit yearbook')} for the harvest and juice supply, the Florida Department of Citrus {external('https://www.floridacitrus.org/grower/wp-content/uploads/sites/6/2026/10/Florida-Citrus-Outlook-2026-27-October-2026.pdf', 'outlook')} for prices per gallon (NielsenIQ), BLS average prices for {external('https://fred.stlouisfed.org/series/APU0000713111', 'frozen juice')} and {external('https://fred.stlouisfed.org/series/APU0000711311', 'navel oranges')}, the BLS {external('https://fred.stlouisfed.org/series/CUUR0000SAF11', 'grocery price index')}, and the IMF {external('https://fred.stlouisfed.org/series/PORANGUSDM', 'orange price')} for the commodity market.</li>
        <li>For the former groves, we laid 2004 maps of citrus groves from the {external('https://geo-sfwmd.hub.arcgis.com/datasets/sfwmd::sfwmd-land-cover-land-use-2004-2005/about', 'South Florida')}, {external('https://www.arcgis.com/home/item.html?id=f50ea984c4134f3f998fcfde843fd5a9', 'St. Johns River')} and {external('https://data-swfwmd.opendata.arcgis.com/', 'Southwest Florida')} water districts over the state's latest {external('https://www.arcgis.com/home/item.html?id=15654432dcbe42f3aee173714faca1fc', 'land use map')} and the USGS {external('https://energy.usgs.gov/uspvdb/', 'solar farm database')}. They cover all citrus, not just oranges, and the whole grove, including ditches and tracks. Many more groves have closed since those maps were made.</li>
        <li>State shares are by weight, because a box of oranges weighs 90 pounds in Florida and 80 in California. Texas, and Arizona until 2008–09, make up the rest.</li>
        <li>A season runs from fall to the next summer, and {season(f.now.year)} figures are preliminary.</li>
        <li>Most Florida oranges become juice, while fresh oranges in US stores come mainly from California, which helps explain why the two prices moved apart.</li>
        <li>Import share is imports divided by imports plus US production. Juice already in storage and exports are left out.</li>
        <li>Prices per gallon count frozen concentrate as the juice it makes once water is added, and include sales and store brands.</li>
        <li>Florida's harvest is one of several things behind the price. Brazil supplies most US imports, and its crop matters more to the world market.</li>
      </ul>
    </section>
  </>;
}
