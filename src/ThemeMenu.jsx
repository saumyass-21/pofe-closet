import { useEffect, useState } from "react";
import { COMBOS, SWATCHES, PATTERNS, THEMES, drawPattern, mixColours, svg } from "./themes.js";
import "./themes.css";
import "./grunge.css";
import "./webcore.css";
import "./gothic.css";
import "./coquette.css";
import "./y2k.css";
import "./mixer.css";

const SAVED = "pofe-theme";
const ORIGINAL = { theme: "gyaru", a: "#f8c8d8", b: "#3b2418", pattern: "leopard" };
const PINKS = { bg: "#ffb8de", p1: "#d93a98", p2: "#3a1526" }; // for the Gyaru preview tile

const HEART = "M50 98C20 78 1 58 1 32C1 14 13 2 28 2C39 2 47 9 50 17C53 9 61 2 72 2C87 2 99 14 99 32C99 58 80 78 50 98Z";

// remember the visitor's choice on their own device
function loadChoice() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED));
    if (saved && (saved.theme === "custom" || THEMES[saved.theme])) {
      // choices saved before this update may be missing colours, so fill the gaps
      const choice = { ...ORIGINAL, ...saved };
      return PATTERNS[choice.pattern] ? choice : { ...choice, pattern: ORIGINAL.pattern };
    }
  } catch {
    // storage blocked or empty: use the original look
  }
  return ORIGINAL;
}

function heartShape(fill, line, width) {
  return svg(100, 100, `<path d="${HEART}" fill="${fill}" stroke="${line}" stroke-width="${width}"/>`);
}

function ear(fill, inner, line, flip) {
  const turn = flip ? ' transform="matrix(-1 0 0 1 100 0)"' : "";
  return svg(100, 80, `<g${turn}><path d="M2 80Q4 22 20 4Q25 0 32 4Q70 28 98 80" fill="${fill}" stroke="${line}" stroke-width="3"/><path d="M17 72Q18 36 26 22Q52 40 70 72Z" fill="${inner}"/></g>`);
}

// hands the chosen colours, pattern and fonts to themes.css
function applyChoice({ theme, a, b, pattern }) {
  const root = document.documentElement;
  root.removeAttribute("style");
  delete root.dataset.skin;
  if (theme === "gyaru") return; // the original design

  const look = theme === "custom" ? { colours: mixColours(a, b), pattern } : THEMES[theme];
  const c = look.colours;
  const set = (name, value) => root.style.setProperty(name, value);

  root.dataset.skin = theme;
  set("--surface", c.surface);
  set("--ink", c.ink);
  set("--bar", c.bar);
  set("--bar-text", c.barText);
  set("--accent", c.accent);
  set("--accent2", c.accent2);
  set("--on-accent", c.onAccent);
  set("--page", c.bg);
  set("--pattern", drawPattern(look.pattern, c, theme === "custom"));
  set("--logo-font", look.logoFont || "'Pacifico', cursive");
  set("--head-font", look.headFont || "'Mochiy Pop One', sans-serif");
  set("--sticker-filter", look.stickers || "none");
  c.cards.forEach((colour, i) => {
    set(`--card${i + 1}`, colour);
    set(`--ear-left${i + 1}`, ear(colour, c.accent, c.ink, false));
    set(`--ear-right${i + 1}`, ear(colour, c.accent, c.ink, true));
  });
  set("--heart-menu", heartShape(c.cards[0], c.ink, 1));
  set("--heart-button", heartShape(c.accent, c.ink, 5));
}

export default function ThemeMenu() {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState(loadChoice);

  useEffect(() => {
    applyChoice(choice);
    try {
      localStorage.setItem(SAVED, JSON.stringify(choice));
    } catch {
      // storage blocked: the look still works, it just isn't remembered
    }
  }, [choice]);

  const [slot, setSlot] = useState("a"); // which of the two colours the palette is changing
  const custom = choice.theme === "custom";
  const colours = mixColours(choice.a, choice.b);
  const mixIt = (changes) => setChoice({ ...choice, theme: "custom", ...changes });

  return (
    <aside className="theme-menu">
      {open && (
        <div className="theme-panel" id="theme-panel">
          <h2>DRESS UP THE SITE</h2>

          <h3>Ready-made aesthetics</h3>
          <div className="theme-grid">
            {Object.entries(THEMES).map(([key, theme]) => {
              const c = theme.colours || PINKS;
              return (
                <button
                  key={key}
                  type="button"
                  className="theme-tile"
                  aria-pressed={choice.theme === key}
                  onClick={() => setChoice({ ...choice, theme: key })}
                >
                  <span className="theme-preview" style={{ backgroundImage: drawPattern(theme.pattern || "leopard", c) }}></span>
                  {theme.name}
                </button>
              );
            })}
          </div>

          <h3>Or mix your own: colour pairs</h3>
          <div className="combo-grid">
            {COMBOS.map(([name, first, second]) => (
              <button
                key={name}
                type="button"
                className="combo"
                aria-pressed={custom && choice.a === first && choice.b === second}
                onClick={() => mixIt({ a: first, b: second })}
              >
                <span style={{ background: `linear-gradient(135deg, ${first} 50%, ${second} 50%)` }}></span>
                {name}
              </button>
            ))}
          </div>

          <h3>Or pick any two colours</h3>
          <div className="slots">
            {[["a", "Background"], ["b", "Pattern"]].map(([key, label]) => (
              <button key={key} type="button" className="slot" aria-pressed={slot === key} onClick={() => setSlot(key)}>
                <span style={{ background: choice[key] }}></span>
                {label}
              </button>
            ))}
            <button type="button" className="slot swap" onClick={() => mixIt({ a: choice.b, b: choice.a })}>
              ⇄ Swap
            </button>
          </div>
          <div className="swatches">
            {SWATCHES.map((colour) => (
              <button
                key={colour}
                type="button"
                className="swatch"
                style={{ background: colour }}
                aria-label={`Use ${colour}`}
                aria-pressed={choice[slot] === colour}
                onClick={() => mixIt({ [slot]: colour })}
              ></button>
            ))}
            <label className="swatch any" title="Any colour">
              <input type="color" value={choice[slot]} aria-label="Pick any colour" onChange={(event) => mixIt({ [slot]: event.target.value })} />
            </label>
          </div>

          <h3>Pattern</h3>
          <div className="theme-grid">
            {Object.entries(PATTERNS).map(([key, name]) => (
              <button
                key={key}
                type="button"
                className="theme-tile"
                aria-pressed={custom && choice.pattern === key}
                onClick={() => mixIt({ pattern: key })}
              >
                <span className="theme-preview" data-kind={key} style={{ backgroundImage: drawPattern(key, colours, true) }}></span>
                {name}
              </button>
            ))}
          </div>

          <button type="button" className="theme-reset" onClick={() => setChoice(ORIGINAL)}>
            Back to the original
          </button>
        </div>
      )}

      <button
        type="button"
        className="theme-toggle"
        aria-expanded={open}
        aria-controls="theme-panel"
        onClick={() => setOpen(!open)}
      >
        {open ? "✕ CLOSE" : "✿ THEMES"}
      </button>
    </aside>
  );
}