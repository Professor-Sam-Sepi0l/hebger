/*
SPDX-License-Identifier: PolyForm-Shield-1.0.0
License-URL: https://polyformproject.org/licenses/shield/1.0.0
Required Notice: Copyright (c) 2026 Professor-Sam-Sepi0l (https://github.com/Professor-Sam-Sepi0l/hebger)
*/

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  stripNiqqud,
  normalizeRoot,
  checkRootMatch,
  checkHebrewMatch,
  checkTranslationMatch,
  shuffle,
} from "../src/utils.js";
import {
  PATTERN_CATALOG,
  VERB_TENSES,
  classifyEntryPattern,
  getPatternMeta,
  filterPatternExamples,
  buildRtlAssembly,
} from "../src/patterns.js";
import {
  BIRADICAL_GATES,
  LETTER_TO_MOUTH_ZONE,
  LOANWORD_GATE_ID,
  assignGate,
  getGateInfo,
  assignCategory,
} from "../src/gates.js";
import { compileLexiconPayload } from "../src/dataAdapter.js";
import { loadSavedState, saveMasterLexicon, saveSettings, clearAllSavedData } from "../src/storage.js";
import {
  createGameState,
  getFilteredPool,
  matchesScopeFilter,
  startNewSession,
  startRootDojoSession,
  getCurrentStepHint,
  submitAnswer,
  advanceAssemblyStage,
  togglePause,
  tickTimer,
  updateSettings,
} from "../src/state.js";
import { createAudioEngine } from "../src/audio.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const LEXICON_PATH = path.join(ROOT_DIR, "data", "lexicon.json");
const MANIFEST_PATH = path.join(ROOT_DIR, "audio", "manifest.json");

const ALEF_TAV = [..."אבגדהוזחטיכלמנסעפצקרשת"];
const rawLexicon = JSON.parse(fs.readFileSync(LEXICON_PATH, "utf8"));

// ============================================================================
// 1. SOCKET #1 — src/utils.js
// ============================================================================
test("SOCKET 1.1: stripNiqqud strips Hebrew vowel & cantillation marks safely", () => {
  assert.equal(stripNiqqud("דִּבֵּר"), "דבר");
  assert.equal(stripNiqqud("כּוֹתֵב"), "כותב");
  assert.equal(stripNiqqud(null), "");
  assert.equal(stripNiqqud(undefined), "");
});

test("SOCKET 1.2 & 1.3: normalizeRoot & checkRootMatch handle dashes, spaces, and Sofit letters", () => {
  assert.equal(normalizeRoot("ה-ל-ך"), "הלכ");
  assert.equal(normalizeRoot("ט-ח-ן"), "טחנ");
  assert.equal(checkRootMatch("הלך", "ה-ל-ך"), true);
  assert.equal(checkRootMatch("ה-ל-כ", "ה-ל-ך"), true);
  assert.equal(checkRootMatch("", "ה-ל-ך"), false);
  assert.equal(checkRootMatch("כתב", "ה-ל-ך"), false);
});

test("SOCKET 1.4: checkHebrewMatch accepts Ktiv Maleh, Ktiv Chaser, Niqqud, and Transliteration", () => {
  const sample = {
    hebrewNiqqud: "דִּבֵּר",
    hebrewPlain: "דיבר",
    acceptedPlain: ["דיבר", "דבר"],
    translit: "diber",
  };
  assert.equal(checkHebrewMatch("דיבר", sample), true, "Should accept standard Israeli Ktiv Maleh");
  assert.equal(checkHebrewMatch("דבר", sample), true, "Should accept defective Ktiv Chaser");
  assert.equal(checkHebrewMatch("דִּבֵּר", sample), true, "Should accept pointed Hebrew");
  assert.equal(checkHebrewMatch("Diber", sample), true, "Should accept case-insensitive transliteration");
  assert.equal(checkHebrewMatch("", sample), false);
  assert.equal(checkHebrewMatch("שמר", sample), false);
});

