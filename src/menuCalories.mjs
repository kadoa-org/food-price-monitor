// Calories on fast food menus: every item at the largest US chains today, and the dishes sold both in January 2017 and now.
// menuItems.json is built by food-prices/menu-nutrition/build.py in the dataset pipeline, from the chains' own nutrition
// pages (Kadoa workflows) and MenuStat's 2017 collection. The page works everything it says out from that one file.
export const MENU_SLUG = 'fast-food-calories';
export const HALF_DAY = 1000; // calories: half of the 2,000 a day used on US menus and food labels

const median = (list) => { const s = [...list].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const sum = (list) => list.reduce((a, b) => a + b, 0);
const count = (list, test) => list.filter(test).length;

// The kinds of item, as the page names them. The chart colours mains only: they decide which chain is the heavier one. The few
// items it names have a larger, orange square; their labels stay in the text colours, so orange only ever marks an item.
export const KINDS = { main: 'Main', salad: 'Salad', side: 'Side', dessert: 'Dessert', drink: 'Drink' };
export const MAIN = '#0072B2', REST = '#b9bfc3', NAMED = '#D55E00';

export function buildMenu({ chains, pairs }) {
  const menus = chains
    .map((c) => ({ ...c, median: median(c.items.filter((i) => i.kind === 'main').map((i) => i.kcal)), over: count(c.items, (i) => i.kcal >= HALF_DAY), top: c.items.reduce((a, b) => (b.kcal > a.kcal ? b : a)) }))
    .sort((a, b) => b.median - a.median || b.top.kcal - a.top.kcal);
  const same = pairs.map((p) => ({ ...p, change: p.now - p.then })).sort((a, b) => b.change - a.change || a.item.localeCompare(b.item));
  const changes = menus.map((c) => c.name).filter((name) => same.some((p) => p.chain === name))
    .map((name) => {
      const items = same.filter((p) => p.chain === name);
      return { name, items, median: median(items.map((p) => p.change)), up: count(items, (p) => p.change > 0), down: count(items, (p) => p.change < 0) };
    })
    .sort((a, b) => b.median - a.median || b.up / b.items.length - a.up / a.items.length);
  const all = menus.flatMap((c) => c.items.map((i) => ({ ...i, chain: c.name }))).sort((a, b) => b.kcal - a.kcal);
  return {
    menus, changes, pairs: same, hero: changes[0], // the chain whose dishes changed most
    items: all.length, over: count(all, (i) => i.kcal >= HALF_DAY), top: all[0], topOther: all.find((i) => i.kind !== 'main'),
    up: count(same, (p) => p.change > 0), down: count(same, (p) => p.change < 0), medianChange: median(same.map((p) => p.change)),
  };
}

export const MENU_TITLE = 'Calories in fast food menu items by chain';

// Items named on the menu chart, by chain and item: the text, and where it goes: `t` above the square, `e` above it
// and running to the left, `c` centred above it, `r` to its right. Each chain's best known main, its main with the most calories and its other item with
// the most calories; at Subway three salads tie for that last place, so none is named. A dish that leaves the menu loses its
// label and nothing else.
export const MENU_LABELS = {
  "Carl's Jr.|Famous Star with Cheese - Single": ['Famous Star', 't'], "Carl's Jr.|El Diablo - Triple": ['Triple El Diablo', 't'], "Carl's Jr.|Cookies & Cream Shake Made with OREO Cookie Pieces": ['Cookies & Cream Shake', 'r'],
  'Jack in the Box|Jumbo Jack': ['Jumbo Jack', 't'], 'Jack in the Box|Bacon Double Smashed Jack': ['Bacon Double Smashed Jack', 'c'], 'Jack in the Box|Large Oreo Shake - 24 oz': ['Large Oreo Shake', 'r'],
  'Burger King|Whopper': ['Whopper', 'e'], 'Burger King|Triple Whopper with Bacon & Cheese': ['Triple Whopper with Bacon & Cheese', 't'], 'Burger King|Large Hash Browns': ['Large Hash Browns', 'r'],
  "McDonald's|Big Mac": ['Big Mac', 't'], "McDonald's|Big Breakfast with Hotcakes": ['Big Breakfast with Hotcakes', 't'], "McDonald's|Strawberry Shake (Large)": ['Large Strawberry Shake', 'r'],
  'Subway|6" Tuna': ['6-inch Tuna', 't'], 'Subway|Footlong Meatball Pepperoni': ['Footlong Meatball Pepperoni', 't'],
  "Arby's|Classic Roast Beef": ['Classic Roast Beef', 't'], "Arby's|Spicy Angus Cheesesteak Half Pound": ['Angus Cheesesteak', 't'], "Arby's|Jamocha Shake – Large": ['Large Jamocha Shake', 'r'],
  "Wendy's|Baconator": ['Baconator', 'e'], "Wendy's|Big Bacon Classic Triple": ['Big Bacon Classic Triple', 'c'], "Wendy's|Large Cookie Dough Frosty Fusion, Vanilla": ['Cookie Dough Frosty Fusion', 'r'],
  'Taco Bell|Crunchy Taco': ['Crunchy Taco', 't'], 'Taco Bell|Breakfast Crunchwrap - Sausage Patty': ['Breakfast Crunchwrap', 't'], 'Taco Bell|Strawberry Matcha Chiller (20 oz)': ['Strawberry Matcha Chiller', 'r'],
  'KFC|Original Recipe Chicken Drumstick': ['Original Recipe Drumstick', 't'], 'KFC|Chicken Pot Pie': ['Chicken Pot Pie', 't'], 'KFC|Hot Ranch Loaded Wedges': ['Hot Ranch Loaded Wedges', 'r'],
  'Chick-fil-A|Chick-fil-A Chicken Sandwich': ['Chicken Sandwich', 't'], 'Chick-fil-A|Hash Brown Scramble Burrito w/ Spicy Chicken': ['Hash Brown Scramble Burrito', 't'], 'Chick-fil-A|Spicy Southwest Salad w/ Chick-fil-A Chick-n-Strips': ['Southwest Salad with Chick-n-Strips', 'r'],
};

// The chains' logos, by chain: the file in public/logos/fast-food and its size in pixels.
export const MENU_LOGOS = {
  Subway: ['subway', 480, 96],
  "Carl's Jr.": ['carls_jr', 268, 85],
  'Jack in the Box': ['jack_in_the_box', 188, 190],
  "Arby's": ['arbys', 210, 180],
  'Burger King': ['burger_king', 330, 360],
  "McDonald's": ['mcdonalds', 412, 360],
  "Wendy's": ['wendys', 446, 380],
  'Taco Bell': ['taco_bell', 341, 378],
  'Chick-fil-A': ['chick_fil_a', 270, 127],
  KFC: ['kfc', 204, 190],
};
// A logo as it is drawn: every logo covers the same `area` unless it would outgrow the box, so a wide wordmark and a round
// badge carry the same weight.
export function logoSize(chain, { w, h, area }) {
  const [file, width, height] = MENU_LOGOS[chain], k = Math.min(Math.sqrt(area / (width * height)), w / width, h / height);
  return { href: `/food-prices/logos/fast-food/${file}.webp`, width: width * k, height: height * k };
}

export const shortName = (i) => MENU_LABELS[`${i.chain}|${i.name}`]?.[0] ?? i.name;

// Every item on each menu: one row per chain, one square per item, in columns `step` calories wide. Mains stack up from the
// row's line and everything else hangs below it, so both kinds start from a level line and can be compared between chains.
// Named items sit at the outer end of their column, next to their label. `head` is the room above each row, `gutter` the
// space on each side of the line, where the marker for the median main fits without covering an item.
export function splitRows(menus, { step, max, width, head, gutter = 5, named = () => false, gap = 0.12 }) {
  const cell = width / (max / step), size = cell * (1 - gap);
  let y = 0;
  const rows = menus.map((row) => {
    const heights = new Map();
    const placed = [...row.items].sort((a, b) => named(a, row) - named(b, row) || a.kcal - b.kcal).map((item) => {
      const side = item.kind === 'main' ? 'up' : 'down', column = Math.floor(item.kcal / step), id = `${side}${column}`, level = heights.get(id) ?? 0;
      heights.set(id, level + 1);
      return { item, side, column, level };
    });
    const tallest = (side) => Math.max(0, ...placed.filter((s) => s.side === side).map((s) => s.level + 1)) * cell;
    const top = y, base = y + head + tallest('up') + gutter;
    y = base + gutter + tallest('down');
    const squares = placed.map(({ item, side, column, level }) => ({
      item, side, x: column * cell + (cell - size) / 2, y: side === 'up' ? base - gutter - level * cell - size : base + gutter + level * cell,
    }));
    return { row, top, base, squares };
  });
  return { rows, x: (v) => (v / step) * cell, size, cell, height: y };
}

// The square a pointer means: the closest one within `reach` of it, because the squares are too small to land on exactly.
export function nearestSquare(rows, x, y, { size, reach }) {
  let best = null, least = reach;
  for (const [r, { squares }] of rows.entries()) for (const [i, s] of squares.entries()) {
    const d = Math.hypot(Math.max(s.x - x, 0, x - s.x - size), Math.max(s.y - y, 0, y - s.y - size));
    if (d < least || (d === 0 && best === null)) { best = { r, i }; least = d; }
  }
  return best;
}
// Where a key moves to: left and right step through a chain's items in order of calories, up and down go to the item with
// the closest calories at the chain above or below, Home and End to a chain's smallest and largest item.
export function stepSquare(rows, at, key) {
  const order = (r) => rows[r].squares.map((s, i) => ({ i, kcal: s.item.kcal })).sort((a, b) => a.kcal - b.kcal || a.i - b.i);
  if (!at) return { r: 0, i: order(0)[0].i };
  const list = order(at.r), n = list.findIndex((o) => o.i === at.i);
  const move = { ArrowLeft: n - 1, ArrowRight: n + 1, Home: 0, End: list.length - 1 }[key];
  if (move !== undefined) return { r: at.r, i: list[Math.min(list.length - 1, Math.max(0, move))].i };
  const r = at.r + (key === 'ArrowUp' ? -1 : 1);
  if (r < 0 || r >= rows.length) return at;
  const { kcal } = rows[at.r].squares[at.i].item;
  return { r, i: order(r).reduce((a, b) => (Math.abs(b.kcal - kcal) < Math.abs(a.kcal - kcal) ? b : a)).i };
}

// The dishes sold in both years, for one chain or all of them: the largest change first, whichever way it went.
export function dishChanges(m, chain = null) {
  const rows = m.pairs.filter((p) => !chain || p.chain === chain).sort((a, b) => Math.abs(b.change) - Math.abs(a.change) || b.change - a.change || a.item.localeCompare(b.item));
  return { rows, up: count(rows, (p) => p.change > 0), down: count(rows, (p) => p.change < 0), same: count(rows, (p) => p.change === 0) };
}

// A named item as it is drawn: a larger square, a label (its name, then its calories) and a line joining the two where the
// label sits higher up. A label above starts at the square's left edge, or ends at its right edge where it would run off the
// chart, and clears the taller stacks next to it. `squares` are the row's squares, in the same coordinates as x and y.
export function callout(text, side, { x, y, z, right, size, squares, kcal, grow = 1.5 }) {
  const left = x - grow, top = y - grow, big = z + 2 * grow, square = { x: left, y: top, width: big, height: big };
  if (side === 'r') return { square, spot: { x: left + big + 5, y: y + z / 2 + size * 0.34, textAnchor: 'start' }, line: null };
  const w = (text.length * 0.52 + String(kcal).length * 0.62 + 0.6) * size;
  const centre = side === 'c', start = side === 't' && left + w <= right, end = Math.max(left + big, Math.min(w, right));
  const x0 = centre ? x + z / 2 - w / 2 : start ? left : end - w;
  const clear = Math.min(top, ...squares.filter((s) => s.x < x0 + w && s.x + z > x0).map((s) => s.y)), foot = clear - 5;
  return { square, spot: { x: centre ? x + z / 2 : start ? left : end, y: foot, textAnchor: centre ? 'middle' : start ? 'start' : 'end' }, line: top - foot > 13 ? { x: x + z / 2, y1: foot + 4, y2: top } : null };
}

const quote = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : v ?? '');
export function menuCsv(m) {
  const then = new Map(m.pairs.map((p) => [`${p.chain}|${p.item}`, p.then]));
  const lines = m.menus.flatMap((c) => c.items.map((i) => [c.name, i.name, i.kind, i.kcal, c.date, then.get(`${c.name}|${i.name}`), c.source]));
  return [['chain', 'item', 'kind', 'calories', 'as_of', 'calories_january_2017', 'source'], ...lines].map((r) => r.map(quote).join(',')).join('\n') + '\n';
}
