/*
SPDX-License-Identifier: PolyForm-Shield-1.0.0
License-URL: https://polyformproject.org/licenses/shield/1.0.0
Required Notice: Copyright (c) 2026 Professor-Sam-Sepi0l (https://github.com/Professor-Sam-Sepi0l/hebger)

================================================================================
🔴 SOCKET #2: src/patterns.js — 7 Binyanim x 4 Tenses, 13 Mishkalim & RTL Assembly
================================================================================
The heavy lookup catalog (`PATTERN_CATALOG`, `BINYAN_KEY_TO_ID`, `MISHKAL_KEY_TO_ID`)
is pre-wired below so you don't waste time typing 21 color hexes.
Scroll down to wire CIRCUITS 2.1 – 2.4!
*/

import { emitTrace } from "./xrayBus.js";

export const VERB_TENSES = ["present", "past", "future", "infinitive"];
const PE_AYIN_LAMED = ["פ", "ע", "ל"];

export const PATTERN_CATALOG = [
  // --- 7 VERB BINYANIM ---
  {
    id: "Katav",
    kind: "binyan",
    binyanKey: "pa'al",
    title: "Pa'al (Katav)",
    hebrewTitle: "פָּעַל",
    meaning: "Default Execution (Active Simple)",
    color: "#facc15",
    rtlTemplates: {
      present: ["{0}", "וֹ", "{1}", "{2}"],
      past: ["{0}", "{1}", "{2}"],
      future: ["י", "{0}", "{1}", "וֹ", "{2}"],
      infinitive: ["ל", "{0}", "{1}", "וֹ", "{2}"],
    },
  },
  {
    id: "Nichtav",
    kind: "binyan",
    binyanKey: "nif'al",
    title: "Nif'al (Nichtav)",
    hebrewTitle: "נִפְעַל",
    meaning: "System Result (Simple Passive / Middle)",
    color: "#22d3ee",
    rtlTemplates: {
      present: ["נ", "{0}", "{1}", "{2}"],
      past: ["נ", "{0}", "{1}", "{2}"],
      future: ["י", "י", "{0}", "{1}", "{2}"],
      infinitive: ["ל", "ה", "י", "{0}", "{1}", "{2}"],
    },
  },
  {
    id: "Kitev",
    kind: "binyan",
    binyanKey: "pi'el",
    title: "Pi'el (Kitev)",
    hebrewTitle: "פִּעֵל",
    meaning: "Action Process (Intensive Active)",
    color: "#ec4899",
    rtlTemplates: {
      present: ["מ", "{0}", "{1}", "{2}"],
      past: ["{0}", "י", "{1}", "{2}"],
      future: ["י", "{0}", "{1}", "{2}"],
      infinitive: ["ל", "{0}", "{1}", "{2}"],
    },
  },
  {
    id: "Kutav",
    kind: "binyan",
    binyanKey: "pu'al",
    title: "Pu'al (Kutav)",
    hebrewTitle: "פֻּעַל",
    meaning: "Passive Action Process (Intensive Passive)",
    color: "#f97316",
    hasInfinitive: false,
    rtlTemplates: {
      present: ["מ", "ו", "{0}", "{1}", "{2}"],
      past: ["{0}", "ו", "{1}", "{2}"],
      future: ["י", "ו", "{0}", "{1}", "{2}"],
    },
  },
  {
    id: "Hichtiv",
    kind: "binyan",
    binyanKey: "hif'il",
    title: "Hif'il (Hichtiv)",
    hebrewTitle: "הִפְעִיל",
    meaning: "System Override (Causative Active)",
    color: "#39ff14",
    rtlTemplates: {
      present: ["מ", "{0}", "{1}", "י", "{2}"],
      past: ["ה", "{0}", "{1}", "י", "{2}"],
      future: ["י", "{0}", "{1}", "י", "{2}"],
      infinitive: ["ל", "ה", "{0}", "{1}", "י", "{2}"],
    },
  },
  {
    id: "Huchtav",
    kind: "binyan",
    binyanKey: "huf'al",
    title: "Huf'al (Huchtav)",
    hebrewTitle: "הֻפְעַל",
    meaning: "Override Result (Causative Passive)",
    color: "#bef264",
    hasInfinitive: false,
    rtlTemplates: {
      present: ["מ", "ו", "{0}", "{1}", "{2}"],
      past: ["ה", "ו", "{0}", "{1}", "{2}"],
      future: ["י", "ו", "{0}", "{1}", "{2}"],
    },
  },
  {
    id: "Hitkatev",
    kind: "binyan",
    binyanKey: "hitpa'el",
    title: "Hitpa'el (Hitkatev)",
    hebrewTitle: "הִתְפַּעֵל",
    meaning: "Feedback Loop (Reflexive / Reciprocal)",
    color: "#a855f7",
    rtlTemplates: {
      present: ["מ", "ת", "{0}", "{1}", "{2}"],
      past: ["ה", "ת", "{0}", "{1}", "{2}"],
      future: ["י", "ת", "{0}", "{1}", "{2}"],
      infinitive: ["ל", "ה", "ת", "{0}", "{1}", "{2}"],
    },
  },

  // --- 13 REAL NOUN & ADJECTIVE MISHKALIM ---
  {
    id: "Kteevah",
    kind: "mishkal",
    mishkalKeys: ["ktila"],
    title: "Ktila (Kteevah)",
    hebrewTitle: "קְטִילָה",
    meaning: "Verbal Action Noun (Pa'al Gerund)",
    color: "#38bdf8",
    rtlTemplates: { default: ["{0}", "{1}", "י", "{2}", "ה"] },
  },
  {
    id: "Kittul",
    kind: "mishkal",
    mishkalKeys: ["kittul"],
    title: "Kittul",
    hebrewTitle: "קִטּוּל",
    meaning: "Structured Process Noun (Pi'el Gerund)",
    color: "#f472b6",
    rtlTemplates: { default: ["{0}", "י", "{1}", "ו", "{2}"] },
  },
  {
    id: "Haktala",
    kind: "mishkal",
    mishkalKeys: ["haktala"],
    title: "Haktala",
    hebrewTitle: "הַקְטָלָה",
    meaning: "Causative Operation Noun (Hif'il Gerund)",
    color: "#4ade80",
    rtlTemplates: { default: ["ה", "{0}", "{1}", "{2}", "ה"] },
  },
  {
    id: "Hitkattlut",
    kind: "mishkal",
    mishkalKeys: ["hitkattlut"],
    title: "Hitkattlut",
    hebrewTitle: "הִתְקַטְּלוּת",
    meaning: "Reflexive State Process (Hitpa'el Gerund)",
    color: "#c084fc",
    rtlTemplates: { default: ["ה", "ת", "{0}", "{1}", "{2}", "ו", "ת"] },
  },
  {
    id: "Kotel",
    kind: "mishkal",
    mishkalKeys: ["kotel"],
    title: "Kotel",
    hebrewTitle: "קוֹטֵל",
    meaning: "Active Agent / Role Noun",
    color: "#fde047",
    rtlTemplates: { default: ["{0}", "ו", "{1}", "{2}"] },
  },
  {
    id: "Katul",
    kind: "mishkal",
    mishkalKeys: ["katul"],
    title: "Katul",
    hebrewTitle: "קָטוּל",
    meaning: "Completed Passive Attribute",
    color: "#67e8f9",
    rtlTemplates: { default: ["{0}", "{1}", "ו", "{2}"] },
  },
  {
    id: "Mekuttal",
    kind: "mishkal",
    mishkalKeys: ["mekuttal"],
    title: "Mekuttal",
    hebrewTitle: "מְקֻטָּל",
    meaning: "Configured / Modified Attribute",
    color: "#fb923c",
    rtlTemplates: { default: ["מ", "{0}", "ו", "{1}", "{2}"] },
  },
  {
    id: "Katil",
    kind: "mishkal",
    mishkalKeys: ["katil"],
    title: "Katil",
    hebrewTitle: "קָטִיל",
    meaning: "Capability / '-able' Property",
    color: "#2dd4bf",
    rtlTemplates: { default: ["{0}", "{1}", "י", "{2}"] },
  },
  {
    id: "Miktav",
    kind: "mishkal",
    mishkalKeys: ["miktal", "maktel", "miktala", "maktela", "miktelet"],
    title: "Miktal / Maktel",
    hebrewTitle: "מִקְטָל / מַקְטֵל",
    meaning: "Physical Tool, Place, or Artifact",
    color: "#eab308",
    rtlTemplates: { default: ["מ", "{0}", "{1}", "{2}"] },
  },
  {
    id: "Katvan",
    kind: "mishkal",
    mishkalKeys: ["kattal", "katlan"],
    title: "Kattal / Katlan",
    hebrewTitle: "קַטָּל / קַטְלָן",
    meaning: "Specialist Profession or Trait",
    color: "#a3e635",
    rtlTemplates: { default: ["{0}", "{1}", "{2}"] },
  },
  {
    id: "Pele",
    kind: "mishkal",
    mishkalKeys: ["ketel", "ktal", "katal", "kattelet", "kitla", "katla", "ktala", "kutla"],
    title: "Ketel (Segolate)",
    hebrewTitle: "קֶטֶל",
    meaning: "Core Concrete / Segolate Noun",
    color: "#e2e8f0",
    rtlTemplates: { default: ["{0}", "{1}", "{2}"] },
  },
  {
    id: "Kteevut",
    kind: "mishkal",
    mishkalKeys: ["ktilut"],
    title: "Mishkal -ut",
    hebrewTitle: "־וּת",
    meaning: "Abstract Quality or Domain (-ut)",
    color: "#818cf8",
    rtlTemplates: { default: ["{0}", "{1}", "{2}", "ו", "ת"] },
  },
  {
    id: "Kitavon",
    kind: "mishkal",
    mishkalKeys: ["kitalon"],
    title: "Mishkal -on",
    hebrewTitle: "קִטָּלוֹן / ־וֹן",
    meaning: "System State, Collection, or Diminutive (-on)",
    color: "#fb7185",
    rtlTemplates: { default: ["{0}", "י", "{1}", "{2}", "ו", "ן"] },
  },

  // --- LOANWORD / STEM FALLBACK ---
  {
    id: "Stem",
    kind: "stem",
    mishkalKeys: ["stem"],
    title: "Standalone Stem",
    hebrewTitle: "גֶּזַע / שְׁאִילָה",
    meaning: "Standalone Stem or Borrowed Noun",
    color: "#94a3b8",
    rtlTemplates: {},
  },
];

