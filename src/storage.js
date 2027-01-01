/*
SPDX-License-Identifier: PolyForm-Shield-1.0.0
License-URL: https://polyformproject.org/licenses/shield/1.0.0
Required Notice: Copyright (c) 2026 Professor-Sam-Sepi0l (https://github.com/Professor-Sam-Sepi0l/hebger)
*/

import { emitTrace } from "./xrayBus.js";

export const STORAGE_KEYS = {
  LEXICON: "hebrewSemanticOS_Lexicon",
  MASTERED_ROOTS: "hebrewSemanticOS_MasteredRoots",
  PROGRESS: "hebrewSemanticOS_Progress",
  SETTINGS: "hebrewSemanticOS_Settings",
};

export const DEFAULT_SETTINGS = {
  musicVolume: 0.3,
  sfxVolume: 0.8,
  musicMuted: false,
  voiceEnabled: true,
  conjugationMode: "core", // "core" (All Roots) | "learned" (My Learned Roots) | legacy "all"
  scopePresent: true,
  scopePast: true,
  scopeFuture: true,
  scopeInfinitive: true,
  scopeMasc: true,
  scopeFem: false,
  scopeExtended: false,
  scopeMishkalim: true,
  defDrill: true,
  transDrill: true,
  deconstructMode: false,
  cheatScript: "hebrew", // "hebrew" | "translit"
};

const memoryFallback = new Map();

function getBackend(customStorage) {
  if (customStorage) return customStorage;
  if (typeof globalThis !== "undefined" && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  return {
    getItem: (k) => (memoryFallback.has(k) ? memoryFallback.get(k) : null),
    setItem: (k, v) => memoryFallback.set(k, String(v)),
    removeItem: (k) => memoryFallback.delete(k),
  };
}

function safeParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch (_) {
    return fallback;
  }
}

export function loadSavedState(customStorage = null) {
  const store = getBackend(customStorage);

  const rawLex = safeParse(store.getItem(STORAGE_KEYS.LEXICON), []);
  const masterLexicon = Array.isArray(rawLex)
    ? [...new Set(rawLex.filter((x) => typeof x === "string" && x.length > 0))]
    : [];

  const rawRoots = safeParse(store.getItem(STORAGE_KEYS.MASTERED_ROOTS), []);
  const masteredRoots = Array.isArray(rawRoots)
    ? [...new Set(rawRoots.filter((x) => typeof x === "string" && x.length > 0))]
    : [];

  const rawProg = safeParse(store.getItem(STORAGE_KEYS.PROGRESS), null);
  const progress = {
    round: Number.isInteger(rawProg?.round) && rawProg.round >= 1 ? rawProg.round : 1,
    half: rawProg?.half === 2 ? 2 : 1,
  };

  const rawSettings = safeParse(store.getItem(STORAGE_KEYS.SETTINGS), {});
  const rawObj = typeof rawSettings === "object" && rawSettings ? rawSettings : {};
  const settings = {
    ...DEFAULT_SETTINGS,
    ...rawObj,
  };
  // Migrate legacy "all" dropdown selection to granular scope toggles
  if (rawObj.conjugationMode === "all" && rawObj.scopeExtended === undefined) {
    settings.scopeFem = true;
    settings.scopeExtended = true;
    settings.conjugationMode = "core";
  }
  if (!["core", "all", "learned"].includes(settings.conjugationMode)) {
    settings.conjugationMode = "core";
  }
  if (!settings.scopeMasc && !settings.scopeFem) {
    settings.scopeMasc = true;
  }
  if (
    !settings.scopePresent &&
    !settings.scopePast &&
    !settings.scopeFuture &&
    !settings.scopeInfinitive &&
    !settings.scopeMishkalim
  ) {
    settings.scopePresent = true;
  }
  if (settings.cheatScript !== "translit") settings.cheatScript = "hebrew";

  emitTrace("storage", "state", "loadSavedState", {
    unlockedCount: masterLexicon.length,
    masteredRoots: masteredRoots.length,
    round: progress.round,
  });

  return { masterLexicon, masteredRoots, progress, settings };
}

export function saveMasteredRoots(masteredRoots, customStorage = null) {
  const store = getBackend(customStorage);
  store.setItem(STORAGE_KEYS.MASTERED_ROOTS, JSON.stringify([...new Set(masteredRoots ?? [])]));
}

export function saveMasterLexicon(masterLexicon, customStorage = null) {
  const store = getBackend(customStorage);
  store.setItem(STORAGE_KEYS.LEXICON, JSON.stringify([...new Set(masterLexicon ?? [])]));
}

export function saveRoundProgress(progress, customStorage = null) {
  const store = getBackend(customStorage);
  store.setItem(
    STORAGE_KEYS.PROGRESS,
    JSON.stringify({ round: progress?.round || 1, half: progress?.half === 2 ? 2 : 1 })
  );
}

export function saveSettings(settings, customStorage = null) {
  const store = getBackend(customStorage);
  store.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify({ ...DEFAULT_SETTINGS, ...(settings ?? {}) }));
}

export function clearAllSavedData(customStorage = null) {
  const store = getBackend(customStorage);
  store.removeItem(STORAGE_KEYS.LEXICON);
  store.removeItem(STORAGE_KEYS.MASTERED_ROOTS);
  store.removeItem(STORAGE_KEYS.PROGRESS);
  store.removeItem(STORAGE_KEYS.SETTINGS);
  emitTrace("storage", "state", "clearAllSavedData", null);
}
