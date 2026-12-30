// Everything here runs in the visitor's browser: photos are never uploaded to a server.

export const CATEGORIES = ["Tops", "Jackets", "Bottoms", "Dresses", "Shoes", "Accessories"];

// ---- saved closet (IndexedDB, on this device only) ----
function run(mode, action) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("pofe-closet", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("items", { keyPath: "id" });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("items", mode);
      const request = action(tx.objectStore("items"));
      tx.oncomplete = () => { db.close(); resolve(request.result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}
export const loadItems = () => run("readonly", (store) => store.getAll());
export const saveItem = (item) => run("readwrite", (store) => store.put(item));
export const deleteItem = (id) => run("readwrite", (store) => store.delete(id));

// ---- photos ----
// shrinks big phone photos so ordinary devices can cope
async function toCanvas(file, max = 1024) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}
const toPng = (canvas) => new Promise((resolve) => canvas.toBlob(resolve, "image/png"));

// one piece of clothing in: full-size cutout out, plus the original for touch-ups
export async function cutOut(file) {
  const { removeBackground } = await import("@imgly/background-removal");
  const photo = await toCanvas(file);
  const original = await toPng(photo);
  const result = await toCanvas(await removeBackground(original, { model: "isnet" }));
  const context = result.getContext("2d");
  const data = context.getImageData(0, 0, result.width, result.height);
  // make half-faded fabric solid and drop faint haze
  for (let i = 3; i < data.data.length; i += 4) data.data[i] = Math.max(0, Math.min(255, (data.data[i] - 40) * 2));
  context.putImageData(data, 0, 0);
  return { image: await toPng(result), original };
}

// cuts away the empty space around a piece so it sits neatly on its hanger
export async function trim(blob) {
  const canvas = await toCanvas(blob);
  const { width, height } = canvas;
  const { data } = canvas.getContext("2d").getImageData(0, 0, width, height);
  let left = width, top = height, right = -1, bottom = -1;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 20) continue;
    const x = ((i - 3) / 4) % width, y = Math.floor((i - 3) / 4 / width);
    left = Math.min(left, x); right = Math.max(right, x);
    top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  if (right < 0) return blob;
  const out = document.createElement("canvas");
  out.width = right - left + 1;
  out.height = bottom - top + 1;
  out.getContext("2d").drawImage(canvas, -left, -top);
  return toPng(out);
}

// keeps the main blobs of a mask and drops stray flecks; returns how many pixels are left
export function removeSpecks(mask, width) {
  const seen = new Uint8Array(mask.length);
  const blobs = [];
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    const blob = [start];
    seen[start] = 1;
    for (let n = 0; n < blob.length; n++) {
      const i = blob[n];
      const x = i % width;
      for (const next of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (mask[next] && !seen[next]) { seen[next] = 1; blob.push(next); }
      }
    }
    blobs.push(blob);
  }
  const smallest = blobs.reduce((max, blob) => Math.max(max, blob.length), 0) * 0.15;
  let count = 0;
  for (const blob of blobs) {
    if (blob.length < smallest) for (const i of blob) mask[i] = 0;
    else count += blob.length;
  }
  return count;
}

// ---- outfit splitting ----
const PIECES = {
  "Upper-clothes": ["Tops", "Top"], Pants: ["Bottoms", "Trousers"], Skirt: ["Bottoms", "Skirt"],
  Dress: ["Dresses", "Dress"], "Left-shoe": ["Shoes", "Shoes"], "Right-shoe": ["Shoes", "Shoes"],
  Hat: ["Accessories", "Hat"], Sunglasses: ["Accessories", "Sunglasses"], Belt: ["Accessories", "Belt"],
  Bag: ["Accessories", "Bag"], Scarf: ["Accessories", "Scarf"],
};
let segmenter;
let namer;

// asks a small vision model which description fits the piece best
export async function classify(image, labels) {
  const { pipeline } = await import("@huggingface/transformers");
  namer ||= pipeline("zero-shot-image-classification", "Xenova/clip-vit-base-patch32").catch((error) => {
    namer = undefined;
    throw error;
  });
  const piece = await toCanvas(await trim(image), 448);
  const context = piece.getContext("2d");
  context.globalCompositeOperation = "destination-over"; // white behind the cutout
  context.fillStyle = "#fff";
  context.fillRect(0, 0, piece.width, piece.height);
  const [best] = await (await namer)(piece.toDataURL("image/jpeg", 0.92), labels);
  return best.label;
}