test("SOCKET 1.5: checkTranslationMatch forgives leading 'to/a/an/the' and parenthetical notes", () => {
  const gloss = "to plaster (a wall); to cover up (coll.), a shield [archaic]";
  assert.equal(checkTranslationMatch("plaster", gloss), true);
  assert.equal(checkTranslationMatch("to plaster", gloss), true);
  assert.equal(checkTranslationMatch("cover up", gloss), true);
  assert.equal(checkTranslationMatch("shield", gloss), true);
  assert.equal(checkTranslationMatch("a shield", gloss), true);
  assert.equal(checkTranslationMatch("", gloss), false);
  assert.equal(checkTranslationMatch("destroy", gloss), false);
});

test("SOCKET 1.6: shuffle returns a pure non-mutating permutation", () => {
  const orig = [1, 2, 3, 4, 5, 6];
  const snap = [...orig];
  const out = shuffle(orig);
  assert.deepEqual(orig, snap, "Original array must never be mutated");
  assert.deepEqual([...out].sort((a, b) => a - b), snap);
});

// ============================================================================
// 2. SOCKET #2 — src/patterns.js
// ============================================================================
test("SOCKET 2.1 & 2.2: classifyEntryPattern maps all 7 Binyanim and 13 Mishkalim + Stem", () => {
  assert.equal(classifyEntryPattern({ pos: "verb", binyan: "pa'al", root: "כ-ת-ב" }), "Katav");
  assert.equal(classifyEntryPattern({ pos: "verb", binyan: "pu'al", root: "ד-ב-ר" }), "Kutav");
  assert.equal(classifyEntryPattern({ pos: "verb", binyan: "huf'al", root: "פ-ע-ל" }), "Huchtav");
  assert.equal(classifyEntryPattern({ pos: "adj", mishkal: "mekuttal", root: "ס-ד-ר" }), "Mekuttal");
  assert.equal(classifyEntryPattern({ pos: "noun", mishkal: "kitalon", root: "ז-כ-ר" }), "Kitavon");
  assert.equal(classifyEntryPattern({ pos: "noun", mishkal: "ktilut", root: "ח-ש-ב" }), "Kteevut");
  assert.equal(classifyEntryPattern({ pos: "noun", mishkal: "stem", root: "טורניר", isLoanword: true }), "Stem");
  assert.equal(getPatternMeta("Hichtiv").hebrewTitle, "הִפְעִיל");
});

test("SOCKET 2.3 & 2.4: filterPatternExamples & buildRtlAssembly produce RTL Hebrew templates", () => {
  const canonicalVerb = {
    root: "כ-ת-ב",
    isLoanword: false,
    isCoreForm: true,
    pos: "verb",
    binyan: "pa'al",
    tense: "present",
    basePattern: "Katav",
    hebrewNiqqud: "כּוֹתֵב",
    hebrewPlain: "כותב",
  };
  const rtl = buildRtlAssembly(canonicalVerb);
  assert.equal(rtl.dir, "rtl");
  assert.equal(rtl.isCanonical, true);
  const slotPlaceholders = rtl.tokens.filter((t) => t.kind === "slot").map((t) => t.placeholder);
  const slotRadicals = rtl.tokens.filter((t) => t.kind === "slot").map((t) => t.radical);
  assert.deepEqual(slotPlaceholders, ["פ", "ע", "ל"]);
  assert.deepEqual(slotRadicals, ["כ", "ת", "ב"]);

  const quadRoot = {
    root: "ד-מ-י-ן",
    isLoanword: false,
    isCoreForm: true,
    pos: "verb",
    binyan: "pi'el",
    tense: "past",
    basePattern: "Kitev",
    hebrewNiqqud: "דִּמְיֵן",
    hebrewPlain: "דמיין",
  };
  const quadRtl = buildRtlAssembly(quadRoot);
  assert.equal(quadRtl.isCanonical, false, "4-letter roots should cleanly fall back to _ _ _ _ slots");
  assert.equal(quadRtl.tokens.length, 4);
});

