// Works out how each piece is cut, so coverage choices can be applied to it.
import { classify, trim } from "./closetTools.js";

const KEY = "pofe-fits-2";
export const savedCuts = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
};

// height compared with the waistband is clear for very short and very long pieces
export function lengthFromShape(pixels, width, height) {
  const row = Math.floor(height * 0.08);
  let left = width, right = -1;
  for (let x = 0; x < width; x++) {
    if (pixels[(row * width + x) * 4 + 3] > 127) { left = Math.min(left, x); right = x; }
  }
  const ratio = height / Math.max(1, right - left + 1);
  return ratio < 1.05 ? "Mini / shorts" : ratio > 2.3 ? "Full length" : null; // null: ask the model
}

// picks the answer whose description the image model finds closest
async function ask(image, choices) {
  const label = await classify(image, Object.keys(choices));
  return choices[label];
}

async function readCut(item) {
  const cut = {};
  if (["Tops", "Dresses"].includes(item.category)) {
    cut.sleeves = await ask(item.image, { "a sleeveless top or dress with thin straps": "Sleeveless", "a top or dress with short sleeves": "Short sleeves", "a top or dress with long sleeves": "Long sleeves" });
    cut.low = await ask(item.image, { "clothing with a low scoop, square or off-shoulder neckline": true, "clothing with a high round neckline or collar": false });
  }
  if (item.category === "Tops") {
    cut.crop = await ask(item.image, { "a cropped top that shows the belly": true, "a top that reaches the hips": false });
  }
  if (["Bottoms", "Dresses"].includes(item.category)) {
    const bitmap = await createImageBitmap(await trim(item.image));
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    context.drawImage(bitmap, 0, 0);
    const shape = item.category === "Bottoms" && lengthFromShape(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
    const noun = item.category === "Dresses" ? "dress" : "skirt or pair of trousers";
    cut.length = shape || await ask(item.image, { [`a very short mini ${noun} or shorts`]: "Mini / shorts", [`a knee length ${noun}`]: "Knee length", [`a midi ${noun} ending at mid calf`]: "Midi", [`a long ankle length ${noun}`]: "Full length" });
  }
  return cut;
}

// reads every piece that hasn't been read yet and remembers the result
export async function learnCuts(items, onProgress) {
  const cuts = savedCuts();
  const fresh = items.filter((item) => ["Tops", "Dresses", "Bottoms"].includes(item.category) && !cuts[item.id]);
  for (const [i, item] of fresh.entries()) {
    onProgress(`Reading how your clothes are cut… ${i + 1} of ${fresh.length}`);
    cuts[item.id] = await readCut(item);
    try { localStorage.setItem(KEY, JSON.stringify(cuts)); } catch { /* storage blocked */ }
  }
  return cuts;
}
