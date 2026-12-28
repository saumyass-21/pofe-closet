// Turns three hex codes into one of the 12 seasonal palettes.

const SLOTS = ["skin", "hair", "eyes"]; // order used when nothing is labelled

// reads "hair: #000000, skin ffffff, bbbbbb" in any order
export function parseColours(text) {
  const tokens = [...text.toLowerCase().matchAll(/\b(skin|hair|eyes?)\b|#([0-9a-f]{6}|[0-9a-f]{3})\b|\b([0-9a-f]{6})\b/g)].map((m) => {
    if (m[1]) return { label: m[1].startsWith("eye") ? "eyes" : m[1] };
    let hex = m[2] || m[3];
    if (hex.length === 3) hex = [...hex].map((c) => c + c).join("");
    return { hex: `#${hex}` };
  });

  const found = {};
  const loose = [];
  const labelAfter = Boolean(tokens[0]?.hex); // "#000000 hair" style
  let waiting = null;
  tokens.forEach((token, i) => {
    if (token.label) {
      if (!labelAfter) waiting = token.label;
      return;
    }
    const label = labelAfter ? tokens[i + 1]?.label : waiting;
    waiting = null;
    if (label) found[label] = token.hex;
    else loose.push(token.hex);
  });
  for (const slot of SLOTS) if (!found[slot] && loose.length) found[slot] = loose.shift();
  return found;
}

// hex to CIELAB: L = lightness, a = red/green, b = yellow/blue
function lab(hex) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  const A = 500 * (x - y);
  const B = 200 * (y - z);
  return { L: 116 * y - 16, a: A, b: B, chroma: Math.hypot(A, B) };
}

const clamp = (v) => Math.max(-1, Math.min(1, v));

