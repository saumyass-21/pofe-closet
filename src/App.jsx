import { useEffect, useRef, useState } from "react";
import "./App.css";
import "./stickers.css";
import mascot from "./assets/pofee.webp";
import ThemeMenu from "./ThemeMenu.jsx";
import ColourChat from "./ColourChat.jsx";
import MyCloset from "./MyCloset.jsx";
import OutfitPage from "./OutfitPage.jsx";
import "./gyaru.css"; // magazine cover look for the original design

// The song every visitor starts with: NewJeans, "Attention (250 Remix) (Instrumental)"
const DEFAULT_SONG = "spotify:track:4MhgDz4lSj2HtlUcpe3yrd";

// Instrumentals visitors can pick by name (NewJeans unless another artist is shown). To add one, copy a line and
// paste the letters that come after /track/ in its Spotify link.
const SONGS = [
  { name: "Attention (instrumental)", id: "4MhgDz4lSj2HtlUcpe3yrd" },
  { name: "Hype Boy (instrumental)", id: "6tU4EeTSSawN9sbfAjWPX4" },
  { name: "Ditto (instrumental)", id: "3dCCHYqCAMdm1GCuklUaZG" },
  { name: "OMG (instrumental)", id: "2oLVT9Lo0SavCNpGw4WfPp" },
  { name: "Hurt (instrumental)", id: "1q9V1vsIEehAm2hDT6l53g" },
  { name: "How Sweet (instrumental)", id: "54tBIDmNdxGp04gPNWCCbi" },
  { name: "Bubble Gum (instrumental)", id: "54uNtM77iZ5gawWBQGnEar" },
  { name: "Supernatural (instrumental)", id: "4823f9W4xmR3n1BebPyNaR" },
  { name: "Right Now (instrumental)", id: "6jgUrLEivd4DaiYb1izJLF" },
  { name: "Our Night is more beautiful than your Day (instrumental)", id: "6sJ6EoG4vyUC1tW718ww7f" },
  { name: "KiiiKiii - Go On (instrumental)", id: "6pbL4d2mh56rhfjNHyuexL" },
  { name: "Hearts2Hearts (H2H) - Next Chapter (instrumental)", id: "1GVDOKUVUjM0nBCB8wK9h5" },
  { name: "ILLIT - Not Cute Anymore (instrumental)", id: "4cryLSXTUB6iu5pUEvJdpF" },
  { name: "ILLIT - Cherish (My Love) (instrumental)", id: "7EjlreJM7kpDxt8wbC9YWl" },
  { name: "tripleS - Generation (instrumental)", id: "2GMjnGPZnQRkEiS8c0yYpQ" },
  { name: "tripleS - Girls' Capitalism (instrumental)", id: "7GNxCJ1yQZ67XXHMXBn3lF" },
  { name: "tripleS - Girls Never Die (instrumental)", id: "5v8DBkymCGpQlXFfpvMyZG" },
  { name: "fromis_9 - Love Me Back (instrumental)", id: "1gQClWHKL126DZHn1BorCi" },
  { name: "LE SSERAFIM - HOT (instrumental)", id: "7iH1crFi3c1dNsAkgYLhxC" },
  { name: "LE SSERAFIM - Come Over (instrumental)", id: "0ZmKN5nioRVkQoUwByaVgk" },
  { name: "LE SSERAFIM - CRAZY (instrumental)", id: "0ZnkkW6pf3S9e9IKBZNrm9" },
  { name: "NMIXX - Party O'Clock (instrumental)", id: "71d89AbplK6XVkNpfHDkJg" },
  { name: "NMIXX - Roller Coaster (instrumental)", id: "17ZknLB4g6moyMKo5dOLLT" },
  { name: "NAYEON - ABCD (instrumental)", id: "5YWOTpIRWVa6Um3BGptvWn" },
  { name: "TWICE - The Feels (instrumental)", id: "4qhSZuVCl9cDtTkzJf32il" },
  { name: "ILLIT - Billyeoon Goyangi / Do the Dance (instrumental)", id: "0kE7EmIBk3yv5G0ekyZpXu" },
];