// ============================================================================
// 3. SOCKET #3 — src/gates.js
// ============================================================================
test("SOCKET 3.1–3.3: assignGate, getGateInfo, and assignCategory map Action Etymons, all 22 Mouth-Zone letters, & Loanwords", () => {
  assert.equal(Object.keys(BIRADICAL_GATES).length, 16);
  assert.equal(Object.keys(LETTER_TO_MOUTH_ZONE).length, 22, "All 22 Hebrew letters must map to a Sefer Yetzirah mouth zone");
  assert.equal(assignGate("פ-ר-ד", false), "Gate פ-ר");
  assert.equal(assignGate("ד-מ-י-ן", false), "Gate ד-מ", "4-letter roots map cleanly to their initial bi-radical gate");
  assert.equal(assignGate("טורניר", true), LOANWORD_GATE_ID);
  assert.equal(assignGate("-", false), LOANWORD_GATE_ID);

  const actionInfo = getGateInfo("Gate פ-ר");
  assert.equal(actionInfo.cluster, "Cutting & Splitting");
  assert.ok(actionInfo.coreMeaning.length > 10);

  const mouthInfo = getGateInfo("Gate כ-ת");
  assert.equal(mouthInfo.cluster, "Palatal Gates (ג·י·כ·ק)");
  assert.ok(mouthInfo.coreMeaning.length > 10);

  assert.equal(assignCategory("Gate פ-ר"), "Cutting & Splitting");
  assert.equal(assignCategory("Gate כ-ת"), "Palatal Gates (ג·י·כ·ק)");
  assert.equal(assignCategory(LOANWORD_GATE_ID), "Loanwords & Stems");
});

// ============================================================================
// 4. LEXICON SCHEMA & COVERAGE (22 Letters, 7 Binyanim x 4 Tenses, 13 Mishkalim)
// ============================================================================
test("Lexicon covers all 22 Hebrew letters (א–ת), zero '-' roots, 7 Binyanim x 4 Tenses, and 13 Mishkalim", () => {
  const compiled = compileLexiconPayload(rawLexicon);
  assert.ok(compiled.vocabData.length >= 2000, `Expected >=2000 entries, got ${compiled.vocabData.length}`);
  assert.ok(compiled.availableCategories.length >= 5, "Boot #mode-select must have populated categories");

  const wordLetters = new Set();
  for (const item of compiled.vocabData) {
    assert.notEqual(item.root, "-", "Zero root === '-' entries permitted");
    assert.ok(item.targetTranslation.length > 0, `Empty gloss on ${item.id}`);
    assert.match(item.translit, /^[a-z-]+$/, `Translit must be clean ASCII [a-z-], got '${item.translit}' on ${item.id}`);
    const first = item.hebrewPlain[0];
    wordLetters.add(first);
  }

  // Verify homograph root alignment on חָלוּק ("Divided") -> "to divide..." (never "to slip")
  const chaluk = compiled.vocabData.find((w) => w.root === "ח-ל-ק" && /divided/i.test(w.gloss));
  assert.ok(chaluk, "Expected ח-ל-ק 'divided' entry");
  assert.match(chaluk.rootDefinition, /divide|split/i);
  for (const letter of ALEF_TAV) {
    assert.ok(wordLetters.has(letter), `Missing Hebrew starting letter ${letter} in compiled lexicon`);
  }

  // Verify all 7 Binyanim populate real examples across Present, Past, Future (+ Infinitive for the 5 non-pure-passive Binyanim)
  const binyanim = PATTERN_CATALOG.filter((p) => p.kind === "binyan");
  assert.equal(binyanim.length, 7);
  for (const b of binyanim) {
    for (const tense of VERB_TENSES) {
      if (tense === "infinitive" && b.hasInfinitive === false) continue;
      const examples = filterPatternExamples(compiled.vocabData, b.id, { tense, limit: 30 });
      assert.ok(
        examples.length > 0,
        `Binyan ${b.id} (${b.binyanKey}) must have Cheat Sheet 2.0 examples for tense '${tense}'`
      );
      assert.ok(examples.length <= 30, "Cheat Sheet examples must respect 30-item cap");
    }
  }

  // Verify all 13 Mishkalim populate real examples
  const mishkalim = PATTERN_CATALOG.filter((p) => p.kind === "mishkal");
  assert.equal(mishkalim.length, 13);
  for (const m of mishkalim) {
    const examples = filterPatternExamples(compiled.vocabData, m.id, { limit: 30 });
    assert.ok(examples.length > 0, `Mishkal ${m.id} must have populated examples`);
  }
});

