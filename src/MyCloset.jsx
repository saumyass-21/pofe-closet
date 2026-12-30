import { useEffect, useState } from "react";
import { CATEGORIES, cutOut, deleteItem, loadItems, saveItem, splitOutfit, trim } from "./closetTools.js";
import TouchUp, { TapPick } from "./TouchUp.jsx";
import ColourPick from "./ColourPick.jsx";
import { learnCuts, savedCuts } from "./cuts.js";
import { LENGTHS, showsText, SEASONS, SLEEVES, customOccasions, fitOf, occasionNames, saveOccasions, seasonsOf } from "./outfitLogic.js";
import "./myCloset.css";

export function Picture({ blob, alt }) {
  const [url, setUrl] = useState();
  useEffect(() => {
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url ? <img src={url} alt={alt} draggable="false" /> : null;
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
  const [bySeason, setBySeason] = useState(false);
  const [group, setGroup] = useState("Seasons");
  const [choosing, setChoosing] = useState("");
  const [custom, setCustom] = useState(customOccasions); // occasions named by the person
  const [newName, setNewName] = useState(""); // season column being added to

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
    const trimmed = await Promise.all(pieces.map(async (p) => ({ category: p.category, colour: p.colour, image: await trim(p.image) })));
    const saved = trimmed.map((piece) => ({ id: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`, category: piece.category, colour: piece.colour, image: piece.image }));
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

  // each accessory keeps a fixed spot in its box: x is a share of the width, y is pixels from the top
  useEffect(() => {
    const loose = items.filter((item) => item.category === "Accessories" && !item.spot);
    if (!loose.length) return;
    const taken = items.filter((item) => item.category === "Accessories" && item.spot).map((item) => item.spot);
    const placed = new Map();
    for (const item of loose) {
      let n = 0;
      const slot = () => ({ x: n % 2, y: Math.floor(n / 2) * 76 });
      while (taken.some((spot) => Math.abs(spot.x - slot().x) < 0.5 && Math.abs(spot.y - slot().y) < 50)) n++;
      taken.push(slot());
      placed.set(item.id, { ...item, spot: slot() });
    }
    setItems((all) => all.map((item) => placed.get(item.id) || item));
    Promise.all([...placed.values()].map(saveItem)).catch(() => setStatus("Couldn't save positions."));
  }, [items]);

  if (!open) return null;

  const of = (name) => items.filter((item) => item.category === name);
  function drag(event, item) {
    if (editing || !item.spot || event.button !== 0) return;
    const figure = event.currentTarget;
    const area = figure.parentElement.getBoundingClientRect();
    const box = figure.getBoundingClientRect();
    const grab = [event.clientX - box.left, event.clientY - box.top];
    const clamp = (value, high) => Math.max(0, Math.min(high, value));
    let spot = item.spot;
    const move = (e) => {
      const free = area.width - box.width;
      spot = { x: clamp(e.clientX - grab[0] - area.left, free) / free, y: clamp(e.clientY - grab[1] - area.top, area.height - box.height) };
      figure.style.left = `calc((100% - 60px) * ${spot.x})`;
      figure.style.top = `${spot.y}px`;
    };
    const stop = () => {
      figure.removeEventListener("pointermove", move);
      figure.removeEventListener("pointerup", stop);
      figure.removeEventListener("pointercancel", stop);
      const moved = { ...item, spot };
      setItems((all) => all.map((other) => (other.id === item.id ? moved : other)));
      saveItem(moved).catch(() => setStatus("Couldn't save that position."));
    };
    figure.setPointerCapture(event.pointerId);
    figure.addEventListener("pointermove", move);
    figure.addEventListener("pointerup", stop);
    figure.addEventListener("pointercancel", stop);
  }

  // favourite and season tags
  const tag = (item, update) => {
    const next = { ...item, ...update };
    setItems((all) => all.map((other) => (other.id === item.id ? next : other)));
    saveItem(next).catch(() => setStatus("Couldn't save that change."));
  };

  const columns = { Seasons: SEASONS, Occasions: occasionNames(), Favourites: ["Favourites"] };
  const field = (name) => (SEASONS.includes(name) ? "seasons" : "occasions");
  const inColumn = (item, name) => (name === "Favourites" ? Boolean(item.fav) : Boolean(item[field(name)]?.includes(name)));
  const toggle = (item, name) =>
    tag(item, name === "Favourites" ? { fav: !item.fav } : { [field(name)]: inColumn(item, name) ? item[field(name)].filter((n) => n !== name) : [...(item[field(name)] || []), name] });
  const keepOccasions = (list) => { saveOccasions(list); setCustom(list); };
  function addOccasion() {
    const name = newName.trim();
    if (!name) return;
    const taken = [...occasionNames(), ...SEASONS, "Favourites"].some((n) => n.toLowerCase() === name.toLowerCase());
    if (taken) return setStatus(`"${name}" already exists.`);
    keepOccasions([...custom, name]);
    setNewName("");
    setStatus("");
  }

  // jackets are sorted into winter and spring only
  const allowed = (item, name) => item.category !== "Jackets" || !SEASONS.includes(name) || ["Winter", "Spring"].includes(name);

  // how a piece is cut, for the coverage choices
  const cut = (item) => {
    const fit = fitOf(item, savedCuts());
    const set = (update) => tag(item, { fit: { ...item.fit, ...update } });
    const pick = (key, options) => (
      <select aria-label={key} value={fit[key]} onChange={(e) => set({ [key]: e.target.value })}>{Object.keys(options).map((n) => <option key={n}>{n}</option>)}</select>
    );
    const check = (key, label) => <label><input type="checkbox" checked={fit[key]} onChange={(e) => set({ [key]: e.target.checked })} />{label}</label>;
    return (
      <>
        {["Tops", "Dresses"].includes(item.category) && <>{pick("sleeves", SLEEVES)}{check("low", "Low neck")}</>}
        {["Bottoms", "Dresses"].includes(item.category) && pick("length", LENGTHS)}
        <small>{showsText(item, fit)}</small>
      </>
    );
  };

  const piece = (item) => {
    const movable = item.category === "Accessories";
    const { x = 0, y = 0 } = item.spot || {};
    return (
    <figure key={item.id} className={movable ? "movable" : undefined} style={movable ? { left: `calc((100% - 60px) * ${x})`, top: y } : undefined} onPointerDown={movable ? (e) => drag(e, item) : undefined} onDragStart={(e) => e.preventDefault()}>
      <Picture blob={item.image} alt={item.category} />
      {item.fav && !editing && <b className="fav" aria-label="Favourite">★</b>}
      {editing && (
        <span className="tags" onPointerDown={(e) => e.stopPropagation()}>
          <button type="button" aria-pressed={Boolean(item.fav)} aria-label="Favourite" onClick={() => tag(item, { fav: !item.fav })}>{item.fav ? "★" : "☆"}</button>
          <ColourPick blob={item.image} value={item.colour} onChange={(colour) => tag(item, { colour })} />
          {cut(item)}
        </span>
      )}
      {editing && (
        <button type="button" aria-label={`Remove from ${item.category}`} onClick={() => deleteItem(item.id).then(() => setItems((all) => all.filter((x) => x.id !== item.id)))}>✕</button>
      )}
    </figure>
    );
  };
  // one line of hanging or standing pieces; wraps as the closet fills up
  const stack = (name) =>
    of(name).length > 0 && (
      <div key={name} className={`stack row-${name.toLowerCase()}${editing ? " editing" : ""}`} aria-label={name} style={name === "Accessories" ? { minHeight: Math.max(0, ...of(name).map((item) => (item.spot?.y || 0) + 70)) } : undefined}>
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
      <a className="page-arrow next" href="#outfits" aria-label="Outfit recommendation">→<span aria-hidden="true">Outfit recommendation</span></a>
      <div className={bySeason ? "closet-body sorting" : "closet-body"}>
      <div className="section-heading" data-title="my_closet">
        <h2>My Closet</h2>
        <a href="#home" aria-label="Close closet">✕</a>

      <div className="closet-add">
        <button type="button" aria-pressed={editing} onClick={() => {
          setEditing(!editing);
          if (!editing) {
            learnCuts(items, setStatus).then(() => setStatus("")).catch(() => setStatus("Couldn't read the cuts automatically. Set them by hand under each piece."));
          }
        }}>{editing ? "Done" : "Edit pieces"}</button>
        <button type="button" aria-pressed={bySeason} onClick={() => setBySeason(!bySeason)}>Sort pieces</button>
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
                <label>Colour <ColourPick blob={piece.image} value={piece.colour} onChange={(colour) => change(i, { colour })} /></label>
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

      {bySeason && (
        <div className="season-columns">
          <div className="closet-add">
            {Object.keys(columns).map((name) => <button type="button" key={name} aria-pressed={group === name} onClick={() => setGroup(name)}>{name}</button>)}
          </div>
          {group === "Occasions" && (
            <div className="closet-add">
              <input value={newName} maxLength={30} placeholder="Name your own occasion" aria-label="New occasion" onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addOccasion()} />
              <button type="button" className="closet-button" onClick={addOccasion}>Add occasion</button>
            </div>
          )}
          {columns[group].map((name) => (
            <section key={name} className="contact-card" data-title={name}>
              <h3>{name === "Favourites" ? "★ Favourites" : name}</h3>
              {custom.includes(name) && <button type="button" className="drop-occasion" onClick={() => keepOccasions(custom.filter((n) => n !== name))}>Delete occasion</button>}
              {items.filter((item) => inColumn(item, name)).map((item) => (
                <span key={item.id} className="worn">
                  <Picture blob={item.image} alt={item.category} />
                  <button type="button" className="take-off" aria-label={`Remove from ${name}`} onClick={() => toggle(item, name)}>✕</button>
                </span>
              ))}
              <button type="button" className="closet-button add-to" onClick={() => setChoosing(name)}>+ Add</button>
            </section>
          ))}
        </div>
      )}

      {choosing && (
        <div className="touch-up" role="dialog" aria-label={`Add to ${choosing}`}>
          <p>Tap pieces to add them to {choosing}</p>
          <div className="touch-tools">
            <button type="button" onClick={() => setChoosing("")}>Done</button>
          </div>
          <div className="picker">
            {items.filter((item) => allowed(item, choosing)).map((item) => (
              <button type="button" key={item.id} aria-pressed={inColumn(item, choosing)} onClick={() => toggle(item, choosing)}>
                <Picture blob={item.image} alt={item.category} />
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="desktop" hidden={bySeason}>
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
