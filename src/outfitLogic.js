// Decides which pieces look good together, from their colours, patterns and style.

// names the colour of one pixel
export function family(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 510, d = max - min;
  const h = !d ? 0 : 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
  if (l < 0.17) return "black";
  // pink before white: pale pinks must not pass as white
  if (l > 0.5 && r - g >= 12 && b >= g - 8 && (h >= 300 || h <= 15)) return "pink";
  // warm off-white is not true white: it has its own partners
  if (l > 0.82 && d < 45 && r - b >= 8 && g - b >= 3 && h >= 20 && h <= 65) return "cream";
  if (l > 0.55 && l <= 0.82 && r - b >= 18 && h >= 20 && h <= 50 && d < 100) return "beige";
  if (d < 30) return l > 0.72 ? "white" : "grey";
  if (h >= 190 && h <= 240 && d < 110) return "denim";
  if (h >= 15 && h <= 50 && (d < 100 || l < 0.4)) return l > 0.6 ? "beige" : "brown";
  if (h >= 345 || h < 15) return "red";
  if (h < 45) return "orange";
  if (h < 70) return "yellow";
  if (h < 170) return "green";
  if (h < 250) return "blue";
  return h < 310 ? "purple" : l > 0.45 ? "pink" : "red";
}

const NEUTRAL = ["white", "black"];

export function describe(pixels) {
  const counts = {};
  let total = 0, edges = 0, neighbours = 0;
  const width = Math.sqrt(pixels.length / 4);
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const key = family(pixels[i], pixels[i + 1], pixels[i + 2]);
    counts[key] = (counts[key] || 0) + 1;
    total++;
    // sharp jumps between neighbouring pixels mean a print, check or stripe
    if ((i / 4 + 1) % width && pixels[i + 7] >= 128) {
      neighbours++;
      if (Math.abs(pixels[i] - pixels[i + 4]) + Math.abs(pixels[i + 1] - pixels[i + 5]) + Math.abs(pixels[i + 2] - pixels[i + 6]) > 60) edges++;
    }
  }
  // the real colours of a piece (anything covering a fifth of it)
  const colours = Object.keys(counts).filter((key) => !NEUTRAL.includes(key) && counts[key] > total * 0.2);
  // red-and-white checks blur into pink when shrunk, so such a piece counts as red
  if (colours.includes("red") && colours.includes("pink")) colours.splice(colours.indexOf("pink"), 1);
  const main = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || "white";
  return { main, colours, busy: edges / (neighbours || 1) > 0.18 };
}

const FRIENDS = ["casual-edgy", "casual-girly", "casual-sporty", "dressy-girly", "casual-dressy", "edgy-girly"];
// combinations that complement each other (only white and black go with everything)
const GOOD = {
  cream: ["brown", "beige", "denim", "green", "red", "blue"],
  pink: ["brown", "grey", "denim", "beige", "purple"],
  red: ["denim", "beige", "grey"],
  brown: ["beige", "pink", "denim", "green", "blue", "orange", "yellow"],
  beige: ["brown", "denim", "green", "red", "blue", "pink", "orange"],
  denim: ["pink", "red", "beige", "brown", "grey", "yellow", "green", "orange", "purple"],
  grey: ["pink", "red", "denim", "purple", "blue"],
  green: ["beige", "brown", "denim", "yellow", "blue"],
  blue: ["beige", "brown", "grey", "green", "purple"],
  yellow: ["denim", "brown", "green", "orange"],
  orange: ["denim", "brown", "beige", "yellow"],
  purple: ["pink", "grey", "denim", "blue"],
};

const key = (x, y) => [x, y].sort().join("-");
// only these really fight; every other mix is allowed, and the ones in GOOD are preferred
const BAD = ["pink-red", "cream-pink", "orange-red", "purple-red", "green-red", "orange-pink", "pink-yellow", "green-pink", "orange-purple"];
// every outfit the person loves is remembered separately, with its colour pairs
const lovedLooks = () => {
  try {
    const saved = JSON.parse(localStorage.getItem("pofe-loved")) || [];
    return saved.map((entry) => (typeof entry === "string" ? { id: entry, pairs: [entry] } : entry)); // older saves held bare pairs
  } catch { return []; }
};
export const lovedPairs = () => lovedLooks().flatMap((look) => look.pairs);
export const isLoved = (id) => lovedLooks().some((look) => look.id === id);
export function toggleLove(id, looks) {
  const colours = [...new Set(looks.flatMap((look) => look.colours))];
  const pairs = colours.flatMap((x, i) => colours.slice(i + 1).map((y) => key(x, y)));
  const saved = lovedLooks();
  const next = isLoved(id) ? saved.filter((look) => look.id !== id) : [...saved, { id, pairs }];
  try { localStorage.setItem("pofe-loved", JSON.stringify(next)); } catch { /* storage blocked */ }
  return next;
}