// [name, warmth, depth, clarity, best colours]; each score runs from -1 to 1
const SEASONS = [
  ["Light Spring", 0.5, -0.8, 0.2, [["Peach", "#ffcba4"], ["Coral pink", "#ff8f7a"], ["Butter", "#fff1a8"], ["Mint", "#a8e6a1"], ["Aqua", "#7fd8d0"], ["Cream", "#f7e7c6"], ["Apricot", "#ffb37e"], ["Periwinkle", "#9fb4f0"]]],
  ["Warm Spring", 1, -0.2, 0.4, [["Coral", "#ff7f50"], ["Marigold", "#ffb52e"], ["Leaf green", "#8ccf3f"], ["Turquoise", "#1fb5a8"], ["Poppy", "#e8503a"], ["Warm sand", "#f4dcb0"], ["Peach", "#ff9e6d"], ["Golden yellow", "#ffd23f"]]],
  ["Clear Spring", 0.4, 0, 1, [["Watermelon", "#ff4f5e"], ["Sunshine", "#ffd300"], ["Emerald", "#00b86b"], ["Bright aqua", "#00a9e0"], ["Hot pink", "#ff5fa2"], ["Ivory", "#fff8e7"], ["Tangerine", "#ff8c1a"], ["Violet", "#7a4fd0"]]],
  ["Light Summer", -0.5, -0.8, -0.2, [["Baby pink", "#f4b6c8"], ["Powder blue", "#b9d3f0"], ["Lilac", "#cdb8e8"], ["Seafoam", "#b5e3d8"], ["Lemon ice", "#f6eeb4"], ["Pearl grey", "#c9ccd6"], ["Rose", "#e58fa6"], ["Cornflower", "#8fb0e0"]]],
  ["Cool Summer", -1, -0.1, -0.3, [["Raspberry", "#c25b85"], ["Cornflower", "#6f8fc9"], ["Plum", "#8e6f9e"], ["Sea teal", "#4f9d9a"], ["Cranberry", "#a8324e"], ["Blue grey", "#8b93a7"], ["Orchid", "#c48bc0"], ["Soft navy", "#46557f"]]],
  ["Soft Summer", -0.4, 0, -1, [["Dusty rose", "#c08091"], ["Mauve", "#a77d9a"], ["Periwinkle", "#929ccb"], ["Slate blue", "#718ba8"], ["Soft lavender", "#b5a3cb"], ["Cool teal", "#648f91"], ["Berry", "#984d70"], ["Powder pink", "#e3b8c8"]]],
  ["Soft Autumn", 0.4, 0, -1, [["Terracotta rose", "#c98e7b"], ["Sage", "#a3a380"], ["Camel", "#c9a66b"], ["Dusty teal", "#6f9491"], ["Brick rose", "#a65d57"], ["Oatmeal", "#d8c3a5"], ["Olive", "#8a8455"], ["Soft peach", "#dfa98a"]]],
  ["Warm Autumn", 1, 0.3, -0.3, [["Rust", "#b7410e"], ["Mustard", "#d99100"], ["Olive", "#6b7b2a"], ["Deep teal", "#1f6f6b"], ["Cinnamon", "#8b4a2b"], ["Wheat", "#e8d3a2"], ["Pumpkin", "#d2691e"], ["Tomato", "#a93a22"]]],
  ["Deep Autumn", 0.5, 0.9, 0, [["Oxblood", "#7b1e1e"], ["Sienna", "#a0522d"], ["Moss", "#4a5d23"], ["Petrol", "#004f54"], ["Old gold", "#b8860b"], ["Espresso", "#3b2418"], ["Burnt orange", "#a8480f"], ["Aubergine", "#4a2040"]]],
  ["Deep Winter", -0.4, 0.9, 0.3, [["Black cherry", "#6e0f24"], ["Midnight", "#16234f"], ["Pine", "#004b3a"], ["Royal plum", "#4b1d5c"], ["Crimson", "#c4003c"], ["Black", "#111111"], ["Deep teal", "#005f6b"], ["Icy pink", "#f3d1e0"]]],
  ["Cool Winter", -1, 0.4, 0.4, [["Raspberry", "#c2185b"], ["Royal blue", "#1f3fbf"], ["Emerald", "#00857a"], ["Purple", "#6a2c91"], ["Snow", "#f4f8ff"], ["Ink", "#1c1c28"], ["Fuchsia", "#c4208f"], ["Icy blue", "#cfe4ff"]]],
  ["Clear Winter", -0.4, 0.3, 1, [["True red", "#e4002b"], ["Cobalt", "#0047ff"], ["Hot pink", "#ff1493"], ["Jade", "#00a86b"], ["White", "#ffffff"], ["Black", "#000000"], ["Violet", "#7b00d4"], ["Lemon", "#fff44f"]]],
];

export function findSeason({ skin, hair, eyes }) {
  const s = lab(skin);
  const h = lab(hair);
  const e = lab(eyes);
  // yellow-leaning skin reads warm, pink-leaning reads cool
  const hue = (Math.atan2(s.b, s.a) * 180) / Math.PI;
  const hairWarmth = h.chroma < 5 ? -0.5 : clamp((h.b - 10) / 15);
  const warmth = clamp(0.75 * clamp((hue - 58) / 12) + 0.25 * hairWarmth);
  const depth = clamp((55 - (0.4 * s.L + 0.4 * h.L + 0.2 * e.L)) / 25);
  const contrast = s.L - (h.L + e.L) / 2;
  const clarity = clamp(0.6 * ((contrast - 35) / 20) + 0.4 * ((e.chroma - 22) / 18));

  const gap = ([, w, d, c]) => 1.3 * (warmth - w) ** 2 + (depth - d) ** 2 + 0.7 * (clarity - c) ** 2;
  const [first, second] = [...SEASONS].sort((x, y) => gap(x) - gap(y));
  return {
    name: first[0],
    runnerUp: second[0],
    colours: first[4],
    traits: [
      warmth > 0.2 ? "warm" : warmth < -0.2 ? "cool" : "neutral",
      depth > 0.3 ? "deep" : depth < -0.3 ? "light" : "medium depth",
      clarity > 0.3 ? "clear" : clarity < -0.3 ? "soft" : "balanced",
    ],
  };
}