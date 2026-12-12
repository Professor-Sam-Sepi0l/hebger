# Hebger — Hebrew Semantic Engine

**Live Demo:** [https://professor-sam-sepi0l.github.io/hebger/](https://professor-sam-sepi0l.github.io/hebger/)

An interactive, root-based Hebrew learning game and force-directed linguistic graph visualiser built with **Vanilla JavaScript**, **D3.js v7**, and the **Web Audio API**.

Instead of memorising isolated flashcards, **Hebger** treats Hebrew morphology like a compiler: combining a 3-letter root (**Shoresh**) with a verb driver (**Binyan**) or noun/adjective template (**Mishkal**) to construct and deconstruct words dynamically.

---

## Key Features

- **Construction & Deconstruction Modes:** Either retrieve a root and compile it into a target word/pattern, or reverse-engineer a Hebrew word into its root, grammatical logic, and meaning.
- **Force-Directed Semantic Graph (D3.js):** Unlocked words spawn into an interactive hierarchy (`Core → Category → Biradical Gate → Shoresh → Derived Word`) with live physics controls (tension, repulsion, zoom/drag, collapsible hubs).
- **Kinetic Assembly View:** Animated root-slot compilation showing how root letters lock into pattern templates.
- **Master Pattern Network & Matrix Filter:** Press `Space` during gameplay to inspect Binyanim/Mishkalim examples or filter specific patterns into upcoming rounds.
- **Persistent Master Lexicon:** Press `Tab` on the boot screen to explore every mastered word persisted in `localStorage`.
- **Web Audio Synth & Hebrew TTS:** Procedural Web Audio soundscape/SFX paired with browser `he-IL` speech synthesis.

---

## Controls

| Key / Action | Effect |
| :--- | :--- |
| `Enter` | Submit answer |
| `Space` | Toggle Pattern Cheat Sheet / advance Kinetic Assembly & Flashcards |
| `Tab` *(Boot Screen)* | Open / close Master Lexicon Network |
| `Esc` | Return to Boot Screen |
| **Hold Node (0.8s)** | Inspect root / word metadata & play Hebrew audio |
| **Double-Click Node** | Expand / collapse child branches |

---

## Run Locally

No build step required—serve the repository root with any static HTTP server:

```bash
git clone https://github.com/Professor-Sam-Sepi0l/hebger.git
cd hebger
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

---

## Project Structure

- `index.html` — Core UI, D3.js physics & Mastergraph renderers, Web Audio engine, and gameplay state machine
- `database.js` — Root-indexed Hebrew lexical dataset (`1,622` entries / `4,136` derived forms)
- `LICENSE` & `NOTICE` — Licensing and third-party lexical attribution notices

---

## Active Roadmap

- [ ] Expand root coverage across the full Hebrew alphabet (`א–ת`) with per-word definitions and transliterations
- [ ] Map additional high-frequency Mishkalim (`kittul`, `haktala`, `hitkattlut`, `kotel`, `katul`, `katil`) and verb tenses (Past / Present / Future / Infinitive)
- [ ] Refactor into modular ES modules (`patterns`, `state`, `graph`, `audio`, `srs`) with spaced repetition

---

## License

Licensed under **PolyForm Shield 1.0.0** — see [LICENSE](LICENSE) and [NOTICE](NOTICE) for full terms.
