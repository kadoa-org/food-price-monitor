// Calories on fast food menus: every item at the largest US chains today, and the dishes sold both in January 2017 and now.
// menuItems.json is built by food-prices/menu-nutrition/build.py in the dataset pipeline, from the chains' own nutrition
// pages (Kadoa workflows) and MenuStat's 2017 collection. The page works everything it says out from that one file.
export const MENU_SLUG = 'fast-food-calories';
export const HALF_DAY = 1000; // calories: half of the 2,000 a day used on US menus and food labels

const median = (list) => { const s = [...list].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const sum = (list) => list.reduce((a, b) => a + b, 0);
const count = (list, test) => list.filter(test).length;

// The kinds of item, as the page names them. The chart colours mains only: they decide which chain is the heavier one.
export const KINDS = { main: 'Main', salad: 'Salad', side: 'Side', dessert: 'Dessert', drink: 'Drink' };
export const MAIN = '#0072B2', REST = '#b9bfc3';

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

// Items named on the charts, by chain and item: the text, and the side of the square it sits on (right, left, top, or `s` for
// above and starting at the square). A dish
// that leaves the menu loses its label and nothing else.
export const CHANGE_LABELS = {
  'Burger King|Whopper': ['Whopper', 't'], 'Burger King|Double Whopper': ['Double Whopper', 't'], 'Burger King|Bacon King': ['Bacon King', 't'], 'Burger King|Egg-Normous Burrito': ['Egg-Normous Burrito', 't'],
  "McDonald's|Big Mac": ['Big Mac', 't'],
  'KFC|KFC Famous Bowl': ['Famous Bowl', 't'], 'KFC|Extra Crispy Chicken Breast': ['Extra Crispy breast', 'r'],
  "Carl's Jr.|Big Country Breakfast Burrito": ['Big Country Burrito', 't'], "Carl's Jr.|Steak & Egg Burrito": ['Steak & Egg Burrito', 't'],
  'Chick-fil-A|Grilled Chicken Sandwich': ['Grilled Chicken Sandwich', 'r'],
  "Arby's|Ham & Swiss Melt": ['Ham & Swiss Melt', 'r'],
};
// Each chain's best known main and its largest one, and the largest items that are not mains.
export const MENU_LABELS = {
  "Carl's Jr.|Famous Star with Cheese - Single": ['Famous Star', 't'], "Carl's Jr.|El Diablo - Triple": ['Triple El Diablo', 't'],
  'Burger King|Whopper': ['Whopper', 't'], 'Burger King|Triple Whopper with Bacon & Cheese': ['Triple Whopper with Bacon & Cheese', 't'],
  "McDonald's|Big Mac": ['Big Mac', 't'], "McDonald's|Big Breakfast with Hotcakes": ['Big Breakfast with Hotcakes', 't'],
  'Subway|6" Tuna': ['6-inch Tuna', 't'], 'Subway|Footlong Meatball Pepperoni': ['Footlong Meatball Pepperoni', 't'],
  "Arby's|Classic Roast Beef": ['Classic Roast Beef', 't'], "Arby's|Spicy Angus Cheesesteak Half Pound": ['Angus Cheesesteak', 't'], "Arby's|Jamocha Shake – Large": ['Large Jamocha Shake', 'r'],
  "Wendy's|Baconator": ['Baconator', 't'], "Wendy's|Big Bacon Classic Triple": ['Big Bacon Classic Triple', 't'], "Wendy's|Large Cookie Dough Frosty Fusion, Vanilla": ['Large Cookie Dough Frosty Fusion', 'r'],
  'Taco Bell|Crunchy Taco': ['Crunchy Taco', 't'], 'Taco Bell|Breakfast Crunchwrap - Sausage Patty': ['Breakfast Crunchwrap', 't'], 'Taco Bell|Strawberry Matcha Chiller (20 oz)': ['Strawberry Matcha Chiller', 'r'],
  'KFC|Original Recipe Chicken Drumstick': ['Original Recipe Drumstick', 's'], 'KFC|KFC Famous Bowl': ['Famous Bowl', 't'],
  'Chick-fil-A|Chick-fil-A Chicken Sandwich': ['Chicken Sandwich', 't'], 'Chick-fil-A|Spicy Southwest Salad w/ Chick-fil-A Chick-n-Strips': ['Southwest Salad with Chick-n-Strips', 'r'],
};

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

// One row per chain, one square per dish, stacked up from the row's line in columns `step` calories wide. `value` reads
// the number a dish sits at. Dishes for which `named` is true go on top of their stack, so a label above it points at them. `head` is the room above each row's tallest stack, for its name and the labels of its dishes.
export function stackRows(rows, { value, step, min, max, width, head, named = () => false, gap = 0.12 }) {
  const cell = width / ((max - min) / step + 1);
  const x = (v) => ((v - min) / step) * cell; // left edge of the column that starts at v
  let y = 0;
  const placed = rows.map((row) => {
    const heights = new Map();
    const squares = [...row.items].sort((a, b) => named(a, row) - named(b, row) || value(a) - value(b)).map((item) => {
      const column = Math.floor(value(item) / step) * step, level = heights.get(column) ?? 0;
      heights.set(column, level + 1);
      return { item, x: x(column) + (cell * gap) / 2, level };
    });
    const top = y, base = top + head + Math.max(...heights.values()) * cell;
    y = base;
    return { row, top, base, squares: squares.map((s) => ({ ...s, y: base - (s.level + 1) * cell })) };
  });
  return { rows: placed, x, size: cell * (1 - gap), cell, height: y };
}

// Where a dish's label goes. A label above a square clears the taller stacks beside it, and near the right edge it ends at
// the edge instead of running past it. `squares` are the row's squares, in the same coordinates as x and y.
export function labelSpot(text, side, { x, y, z, right, size, squares }) {
  if (side === 'r') return { x: x + z + 5, y: y + z / 2 + 5, textAnchor: 'start' };
  if (side === 'l') return { x: x - 5, y: y + z / 2 + 5, textAnchor: 'end' };
  const w = text.length * size * 0.54, x0 = side === 's' ? x : Math.min(x + z / 2 - w / 2, right - w);
  const clear = Math.min(y, ...squares.filter((s) => s.x < x0 + w && s.x + z > x0).map((s) => s.y));
  if (side === 's') return { x, y: clear - 5, textAnchor: 'start' };
  return x + z / 2 + w / 2 > right ? { x: right, y: clear - 5, textAnchor: 'end' } : { x: x + z / 2, y: clear - 5, textAnchor: 'middle' };
}

const quote = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : v ?? '');
export function menuCsv(m) {
  const then = new Map(m.pairs.map((p) => [`${p.chain}|${p.item}`, p.then]));
  const lines = m.menus.flatMap((c) => c.items.map((i) => [c.name, i.name, i.kind, i.kcal, c.date, then.get(`${c.name}|${i.name}`), c.source]));
  return [['chain', 'item', 'kind', 'calories', 'as_of', 'calories_january_2017', 'source'], ...lines].map((r) => r.map(quote).join(',')).join('\n') + '\n';
}