// ============================================================================
// 5. AUDIO BYTE-PACK MANIFEST & MPEG SYNC HEADERS
// ============================================================================
test("Universal Audio Byte-Packs exist with valid MPEG frame sync headers (0xFF)", () => {
  assert.ok(fs.existsSync(MANIFEST_PATH), "audio/manifest.json must exist");
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  assert.ok(manifest.totalClips >= 2000, `Expected >=2000 packed clips, got ${manifest.totalClips}`);

  for (let p = 1; p <= 22; p++) {
    const rel = manifest.packs[String(p)];
    assert.ok(rel, `Missing pack ${p} in manifest`);
    const absPack = path.join(ROOT_DIR, rel);
    assert.ok(fs.existsSync(absPack), `Missing MP3 pack file ${absPack}`);
  }

  // Sample 25 clips across the manifest and verify exact byte-slice MPEG sync header (0xFF)
  const clipEntries = Object.entries(manifest.clips);
  const step = Math.max(1, Math.floor(clipEntries.length / 25));
  for (let i = 0; i < clipEntries.length; i += step) {
    const [word, [packIdx, byteOffset, byteLength]] = clipEntries[i];
    const packPath = path.join(ROOT_DIR, manifest.packs[String(packIdx)]);
    const fd = fs.openSync(packPath, "r");
    const header = Buffer.alloc(2);
    fs.readSync(fd, header, 0, 2, byteOffset);
    fs.closeSync(fd);
    assert.equal(header[0], 0xff, `Clip '${word}' at pack ${packIdx}@${byteOffset} must start with 0xFF sync byte`);
    assert.ok((header[1] & 0xe0) === 0xe0, `Clip '${word}' second byte must have MPEG frame sync bits`);
    assert.ok(byteLength > 128, `Clip '${word}' byteLength should be > 128 bytes`);
  }
});