const LOOPS_PER_SONG = 5; // change this to repeat songs more or fewer times
const SAVED_PLAYLIST = "pofe-playlist";

// the visitor's own playlist from last time, kept on their device
function loadPlaylist() {
  try {
    const id = localStorage.getItem(SAVED_PLAYLIST);
    return /^[A-Za-z0-9]{22}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

function savePlaylist(id) {
  try {
    if (id) localStorage.setItem(SAVED_PLAYLIST, id);
    else localStorage.removeItem(SAVED_PLAYLIST);
  } catch {
    // storage blocked: the playlist still plays, it just isn't remembered
  }
}

// what was playing last time, and whether the visitor had stopped it
const SAVED_MUSIC = "pofe-music";

function loadMusic() {
  try {
    return JSON.parse(localStorage.getItem(SAVED_MUSIC)) || {};
  } catch {
    return {};
  }
}

function saveMusic(update) {
  try {
    localStorage.setItem(SAVED_MUSIC, JSON.stringify({ ...loadMusic(), ...update }));
  } catch {
    // storage blocked: music works, it just isn't remembered
  }
}

function App() {
  const [playerOpen, setPlayerOpen] = useState(false);
  const [songText, setSongText] = useState("");
  const [songError, setSongError] = useState("");
  const playerSpot = useRef(null);
  const player = useRef(null);
  const playerCreated = useRef(false);
  const playWhenReady = useRef(false);
  const currentSong = useRef(DEFAULT_SONG.split(":")[2]);
  const loopCount = useRef(0);
  const playingPlaylist = useRef(false);
  const isPlaying = useRef(false);

  // Set up the Spotify player, then start the song on the visitor's first click
  useEffect(() => {
    let started = false;

    function startMusic() {
      if (started || !player.current) return;
      if (loadMusic().stopped) return; // they stopped the music: leave it off
      started = true;
      player.current.play();
    }
    window.addEventListener("click", startMusic);

    if (!playerCreated.current) {
      playerCreated.current = true;
      window.onSpotifyIframeApiReady = (api) => {
        const spot = document.createElement("div");
        playerSpot.current.appendChild(spot);
        const saved = loadPlaylist();
        if (saved) {
          playingPlaylist.current = true;
          currentSong.current = saved;
        }
        // carry on with the last single song, from where it got to
        const last = loadMusic();
        let resumeAt = 0;
        if (!saved && /^[A-Za-z0-9]{22}$/.test(last.id)) {
          currentSong.current = last.id;
          resumeAt = last.position || 0;
        }
        api.createController(
          spot,
          {
            uri: saved ? `spotify:playlist:${saved}` : `spotify:track:${currentSong.current}`,
            width: "100%",
            height: saved ? 152 : 80,
          },
          (controller) => {
            player.current = controller;

            // play each song a few times, then move on to the next one
            let lastEnd = 0;
            controller.addListener("playback_update", (event) => {
              // keep track of whether music is playing right now
              const wasPlaying = isPlaying.current;
              isPlaying.current = !event.data.isPaused;

              const at = event.data.position;
              const left = event.data.duration - at;
              if (!event.data.isPaused) {
                if (resumeAt && event.data.duration > 0) {
                  controller.seek(Math.floor(resumeAt / 1000));
                  saveMusic({ stopped: false });
                  resumeAt = 0;
                } else {
                  saveMusic({ stopped: false, id: playingPlaylist.current ? null : currentSong.current, position: at });
                }
              } else if (wasPlaying && !document.hidden && at > 0 && left > 1200) {
                // paused by hand (switching tabs clears isPlaying first, so it doesn't count)
                saveMusic({ stopped: true, position: at });
              }

              // a visitor's playlist moves through its own songs, so leave it alone
              if (playingPlaylist.current) return;

              const { position, duration } = event.data;
              const ending = duration > 0 && duration - position < 1200;
              if (!ending || Date.now() - lastEnd < 3000) return;
              lastEnd = Date.now();
              loopCount.current += 1;

              if (loopCount.current < LOOPS_PER_SONG) {
                controller.restart();
                return;
              }

              // after the last song in the list, start again from the top
              const here = SONGS.findIndex((song) => song.id === currentSong.current);
              const next = SONGS[(here + 1) % SONGS.length];
              currentSong.current = next.id;
              loopCount.current = 0;
              resumeAt = 0;
              saveMusic({ id: next.id, position: 0 });
              playWhenReady.current = true;
              controller.loadUri(`spotify:track:${next.id}`);
              controller.play();
            });
          }
        );
      };
      const script = document.createElement("script");
      script.src = "https://open.spotify.com/embed/iframe-api/v1";
      script.async = true;
      document.body.appendChild(script);
    }

    return () => window.removeEventListener("click", startMusic);
  }, []);

  // Pause the music when the visitor switches away, and carry on when they come back
  useEffect(() => {
    let resumeOnReturn = false;

    function pauseMusic() {
      if (!player.current || !isPlaying.current) return;
      resumeOnReturn = true; // only music that was playing starts again
      isPlaying.current = false;
      player.current.pause();
    }
    function resumeMusic() {
      if (!player.current || !resumeOnReturn) return;
      resumeOnReturn = false;
      player.current.resume();
    }
    function onVisibilityChange() {
      if (document.hidden) pauseMusic();
      else resumeMusic();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", pauseMusic);
    window.addEventListener("pageshow", resumeMusic);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", pauseMusic);
      window.removeEventListener("pageshow", resumeMusic);
    };
  }, []);

  // Swapping the song replaces the old one, so the old one stops
  function changeSong(event) {
    event.preventDefault();
    // ignore spaces and punctuation, so "girls capitalism" finds "Girls' Capitalism"
    const simple = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
    const typed = simple(songText);
    const link = songText.match(/(track|playlist)[/:]([A-Za-z0-9]{22})/);
    const listed = typed && SONGS.find((song) => simple(song.name).includes(typed));
    const type = link ? link[1] : "track";
    const id = link ? link[2] : listed ? listed.id : null;

    if (!id || !player.current) {
      if (id) setSongError("Still loading, try again.");
      else if (songText.includes("spotify.link")) setSongError("Open that short link, then paste the full one.");
      else setSongError("Try a song name, or a Spotify song or playlist link.");
      return;
    }
    playWhenReady.current = true;
    playingPlaylist.current = type === "playlist";
    currentSong.current = id;
    loopCount.current = 0;
    savePlaylist(type === "playlist" ? id : null); // picking a single song forgets it
    saveMusic({ stopped: false, id: type === "playlist" ? null : id, position: 0 });

    // playlists get a taller player than single songs
    const frame = playerSpot.current.querySelector("iframe");
    if (frame) frame.height = type === "playlist" ? 152 : 80;

    player.current.loadUri(`spotify:${type}:${id}`);
    player.current.play();
    setSongError("");
    setSongText("");
  }

  // A soft sparkle sound on every click (made by the browser, no sound file)
  useEffect(() => {
    let audio;

    function chime() {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      audio = audio || new AudioContext();
      audio.resume();

      // three quick high notes
      [1319, 1760, 2637].forEach((pitch, i) => {
        const start = audio.currentTime + i * 0.05;
        const tone = audio.createOscillator();
        const volume = audio.createGain();
        tone.frequency.value = pitch;
        volume.gain.setValueAtTime(0.08, start); // loudness, try 0.03 to 0.15
        volume.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
        tone.connect(volume).connect(audio.destination);
        tone.start(start);
        tone.stop(start + 0.2);
      });
    }

    window.addEventListener("click", chime);
    return () => {
      window.removeEventListener("click", chime);
      if (audio) audio.close();
    };
  }, []);

  // Glitter that follows the cursor
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // glitter colours taken from each theme's palette (the lightest shades are left out so they show up)
    const palettes = {
      gyaru: ["#e91e8b", "#f2389a", "#ff8fc4", "#ffffff"],
      coquette: ["#ffc0cb", "#e5bcbc", "#9d7e80", "#8b6b6e"],
      grunge: ["#8b0000", "#5d3fd3", "#797d62", "#f5f0e6"],
      webcore: ["#006ee9", "#e8a0ff", "#d0ffa4", "#ffffff"],
      gothic: ["#9e3440", "#b9b6b4", "#f0ebe4", "#5e1c22"],
      y2k: ["#ee2f7f", "#e0389c", "#ff9ccc", "#a6215f"],
      custom: ["var(--accent)", "var(--accent2)", "var(--ink)"],
    };
    let last = 0;

    function sprinkle(event) {
      // no glitter while touching up a photo
      if (event.target.closest?.(".touch-up")) return;

      // one burst every 35ms, so the page stays fast
      if (event.timeStamp - last < 35) return;
      last = event.timeStamp;
      const colours = palettes[document.documentElement.dataset.skin || "gyaru"] || palettes.gyaru;

      for (let i = 0; i < 4; i++) {
        const bit = document.createElement("span");
        bit.className = "cursor-glitter";
        bit.style.left = `${event.clientX + Math.random() * 30 - 15}px`;
        bit.style.top = `${event.clientY + Math.random() * 30 - 15}px`;
        bit.style.width = bit.style.height = `${1 + Math.random() * 1.2}px`;
        bit.style.color = colours[Math.floor(Math.random() * colours.length)];
        bit.addEventListener("animationend", () => bit.remove());
        document.body.appendChild(bit);
      }
    }

    window.addEventListener("pointermove", sprinkle);
    return () => window.removeEventListener("pointermove", sprinkle);
  }, []);

  return (
    <main className="site">
      {/* Decorative background details */}
      <span className="background-glitter glitter-one stk stk-star-pink" aria-hidden="true"></span>
      <span className="background-glitter glitter-two stk stk-hibiscus" aria-hidden="true"></span>
      <span className="background-glitter glitter-three stk stk-star-zebra" aria-hidden="true"></span>

      {/* Navigation */}
      <header className="topbar">
        <a href="#home" className="brand">
          <span className="brand-script">Pofé</span>
          <span className="brand-closet">Closet</span>
          <span className="brand-heart stk stk-heart-zebra" aria-hidden="true"></span>
        </a>

        <nav className="navigation">
          <a href="#features">My Closet</a>
          <a href="#recommendations">Outfit Recommendations</a>
          <a href="#try-outfit">Try Outfit</a>
          <a href="#contact">Contact</a>
        </nav>

        <div className="edition">THE STYLE EDITION · NO. 01</div>
      </header>

      {/* Hero */}
      <section className="hero" id="home">
        <div className="hero-layout">
          {/* magazine strip along the top of the cover (shown only on Gyaru) */}
          <div className="mag mag-issue">
            <span>VOL.01 · THE STYLE EDITION</span>
            <span lang="ja">女の子の、女の子によるファッション誌</span>
          </div>

          <div className="hero-copy">
            <p className="eyebrow"><span className="stk stk-star-pink" aria-hidden="true"></span> WELCOME TO YOUR FASHION WORLD <span className="stk stk-star-pink" aria-hidden="true"></span></p>

            <h1>
              <span className="hero-pofe">Pofé</span>
              <span className="hero-closet">Closet</span>
              <span className="mag mag-side" lang="ja" aria-hidden="true">今日もかわいくアゲてこ！</span>
            </h1>

            <div className="girl-tagline">
              By a girl, for the girls.
            </div>

            <p className="hero-description">
              Experiment with your style and turn your closet into your own
              little fashion universe.
            </p>

            <a className="hero-button" href="#closet">
              EXPLORE YOUR CLOSET <span>↗</span>
            </a>

            <div className="hero-footnote">
              <span className="stk stk-heart-zebra" aria-hidden="true"></span> FASHION IS YOURS TO PLAY WITH <span className="stk stk-heart-zebra" aria-hidden="true"></span>
            </div>
          </div>

          <div className="hero-art">
            <span className="leopard-sticker leopard-left stk stk-star-leopard" aria-hidden="true"></span>
            <div className="big-star" aria-hidden="true">★</div>
            <span className="star-sparkle sparkle-a stk stk-stars-zebra" aria-hidden="true"></span>
            <span className="star-sparkle sparkle-b stk stk-flower" aria-hidden="true"></span>
            <span className="star-sparkle sparkle-c stk stk-star-zebra" aria-hidden="true"></span>

            <div className="mascot-glitter"></div>

            <img
              src={mascot}
              alt="Pofé Closet mascot"
              className="mascot-image"
            />

            <div className="thought-bubble">
              <span>how can we be of help?</span>
              <span className="bubble-heart stk stk-heart-zebra" aria-hidden="true"></span>
            </div>

            <span className="fashion-sticker sticker-bow stk stk-bow-pink" aria-hidden="true"></span>
            <span className="fashion-sticker sticker-star stk stk-star-leopard" aria-hidden="true"></span>
            <span className="fashion-sticker sticker-heart stk stk-heart-zebra" aria-hidden="true"></span>
            <div className="mini-caption">YOUR STYLE, YOUR RULES!</div>
          </div>

          {/* cover lines: each one jumps to its section */}
          <div className="mag mag-lines">
            <a href="#closet">
              <small>FEATURE 01</small>
              <b>MY CLOSET</b>
              <span lang="ja">お洋服ぜんぶ集合♡</span>
            </a>
            <a href="#recommendations">
              <small>FEATURE 02</small>
              <b>OUTFIT MIX</b>
              <span lang="ja">今日なに着る？</span>
            </a>
            <a href="#try-outfit">
              <small>COMING SOON</small>
              <b>TRY-ON</b>
              <span lang="ja">試着はおたのしみに！</span>
            </a>
            <div className="mag-burst" aria-hidden="true"><i lang="ja">超<br />かわいい</i></div>
            <div className="mag-barcode" aria-hidden="true">POFÉ·01</div>
          </div>
        </div>
      </section>

      {/* Magazine divider */}
      <div className="magazine-divider">
        <span className="divider-sticker stk stk-star-leopard" aria-hidden="true"></span>
        <span>GLAMOUR · STYLE · CONFIDENCE · YOU</span>
        <span className="divider-sticker stk stk-star-leopard" aria-hidden="true"></span>
      </div>

      {/* Feature sections */}
      <section className="features-section">
        <div className="section-heading">
          <span className="section-kicker">THE POFÉ EDIT</span>
          <h2>YOUR STYLE STARTS HERE!</h2>
          <p>Everything you need to play dress-up with your wardrobe.</p>
        </div>

        <div id="features" className="feature-grid">
          <a className="feature-card closet-card" href="#closet" id="closet">
            <span className="whiskers whiskers-left" aria-hidden="true"></span>
            <span className="whiskers whiskers-right" aria-hidden="true"></span>
            <div className="card-number">01 / YOUR COLLECTION</div>
            <div className="feature-icon" aria-hidden="true">=^･ω･^=</div>
            <h3>MY CLOSET</h3>
            <p>
              Your very own digital wardrobe! Upload and organise your clothes,
              shoes, bags and accessories. Favourite the pieces you love and
              keep all your fashion finds in one place.
            </p>
            <span className="card-link">OPEN MY CLOSET ↗</span>
            <span className="card-decoration stk stk-bow-stripe" aria-hidden="true"></span>
          </a>

          <a
            className="feature-card outfit-card"
            href="#outfits"
            id="recommendations"
          >
            <span className="whiskers whiskers-left" aria-hidden="true"></span>
            <span className="whiskers whiskers-right" aria-hidden="true"></span>
            <div className="card-number">02 / THE STYLE MIX</div>
            <div className="feature-icon" aria-hidden="true">=^･ω･^=</div>
            <h3>OUTFIT RECOMMENDATIONS</h3>
            <p>
              Let the outfit magic begin! Mix and match your own tops, bottoms,
              jackets, shoes and accessories, or let AI recommend outfits for
              you and discover looks you might never have thought of.
            </p>
            <span className="card-link">FIND MY OUTFITS ↗</span>
            <span className="card-decoration stk stk-hibiscus" aria-hidden="true"></span>
          </a>

          <a
            className="feature-card try-card"
            href="#try-outfit"
            id="try-outfit"
          >
            <span className="whiskers whiskers-left" aria-hidden="true"></span>
            <span className="whiskers whiskers-right" aria-hidden="true"></span>
            <div className="card-number">03 / THE FIT CHECK</div>
            <div className="feature-icon" aria-hidden="true">=^･ω･^=</div>
            <h3>TRY OUTFIT</h3>
            <p>
              Have an outfit in mind? Preview recommended looks or explore
              pieces from fashion stores and see how different outfits could
              look on you. Virtual try-on is coming in a future update!
            </p>
            <span className="card-link">TRY A LOOK ↗</span>
            <span className="card-decoration stk stk-phone" aria-hidden="true"></span>
          </a>
        </div>
      </section>

      {/* Contact and support */}
      <section className="contact-section" id="contact">
        <div className="contact-card">
          <span className="section-kicker"><span className="stk stk-bow-pink" aria-hidden="true"></span> STAY IN TOUCH <span className="stk stk-bow-pink" aria-hidden="true"></span></span>
          <h2>SAY HI, GORGEOUS!</h2>
          <p>Follow along for style inspo, or email us if you need support.</p>

          <div className="contact-links">
            <a
              className="contact-link"
              href="https://www.instagram.com/pofeescloset/"
              target="_blank"
              rel="noreferrer"
            >
              <small>INSTAGRAM</small>
              @pofeescloset
            </a>
            <a className="contact-link" href="mailto:pofeescloset@gmail.com">
              <small>SUPPORT</small>
              pofeescloset@gmail.com
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="footer">
        <span>POFÉ CLOSET © 2026</span>
        <span>MADE WITH <span className="stk stk-heart-zebra" aria-hidden="true"></span> FOR YOUR STYLE</span>
        <span>THE GIRLS' FASHION CLUB <span className="stk stk-star-pink" aria-hidden="true"></span></span>
      </footer>

      {/* Heart music menu: hidden with CSS when closed, so the song keeps playing */}
      <aside className={playerOpen ? "heart-player" : "heart-player is-closed"}>
        <div className="heart-menu">
          <p className="heart-title">PICK YOUR SONG</p>

          <p className="heart-help">Type a song name, or paste your playlist link. For the best experience, use an instrumental playlist.</p>

          <form className="heart-form" onSubmit={changeSong}>
            <input
              value={songText}
              onChange={(event) => setSongText(event.target.value)}
              list="song-list"
              placeholder="Song name or playlist link"
              aria-label="Song name, or Spotify song or playlist link"
            />
            <button type="submit">PLAY</button>
          </form>
          <datalist id="song-list">
            {SONGS.map((song) => (
              <option key={song.id} value={song.name} />
            ))}
          </datalist>
          <p className="heart-error" role="status">{songError}</p>

          <div className="heart-spotify" ref={playerSpot}></div>
        </div>

        <button
          type="button"
          className="heart-toggle"
          aria-expanded={playerOpen}
          aria-label="Music menu"
          onClick={() => setPlayerOpen(!playerOpen)}
        >
          {playerOpen ? "✕" : "♫"}
        </button>
      </aside>

      {/* Themes menu */}
      <ThemeMenu />
      <ColourChat />
      <MyCloset />
      <OutfitPage />
    </main>
  );
}

export default App;