# Lexical Dataset License (`data/lexicon.json`)

The compiled Hebrew lexical dataset in `data/lexicon.json` is derived from **English Wiktionary** (extracted via **Kaikki.org** / `wiktextract`) together with morphological root-pattern annotations.

- **License:** [Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/) and [GNU Free Documentation License (GFDL)](https://www.gnu.org/licenses/fdl-1.3.html).
- **Sources & Attribution:**
  - Wiktionary contributors, *English Wiktionary* (Hebrew entries, roots, vocalized forms, conjugations, and English glosses): https://en.wiktionary.org/
  - Tatu Ylonen, *Kaikki.org machine-readable Wiktionary extracts*: https://kaikki.org/dictionary/Hebrew/
- **Separation from Engine Code:** Under CC BY-SA 4.0, this data file is an independent lexical database loaded via `fetch()` at runtime. The Hebger game engine source code (`index.html`, `styles.css`, `src/*.js`) remains separately licensed under `LICENSE` (`PolyForm-Shield-1.0.0`).
