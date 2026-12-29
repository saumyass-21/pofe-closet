import { useEffect, useRef, useState } from "react";
import { blankLike, pickAt } from "./closetTools.js";

// paint missing fabric back in, or rub leftover background out
export default function TouchUp({ piece, onDone, onCancel }) {
  const canvas = useRef(null);
  const original = useRef(null);
  const [mode, setMode] = useState("restore");
  const [size, setSize] = useState(20);
  const [guide, setGuide] = useState("");
  const [history, setHistory] = useState({ undo: [], redo: [] });

  const context = () => canvas.current.getContext("2d");
  const snapshot = () => context().getImageData(0, 0, canvas.current.width, canvas.current.height);

  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  // remember the picture as it was before each stroke
  function startStroke(event) {
    if (!original.current || busy) return;
    if (mode.startsWith("tap")) return tapSelect(event);
    const before = snapshot();
    setHistory(({ undo }) => ({ undo: [...undo.slice(-14), before], redo: [] }));
    paint(event);
  }

  // tap an area and the whole thing under it is added or removed
  async function tapSelect(event) {
    const box = canvas.current.getBoundingClientRect();
    const scale = canvas.current.width / box.width;
    const point = [(event.clientX - box.left) * scale, (event.clientY - box.top) * scale];
    setBusy(true);
    setProblem("");
    try {
      const selected = await createImageBitmap(await pickAt(piece.original, [point]));
      if (!canvas.current) return;
      const before = snapshot();
      setHistory(({ undo }) => ({ undo: [...undo.slice(-14), before], redo: [] }));
      context().save();
      if (mode === "tap-remove") context().globalCompositeOperation = "destination-out";
      context().drawImage(selected, 0, 0);
      context().restore();
    } catch (error) {
      console.error(error);
      setProblem("Tap select didn't work. Use the brush instead.");
    } finally {
      setBusy(false);
    }
  }

  function step(from, to) {
    const next = history[from].at(-1);
    if (!next) return;
    const current = snapshot();
    context().putImageData(next, 0, 0);
    setHistory({ [from]: history[from].slice(0, -1), [to]: [...history[to], current] });
  }

  useEffect(() => {
    const url = URL.createObjectURL(piece.original);
    setGuide(url);
    Promise.all([createImageBitmap(piece.original), createImageBitmap(piece.image)]).then(([full, cut]) => {
      if (!canvas.current) return;
      original.current = full;
      canvas.current.width = cut.width;
      canvas.current.height = cut.height;
      canvas.current.getContext("2d").drawImage(cut, 0, 0);
    });
    return () => URL.revokeObjectURL(url);
  }, [piece.original]);

  function paint(event) {
    if (!event.buttons || !original.current || mode.startsWith("tap")) return;
    const box = canvas.current.getBoundingClientRect();
    const scale = canvas.current.width / box.width;
    const context = canvas.current.getContext("2d");
    context.save();
    context.beginPath();
    context.arc((event.clientX - box.left) * scale, (event.clientY - box.top) * scale, size * scale, 0, Math.PI * 2);
    if (mode === "erase") {
      context.globalCompositeOperation = "destination-out";
      context.fill();
    } else {
      context.clip();
      context.drawImage(original.current, 0, 0);
    }
    context.restore();
  }

  return (
    <div className="touch-up" role="dialog" aria-label="Fix edges">
      <div className="touch-tools">
        <button type="button" aria-pressed={mode === "restore"} onClick={() => setMode("restore")}>Restore</button>
        <button type="button" aria-pressed={mode === "erase"} onClick={() => setMode("erase")}>Erase</button>
        <button type="button" aria-pressed={mode === "tap-add"} onClick={() => setMode("tap-add")}>Tap to add</button>
        <button type="button" aria-pressed={mode === "tap-remove"} onClick={() => setMode("tap-remove")}>Tap to remove</button>
        <button type="button" disabled={busy || !history.undo.length} onClick={() => step("undo", "redo")}>↶ Undo</button>
        <button type="button" disabled={busy || !history.redo.length} onClick={() => step("redo", "undo")}>↷ Redo</button>
        <label>Brush <input type="range" min="5" max="60" value={size} onChange={(e) => setSize(Number(e.target.value))} /></label>
        <button type="button" disabled={busy} onClick={() => canvas.current.toBlob(onDone, "image/png")}>Done</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
      <p role="status">{busy ? "Selecting…" : problem}</p>
      <div className="touch-stage">
        {guide && <img src={guide} alt="" />}
        <canvas ref={canvas} onPointerDown={startStroke} onPointerMove={paint} />
      </div>
    </div>
  );
}

// lays one selection on top of another, so a pair is saved as one piece
async function combine(first, second) {
  const [a, b] = await Promise.all([createImageBitmap(first), createImageBitmap(second)]);
  const canvas = document.createElement("canvas");
  canvas.width = a.width;
  canvas.height = a.height;
  const context = canvas.getContext("2d");
  context.drawImage(a, 0, 0);
  context.drawImage(b, 0, 0);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

// tap a missed item in the photo and it gets selected
export function TapPick({ original, onAdd, onCancel }) {
  const [url, setUrl] = useState("");
  const [shape, setShape] = useState([1, 1]);
  const [picks, setPicks] = useState([]); // the selection after each tap
  const [picked, setPicked] = useState(null); // { blob, url } of the latest one
  const [note, setNote] = useState("Tap the item you want. For a pair, tap each one.");
  const busy = note.endsWith("…");

  useEffect(() => {
    const next = URL.createObjectURL(original);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [original]);
  useEffect(() => {
    const blob = picks.at(-1);
    const next = blob && { blob, url: URL.createObjectURL(blob) };
    setPicked(next || null);
    return () => next && URL.revokeObjectURL(next.url);
  }, [picks]);

  async function tap(event) {
    if (busy) return;
    const box = event.currentTarget.getBoundingClientRect();
    const point = [((event.clientX - box.left) / box.width) * shape[0], ((event.clientY - box.top) / box.height) * shape[1]];
    setNote("Finding it…");
    try {
      const found = await pickAt(original, [point]);
      const before = picks.at(-1);
      const blob = before ? await combine(before, found) : found;
      setPicks([...picks, blob]);
      setNote("Got it. Tap the other one of a pair, or press Add this.");
    } catch (error) {
      console.error(error);
      setNote("Tapping didn't work. You can paint the item in instead.");
    }
  }

  return (
    <div className="touch-up" role="dialog" aria-label="Add a missed item">
      <p role="status">{note}</p>
      <div className="touch-tools">
        <button type="button" disabled={!picked || busy} onClick={() => onAdd(picked.blob, false)}>Add this</button>
        <button type="button" disabled={!picked || busy} onClick={() => setPicks(picks.slice(0, -1))}>Undo last tap</button>
        <button type="button" disabled={!picked || busy} onClick={() => { setPicks([]); setNote("Tap the item you want. For a pair, tap each one."); }}>Start over</button>
        <button type="button" disabled={busy} onClick={async () => onAdd(picked ? picked.blob : await blankLike(original), true)}>{picked ? "Refine with brush" : "Paint it myself"}</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
      <div className="touch-stage">
        <img src={url || undefined} alt="Your outfit" className={picked ? "" : "clear"} onPointerDown={tap} onLoad={(e) => setShape([e.target.naturalWidth, e.target.naturalHeight])} />
        {picked && <img src={picked.url} alt="Selected item" className="chosen" />}
      </div>
    </div>
  );
}