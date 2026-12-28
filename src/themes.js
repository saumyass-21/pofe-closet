import { FLORAL } from "./grungeFloral.js";
import { MASKS } from "./patternMasks.js";

// All the looks live here. To add your own, copy a line in PALETTES or THEMES.

// bg = page colour, p1 and p2 = pattern colours, surface = boxes, ink = text and outlines,
// bar = top bar and footer, accent = buttons and big headings, cards = the three cat boxes
const palette = (name, bg, p1, p2, surface, ink, bar, barText, accent, accent2, onAccent, cards) =>
  ({ name, bg, p1, p2, surface, ink, bar, barText, accent, accent2, onAccent, cards });

// ---------- Mix your own: two colours + a pattern ----------
// Ready-made pairs: [name, first colour (background), second colour (pattern)]. To add one, copy a line.
export const COMBOS = [
  ["Soft marigold & deep blush", "#f4c35b", "#b94c68"],
  ["Muted lavender & deep plum", "#b7a3c9", "#4e1f45"],
  ["Butternut & deep cherry", "#e3a457", "#6e0f24"],
  ["Buttermilk & midnight blue", "#fff1b8", "#16234f"],
  ["Pastel pink & espresso", "#f8c8d8", "#3b2418"],
  ["Black cherry & cream vanilla", "#3e0a18", "#f6ead0"],
  ["Cherry & matcha", "#b11235", "#b5c68c"],
  ["Strawberry & matcha", "#f06a7c", "#c9d9a0"],
  ["Rose silk & blue velvet", "#e9b7b9", "#1f2f6b"],
  ["Pistachio & chocolate brown", "#bfd3a0", "#4a2c1d"],
  ["Espresso & avocado", "#3b2418", "#97a653"],
  ["Vanilla & rose taupe", "#f3e5ab", "#905d5d"],
  ["Carnation pink & blonde yellow", "#ff9bb5", "#faf0be"],
  ["Champagne & chocolate", "#f2dfc1", "#4a2818"],
  ["Aubergine & sky", "#472343", "#a9d4f5"],
  ["Marshmallow & pistachio", "#fbf1ee", "#bfd3a0"],
  ["Mint & choco", "#bde8cf", "#4b2e22"],
  ["Old lace & wisteria blue", "#fbf3e3", "#8fa4d8"],
  ["English violet & orchid pink", "#563c5c", "#f2bdcd"],
  ["Gum & blue cream", "#f78fb3", "#d6e6f7"],
  ["Vanilla & lilac", "#f3e5ab", "#c8a8db"],
  ["Chestnut brown & alice blue", "#6b3526", "#eaf4ff"],
  ["Raspberry & lemon", "#c2185b", "#fff06a"],
];

// the big palette: every colour from the pairs, plus the basics
export const SWATCHES = [...new Set([
  "#ffffff", "#bdbdbd", "#6b6b6b", "#111111",
  "#e01b3c", "#ff6f3c", "#ffb000", "#ffe14d",
  "#2f9e5b", "#17a2a2", "#2d6cdf", "#7b4fd6",
  "#ff2f92", "#ff85c0", "#ffc0cb", "#8b5a3c",
  ...COMBOS.flatMap(([, a, b]) => [a, b]),
])];

// works out readable text, box and button colours from any two colours
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, amount) =>
  "#" + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * amount).toString(16).padStart(2, "0")).join("");