// ============================================================================
// 6. SOCKET #4 & STORAGE — Pure FSM Game State (Construction, Deconstruction, Pause)
// ============================================================================
test("SOCKET 4 & FSM: Construction round, Deconstruction round, Esc Pause, and Storage persistence", () => {
  clearAllSavedData();
  saveMasterLexicon(["heb_0001"]);
  saveSettings({ musicVolume: 0.5, conjugationMode: "core" });
  const saved = loadSavedState();
  assert.deepEqual(saved.masterLexicon, ["heb_0001"]);
  assert.equal(saved.settings.musicVolume, 0.5);

  const compiled = compileLexiconPayload(rawLexicon);
  let state = createGameState({
    vocabData: compiled.vocabData,
    rootDictionary: compiled.rootDictionary,
    saved,
  });

  // Start Construction round
  state = startNewSession(state, { category: "ALL" });
  assert.equal(state.phase, "ROOT");
  assert.ok(state.currentTarget);
  const target = state.currentTarget;

  // Test Esc Pause freezes timer without wiping active challenge
  state = tickTimer(state);
  assert.equal(state.elapsedSeconds, 1);
  state = togglePause(state);
  assert.equal(state.isPaused, true);
  state = tickTimer(state);
  assert.equal(state.elapsedSeconds, 1, "Paused timer must not increment");
  assert.equal(state.currentTarget.id, target.id, "Pausing must not wipe active challenge");
  state = togglePause(state);
  assert.equal(state.isPaused, false);

  // Step through ROOT -> WORD -> DEF -> TRANS -> ASSEMBLY_READY -> ASSEMBLY_DONE -> FLASH_WAIT -> Next word
  let res = submitAnswer(state, target.root);
  assert.equal(res.accepted, true);
  assert.equal(res.state.phase, "WORD");

  res = submitAnswer(res.state, target.hebrewPlain);
  assert.equal(res.accepted, true);
  assert.equal(res.state.phase, "DEF");

  res = submitAnswer(res.state, target.patternMeaning);
  assert.equal(res.accepted, true);
  assert.equal(res.state.phase, "TRANS");

  const firstGloss = target.targetTranslation.split(/[,;/]/)[0];
  res = submitAnswer(res.state, firstGloss);
  assert.equal(res.accepted, true);
  assert.equal(res.state.phase, "ASSEMBLY_READY");
  assert.ok(res.state.masterLexicon.includes(target.id));

  let afterSpace = advanceAssemblyStage(res.state);
  assert.equal(afterSpace.phase, "ASSEMBLY_DONE");
  afterSpace = advanceAssemblyStage(afterSpace);
  assert.equal(afterSpace.phase, "FLASH_WAIT");
  afterSpace = advanceAssemblyStage(afterSpace);
  assert.equal(afterSpace.progressCount, 1);

  // Test Deconstruction path
  let deconState = updateSettings(afterSpace, { deconstructMode: true });
  assert.equal(deconState.phase, "DECONSTRUCT_ROOT");
  const dTarget = deconState.currentTarget;

  res = submitAnswer(deconState, dTarget.root.replace(/-/g, ""));
  assert.equal(res.accepted, true);
  assert.equal(res.state.phase, "DECONSTRUCT_PATTERN");

  res = submitAnswer(res.state, dTarget.patternMeaning);
  assert.equal(res.accepted, true);
  assert.equal(res.state.phase, "DECONSTRUCT_TRANS");

  res = submitAnswer(res.state, dTarget.targetTranslation.split(/[,;/]/)[0]);
  assert.equal(res.accepted, true);
  assert.equal(res.state.phase, "ASSEMBLY_READY");

  // Test Hint helper & Shoresh Dojo 5-root learning mode
  const hintStr = getCurrentStepHint({ ...state, phase: "ROOT" });
  assert.match(hintStr, /^Hint: Starts with /);

  let dojo = startRootDojoSession(state, { packSize: 2 });
  assert.equal(dojo.sessionMode, "DOJO");
  assert.equal(dojo.phase, "DOJO_STUDY");
  let safety = 0;
  while (dojo.phase !== "ROUND_MODAL" && safety++ < 15) {
    const ans =
      dojo.phase === "DOJO_RECALL_MEANING"
        ? dojo.currentTarget.rootDefinition.split(/[,;/]/)[0]
        : dojo.currentTarget.root;
    const stepRes = submitAnswer(dojo, ans);
    assert.equal(stepRes.accepted, true);
    dojo = stepRes.state;
  }
  assert.equal(dojo.phase, "ROUND_MODAL");
  assert.equal(dojo.masteredRoots.length, 2);

  // Test granular grammar & gender scope toggles (Present / Past / Future / Infinitive / Mishkalim / Masc / Female / Extended)
  const femFutureOnly = updateSettings(state, {
    scopePresent: false,
    scopePast: false,
    scopeFuture: true,
    scopeInfinitive: false,
    scopeMishkalim: false,
    scopeMasc: false,
    scopeFem: true,
    scopeExtended: false,
  });
  const femFuturePool = getFilteredPool(femFutureOnly);
  assert.ok(femFuturePool.length > 100, `Expected >100 feminine future singular verbs, got ${femFuturePool.length}`);
  assert.ok(
    femFuturePool.every((w) => w.pos === "verb" && w.tense === "future" && w.personGender === "3fs"),
    "Female Future (base singular) scope must strictly yield 3fs future verbs"
  );

  const femPresentExt = updateSettings(state, {
    scopePresent: true,
    scopePast: false,
    scopeFuture: false,
    scopeInfinitive: false,
    scopeMishkalim: false,
    scopeMasc: false,
    scopeFem: true,
    scopeExtended: true,
  });
  const femPresentPool = getFilteredPool(femPresentExt);
  assert.ok(femPresentPool.some((w) => w.personGender === "f.sg") && femPresentPool.some((w) => w.personGender === "f.pl"));
  assert.ok(femPresentPool.every((w) => w.pos === "verb" && w.tense === "present" && !["m.sg", "m.pl"].includes(w.personGender)));

  // Guardrail: unchecking the last active gender automatically flips the sibling gender ON
  const guardGender = updateSettings(
    updateSettings(state, { scopeMasc: true, scopeFem: false }),
    { scopeMasc: false }
  );
  assert.equal(guardGender.settings.scopeFem, true, "Unchecking Masc when Fem is off must auto-enable Fem");
  assert.ok(matchesScopeFilter(femFuturePool[0], guardGender.settings));
});

