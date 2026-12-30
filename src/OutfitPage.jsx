import { useEffect, useState } from "react";
import { CATEGORIES, loadItems, styleOf } from "./closetTools.js";
import { Picture } from "./MyCloset.jsx";
import { learnCuts, savedCuts } from "./cuts.js";
import BodyModel from "./BodyModel.jsx";
import { REGIONS, occasionNames, SEASONS, exposed, fitOf, coreKey, describe, judge, plan, isLoved, toggleLove, withColour } from "./outfitLogic.js";

// plan and styles are remembered in this browser
const recall = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const keep = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ }
};

async function lookAt(item) {
  const bitmap = await createImageBitmap(item.image);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const context = canvas.getContext("2d");
  context.drawImage(bitmap, 0, 0, 96, 96);
  // wide pieces are short, tall pieces are long
  const ratio = bitmap.height / bitmap.width;
  const length = ratio < 1.15 ? "Mini / shorts" : ratio < 1.5 ? "Knee length" : ratio < 1.9 ? "Midi" : "Full length";
  const guess = item.category === "Bottoms" ? { length } : item.category === "Dresses" ? { length: ratio < 1.5 ? "Mini / shorts" : ratio < 2 ? "Knee length" : "Midi" } : {};
  return { ...item, guess, look: withColour(describe(context.getImageData(0, 0, 96, 96).data), item.colour) };
}

