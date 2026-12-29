import { useState } from "react";
import { REGIONS } from "./outfitLogic.js";

const both = (d) => <><path d={d} /><path d={d} transform="matrix(-1 0 0 1 200 0)" /></>;

// headless front view; each shape is one area that can be shown or covered
const SHAPES = {
  chest: <path d="M74 40Q100 52 126 40L132 70Q100 78 68 70Z" />,
  shoulders: both("M72 40Q52 42 48 64L66 72Z"),
  upperArms: both("M48 67L65 75L57 126L41 123Z"),
  forearms: both("M41 127L56 130L42 204L31 202Z"),
  midriff: <path d="M74 112H126L123 148H77Z" />,
  thighs: both("M66 186L98 204L93 284L73 284Z"),
  knees: both("M73 288H93L91 310H75Z"),
  calves: both("M75 314H91L90 398H80Z"),
};

export default function BodyModel({ title, saved, onSave, onCancel }) {
  const [shown, setShown] = useState(saved || []);
  const flip = (id) => setShown(shown.includes(id) ? shown.filter((x) => x !== id) : [...shown, id]);

  return (
    <div className="touch-up" role="dialog" aria-label="Choose your coverage">
      <p>{title}: tap the areas you’re okay showing</p>
      <div className="body-picker">
        <svg viewBox="0 0 200 420">
          <path className="base" d="M90 14h20v20q30 4 42 10l8 24-16 62-13 76-6 6-9-4 12-90-2-44q-6 26-3 40l3 62-22 110-2 114 8 10h-18l-4-10-1-112-4-56-4 56-1 112-4 10H72l8-10-2-114-22-110 3-62q3-14-3-40l-2 44 12 90-9 4-6-6-13-76-16-62 8-24q12-6 42-10Z" />
          {REGIONS.map(([id, label]) => (
            <g key={id} className={shown.includes(id) ? "area on" : "area"} onClick={() => flip(id)}>
              <title>{label}</title>
              {SHAPES[id]}
            </g>
          ))}
        </svg>
        <div>
          {REGIONS.map(([id, label]) => (
            <button type="button" key={id} aria-pressed={shown.includes(id)} onClick={() => flip(id)}>{label}</button>
          ))}
        </div>
      </div>
      <div className="touch-tools">
        <button type="button" onClick={() => onSave(shown)}>Save</button>
        <button type="button" onClick={onCancel}>Not now</button>
      </div>
    </div>
  );
}