const light = (hex) => {
  const [r, g, b] = rgb(hex).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
// darkens a colour until text in it can be read on the other one
const readable = (colour, on, needed = 4.6) => {
  let result = colour;
  for (let i = 1; contrast(result, on) < needed && i <= 20; i++) result = mix(colour, "#000000", i / 20);
  return result;
};

export function mixColours(a, b) {
  const [dark, pale] = light(a) < light(b) ? [a, b] : [b, a];
  const surface = mix(pale, "#ffffff", 0.72);
  const accent = readable(dark, surface);
  const bar = readable(dark, "#ffffff", 7);
  return {
    name: "My mix", bg: a, p1: b, p2: mix(a, b, 0.5), surface,
    ink: readable(mix(dark, "#000000", 0.35), surface, 9),
    bar, barText: mix(pale, "#ffffff", 0.6),
    accent, accent2: mix(a, b, 0.5), onAccent: "#ffffff",
    cards: [mix(a, "#ffffff", 0.6), mix(b, "#ffffff", 0.6), mix(mix(a, b, 0.5), "#ffffff", 0.7)],
  };
}

// ready-made looks. Gyaru is your original design, so it needs no settings here.
export const THEMES = {
  gyaru: { name: "Gyaru" },
  grunge: {
    name: "Grunge", pattern: "florals",
    // Soulful Rebels: blood red, bone white, electric indigo, dust olive, burnt caramel, grit black
    colours: palette("Grunge", "#0F0F0F", "#F5F0E6", "#8B0000", "#F5F0E6", "#0F0F0F", "#0F0F0F", "#F5F0E6", "#8B0000", "#5D3FD3", "#F5F0E6", ["#F5F0E6", "#797D62", "#4A1C1A"]),
    logoFont: "'Metal Mania', 'Permanent Marker', cursive", headFont: "'Oswald', sans-serif",
  },
  webcore: {
    name: "Webcore", pattern: "grid",
    colours: palette("Webcore", "#83E7FF", "#006EE9", "#ffffff", "#D0FFA4", "#000181", "#000181", "#D0FFA4", "#006EE9", "#E8A0FF", "#ffffff", ["#D0FFA4", "#E8A0FF", "#83E7FF"]),
    logoFont: "'VT323', monospace", headFont: "'VT323', monospace",
  },
  gothic: {
    name: "Gothic", pattern: "lace",
    // eyeshadow palette: velours noir, secret affair, amour feroce, nuit blanche, minuit
    colours: palette("Gothic", "#0a080b", "#5e1c22", "#4a525a", "#0f0b10", "#cfcac4", "#0b0d16", "#cfcac4", "#9e3440", "#b9b6b4", "#f0ebe4", ["#35121a", "#121829", "#252429"]),
    logoFont: "'UnifrakturMaguntia', serif", headFont: "'UnifrakturMaguntia', serif",
  },
  coquette: {
    name: "Coquette", pattern: "gingham",
    // your five pinks: ffe4e1, ffc0cb, ffedeb, e5bcbc, 9d7e80
    colours: palette("Coquette", "#ffedeb", "#ffc0cb", "#e5bcbc", "#fffaf8", "#6f5254", "#ffe4e1", "#6f5254", "#9d7e80", "#8b6b6e", "#fffaf8", ["#ffe4e1", "#ffc0cb", "#e5bcbc"]),
    logoFont: "'Pinyon Script', cursive", headFont: "'Cormorant Garamond', serif",
  },
  y2k: {
    name: "Y2K", pattern: "stars",
    colours: palette("Y2K", "#ffe3f1", "#ee2f7f", "#a6215f", "#ffffff", "#111111", "#a6215f", "#ffffff", "#ee2f7f", "#e0389c", "#ffffff", ["#ffffff", "#ffd1e8", "#ff9ccc"]),
    logoFont: "'Shrikhand', cursive", headFont: "'Anton', sans-serif",
  },
};

export const PATTERNS = {
  jacquard: "Jacquard", lace: "Lace", leopard: "Leopard print", zebra: "Zebra print",
  checker: "Checker", tartan: "Tartan", stripes: "Stripes",
  cake: "Layered cake", gingham: "Gingham", piano: "Piano dots", stardots: "Star dots",
  toile: "Toile de Jouy", harlequin: "Harlequin", dots: "Polka dot",
};

export const svg = (w, h, body) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${body}</svg>`
  )}")`;

// draws a pattern in the colours of whichever palette is picked
export function drawPattern(kind, { bg, p1, p2 }, lacy = false) {
  const base = `<rect width="100%" height="100%" fill="${bg}"/>`;
  const circle = (x, y, r, extra) => `<circle cx="${x}" cy="${y}" r="${r}" ${extra}/>`;

  // paints the second colour through the shapes of a traced picture
  const stamp = (name, colour, id) => {
    const [w, h, data] = MASKS[name];
    return `<mask id="${id}"><image href="data:image/webp;base64,${data}" width="${w}" height="${h}"/></mask><rect width="${w}" height="${h}" fill="${colour}" mask="url(#${id})"/>`;
  };
  const traced = (name, extra = "") => svg(MASKS[name][0], MASKS[name][1], base + stamp(name, p1, "a") + extra);

  if (kind === "jacquard") return traced("jacquard");
  if (kind === "zebra") return traced("zebra");
  if (kind === "lace" && lacy) return traced("lace");
  if (kind === "leopard" && lacy) return svg(400, 200, base + stamp("centres", p2, "b") + stamp("spots", p1, "a"));
  if (kind === "checker")
    return svg(80, 80, `${base}<path d="M0 0H40V40H0ZM40 40H80V80H40Z" fill="${p1}"/>`);
  if (kind === "stripes")
    return svg(48, 48, `${base}<rect width="24" height="48" fill="${p1}"/>`);
  if (kind === "tartan") {
    const band = (x, w, colour, o) =>
      `<rect x="${x}" width="${w}" height="120" fill="${colour}" opacity="${o}"/><rect y="${x}" height="${w}" width="120" fill="${colour}" opacity="${o}"/>`;
    return svg(120, 120, base + band(10, 34, p1, 0.55) + band(62, 14, p1, 0.55) + band(92, 4, p2, 0.9) + band(25, 3, p2, 0.9));
  }
  if (kind === "gingham")
    return svg(48, 48, `${base}<rect width="24" height="48" fill="${p1}" opacity="0.5"/><rect width="48" height="24" fill="${p1}" opacity="0.5"/>`);
  if (kind === "piano") {
    // polka-dotted white keys with black keys on top
    const keys = [0, 1, 2, 3, 4, 5, 6].map((i) =>
      `<path d="M${i * 40} 0V220" stroke="${p1}" stroke-width="2" opacity="0.6"/>` +
      [22, 66, 110, 154, 198].map((y) => circle(i * 40 + 20, y, 7, `fill="${p1}"`)).join("")).join("");
    const blacks = [0, 1, 3, 4, 5].map((i) => `<rect x="${i * 40 + 29}" width="22" height="128" rx="3" fill="${p1}"/>`).join("");
    return svg(280, 220, `${base}${keys}${blacks}<rect y="214" width="280" height="6" fill="${p1}"/>`);
  }
  if (kind === "leopard") {
    const spots = [[30, 28, 20], [98, 18, 130], [158, 46, 250], [58, 82, 300], [120, 90, 60], [22, 134, 190], [90, 148, 10], [150, 130, 100]]
      .map(([x, y, turn]) =>
        `<g transform="translate(${x} ${y}) rotate(${turn})"><ellipse rx="10" ry="8" fill="${p1}"/><path d="M-12-3Q-10-11-1-12M7-10Q14-4 11 5M4 11Q-6 13-11 6" fill="none" stroke="${p2}" stroke-width="6" stroke-linecap="round"/></g>`);
    return svg(180, 170, base + spots.join(""));
  }
  if (kind === "lace") {
    const doily = (x, y) =>
      [0, 45, 90, 135, 180, 225, 270, 315].map((a) => circle(x, y - 22, 7, `transform="rotate(${a} ${x} ${y})"`)).join("") +
      circle(x, y, 15, "") + circle(x, y, 8, 'stroke-dasharray="2 3"') + circle(x, y, 33, 'stroke-dasharray="1 5"');
    const spots = [[0, 0], [80, 0], [0, 80], [80, 80], [40, 40]].map(([x, y]) => doily(x, y)).join("");
    return svg(80, 80, `${base}<g fill="none" stroke="${p1}" stroke-width="1.8">${spots}</g>`);
  }
  if (kind === "dots")
    return svg(60, 60, base + [[15, 15], [45, 45]].map(([x, y]) => circle(x, y, 9, `fill="${p1}"`)).join(""));
  if (kind === "stars") {
    const star = (x, y, s, colour) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-12Q2-2 12 0Q2 2 0 12Q-2 2-12 0Q-2-2 0-12Z" fill="${colour}"/>`;
    return svg(100, 100, base + star(22, 24, 1.3, p1) + star(72, 62, 1.6, p2) + star(68, 16, 0.6, p2) + star(26, 78, 0.8, p1));
  }
  if (kind === "grid")
    return svg(32, 32, `${base}<path d="M0 0H32M0 0V32" stroke="${p1}" stroke-width="2"/>`);
  if (kind === "florals") return FLORAL;
  if (kind === "toile") return traced("toile");
  if (kind === "harlequin")
    return svg(56, 88, `${base}<path d="M28 0L56 44L28 88L0 44Z" fill="${p1}"/>`);
  if (kind === "stardots") {
    const star = (x, y) => `<path transform="translate(${x} ${y})" d="M0-7L1.8-2.2L6.7-2.2L2.8 1L4.1 5.7L0 2.9L-4.1 5.7L-2.8 1L-6.7-2.2L-1.8-2.2Z" fill="${p1}"/>`;
    return svg(44, 44, base + star(11, 11) + star(33, 33));
  }
  if (kind === "cake") {
    // strawberry layer cake: mousse, sponge, cream and sliced berries
    const layer = (y, h, colour, o) => `<rect y="${y}" width="240" height="${h}" fill="${colour}" opacity="${o}"/>`;
    const crumbs = (y, h) => Array.from({ length: 26 }, (_, i) => circle((i * 67) % 232 + 4, y + 4 + ((i * 29) % (h - 8)), 1.2 + (i % 3), `fill="${p1}" opacity="0.45"`)).join("");
    const berry = (x, y) =>
      `<g transform="translate(${x} ${y})"><path d="M0-30C16-30 34 8 30 22Q28 30 0 30Q-28 30-30 22C-34 8-16-30 0-30Z" fill="${p1}"/>` +
      `<path d="M0-18C10-14 22 10 18 24H-18C-22 10-10-14 0-18Z" fill="#ffffff" opacity="0.45"/><path d="M0-8Q10 14 5 26H-5Q-10 14 0-8Z" fill="#ffffff" opacity="0.8"/></g>`;
    return svg(240, 260, base +
      layer(0, 44, p1, 0.45) + crumbs(0, 44) + layer(44, 34, p1, 0.2) + crumbs(44, 34) +
      layer(78, 68, "#ffffff", 0.75) + [40, 120, 200].map((x) => berry(x, 112)).join("") +
      layer(146, 34, p1, 0.2) + crumbs(146, 34) +
      layer(180, 68, "#ffffff", 0.75) + [0, 80, 160, 240].map((x) => berry(x, 215)).join("") +
      layer(248, 12, p1, 0.6));
  }

  return svg(8, 8, base); // unknown name: plain colour
}