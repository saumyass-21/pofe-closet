import { useState } from "react";
import { REGIONS } from "./outfitLogic.js";

// headless front view drawn as one side, then mirrored
const ARM = "M72 46Q50 46 47 66L41 126L29 200Q25 217 31 221L37 219L41 202L57 128L68 82L76 58Z";
const LEG = "M66 182Q62 232 76 297Q68 328 80 392L76 408Q76 414 91 412L92 394Q97 340 92 298Q99 252 99 212L84 186Z";
const TORSO = "M92 22H108V36Q112 44 128 46Q140 56 132 86Q120 120 122 134Q123 152 133 182L134 196L100 214L66 196L67 182Q77 152 78 134Q80 120 68 86Q60 56 72 46Q88 44 92 36Z";
const MIRROR = "matrix(-1 0 0 1 200 0)";

// every area is a horizontal band cut out of the arm, leg or torso
const AREAS = {
  chest: ["torso", 45, 72], shoulders: ["arm", 40, 75], upperArms: ["arm", 77, 126], forearms: ["arm", 129, 199],
  midriff: ["torso", 108, 150], thighs: ["leg", 214, 284], knees: ["leg", 287, 312], calves: ["leg", 315, 392],
};

function Band({ part, top, bottom }) {
  const rect = <rect x="0" y={top} width={part === "torso" ? 200 : 100} height={bottom - top} clipPath={`url(#${part})`} />;
  return part === "torso" ? rect : <>{rect}<g transform={MIRROR}>{rect}</g></>;
}

export default function BodyModel({ title, saved, onSave, onCancel }) {
  const [shown, setShown] = useState(saved || []);
  const flip = (id) => setShown(shown.includes(id) ? shown.filter((x) => x !== id) : [...shown, id]);

  return (
    <div className="touch-up" role="dialog" aria-label="Choose your coverage">
      <p>{title}: tap the areas you’re okay showing</p>
      <div className="body-picker">
        <svg viewBox="0 0 200 420">
          <defs>
            <clipPath id="arm"><path d={ARM} /></clipPath>
            <clipPath id="leg"><path d={LEG} /></clipPath>
            <clipPath id="torso"><path d={TORSO} /></clipPath>
          </defs>
          <g className="base">
            {[ARM, LEG].map((d) => <g key={d}><path d={d} /><path d={d} transform={MIRROR} /></g>)}
            <path d={TORSO} />
          </g>
          {/* always covered */}
          <g className="kept">
            <Band part="torso" top={73} bottom={104} />
            <Band part="torso" top={168} bottom={215} />
          </g>
          {REGIONS.map(([id, label]) => (
            <g key={id} className={shown.includes(id) ? "area on" : "area"} onClick={() => flip(id)}>
              <title>{label}</title>
              <Band part={AREAS[id][0]} top={AREAS[id][1]} bottom={AREAS[id][2]} />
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