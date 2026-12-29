// Decides which pieces look good together, from their colours, patterns and style.

// names the colour of one pixel
export function family(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 510, d = max - min;
  const h = !d ? 0 : 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
  if (l < 0.17) return "black";
  // pink before white: pale pinks must not pass as white
  if (l > 0.5 && r - g >= 12 && b >= g - 8 && (h >= 300 || h <= 15)) return "pink";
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

const NEUTRAL = ["white", "black", "grey", "beige", "brown", "denim"];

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
  return { colours, busy: edges / (neighbours || 1) > 0.18 };
}

const FRIENDS = ["casual-edgy", "casual-girly", "casual-sporty", "dressy-girly", "casual-dressy", "edgy-girly"];
// different colours that may be worn together; red and pink are deliberately absent
const HARMONY = ["pink-purple", "blue-purple", "blue-green", "orange-yellow", "green-yellow"];

// above 0 goes together, below 0 clashes
export function pair(a, b) {
  const clash = a.colours.some((x) => b.colours.some((y) => x !== y && !HARMONY.includes([x, y].sort().join("-"))));
  let score = clash ? -2 : 1;
  if (a.colours.some((x) => b.colours.includes(x))) score += 0.5;
  if (a.busy && b.busy) score -= 1.5; // two loud patterns
  if (a.style && b.style) {
    if (a.style === b.style) score += 0.6;
    else if (FRIENDS.includes([a.style, b.style].sort().join("-"))) score += 0.2;
    else score -= 1.2;
  }
  return score;
}

// shoes and accessories may not bring in a colour the clothes don't have
export function echoes(extra, clothes) {
  const worn = clothes.flatMap((look) => look.colours);
  if (!extra.colours.length) return true;
  return extra.colours.every((colour) => worn.includes(colour));
}

// the weakest pairing decides whether a look works
export function judge(looks) {
  const scores = looks.flatMap((a, i) => looks.slice(i + 1).map((b) => pair(a, b)));
  if (!scores.length) return { worst: 1, average: 1 };
  return { worst: Math.min(...scores), average: scores.reduce((x, y) => x + y, 0) / scores.length };
}

export const OCCASIONS = { Classes: ["casual", "sporty"], Lunch: ["casual", "girly"], Date: ["girly", "dressy"], Event: ["dressy"] };

// pieces: [{ id, category, look }]. Returns up to `count` outfits, never the same top + bottom or dress twice.
export function plan(all, occasion, count, season, banned = [], springJackets = false, random = Math.random) {
  const pieces = all.filter((p) => wearable(p, season, springJackets));
  const of = (name) => pieces.filter((p) => p.category === name);
  const wanted = OCCASIONS[occasion];
  const suits = (list) => list.filter((p) => wanted.includes(p.look.style)).length / list.length;
  const cores = [...of("Dresses").map((d) => [d]), ...of("Tops").flatMap((t) => of("Bottoms").map((b) => [t, b]))]
    .map((core) => ({ core, ...judge(core.map((p) => p.look)) }))
    .filter((c) => c.worst > 0 && !banned.includes(coreKey(c.core)))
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
    for (const [name, minimum] of [["Jackets", season === "Winter" ? 0 : 0.5], ["Shoes", 0], ["Accessories", 0]]) {
      const found = extra(name, look, minimum);
      if (found) look.push(found);
    }
    look.forEach((p) => used.set(p.id, wear(p) + 1));
    outfits.push(look.map((p) => p.id));
  }
  return outfits;
}

export const SEASONS = ["Winter", "Spring", "Summer", "Monsoon", "Autumn"];
export const seasonsOf = (item) => item.seasons || [];
// winter may also use spring pieces; unsorted clothes suit any season, unsorted jackets are winter wear
export const wearable = (item, season, springJackets) => {
  const mine = seasonsOf(item);
  if (item.category !== "Jackets") return !mine.length || mine.includes(season) || (season === "Winter" && mine.includes("Spring"));
  const jacket = mine.length ? mine : ["Winter"];
  if (season === "Winter") return jacket.includes("Winter") || jacket.includes("Spring");
  if (season === "Spring") return jacket.includes("Spring");
  return Boolean(springJackets) && jacket.includes("Spring");
};
// identifies a top + bottom pairing (or a dress)
export const coreKey = (pieces) => pieces.filter((p) => ["Tops", "Bottoms", "Dresses"].includes(p.category)).map((p) => p.id).sort().join("+");