export const PATTERN_BY_ID = Object.fromEntries(PATTERN_CATALOG.map((p) => [p.id, p]));
export const PATTERN_COLORS = Object.fromEntries(PATTERN_CATALOG.map((p) => [p.id, p.color]));

export const BINYAN_KEY_TO_ID = Object.fromEntries(
  PATTERN_CATALOG.filter((p) => p.kind === "binyan").map((p) => [p.binyanKey, p.id])
);

export const MISHKAL_KEY_TO_ID = {};
for (const pat of PATTERN_CATALOG) {
  for (const mk of pat.mishkalKeys ?? []) {
    MISHKAL_KEY_TO_ID[mk] = pat.id;
  }
}

/**
 * CIRCUIT 2.1: classifyEntryPattern(entry)
 * [Visual Pipeline]:
 *   entry ──▶ !entry? "Pele"
 *         ├─▶ pos === "verb" && binyan? ──▶ BINYAN_KEY_TO_ID[binyan] ?? "Katav"
 *         ├─▶ mishkal in MISHKAL_KEY_TO_ID? ──▶ MISHKAL_KEY_TO_ID[mishkal]
 *         └─▶ loanword or dashless root? "Stem" : "Pele"
 * [JS Mishkal]: Guard Clause + Lookup Dispatch Table (replaces 20-branch if/else chains!)
 *
 * Don't forget: `emitTrace("patterns", "dataAdapter", "classifyEntryPattern", { id });`
 */
