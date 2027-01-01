/*
SPDX-License-Identifier: PolyForm-Shield-1.0.0
License-URL: https://polyformproject.org/licenses/shield/1.0.0
Required Notice: Copyright (c) 2026 Professor-Sam-Sepi0l (https://github.com/Professor-Sam-Sepi0l/hebger)
*/

import { classifyEntryPattern, getPatternMeta } from "./patterns.js";
import { assignCategory, assignGate, getGateInfo, parseRootRadicals } from "./gates.js";
import { emitTrace } from "./xrayBus.js";

const TENSE_LABELS = {
  present: "Present",
  past: "Past",
  future: "Future",
  infinitive: "Infinitive",
  imperative: "Imperative",
};

const PG_LABELS = {
  "m.sg": "m.sg",
  "f.sg": "f.sg",
  "m.pl": "m.pl",
  "f.pl": "f.pl",
  "1s": "I / 1s",
  "1p": "we / 1p",
  "2ms": "you m.sg",
  "2fs": "you f.sg",
  "2mp": "you m.pl",
  "2fp": "you f.pl",
  "3ms": "he / 3ms",
  "3fs": "she / 3fs",
  "3p": "they / 3p",
  "3mp": "they m.pl",
  inf: "base",
};

export function formatGrammarBadge(entry, patternMeta) {
  if (entry.pos === "verb") {
    const tLabel = TENSE_LABELS[entry.tense] || entry.tense || "Verb";
    const pgLabel = PG_LABELS[entry.personGender] || entry.personGender || "";
    return pgLabel && pgLabel !== "base"
      ? `${patternMeta.title} • ${tLabel} (${pgLabel})`
      : `${patternMeta.title} • ${tLabel}`;
  }
  if (entry.pos === "adj") {
    const gTag = entry.personGender === "f.sg" ? "f.sg" : "m.sg";
    return `${patternMeta.title} (Adjective • ${gTag})`;
  }
  const nTag = entry.personGender === "f.sg" ? " • f." : entry.personGender === "m.sg" ? " • m." : "";
  return `${patternMeta.title} (Noun${nTag})`;
}

export function compileLexiconPayload(payload) {
  if (!payload || !Array.isArray(payload.entries)) {
    throw new Error("Invalid lexicon payload: expected { meta, roots, entries[] }");
  }

  const rawRoots = payload.roots ?? {};
  const rootDictionary = {
    triRoots: {},
    quadRoots: {},
    stems: {},
    all: {},
  };

  for (const [rootKey, rObj] of Object.entries(rawRoots)) {
    if (!rootKey || rootKey === "-") continue;
    const radicals = parseRootRadicals(rootKey, rObj.isLoanword);
    const record = {
      hebrew: rootKey,
      definition: rObj.definition || "",
      isLoanword: Boolean(rObj.isLoanword || radicals.length === 0),
      arity: radicals.length,
    };
    rootDictionary.all[rootKey] = record;
    rootDictionary.triRoots[rootKey] = record; // Backward-compatible lookup alias
    if (record.isLoanword) rootDictionary.stems[rootKey] = record;
    else if (radicals.length >= 4) rootDictionary.quadRoots[rootKey] = record;
  }

  const vocabData = [];
  const categoryCounts = new Map();

  for (let i = 0; i < payload.entries.length; i++) {
    const raw = payload.entries[i];
    if (!raw || !raw.root || raw.root === "-" || !raw.hebrewPlain || !raw.gloss) continue;

    const basePattern = classifyEntryPattern(raw);
    const patternMeta = getPatternMeta(basePattern);
    const radicals = parseRootRadicals(raw.root, raw.isLoanword);
    const isLoanword = Boolean(raw.isLoanword || radicals.length === 0);
    const gateId = assignGate(raw.root, isLoanword);
    const gateInfo = getGateInfo(gateId);
    const categoryId = assignCategory(gateId);

    if (!rootDictionary.all[raw.root]) {
      const rec = {
        hebrew: raw.root,
        definition: raw.gloss,
        isLoanword,
        arity: radicals.length,
      };
      rootDictionary.all[raw.root] = rec;
      rootDictionary.triRoots[raw.root] = rec;
    }

    const item = {
      id: raw.id || `heb_${String(i).padStart(4, "0")}`,
      root: raw.root,
      rootDefinition: raw.rootDef || rootDictionary.all[raw.root]?.definition || raw.gloss,
      rootArity: radicals.length,
      isLoanword,
      pos: raw.pos,
      binyan: raw.binyan || "",
      mishkal: raw.mishkal || "",
      tense: raw.tense || "",
      personGender: raw.personGender || "",
      isCoreForm: Boolean(raw.isCoreForm),
      hebrewNiqqud: raw.hebrewNiqqud || raw.hebrewPlain,
      hebrewPlain: raw.hebrewPlain,
      acceptedPlain: Array.isArray(raw.acceptedPlain) && raw.acceptedPlain.length > 0
        ? raw.acceptedPlain
        : [raw.hebrewPlain],
      translit: raw.translit || "",
      gloss: raw.gloss,
      // Game/Graph compatibility properties
      targetHebrew: raw.hebrewNiqqud || raw.hebrewPlain,
      targetPlain: raw.hebrewPlain,
      targetWord: raw.translit || raw.hebrewPlain,
      targetTranslation: raw.gloss,
      basePattern,
      patternMeaning: patternMeta.meaning,
      patternColor: patternMeta.color,
      rawGrammar: raw.patternHint || formatGrammarBadge(raw, patternMeta),
      grammarBadge: formatGrammarBadge(raw, patternMeta),
      gateId,
      gateCoreMeaning: gateInfo.coreMeaning,
      categoryId,
    };

    vocabData.push(item);
    if (!isLoanword) {
      categoryCounts.set(categoryId, (categoryCounts.get(categoryId) || 0) + 1);
    }
  }

  // Dynamic #mode-select options: guarantee zero 0-word boot modes
  const availableCategories = [...categoryCounts.entries()]
    .filter(([, count]) => count >= 6)
    .sort((a, b) => b[1] - a[1])
    .map(([id, count]) => ({ id, label: `${id} (${count})`, count }));

  emitTrace("dataAdapter", "state", "compileLexiconPayload", {
    totalWords: vocabData.length,
    categories: availableCategories.length,
  });

  return {
    meta: payload.meta ?? {},
    vocabData,
    rootDictionary,
    availableCategories,
  };
}

export async function loadLexiconFromUrl(url = "./data/lexicon.json") {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load lexicon from ${url}: HTTP ${res.status}`);
  }
  const json = await res.json();
  return compileLexiconPayload(json);
}