// the splitter calls every upper garment a "top", so jackets are checked separately
async function looksLikeJacket(image) {
  const outer = ["a jacket", "a coat", "a blazer", "a cardigan", "a zip-up hoodie"];
  const inner = ["a t-shirt", "a shirt", "a blouse", "a tank top", "a sweater"];
  return outer.includes(await classify(image, [...outer, ...inner]));
}

const STYLES = { casual: "casual everyday clothing", dressy: "elegant formal clothing", sporty: "sporty athletic clothing", edgy: "edgy streetwear clothing", girly: "cute feminine clothing" };

export async function styleOf(image) {
  const label = await classify(image, Object.values(STYLES));
  return Object.keys(STYLES).find((key) => STYLES[key] === label);
}

export async function splitOutfit(file) {
  const { pipeline } = await import("@huggingface/transformers");
  segmenter ||= pipeline("image-segmentation", "Xenova/segformer_b2_clothes").catch((error) => {
    segmenter = undefined; // let the next try download again
    throw error;
  });
  const photo = await toCanvas(file);
  const { width, height } = photo;
  const results = await (await segmenter)(photo.toDataURL("image/jpeg", 0.92));
  const pixels = photo.getContext("2d").getImageData(0, 0, width, height).data;

  // join left and right shoes into one mask
  const masks = {};
  for (const { label, mask } of results) {
    if (!PIECES[label]) continue;
    const [category, name] = PIECES[label];
    masks[name] ||= { category, data: new Uint8Array(width * height) };
    for (let i = 0; i < width * height; i++) if (mask.data[i]) masks[name].data[i] = 1;
  }

  const original = await toPng(photo);
  const found = [];
  for (const [name, { category, data }] of Object.entries(masks)) {
    const cut = new ImageData(width, height);
    const count = removeSpecks(data, width);
    if (count < width * height * 0.003) continue; // too little to be a real piece
    for (let i = 0; i < data.length; i++) {
      if (data[i]) cut.data.set(pixels.subarray(i * 4, i * 4 + 4), i * 4);
    }
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").putImageData(cut, 0, 0);
    found.push({ name, category, image: await toPng(canvas), original, keep: count > width * height * 0.01 });
  }
  const top = found.find((piece) => piece.name === "Top");
  if (top) {
    // if this check fails the piece simply stays a top
    const jacket = await looksLikeJacket(top.image).catch(() => false);
    if (jacket) Object.assign(top, { name: "Jacket", category: "Jackets" });
  }
  return { pieces: found, original };
}

// ---- tap to pick: finds whatever is under the tapped points ----
let picker;

export async function pickAt(original, points) {
  const { SamModel, AutoProcessor, RawImage } = await import("@huggingface/transformers");
  const id = "Xenova/slimsam-77-uniform";
  picker ||= Promise.all([SamModel.from_pretrained(id), AutoProcessor.from_pretrained(id)]).catch((error) => {
    picker = undefined;
    throw error;
  });
  const [model, processor] = await picker;
  const inputs = await processor(await RawImage.fromBlob(original), { input_points: [[points]] });
  const outputs = await model(inputs);
  const [masks] = await processor.post_process_masks(outputs.pred_masks, inputs.original_sizes, inputs.reshaped_input_sizes);
  // the model offers three guesses: take the one it is surest of
  const scores = Array.from(outputs.iou_scores.data);
  const best = scores.indexOf(Math.max(...scores));

  const canvas = await toCanvas(original);
  const { width, height } = canvas;
  const start = best * width * height;
  const mask = Uint8Array.from(masks.data.slice(start, start + width * height));
  removeSpecks(mask, width);
  const context = canvas.getContext("2d");
  const photo = context.getImageData(0, 0, width, height);
  for (let i = 0; i < mask.length; i++) if (!mask[i]) photo.data[i * 4 + 3] = 0;
  context.putImageData(photo, 0, 0);
  return toPng(canvas);
}

// an empty layer, for painting a piece in by hand
export async function blankLike(original) {
  const canvas = await toCanvas(original);
  canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
  return toPng(canvas);
}