export function classifyEntryPattern(entry) {
  // TODO [SOCKET 2.1]: Wire Lookup Dispatch Table routing verbs -> BINYAN_KEY_TO_ID and nouns -> MISHKAL_KEY_TO_ID
  if (!entry) return "Pele";
  if (entry.pos === "verb" && entry.binyan){
    const id = BINYAN_KEY_TO_ID[String(entry.binyan).toLowerCase()] ?? "Katav";
    emitTrace("patterns", "dataAdapter", "classifyEntryPattern", { id });
    return id;
  }
  const mk = String(entry.mishkal ?? "").toLowerCase();
  if (mk && MISHKAL_KEY_TO_ID[mk]){
    const id = MISHKAL_KEY_TO_ID[String(entry.mishkal).toLowerCase()] ?? "Pele";
    emitTrace("patterns", "dataAdapter", "classifyEntryPattern", { id });
    return id;
    }
  const id = (entry.isLoanword || !String(entry.root ?? "").includes("-") ? "Stem" : "Pele"); 
  emitTrace("patterns", "dataAdapter", "classifyEntryPattern", { id });
  return id;
  
}
/**
 * CIRCUIT 2.2: getPatternMeta(patternId)
 * [Visual Pipeline]:  patternId ──▶ PATTERN_BY_ID[patternId] ?? PATTERN_BY_ID.Pele
 * [JS Mishkal]:       Nullish Coalescing Dictionary Lookup
 */
export function getPatternMeta(patternId) {
  // TODO [SOCKET 2.2]: Return matching pattern object with Pele fallback
  return PATTERN_BY_ID[patternId] ?? PATTERN_BY_ID.Pele;
}

