import { useEffect, useState } from "react";
import { CATEGORIES, cutOut, deleteItem, loadItems, saveItem, splitOutfit, trim } from "./closetTools.js";
import TouchUp, { TapPick } from "./TouchUp.jsx";
import "./myCloset.css";

// a saved spot that is now outside its box is ignored, so the piece returns to its normal place
function keepInside(figure) {
  if (!figure?.classList.contains("movable") || !figure.isConnected) return;
  const card = figure.closest(".contact-card").getBoundingClientRect();
  const box = figure.getBoundingClientRect();
  if (box.left < card.left || box.right > card.right || box.top < card.top || box.bottom > card.bottom) figure.style.translate = "none";
}

function Picture({ blob, alt }) {
  const [url, setUrl] = useState();
  useEffect(() => {
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url ? <img src={url} alt={alt} onLoad={(e) => { const figure = e.target.closest("figure"); setTimeout(() => keepInside(figure), 400); /* once the boxes have their height */ }} /> : null;
}

export default function MyCloset() {
  const [open, setOpen] = useState(location.hash === "#closet");
  const [items, setItems] = useState([]);
  const [found, setFound] = useState([]); // outfit pieces waiting to be checked
  const [category, setCategory] = useState("Tops");
  const [status, setStatus] = useState("");
  const [photo, setPhoto] = useState(null); // outfit photo being split
  const [adding, setAdding] = useState(false);
  const [fixing, setFixing] = useState(null); // index of the piece being touched up

  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const follow = () => setOpen(location.hash === "#closet");
    window.addEventListener("hashchange", follow);
    loadItems().then(setItems).catch(() => setStatus("This browser is blocking storage, so the closet can't be saved."));
    return () => window.removeEventListener("hashchange", follow);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  async function add(pieces) {
    const trimmed = await Promise.all(pieces.map(async (p) => ({ category: p.category, image: await trim(p.image) })));
    const saved = trimmed.map((piece) => ({ id: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`, category: piece.category, image: piece.image }));
    for (const item of saved) await saveItem(item);
    setItems((all) => [...all, ...saved]);
  }

  async function upload(event, outfit) {
    const files = [...event.target.files];
    event.target.value = "";
    if (!files.length) return;
    try {
      if (outfit) {
        setStatus("Looking at your outfit… the first time takes longer.");
        const { pieces, original } = await splitOutfit(files[0]);
        setPhoto(original);
        setFound(pieces);
        setStatus(pieces.length ? "" : "Nothing found automatically. Use + Add missed item.");
        return;
      }
      setPhoto(null);
      const cut = [];
      for (const [i, file] of files.entries()) {
        setStatus(`Cutting out photo ${i + 1} of ${files.length}…`);
        cut.push({ ...(await cutOut(file)), category, name: `Photo ${i + 1}`, keep: true });
      }
      setFound(cut);
      setStatus("");
    } catch (error) {
      console.error(error);
      setStatus("That didn't work. Check your connection and use a JPG, PNG or WebP photo.");
    }
  }

  const change = (index, update) => setFound(found.map((piece, i) => (i === index ? { ...piece, ...update } : piece)));
  const busy = status.endsWith("…") || status.endsWith("longer.");

  if (!open) return null;

  const of = (name) => items.filter((item) => item.category === name);
  // accessories can be dragged around inside their own box; phones and wide screens keep their own spots
  const layout = () => (window.innerWidth <= 760 ? "side-phone" : "side-wide");

  function drag(event, item) {
    if (editing || event.button !== 0) return;
    const figure = event.currentTarget;
    const [x, y] = figure.style.translate === "none" ? [0, 0] : item.pos?.[layout()] || [0, 0];
    const box = figure.getBoundingClientRect();
    const start = [event.clientX, event.clientY];
    const area = figure.closest(".contact-card").getBoundingClientRect();
    const inset = 20; // keeps pieces clear of the theme's frame
    const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
    let next = [x, y];
    const move = (e) => {
      const dx = clamp(e.clientX - start[0], area.left + inset - box.left, area.right - inset - box.right);
      const dy = clamp(e.clientY - start[1], area.top + inset - box.top, area.bottom - inset - box.bottom);
      next = [x + dx, y + dy];
      figure.style.translate = `${next[0]}px ${next[1]}px`;
    };
    const stop = () => {
      figure.removeEventListener("pointermove", move);
      figure.removeEventListener("pointerup", stop);
      figure.removeEventListener("pointercancel", stop);
      const moved = { ...item, pos: { ...item.pos, [layout()]: next } };
      setItems((all) => all.map((other) => (other.id === item.id ? moved : other)));
      saveItem(moved).catch(() => setStatus("Couldn't save that position."));
    };
    figure.setPointerCapture(event.pointerId);
    figure.addEventListener("pointermove", move);
    figure.addEventListener("pointerup", stop);
    figure.addEventListener("pointercancel", stop);
  }

  const piece = (item) => {
    const movable = item.category === "Accessories";
    const [x, y] = item.pos?.[layout()] || [0, 0];
    return (
    <figure key={item.id} className={movable ? "movable" : undefined} style={movable ? { translate: `${x}px ${y}px` } : undefined} onPointerDown={movable ? (e) => drag(e, item) : undefined} onDragStart={(e) => e.preventDefault()}>
      <Picture blob={item.image} alt={item.category} />
      {editing && (
        <button type="button" aria-label={`Remove from ${item.category}`} onClick={() => deleteItem(item.id).then(() => setItems((all) => all.filter((x) => x.id !== item.id)))}>✕</button>
      )}
    </figure>
    );
  };
  // one line of hanging or standing pieces; wraps as the closet fills up
  const stack = (name) =>
    of(name).length > 0 && (
      <div key={name} className={`stack row-${name.toLowerCase()}${editing ? " editing" : ""}`} aria-label={name}>
        {of(name).map(piece)}
      </div>
    );
  const clothes = ["Tops", "Jackets", "Bottoms", "Dresses"];
  const box = (title, names, empty) => (
    <section className="contact-card" data-title={title}>
      {names.map(stack)}
      {!names.some((name) => of(name).length) && <p>{empty}</p>}
    </section>
  );

  return (
    <div className="closet-page site" role="dialog" aria-label="My closet">
      <div className="closet-body">
      <div className="section-heading" data-title="my_closet">
        <h2>My Closet</h2>
        <a href="#home" aria-label="Close closet">✕</a>

      <div className="closet-add">
        <button type="button" aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? "Done" : "Remove pieces"}</button>
        <label>
          Add to
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
        <label className="closet-button">
          Upload pieces
          <input type="file" accept="image/*" multiple disabled={busy} onChange={(e) => upload(e, false)} />
        </label>
        <label className="closet-button">
          Split an outfit photo
          <input type="file" accept="image/*" disabled={busy} onChange={(e) => upload(e, true)} />
        </label>
      </div>
      </div>
      <p role="status">{status}</p>

      {(found.length > 0 || photo) && (
        <section className="contact-card closet-review" data-title="new pieces">
          <h3>Check what I found</h3>
          <div className="closet-rail">
            {found.map((piece, i) => (
              <figure key={piece.name}>
                <Picture blob={piece.image} alt={piece.name} />
                <button type="button" className="closet-button" onClick={() => setFixing(i)}>Fix edges</button>
                <label><input type="checkbox" checked={piece.keep} onChange={(e) => change(i, { keep: e.target.checked })} /> {piece.name}</label>
                <select value={piece.category} onChange={(e) => change(i, { category: e.target.value })}>
                  {CATEGORIES.map((name) => <option key={name}>{name}</option>)}
                </select>
              </figure>
            ))}
          </div>
          {photo && <button type="button" className="closet-button" onClick={() => setAdding(true)}>+ Add missed item</button>}{" "}
          <button type="button" className="closet-button" onClick={() => add(found.filter((p) => p.keep)).then(() => { setFound([]); setPhoto(null); }).catch(() => setStatus("Couldn't save. Your device may be out of space."))}>
            Save to closet
          </button>
        </section>
      )}

      {adding && photo && (
        <TapPick
          original={photo}
          onCancel={() => setAdding(false)}
          onAdd={(image, paint) => {
            setFound([...found, { name: `Added ${found.length + 1}`, category: "Accessories", image, original: photo, keep: true }]);
            setAdding(false);
            if (paint) setFixing(found.length);
          }}
        />
      )}

      {fixing !== null && found[fixing] && (
        <TouchUp piece={found[fixing]} onCancel={() => setFixing(null)} onDone={(image) => { change(fixing, { image }); setFixing(null); }} />
      )}

      <div className="desktop">
        <div>
          {box("clothes", clothes, "Your clothes will hang here.")}
          {box("shoes", ["Shoes"], "Your shoes go here.")}
        </div>
        <aside>{box("accessories", ["Accessories"], "Your accessories go here.")}</aside>
      </div>
      </div>
    </div>
  );
}