export default function OutfitPage() {
  const [open, setOpen] = useState(location.hash === "#outfits");
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState("");
  const [tab, setTab] = useState("plan");
  const [form, setForm] = useState(() => recall("pofe-form-2", { occasion: "Classes", season: "Winter", days: 0, weeks: 0, perWeek: 6 }));
  const [outfits, setOutfits] = useState(() => recall("pofe-plan", []));
  const [mixes, setMixes] = useState(() => {
    const old = recall("pofe-mix", []); // the single mix saved by the earlier version
    return recall("pofe-mixes", [old]);
  });
  const [cover, setCover] = useState(() => recall("pofe-cover", {})); // "Spring|Classes": areas okay to show
  const [asking, setAsking] = useState(false);
  const [later, setLater] = useState(""); // combination skipped for now
  const [picking, setPicking] = useState(null);
  const [, setLoved] = useState([]); // redraws the cards after a look is loved // { day, id }: a negative day is a mix & match outfit

  useEffect(() => {
    const follow = () => setOpen(location.hash === "#outfits");
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);

  useEffect(() => {
    if (!open) return;
    let live = true;
    document.body.style.overflow = "hidden";
    (async () => {
      const styles = recall("pofe-styles", {});
      const all = await Promise.all((await loadItems()).map(lookAt));
      all.forEach((item) => { item.look.style = styles[item.id]; });
      let fits = savedCuts();
      const fit = () => all.forEach((item) => { item.fit = fitOf(item.saved || item, { [item.id]: { ...item.guess, ...fits[item.id] } }); });
      all.forEach((item) => { item.saved = { id: item.id, fit: item.fit }; });
      fit();
      if (!live) return;
      setItems(all);
      // learn the style of new pieces once
      const fresh = all.filter((item) => !styles[item.id]);
      try {
        for (const [i, item] of fresh.entries()) {
          if (!live) return;
          setStatus(`Studying your style… ${i + 1} of ${fresh.length}`);
          item.look.style = styles[item.id] = await styleOf(item.image);
          keep("pofe-styles", styles);
        }
        fits = await learnCuts(all, (text) => live && setStatus(text));
        fit();
        if (live) { setItems([...all]); setStatus(""); }
      } catch (error) {
        console.error(error);
        if (live) setStatus("Couldn't check styles, so matching uses colour and pattern only.");
      }
    })().catch(() => setStatus("Couldn't open your closet."));
    return () => { live = false; document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  const occasions = occasionNames();
  // the remembered choice may since have been deleted
  if (!occasions.includes(form.occasion)) change("occasion", "Classes");
  const combo = `${form.season}|${form.occasion}`;
  const ask = tab === "plan" && items.length > 0 && (asking || (!cover[combo] && later !== combo));

  const find = (id) => items.find((item) => item.id === id);
  const savePlan = (next) => { setOutfits(next); keep("pofe-plan", next); };
  const count = form.weeks ? form.weeks * form.perWeek : form.days;
  const change = (field, value) => {
    const next = { ...form, [field]: value };
    // plan either loose days or whole weeks
    if (field === "days" && value) next.weeks = 0;
    if (field === "weeks" && value) next.days = 0; setForm(next); keep("pofe-form-2", next); };

  function make() {
    const next = plan(items, form.occasion, count, form.season, recall("pofe-banned", []), form.springJackets, cover[combo]);
    savePlan(next);
    // say what is holding the number back
    const uncovered = cover[combo] ? plan(items, form.occasion, count, form.season, recall("pofe-banned", []), form.springJackets).length : next.length;
    if (next.length < count && uncovered > next.length) {
      setStatus(`Only ${next.length} of ${count} outfits fit your coverage choices (${uncovered} without them). Change them under "My coverage".`);
      return;
    }
    setStatus(
      next.length === count ? "" :
      next.length ? `Only ${next.length} of ${count} outfits match well without repeating. Add more tops, bottoms or dresses.` :
      "Nothing matches yet. Add a dress, or a top and bottom that go together."
    );
  }

  const saveMixes = (next) => { setMixes(next); keep("pofe-mixes", next); };
  // planned days are 0, 1, 2…; mix & match outfits are -1, -2, -3…
  const lookOf = (day) => (day < 0 ? mixes[-day - 1] : outfits[day]);
  const setLook = (day, ids) => {
    if (day < 0) saveMixes(mixes.map((look, i) => (i === -day - 1 ? ids : look)));
    else savePlan(outfits.map((look, i) => (i === day ? ids : look)));
  };

  // "not this look": never suggest that pairing again, and put another in its place
  function reject(day) {
    const banned = [...recall("pofe-banned", []), coreKey(outfits[day].map(find).filter(Boolean))];
    keep("pofe-banned", banned);
    const inUse = outfits.map((ids) => coreKey(ids.map(find).filter(Boolean)));
    const [next] = plan(items, form.occasion, 1, form.season, [...banned, ...inUse], form.springJackets, cover[combo]);
    savePlan(outfits.map((ids, i) => (i === day ? next || [] : ids)));
    setStatus(next ? "" : "No other matching look in your closet for this day.");
  }

  function choose(id) {
    const { day, id: old } = picking;
    const list = lookOf(day);
    const next = old ? list.map((x) => (x === old ? id : x)) : [...list, id];
    const clean = [...new Set(next.filter(Boolean))];
    setLook(day, clean);
    setPicking(null);
  }

  const card = (ids, day, title) => {
    const pieces = ids.map(find).filter(Boolean).sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category));
    return (
      <section key={day} className="contact-card look" data-title={title}>
        <h3>{title}</h3>
        <div>
          {pieces.map((item) => (
            <span key={item.id} className="worn">
              <button type="button" title="Switch" onClick={() => setPicking({ day, id: item.id })}>
                <Picture blob={item.image} alt={item.category} />
              </button>
              <button type="button" className="take-off" aria-label={`Remove ${item.category}`} onClick={() => {
                setLook(day, ids.filter((id) => id !== item.id));
              }}>✕</button>
            </span>
          ))}
        </div>
        <button type="button" className="closet-button" onClick={() => setPicking({ day })}>+ Add</button>
        {day >= 0 && <button type="button" className="closet-button" onClick={() => reject(day)}>Not this look</button>}
        {day < 0 && mixes.length > 1 && <button type="button" className="closet-button" onClick={() => saveMixes(mixes.filter((_, i) => i !== -day - 1))}>Delete outfit</button>}
        {day >= 0 && cover[combo] && exposed(pieces).some((a) => !cover[combo].includes(a)) && (
          <p>Shows: {REGIONS.filter(([a]) => exposed(pieces).includes(a) && !cover[combo].includes(a)).map(([, label]) => label).join(", ")}</p>
        )}
        {pieces.length > 1 && <button type="button" className="closet-button" aria-pressed={isLoved([...ids].sort().join("+"))} onClick={() => setLoved(toggleLove([...ids].sort().join("+"), pieces.map((p) => p.look)))}>{isLoved([...ids].sort().join("+")) ? "♥ Loved" : "♡ Love these colours"}</button>}
        {pieces.length > 1 && <p>{judge(pieces.map((p) => p.look)).worst > 0 ? "Goes well together ♡" : "These may clash. Tap a piece to switch it."}</p>}
      </section>
    );
  };

  const current = picking && find(picking.id);
  return (
    <div className="closet-page site" role="dialog" aria-label="Outfit recommendations">
      <a className="page-arrow back" href="#closet">← Closet</a>
      <div className="closet-body">
        <div className="section-heading" data-title="outfits">
          <h2>Outfit Recommendations</h2>
          <a href="#home" aria-label="Close">✕</a>
          <div className="closet-add">
            <button type="button" aria-pressed={tab === "plan"} onClick={() => setTab("plan")}>Plan for me</button>
            <button type="button" aria-pressed={tab === "mix"} onClick={() => setTab("mix")}>Mix & match</button>
            {tab === "mix" && <button type="button" className="closet-button" onClick={() => saveMixes([...mixes, []])}>+ New outfit</button>}
          </div>
          {tab === "plan" && (
            <div className="closet-add">
              <label>For <select value={form.occasion} onChange={(e) => change("occasion", e.target.value)}>{occasions.map((o) => <option key={o}>{o}</option>)}</select></label>
              <label>Season <select value={form.season} onChange={(e) => change("season", e.target.value)}>{SEASONS.map((n) => <option key={n}>{n}</option>)}</select></label>
              {["Summer", "Monsoon"].includes(form.season) && <label><input type="checkbox" checked={Boolean(form.springJackets)} onChange={(e) => change("springJackets", e.target.checked)} /> Include spring jackets</label>}
              <label>Days <input type="number" min="0" max="31" value={form.days} onChange={(e) => change("days", Math.max(0, Math.min(31, Number(e.target.value))))} /></label>
              <label>Weeks <input type="number" min="0" max="4" value={form.weeks} onChange={(e) => change("weeks", Math.max(0, Math.min(4, Number(e.target.value))))} /></label>
              {form.weeks > 0 && <label>Days a week <select value={form.perWeek} onChange={(e) => change("perWeek", Number(e.target.value))}>{[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n}>{n}</option>)}</select></label>}
              <button type="button" className="closet-button" disabled={!items.length || !count} onClick={make}>Plan {count} outfit{count > 1 ? "s" : ""}</button>
              <button type="button" onClick={() => setAsking(true)}>My coverage</button>
            </div>
          )}
        </div>
        <p role="status">{status || (items.length ? "" : "Add some pieces to your closet first.")}</p>
        <div className="looks">
          {tab === "plan" ? outfits.map((ids, i) => card(ids, i, form.weeks ? `Week ${Math.floor(i / form.perWeek) + 1} · Day ${(i % form.perWeek) + 1}` : `Day ${i + 1}`)) : mixes.map((ids, i) => card(ids, -i - 1, `Outfit ${i + 1}`))}
        </div>
      </div>

      {ask && (
        <BodyModel
          key={combo}
          title={`${form.season} · ${form.occasion}`}
          saved={cover[combo]}
          onSave={(areas) => { const next = { ...cover, [combo]: areas }; setCover(next); keep("pofe-cover", next); setAsking(false); }}
          onCancel={() => { setLater(combo); setAsking(false); }}
        />
      )}

      {picking && (
        <div className="touch-up" role="dialog" aria-label="Choose a piece">
          <div className="touch-tools">
            {current && <button type="button" onClick={() => choose(null)}>Remove this</button>}
            <button type="button" onClick={() => setPicking(null)}>Cancel</button>
          </div>
          {CATEGORIES.filter((name) => !current || name === current.category).map((name) => (
            <div key={name} className="picker">
              <p>{name}</p>
              {items.filter((item) => item.category === name).map((item) => (
                <button type="button" key={item.id} onClick={() => choose(item.id)}><Picture blob={item.image} alt={name} /></button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