// above 0 goes together, below 0 clashes
export function pair(a, b) {
  const loved = lovedPairs();
  const mixes = a.colours.flatMap((x) => b.colours.filter((y) => y !== x).map((y) => [x, y]));
  const clash = mixes.some(([x, y]) => !loved.includes(key(x, y)) && BAD.includes(key(x, y)));
  let score = clash ? -2 : 1;
  if (a.colours.some((x) => b.colours.includes(x))) score += 0.5;
  if (!clash && mixes.some(([x, y]) => GOOD[x]?.includes(y) || GOOD[y]?.includes(x))) score += 0.3; // a complementing pair is preferred
  if (mixes.some(([x, y]) => loved.includes(key(x, y)))) score += 0.6;
  if (a.busy && b.busy) score -= 1.5; // two loud patterns
  if (a.style && b.style) {
    if (a.style === b.style) score += 0.6;
    else if (FRIENDS.includes([a.style, b.style].sort().join("-"))) score += 0.2;
    else score -= 0.4; // a style guess lowers the ranking but never rules a look out
  }
  return score;
}

// shoes and accessories may not bring in a colour the clothes don't have
export function echoes(extra, clothes) {
  const worn = clothes.flatMap((look) => look.colours);
  const colours = extra.colours.filter((c) => c !== "cream"); // off-white shoes and bags pass as white
  return colours.every((colour) => worn.includes(colour));
}

// the weakest pairing decides whether a look works
export function judge(looks) {
  const scores = looks.flatMap((a, i) => looks.slice(i + 1).map((b) => pair(a, b)));
  if (!scores.length) return { worst: 1, average: 1 };
  return { worst: Math.min(...scores), average: scores.reduce((x, y) => x + y, 0) / scores.length };
}

export const OCCASIONS = { Everyday: ["casual", "girly"], Classes: ["casual", "sporty"], Lunch: ["casual", "girly"], Date: ["girly", "dressy"] };

// occasions the person has named themselves, kept in this browser
export const customOccasions = () => {
  try { return JSON.parse(localStorage.getItem("pofe-occasions")) || []; } catch { return []; }
};
export const saveOccasions = (list) => {
  try { localStorage.setItem("pofe-occasions", JSON.stringify(list)); } catch { /* storage blocked */ }
};
export const occasionNames = () => [...Object.keys(OCCASIONS), ...customOccasions()];

// pieces: [{ id, category, look }]. Returns up to `count` outfits, never the same top + bottom or dress twice.
export function plan(all, occasion, count, season, banned = [], springJackets = false, allowed = null, random = Math.random) {
  const names = occasionNames();
  // an occasion with nothing added to it can use everything in the season
  const sorted = all.some((p) => p.occasions?.includes(occasion));
  const pieces = all.filter((p) => {
    const tagged = (p.occasions || []).filter((name) => names.includes(name)); // ignore deleted occasions
    return wearable(p, season, springJackets) && (!sorted || !tagged.length || tagged.includes(occasion));
  });
  // a jacket can cover what a top leaves bare, so arms are checked after jackets are chosen
  const fine = (look, ignore = []) => !allowed || exposed(look).every((area) => allowed.includes(area) || ignore.includes(area));
  const of = (name) => pieces.filter((p) => p.category === name);
  const wanted = OCCASIONS[occasion] || []; // a custom occasion has no preferred style
  const suits = (list) => list.filter((p) => wanted.includes(p.look.style)).length / list.length;
  const cores = [...of("Dresses").map((d) => [d]), ...of("Tops").flatMap((t) => of("Bottoms").map((b) => [t, b]))]
    .map((core) => ({ core, ...judge(core.map((p) => p.look)) }))
    .filter((c) => c.worst > 0 && !banned.includes(coreKey(c.core)) && fine(c.core, isDress(c.core) ? [] : ARMS))
    .map((c) => ({ core: c.core, score: c.average + suits(c.core) + c.core.filter((p) => p.fav).length * 0.3 + random() * 0.3 }));

  const used = new Map();
  const wear = (p) => used.get(p.id) || 0;
  const worth = (c) => c.average + suits([c.p]) + (c.p.fav ? 0.3 : 0) - wear(c.p) * 0.3;
  // the best extra that matches everything already chosen, favouring ones worn less
  const extra = (name, look, minimum = 0) =>
    of(name)
      .map((p) => ({ p, ...judge([...look, p].map((x) => x.look)) }))
      .filter((c) => c.worst > minimum)
      .filter((c) => name === "Jackets" || echoes(c.p.look, look.filter((x) => !["Shoes", "Accessories"].includes(x.category)).map((x) => x.look)))
      .sort((a, b) => worth(b) - worth(a))[0]?.p;

  const outfits = [];
  while (outfits.length < count && cores.length) {
    const value = (c) => c.score - 0.5 * c.core.reduce((n, p) => n + wear(p), 0);
    cores.sort((a, b) => value(b) - value(a));
    const look = [...cores.shift().core];
    const needsCover = !fine(look);
    // dresses are never layered; in spring and autumn only some looks get a jacket
    const jacket = !isDress(look) && (needsCover || !["Spring", "Autumn"].includes(season) || random() < 0.4);
    for (const [name, minimum] of [["Jackets", needsCover || season === "Winter" ? 0 : 0.5], ["Shoes", 0]]) {
      if (name === "Jackets" && !jacket) continue;
      const found = extra(name, look, minimum);
      if (found) look.push(found);
    }
    if (!fine(look)) continue; // would still show more than was chosen
    look.forEach((p) => used.set(p.id, wear(p) + 1));
    outfits.push(look.map((p) => p.id));
  }
  return outfits;
}