// ============================================================================
// 7. LAYER 2/3 DOM-BINDING, ZERO-XSS & ASSET INTEGRITY
// ============================================================================
test("HTML shell, CSS, PWA manifest, DOM ID bindings, and zero-innerHTML AppSec rules pass", () => {
  const indexHtml = fs.readFileSync(path.join(ROOT_DIR, "index.html"), "utf8");
  const stylesCss = fs.readFileSync(path.join(ROOT_DIR, "styles.css"), "utf8");
  const pwaManifest = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "manifest.webmanifest"), "utf8"));

  assert.equal(pwaManifest.short_name, "Hebger");
  assert.ok(stylesCss.includes("#pause-modal") && stylesCss.includes("#xray-drawer"));
  assert.ok(!indexHtml.includes("database.js"), "Legacy database.js script tag should be removed from index.html");
  assert.ok(indexHtml.includes('./src/main.js'), "index.html must boot modular ./src/main.js");

  // Collect every id="..." declared in index.html
  const htmlIds = new Set([...indexHtml.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));

  // Verify every literal getElementById("...") and id array across src/*.js exists in index.html, and zero innerHTML is used
  const srcDir = path.join(ROOT_DIR, "src");
  for (const file of fs.readdirSync(srcDir)) {
    if (!file.endsWith(".js")) continue;
    const code = fs.readFileSync(path.join(srcDir, file), "utf8");
    const strippedComments = code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    assert.ok(!strippedComments.includes(".innerHTML"), `AppSec violation: innerHTML found in src/${file}`);

    for (const match of strippedComments.matchAll(/getElementById\("([^"]+)"\)/g)) {
      const targetId = match[1];
      if (file === "xray.js") continue;
      assert.ok(htmlIds.has(targetId), `src/${file} references missing DOM id="#${targetId}" in index.html`);
    }
  }

  // Verify every slider/button peer ID in main.js also exists in index.html
  for (const expectedId of [
    "pause-fx-vol",
    "pause-sfx-vol",
    "pause-mute-btn",
    "pause-tension",
    "pause-repulsion",
    "node-size-slider",
    "pause-scale",
    "boot-dojo-btn",
    "btn-open-dojo",
    "hint-btn",
    "hint-banner",
    "dojo-strip",
    "boot-scope-pills",
    "pause-scope-pills",
    "boot-kofi-link",
  ]) {
    assert.ok(htmlIds.has(expectedId), `Missing expected control id="#${expectedId}" in index.html`);
  }

  // Verify Audio Engine instantiates cleanly in Node without DOM crashes
  const audio = createAudioEngine();
  assert.equal(typeof audio.speakHebrew, "function");
  assert.equal(audio.resolveWordClip("שָׁלוֹם").mode, "unavailable");
});