/**
 * CIRCUIT 2.3: filterPatternExamples(entries, patternId, options = {})
 * [Visual Pipeline]:
 *   entries ──▶ .filter(basePattern & tense) ──▶ sort(isCoreForm first) ──▶ Set dedupe ──▶ cap at limit (default 30)
 * [JS Mishkal]: Filter-Sort-Dedupe-Slice Pipeline (powers Cheat Sheet 2.0 Tense Tabs!)
 *
 * Spec:
 * - Read `const meta = getPatternMeta(patternId);`
 * - Default `tense = options.tense ?? "present"`, `limit = options.limit ?? 30`, `coreOnly = options.coreOnly ?? false`.
 * - Filter `(entries ?? [])`:
 *     1. `e.basePattern === patternId`
 *     2. If `coreOnly`, require `e.isCoreForm`
 *     3. If `meta.kind === "binyan"` and `tense` is truthy, require `e.tense === tense`
 * - Sort `matched` so `isCoreForm` entries appear first.
 * - Deduplicate by `${item.hebrewNiqqud}|${item.hebrewPlain}` using a `Set`, stopping at `limit`.
 */
export function filterPatternExamples(entries, patternId, options = {}) {
  // TODO [SOCKET 2.3]: Wire Cheat Sheet 2.0 Tense-Aware Filter-Dedupe-Slice Pipeline
  const meta = getPatternMeta(patternId);
  const tense = options.tense ?? "present";
  const limit = options.limit ?? 30;
  const coreOnly = options.coreOnly ?? false;

  const matched = (entries ?? []).filter((e) => { 
    if (e.basePattern !== patternId) return false;
    if (coreOnly && !e.isCoreForm) return false;
    if (meta.kind === "binyan" && tense !== e.tense) return false;
    return true;
   });
   matched.sort((a, b) => Number(Boolean(b.isCoreForm)) - 
   Number(Boolean(a.isCoreForm)));

   const seen = new Set();
   const unique = [];

   for (const item of matched){
    const key = `${item.hebrewNiqqud}|${item.hebrewPlain}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
    if (unique.length >= limit) break;

   }
   emitTrace("patterns", "ui", "filterPatternExamples", { patternId, tense, count: unique.length});
   return unique;
}

/**
 * CIRCUIT 2.4: buildRtlAssembly(entry)
 * [Visual Pipeline]:
 *   entry ──▶ split dashed root ──▶ 3-root & core & template exists?
 *         ├─▶ YES: map template tokens ("{0}" -> פ/rad[0], "{1}" -> ע/rad[1], "{2}" -> ל/rad[2], else affix)
 *         └─▶ NO:  fallback to `_` slots for 4-letter roots / extended conjugations / loanwords
 * [JS Mishkal]: Template Token Mapper with Graceful Fallback
 *
 * Return shape:
 *   `{ dir: "rtl", isCanonical, patternId, radicals, tokens, finalHebrew }`
 *   where each slot token is `{ kind: "slot", slotIndex: idx, placeholder: "פ"|"ע"|"ל"|"_", radical: radicals[idx] }`
 *   and each affix token is `{ kind: "affix", text: tok }`.
 */
export function buildRtlAssembly(entry) {
  // TODO [SOCKET 2.4]: Wire Pure Hebrew RTL Kinetic Assembly builder
 
 const patternId = entry?.basePattern || classifyEntryPattern(entry);
 const meta = getPatternMeta(patternId); 
 
 const radicals =  String(entry?.root ?? "").includes("-") && !entry?.isLoanword ? String(entry.root).split("-").map((s) => s.trim()).filter(Boolean) : [];
 
 const tmplKey = meta.kind === "binyan" ? entry?.tense || "present" : "default";
 const templArr = meta.rtlTemplates?.[tmplKey] ?? null;

 const isCanonical = Boolean(entry?.isCoreForm) && radicals.length === 3 && Array.isArray(templArr);
 const tokens = [];

 if (isCanonical){
  for (const tok of templArr){
    if (tok === "{0}" || tok === "{1}" || tok === "{2}"){
      const idx = Number(tok[1]);
      tokens.push({
        kind: "slot",
        slotIndex: idx,
        placeholder: PE_AYIN_LAMED[idx],
        radical: radicals[idx] 
      }); 
    }
    else {
      tokens.push({
        kind: "affix",
        text: tok
      });
    }
    
  }
}
 else {
  const loanWord = radicals.length > 0 ? radicals : ["", "", ""]; 
  for (let i = 0; i < loanWord.length; i++){
    tokens.push({
      kind: "slot",
      slotIndex: i,
      placeholder: "_",
      radical: loanWord[i]
    });
  }
}
const finalHebrew =  entry?.hebrewNiqqud || entry?.hebrewPlain || entry?.targetHebrew || ""; 
emitTrace("patterns", "ui", "buildRtlAssembly", { patternId, isCanonical });
 
  return {
    dir: "rtl",
    isCanonical: isCanonical,
    patternId: patternId,
    radicals: radicals,
    tokens: tokens,
    finalHebrew: finalHebrew,
  };
}
