# Hebger — Hebrew Semantic Engine

**Live Demo:** [https://professor-sam-sepi0l.github.io/hebger/](https://professor-sam-sepi0l.github.io/hebger/) · **Support:** [☕ Buy me a coffee](https://ko-fi.com/sepi0l)

An interactive, root-based Hebrew learning game and force-directed linguistic graph visualiser built with **Vanilla JavaScript**, **D3.js v7**, and the **Web Audio API**.

Instead of memorising isolated flashcards, **Hebger** treats Hebrew morphology like a compiler: combining a 3-letter root (**Shoresh**) with a verb driver (**Binyan**) or noun/adjective template (**Mishkal**) to construct and deconstruct words dynamically.

---

## Key Features

- **Full Alef–Tav (`א–ת`) Phono-Semantic Lexicon:** Complete 22-letter coverage across all **7 Binyanim** (Present, Past, Future, Imperative & Infinitive) and **13 Noun/Adjective Mishkalim**, accepting standard Israeli *Ktiv Maleh* (`דיבר`), defective *Ktiv Chaser* (`דבר`), pointed Hebrew (`דִּבֵּר`), and transliteration (`diber`).
- **Shoresh Dojo (Beginner Root Trainer):** Dedicated 5-root study & active-recall mode (`Study Cards → Recall Shoresh & Meaning`) with audio word examples and a **"My Learned Roots"** pool scope so new learners can master roots before compiling words from them.
- **Granular Grammar & Gender Scope Pills:** Independently toggle **Present**, **Past**, **Future**, **Infinitive**, **Nouns/Adj (Mishkalim)**, **Masc**, **Female**, and **Extended Persons (`I / You / They`)** on the boot screen or mid-session inside `Esc` Settings (paired with `All Roots` vs. `My Learned Roots`).
- **Construction & Deconstruction Modes:** Retrieve a root and compile it into a target word/pattern (with an optional non-spoiling `Hint` button), or reverse-engineer a Hebrew word back into its Shoresh, pattern logic, and forgiving English gloss.
- **5-Tier Force-Directed Semantic Graph (D3.js):** Unlocked words spawn into an interactive hierarchy (`Core → Phono-Semantic Cluster → Bi-Radical Gate → Shoresh → Compiled Word`) pairing classical Semitic action etymons with *Sefer Yetzirah* articulatory mouth zones (*Motza'ei HaPeh*).
- **Pure Hebrew RTL Kinetic Assembly:** Right-to-left (`פ ← ע ← ל`) morphological stage showing root consonants locking into Binyan & Mishkal skeletons.
- **Cheat Sheet 2.0 (`Space` / `📖 Patterns`):** Live **Present / Past / Future / Infinitive** verb tense tabs, `עברית ↔ Translit` script toggle, inline 🔊 word audio, and round pattern filtering.
- **Universal Byte-Sliced Hebrew Audio + Synth:** `2,400` frame-aligned neural Hebrew MP3 clips across 22 letter byte-packs (`audio/pack_01..22.mp3`) decoded on demand via WebAudio (`<1 MB` RAM, works identically across Linux, Windows, macOS, and mobile without OS voice packs), with verified browser `he-IL` TTS fallback.

---

## Controls (Keyboard + Full Mouse/Touch HUD Buttons)

| Key / Button | Effect |
| :--- | :--- |
| `Enter` / `Compile` | Submit answer |
| `Hint` | Reveal non-spoiling phono-semantic gate or pattern clue for the current step |
| `Space` / `📖 Patterns` | Toggle Cheat Sheet 2.0 / advance RTL Kinetic Assembly & Flashcards |
| `Tab` / `🕸️ Lexicon` | Open / close persistent Master Lexicon Network |
| `Esc` / `⏸ Menu` | Pause timer (non-destructive), view How-to-Play guide, & adjust audio/scope/physics |
| **Tap or Hold Node** | Inspect Phono-Semantic Gate, Shoresh, or Word metadata & play pronunciation |
| **Double-Click Node** | Expand / collapse child branches |

---

## Run & Test Locally

No bundler or build step required—serve the repository root with any static HTTP server:

```bash
git clone https://github.com/Professor-Sam-Sepi0l/hebger.git
cd hebger
npm test          # Runs the 12-suite automated Node verification check
npm run serve     # Serves on http://localhost:8000
```

Then open `http://localhost:8000` (append `?dev=1` to unlock the `` ` `` live module X-Ray HUD, or open `http://localhost:8000/circuit-lab.html` for the standalone circuit bench).

---

## Project Structure (4-Layer Vanilla ES Modules)

- `index.html`, `styles.css`, `manifest.webmanifest` — Responsive desktop & mobile shell
- `src/main.js` — Layer 3 coordinator, session lifecycle, and keyboard/touch router
- `src/ui.js`, `src/graph.js`, `src/audio.js`, `src/storage.js`, `src/xray.js` — Layer 2 safe DOM UI, 5-tier D3 graphs, byte-sliced WebAudio engine, persistence, and live X-Ray HUD
- `src/state.js` — Layer 1 pure Finite-State Machine (Shoresh Dojo, Construction, Deconstruction, Hints, Pause, Core/All/Learned scope)
- `src/utils.js`, `src/patterns.js`, `src/gates.js`, `src/dataAdapter.js`, `src/xrayBus.js` — Layer 0 Hebrew orthography/gloss graders, Binyan/Mishkal catalog & RTL templates, Phono-Semantic gates, and lexicon adapter
- `data/lexicon.json` & `data/DATA_LICENSE.md` — Compiled 22-letter Hebrew lexical dataset (`CC BY-SA 4.0`, isolated cleanly from engine code)
- `audio/pack_01.mp3`…`pack_22.mp3` & `audio/manifest.json` — Byte-indexed 24kbps mono Hebrew pronunciation packs
- `scripts/build_lexicon.py` & `scripts/build_audio.py` — Offline Alef–Tav lexicon compiler & dual-engine (`edge-tts` / offline `phonikud` + `piper-tts`) audio pack builder
- `tests/verify.mjs` — Automated Node test suite

---

## Roadmap

- [x] Expand root coverage across the full Hebrew alphabet (`א–ת`) with per-word definitions and transliterations
- [x] Map all 7 Binyanim across verb tenses (Present / Past / Future / Infinitive) and 13+ high-frequency Mishkalim
- [x] Refactor into modular 4-layer Vanilla ES modules (`utils`, `patterns`, `gates`, `dataAdapter`, `state`, `storage`, `audio`, `ui`, `graph`, `xray`, `main`) with universal byte-sliced MP3 audio
- [ ] Spaced-repetition (SRS) review scheduling across mastered lexicon nodes

---

## License

Engine source code is licensed under **PolyForm Shield 1.0.0** — see [LICENSE](LICENSE) and [NOTICE](NOTICE). Lexical dataset (`data/lexicon.json`) is separately licensed under **CC BY-SA 4.0** — see [data/DATA_LICENSE.md](data/DATA_LICENSE.md).