export const SEASONS = ["Winter", "Spring", "Summer", "Monsoon", "Autumn"];
export const seasonsOf = (item) => item.seasons || [];
// winter may also use spring jackets (nothing else from spring); unsorted clothes suit any season, unsorted jackets are winter wear
export const wearable = (item, season, springJackets) => {
  const mine = seasonsOf(item);
  if (item.category !== "Jackets") return !mine.length || mine.includes(season);
  const jacket = mine.length ? mine : ["Winter"];
  if (season === "Winter") return jacket.includes("Winter") || jacket.includes("Spring");
  if (season === "Spring" || season === "Autumn") return jacket.includes("Spring");
  return Boolean(springJackets) && jacket.includes("Spring");
};
// identifies a top + bottom pairing (or a dress)
export const coreKey = (pieces) => pieces.filter((p) => ["Tops", "Bottoms", "Dresses"].includes(p.category)).map((p) => p.id).sort().join("+");

export const REGIONS = [["chest", "Collarbone / upper chest"], ["shoulders", "Shoulders"], ["upperArms", "Upper arms"], ["forearms", "Forearms"], ["thighs", "Thighs"], ["knees", "Knees"], ["calves", "Calves"]];
const ARMS = ["shoulders", "upperArms", "forearms"];

// what each cut leaves bare
export const SLEEVES = { Sleeveless: ARMS, "Short sleeves": ["upperArms", "forearms"], "Long sleeves": [] };
export const LENGTHS = { "Mini / shorts": ["thighs", "knees", "calves"], "Knee length": ["knees", "calves"], Midi: ["calves"], "Full length": [] };

// guesses can be corrected per piece in the closet
export const fitOf = (item, guesses = {}) => ({ sleeves: "Short sleeves", low: false, crop: false, length: "Full length", ...guesses[item.id], ...item.fit });

export function exposed(pieces) {
  const top = pieces.find((p) => p.category === "Tops" || p.category === "Dresses");
  const bottom = pieces.find((p) => p.category === "Bottoms" || p.category === "Dresses");
  let areas = [];
  if (top) areas = [...SLEEVES[top.fit.sleeves], ...(top.fit.low ? ["chest"] : [])];
  if (bottom) areas.push(...LENGTHS[bottom.fit.length]);
  if (pieces.some((p) => p.category === "Jackets")) areas = areas.filter((area) => !ARMS.includes(area));
  return areas;
}

// plain words for what a single piece leaves uncovered
export function showsText(item, fit) {
  if (!["Tops", "Dresses", "Bottoms"].includes(item.category)) return "";
  const areas = exposed([{ ...item, fit }]);
  const names = REGIONS.filter(([id]) => areas.includes(id)).map(([, label]) => label.split(" /")[0].toLowerCase());
  return names.length ? `Shows ${names.join(", ")}` : "Covers fully";
}
const isDress = (look) => look.some((p) => p.category === "Dresses");

export const COLOURS = ["white", "cream", "beige", "brown", "black", "grey", "denim", "pink", "red", "orange", "yellow", "green", "blue", "purple"];
// a colour the person has chosen replaces the one read from the photo
export const withColour = (look, colour) => (colour ? { ...look, colours: ["white", "black"].includes(colour) ? [] : [colour] } : look);
