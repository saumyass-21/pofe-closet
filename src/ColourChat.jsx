import { useEffect, useRef, useState } from "react";
import { findSeason, parseColours } from "./colourSeason.js";
import "./colourChat.css";

const HELLO = {
  from: "kitty",
  text: "Hello user! Please input your skin, hair and eye hex codes for personal colour analysis.\n\nExample: hair: #3b2418, skin: #f1c7a5, eyes: #5a3a22\n\nWithout labels I read them as skin, hair, eyes.",
};

function Kitty() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M10 30 8 6l18 11h12L56 6l-2 24c6 16-6 28-22 28S4 46 10 30Z" fill="#fff" stroke="#45202f" strokeWidth="3" strokeLinejoin="round" />
      <path d="M13 14v10l7-6Zm38 0v10l-7-6Z" fill="#ff9bc4" />
      <circle cx="23" cy="35" r="3.5" fill="#45202f" />
      <circle cx="41" cy="35" r="3.5" fill="#45202f" />
      <path d="m29 41h6l-3 3Zm3 3q-3 5-7 2m7-2q3 5 7 2M3 37l12 2M4 47l12-3m45-7-12 2m11 8-12-3" fill="none" stroke="#45202f" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export default function ColourChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([HELLO]);
  const [draft, setDraft] = useState("");
  const [partial, setPartial] = useState({}); // colours sent so far
  const log = useRef(null);

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, open]);

  function send(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;

    const got = parseColours(text);
    const colours = { ...partial, ...got };
    const missing = ["skin", "hair", "eyes"].filter((slot) => !colours[slot]);
    let reply;

    if (!Object.keys(got).length) {
      reply = { text: "I couldn't find a hex code there. Try something like skin: #f1c7a5" };
    } else if (missing.length) {
      setPartial(colours);
      reply = { text: `Got it! Now send your ${missing.join(" and ")} colour, with the label (like ${missing[0]}: #000000).` };
    } else {
      setPartial({});
      const season = findSeason(colours);
      reply = {
        text: `You're a ${season.name}! ♡\nYour colouring reads ${season.traits.join(", ")}. Close second: ${season.runnerUp}.`,
        used: colours,
        palette: season.colours,
      };
    }

    setMessages((all) => [...all, { from: "you", text }, { from: "kitty", ...reply }]);
    setDraft("");
  }

  return (
    <aside className="colour-chat">
      {open && (
        <div className="chat-panel" id="colour-chat-panel">
          <header>Colour analysis</header>
          <div className="chat-log" ref={log} aria-live="polite">
            {messages.map((message, i) => (
              <div key={i} className={`chat-bubble ${message.from}${message.palette ? " result" : ""}`}>
                {message.text}
                {message.palette && (
                  <>
                    <div className="chat-swatches">
                      {message.palette.map(([name, colour]) => (
                        <figure key={name}>
                          <span style={{ background: colour }}></span>
                          <figcaption>{name}</figcaption>
                        </figure>
                      ))}
                    </div>
                    <small>
                      Read as skin {message.used.skin}, hair {message.used.hair}, eyes {message.used.eyes}. This is an
                      estimate; photo lighting can change hex codes.
                    </small>
                  </>
                )}
              </div>
            ))}
          </div>
          <form onSubmit={send}>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="skin: #..., hair: #..., eyes: #..." aria-label="Your hex codes" autoFocus />
            <button type="submit">Send</button>
          </form>
        </div>
      )}

      <button type="button" className="chat-toggle" aria-expanded={open} aria-controls="colour-chat-panel" onClick={() => setOpen(!open)}>
        <Kitty />
        <span>{open ? "Close" : "Colour analysis"}</span>
      </button>
    </aside>
  );
}