/*
SPDX-License-Identifier: PolyForm-Shield-1.0.0
License-URL: https://polyformproject.org/licenses/shield/1.0.0
Required Notice: Copyright (c) 2026 Professor-Sam-Sepi0l (https://github.com/Professor-Sam-Sepi0l/hebger)

================================================================================
🔴 SOCKET #4 (inside Layer 1 FSM): src/state.js — Pure Game State Machine
================================================================================
Round matrix construction, `Esc` timer pause, and Core/All conjugation pool
filtering are pre-wired below. Scroll to `submitAnswer(state, rawInput)` to wire
your Pure FSM Answer-Grading Reducer!
*/

import { PATTERN_CATALOG } from "./patterns.js";
import { DEFAULT_SETTINGS } from "./storage.js";
import { checkHebrewMatch, checkRootMatch, checkTranslationMatch, shuffle } from "./utils.js";
import { emitTrace } from "./xrayBus.js";

const PLAYABLE_PATTERN_IDS = PATTERN_CATALOG.filter((p) => p.kind !== "stem").map((p) => p.id);

export function createGameState({
  vocabData = [],
  rootDictionary = { all: {}, triRoots: {} },
  saved = null,
} = {}) {
  const settings = { ...DEFAULT_SETTINGS, ...(saved?.settings ?? {}) };
  return {
    vocabData,
    rootDictionary,
    selectedCategory: "ALL",
    activePatterns: [...PLAYABLE_PATTERN_IDS],
    settings,
    masterLexicon: [...(saved?.masterLexicon ?? [])],
    masteredRoots: [...(saved?.masteredRoots ?? [])],
    sessionMode: "COMPILE", // "COMPILE" | "DOJO"
    dojoQueue: [],
    dojoTotal: 0,
    round: saved?.progress?.round ?? 1,
    half: saved?.progress?.half ?? 1,
    half1Data: [],
    half2Data: [],
    activeChallenges: [],
    currentTarget: null,
    progressCount: 0,
    phase: "BOOT",
    isPaused: false,
    elapsedSeconds: 0,
    lastEvent: null,
  };
}

const MASC_PGS = new Set(["m.sg", "m.pl", "3ms", "2ms", "2mp", "3mp"]);
const FEM_PGS = new Set(["f.sg", "f.pl", "3fs", "2fs", "2fp"]);
const NEUTRAL_PGS = new Set(["1s", "1p", "3p", "inf"]);
const BASE_SINGULAR_PGS = new Set(["m.sg", "f.sg", "3ms", "3fs", "inf"]);

export function matchesScopeFilter(w, settings = {}) {
  const s = { ...DEFAULT_SETTINGS, ...settings };
  const legacyAll = s.conjugationMode === "all" && settings?.scopeExtended === undefined && settings?.scopeFem === undefined;
  const allowMasc = legacyAll ? true : Boolean(s.scopeMasc);
  const allowFem = legacyAll ? true : Boolean(s.scopeFem);
  const allowExtended = legacyAll ? true : Boolean(s.scopeExtended);

  if (w.pos !== "verb") {
    if (!s.scopeMishkalim) return false;
    if (w.pos === "adj") {
      return w.personGender === "f.sg" ? allowFem : allowMasc;
    }
    // Dictionary nouns carry inherent grammatical gender; filter to feminine nouns only in Female-only mode
    if (!allowMasc && allowFem) {
      return w.personGender === "f.sg";
    }
    return allowMasc || allowFem;
  }

  const tense = w.tense || "";
  const pg = w.personGender || "";

  if (tense === "infinitive") {
    return Boolean(s.scopeInfinitive);
  }
  if (tense === "present" && !s.scopePresent) return false;
  if (tense === "past" && !s.scopePast) return false;
  if (tense === "future" && !s.scopeFuture) return false;
  if (tense === "imperative" && (!allowExtended || !s.scopeFuture)) return false;

  if (!allowExtended && !BASE_SINGULAR_PGS.has(pg)) {
    return false;
  }

  if (MASC_PGS.has(pg)) return allowMasc;
  if (FEM_PGS.has(pg)) return allowFem;
  if (NEUTRAL_PGS.has(pg)) return allowMasc || allowFem;
  return allowMasc || allowFem;
}

export function getFilteredPool(state) {
  const mode = state.settings.conjugationMode;
  const learnedOnly = mode === "learned" && state.masteredRoots.length > 0;
  const learnedSet = learnedOnly ? new Set(state.masteredRoots) : null;

  let pool = state.vocabData.filter((w) => {
    if (w.isLoanword) return false;
    if (!matchesScopeFilter(w, state.settings)) return false;
    if (learnedSet && !learnedSet.has(w.root)) return false;
    if (state.selectedCategory !== "ALL" && w.categoryId !== state.selectedCategory) return false;
    return true;
  });

  if (pool.length === 0 && learnedSet) {
    pool = state.vocabData.filter(
      (w) => !w.isLoanword && learnedSet.has(w.root) && matchesScopeFilter(w, state.settings)
    );
  }
  if (pool.length === 0) {
    pool = state.vocabData.filter((w) => !w.isLoanword && matchesScopeFilter(w, state.settings));
  }
  if (pool.length === 0) {
    pool = state.vocabData.filter((w) => !w.isLoanword && w.isCoreForm);
  }
  return pool;
}

export function buildRoundMatrix(state) {
  const pool = getFilteredPool(state);
  const unlockedSet = new Set(state.masterLexicon);
  let selectionPool = pool.filter((v) => !unlockedSet.has(v.id));
  if (selectionPool.length < 20) {
    selectionPool = [...pool];
  }

  const activeList = state.activePatterns.length > 0 ? state.activePatterns : PLAYABLE_PATTERN_IDS;
  const targetPatterns = shuffle(activeList);
  const safePatterns = targetPatterns.length > 0 ? targetPatterns : activeList;

  const roundWords = [];
  const usedRoots = new Set();
  const usedGates = new Set();

  for (const patId of safePatterns) {
    // Prefer distinct bi-radical gates per round to prevent look-alike root interference (e.g. ש-מ-ר vs ש-מ-ע)
    let candidates = selectionPool.filter(
      (v) => v.basePattern === patId && !usedRoots.has(v.root) && !usedGates.has(v.gateId)
    );
    if (candidates.length === 0) {
      candidates = selectionPool.filter((v) => v.basePattern === patId && !usedRoots.has(v.root));
    }
    if (candidates.length > 0) {
      const shuffled = shuffle(candidates);
      const chosen = shuffled.length > 0 ? shuffled[0] : candidates[0];
      roundWords.push(chosen);
      usedRoots.add(chosen.root);
      usedGates.add(chosen.gateId);
    }
  }

  if (roundWords.length < 8) {
    const rawExtras = selectionPool.filter(
      (v) => activeList.includes(v.basePattern) && !roundWords.some((r) => r.id === v.id)
    );
    const shuffledExtras = shuffle(rawExtras);
    const extras = shuffledExtras.length > 0 ? shuffledExtras : rawExtras;
    for (const ex of extras) {
      roundWords.push(ex);
      if (roundWords.length >= Math.min(12, selectionPool.length)) break;
    }
  }

  const challenges = roundWords.map((v) => ({ ...v, unlocked: false, uId: v.id }));
  const mid = Math.ceil(challenges.length / 2);

  return {
    ...state,
    half1Data: challenges.slice(0, mid),
    half2Data: challenges.slice(mid),
  };
}

export function pickNextChallenge(state) {
  const locked = state.activeChallenges.filter((c) => !c.unlocked);
  if (locked.length === 0) {
    emitTrace("state", "ui", "phaseComplete", { round: state.round, half: state.half });
    return {
      ...state,
      currentTarget: null,
      phase: "ROUND_MODAL",
      lastEvent: "PHASE_COMPLETE",
    };
  }
  const shuffled = shuffle(locked);
  const nextTarget = shuffled.length > 0 ? shuffled[0] : locked[0];
  const initialPhase = state.settings.deconstructMode ? "DECONSTRUCT_ROOT" : "ROOT";
  emitTrace("state", "ui", "pickNextChallenge", { id: nextTarget.id, phase: initialPhase });
  return {
    ...state,
    currentTarget: nextTarget,
    phase: initialPhase,
    lastEvent: "NEXT_CHALLENGE",
  };
}

export function startPhase(state, halfOverride = null) {
  const half = halfOverride ?? state.half;
  const source = half === 1 ? state.half1Data : state.half2Data;
  const activeChallenges = source.map((c) => ({ ...c, unlocked: false }));
  const next = {
    ...state,
    half,
    activeChallenges,
    progressCount: 0,
    isPaused: false,
  };
  return pickNextChallenge(next);
}

export function startNewSession(state, { category = null, settingsPatch = null } = {}) {
  let next = {
    ...state,
    sessionMode: "COMPILE",
    dojoQueue: [],
    selectedCategory: category ?? state.selectedCategory,
    settings: settingsPatch ? { ...state.settings, ...settingsPatch } : state.settings,
    isPaused: false,
  };
  next = buildRoundMatrix(next);
  if (next.half === 2 && next.half2Data.length === 0) {
    next.half = 1;
  }
  return startPhase(next, next.half);
}

/**
 * SHORESH DOJO (ROOT TRAINER FOR BEGINNERS):
 * Builds a 5-root active-recall pack: Study preview -> Meaning-to-Root -> Root-to-Meaning.
 */
export function startRootDojoSession(state, { category = null, packSize = 5 } = {}) {
  const selectedCategory = category ?? state.selectedCategory;
  const masteredSet = new Set(state.masteredRoots ?? []);

  // Group rooted core words by root
  const byRoot = new Map();
  for (const w of state.vocabData) {
    if (w.isLoanword || !w.isCoreForm) continue;
    if (selectedCategory !== "ALL" && w.categoryId !== selectedCategory) continue;
    if (!byRoot.has(w.root)) {
      byRoot.set(w.root, {
        root: w.root,
        definition: state.rootDictionary?.all?.[w.root]?.definition || w.rootDefinition,
        gateId: w.gateId,
        categoryId: w.categoryId,
        examples: [],
      });
    }
    const bucket = byRoot.get(w.root);
    if (bucket.examples.length < 3 && !bucket.examples.some((e) => e.hebrewPlain === w.hebrewPlain)) {
      bucket.examples.push(w);
    }
  }

  let rootCards = [...byRoot.values()].filter((r) => r.examples.length > 0 && r.definition);
  if (rootCards.length === 0) {
    for (const w of state.vocabData) {
      if (w.isLoanword || !w.isCoreForm) continue;
      if (!byRoot.has(w.root)) {
        byRoot.set(w.root, {
          root: w.root,
          definition: state.rootDictionary?.all?.[w.root]?.definition || w.rootDefinition,
          gateId: w.gateId,
          categoryId: w.categoryId,
          examples: [w],
        });
      }
    }
    rootCards = [...byRoot.values()];
  }

  // Prefer unmastered 3-letter roots with diverse gates first
  let unseen = rootCards.filter((r) => !masteredSet.has(r.root));
  if (unseen.length < packSize) unseen = rootCards;

  const chosen = [];
  const usedGates = new Set();
  for (const cand of shuffle(unseen)) {
    if (usedGates.has(cand.gateId) && unseen.length > packSize * 2) continue;
    chosen.push(cand);
    usedGates.add(cand.gateId);
    if (chosen.length >= packSize) break;
  }

  // Queue: 1) Study cards first, 2) Shuffled recall cards (Meaning -> Root and Root -> Meaning)
  const studySteps = chosen.map((card) => ({ stepType: "DOJO_STUDY", card }));
  const recallSteps = shuffle([
    ...chosen.map((card) => ({ stepType: "DOJO_RECALL_ROOT", card })),
    ...chosen.map((card) => ({ stepType: "DOJO_RECALL_MEANING", card })),
  ]);
  const queue = [...studySteps, ...recallSteps];
  const first = queue[0] || null;

  emitTrace("state", "ui", "startRootDojoSession", { roots: chosen.map((c) => c.root) });

  return {
    ...state,
    sessionMode: "DOJO",
    selectedCategory,
    dojoQueue: queue.slice(1),
    dojoTotal: chosen.length,
    activeChallenges: chosen.map((c) => ({ ...c.examples[0], root: c.root, rootDefinition: c.definition })),
    currentTarget: first
      ? {
          ...first.card.examples[0],
          root: first.card.root,
          rootDefinition: first.card.definition,
          targetTranslation: first.card.definition,
          dojoExamples: first.card.examples,
        }
      : null,
    progressCount: 0,
    phase: first ? first.stepType : "ROUND_MODAL",
    isPaused: false,
    lastEvent: "DOJO_STARTED",
    lastDeployed: null,
  };
}

export function togglePause(state, forceValue = null) {
  if (state.phase === "BOOT") return state;
  const isPaused = typeof forceValue === "boolean" ? forceValue : !state.isPaused;
  emitTrace("state", "ui", "togglePause", { isPaused });
  return {
    ...state,
    isPaused,
    lastEvent: isPaused ? "PAUSED" : "RESUMED",
  };
}

export function tickTimer(state) {
  if (state.isPaused || state.phase === "BOOT" || state.phase === "ROUND_MODAL") {
    return state;
  }
  return {
    ...state,
    elapsedSeconds: state.elapsedSeconds + 1,
  };
}

export function updateSettings(state, patch, { rebuildPool = false } = {}) {
  const prevMode = state.settings.conjugationMode;
  const prevDecon = state.settings.deconstructMode;
  const wasPaused = state.isPaused;
  const settings = { ...state.settings, ...(patch ?? {}) };

  if (!settings.scopeMasc && !settings.scopeFem) {
    if (patch && Object.prototype.hasOwnProperty.call(patch, "scopeMasc") && patch.scopeMasc === false) {
      settings.scopeFem = true;
    } else {
      settings.scopeMasc = true;
    }
  }

  if (
    !settings.scopePresent &&
    !settings.scopePast &&
    !settings.scopeFuture &&
    !settings.scopeInfinitive &&
    !settings.scopeMishkalim
  ) {
    for (const k of ["scopePresent", "scopePast", "scopeFuture", "scopeInfinitive", "scopeMishkalim"]) {
      if (state.settings[k]) {
        settings[k] = true;
        break;
      }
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
  }

  const scopeChanged = [
    "scopePresent",
    "scopePast",
    "scopeFuture",
    "scopeInfinitive",
    "scopeMasc",
    "scopeFem",
    "scopeExtended",
    "scopeMishkalim",
  ].some((k) => settings[k] !== state.settings[k]);

  let next = { ...state, settings };

  if (rebuildPool || scopeChanged || settings.conjugationMode !== prevMode) {
    if (next.phase !== "BOOT" && next.sessionMode === "COMPILE") {
      next = buildRoundMatrix(next);
      next = startPhase(next, 1);
      if (wasPaused) next = { ...next, isPaused: true };
    }
  } else if (settings.deconstructMode !== prevDecon && next.currentTarget) {
    if (["ROOT", "WORD", "DEF", "TRANS", "DECONSTRUCT_ROOT", "DECONSTRUCT_PATTERN", "DECONSTRUCT_TRANS"].includes(next.phase)) {
      next = {
        ...next,
        phase: settings.deconstructMode ? "DECONSTRUCT_ROOT" : "ROOT",
      };
    }
  }
  emitTrace("state", "ui", "updateSettings", settings);
  return next;
}

export function transitionToAssembly(state) {
  const target = state.currentTarget;
  const updatedChallenges = state.activeChallenges.map((c) =>
    c.id === target?.id ? { ...c, unlocked: true } : c
  );
  const updatedLexicon = target && !state.masterLexicon.includes(target.id)
    ? [...state.masterLexicon, target.id]
    : state.masterLexicon;

  emitTrace("state", "ui", "assemblyReady", { id: target?.id });
  return {
    ...state,
    activeChallenges: updatedChallenges,
    masterLexicon: updatedLexicon,
    phase: "ASSEMBLY_READY",
    lastEvent: "STEP_SUCCESS",
  };
}

/**
 * CIRCUIT 4.1: submitAnswer(state, rawInput)
 * [Visual Pipeline]:
 *   Construction:   ROOT (checkRootMatch) ──▶ WORD (checkHebrewMatch) ──▶ DEF? (=== patternMeaning) ──▶ TRANS? (checkTranslationMatch) ──▶ transitionToAssembly
 *   Deconstruction: DECONSTRUCT_ROOT      ──▶ DECONSTRUCT_PATTERN     ──▶ DECONSTRUCT_TRANS         ──▶ transitionToAssembly
 * [JS Mishkal]: Pure Finite-State Machine (FSM) Reducer — zero DOM mutation!
 *
 * Spec:
 * - Guard: if `!state.currentTarget || state.isPaused`, return `{ state, accepted: false, beepLevel: 0 }`.
 * - On wrong answer in any phase: return `{ state: { ...state, lastEvent: "ANSWER_ERROR" }, accepted: false, beepLevel: 0 }`.
 * - Construction transitions:
 *     - `"ROOT"`: `checkRootMatch(rawInput, target.root)` -> next phase `"WORD"`, `beepLevel: 1`
 *     - `"WORD"`: `checkHebrewMatch(rawInput, target)` -> if `defDrill` `"DEF"`, else if `transDrill` `"TRANS"`, else `transitionToAssembly(state)`, `beepLevel: 2`
 *     - `"DEF"`:  `String(rawInput ?? "").trim() === target.patternMeaning` -> if `transDrill` `"TRANS"`, else `transitionToAssembly(state)`, `beepLevel: 3`
 *     - `"TRANS"`: `checkTranslationMatch(rawInput, target.targetTranslation)` -> `transitionToAssembly(state)`, `beepLevel: 4`
 * - Deconstruction transitions:
 *     - `"DECONSTRUCT_ROOT"`: `checkRootMatch(rawInput, target.root)` -> `"DECONSTRUCT_PATTERN"`, `beepLevel: 1`
 *     - `"DECONSTRUCT_PATTERN"`: `String(rawInput ?? "").trim() === target.patternMeaning` -> `"DECONSTRUCT_TRANS"`, `beepLevel: 2`
 *     - `"DECONSTRUCT_TRANS"`: `checkTranslationMatch(rawInput, target.targetTranslation)` -> `transitionToAssembly(state)`, `beepLevel: 4`
*/
export function submitAnswer(state, rawInput) {
  // TODO [SOCKET 4.1]: Wire Pure FSM Answer-Grading Reducer
  const { defDrill, transDrill} = state.settings;
  if (!state.currentTarget || state.isPaused) return {
    state: state, 
    accepted: false,
    beepLevel: 0
  };
  const target = state.currentTarget;
  const fail = () => ({ state: { ...state, lastEvent: "ANSWER_ERROR" }, accepted: false, beepLevel: 0 });
  const success = (nextPhase, beep) => ({
    state: { ...state, phase: nextPhase, lastEvent: "STEP_SUCCESS" },
    accepted: true,
    beepLevel: beep,
  });  
  const finish = (beep) => ({ state: transitionToAssembly(state), accepted: true, beepLevel: beep });
  
  if (state.phase === "ROOT") {
    if (!checkRootMatch(rawInput, target.root)) return fail();
    return success("WORD", 1);
  }
  if (state.phase === "WORD") {
    if (!checkHebrewMatch(rawInput, target)) return fail();
    if (defDrill) return success("DEF", 2);
    if (transDrill) return success("TRANS", 2);
    return finish(2);
  }
  if (state.phase === "DEF") {
    if (String(rawInput ?? "").trim() !== target.patternMeaning) return fail();
    if (transDrill) return success("TRANS", 3);
    return finish(3);
  }
  if (state.phase === "TRANS") {
    if (!checkTranslationMatch(rawInput, target.targetTranslation)) return fail();
    return finish(4);
  }

  // Deconstruction transitions
  if (state.phase === "DECONSTRUCT_ROOT") {
    if (!checkRootMatch(rawInput, target.root)) return fail();
    return success("DECONSTRUCT_PATTERN", 1);
  }
  if (state.phase === "DECONSTRUCT_PATTERN") {
    if (String(rawInput ?? "").trim() !== target.patternMeaning) return fail();
    return success("DECONSTRUCT_TRANS", 2);
  }
  if (state.phase === "DECONSTRUCT_TRANS") {
    if (!checkTranslationMatch(rawInput, target.targetTranslation)) return fail();
    return finish(4);
  }

  // Shoresh Dojo (Root Trainer) transitions
  if (state.phase === "DOJO_STUDY" || state.phase === "DOJO_RECALL_ROOT") {
    if (!checkRootMatch(rawInput, target.root)) return fail();
    return advanceDojoQueue(state, state.phase === "DOJO_STUDY" ? 1 : 2, false);
  }
  if (state.phase === "DOJO_RECALL_MEANING") {
    if (!checkTranslationMatch(rawInput, target.rootDefinition || target.targetTranslation)) return fail();
    return advanceDojoQueue(state, 3, true);
  }

  return { state, accepted: false, beepLevel: 0 };
}

function advanceDojoQueue(state, beepLevel, markRootMastered) {
  const finishedTarget = state.currentTarget;
  const masteredRoots =
    markRootMastered && finishedTarget && !state.masteredRoots.includes(finishedTarget.root)
      ? [...state.masteredRoots, finishedTarget.root]
      : state.masteredRoots;
  const progressCount = markRootMastered ? state.progressCount + 1 : state.progressCount;

  const [nextItem, ...restQueue] = state.dojoQueue;
  if (!nextItem) {
    return {
      state: {
        ...state,
        masteredRoots,
        progressCount,
        dojoQueue: [],
        currentTarget: null,
        phase: "ROUND_MODAL",
        lastEvent: "DOJO_PACK_COMPLETE",
        lastDeployed: markRootMastered ? finishedTarget : null,
      },
      accepted: true,
      beepLevel: 4,
    };
  }

  return {
    state: {
      ...state,
      masteredRoots,
      progressCount,
      dojoQueue: restQueue,
      currentTarget: {
        ...nextItem.card.examples[0],
        root: nextItem.card.root,
        rootDefinition: nextItem.card.definition,
        targetTranslation: nextItem.card.definition,
        dojoExamples: nextItem.card.examples,
      },
      phase: nextItem.stepType,
      lastEvent: markRootMastered ? "DOJO_ROOT_MASTERED" : "STEP_SUCCESS",
      lastDeployed: markRootMastered ? finishedTarget : null,
    },
    accepted: true,
    beepLevel,
  };
}

export function getCurrentStepHint(state) {
  const t = state.currentTarget;
  if (!t) return "";
  const parts = String(t.root ?? "").split("-").filter(Boolean);
  switch (state.phase) {
    case "ROOT":
    case "DECONSTRUCT_ROOT":
    case "DOJO_RECALL_ROOT":
      if (parts.length >= 2) {
        return `Hint: Starts with ${parts[0]}-${parts[1]} (${parts.length}-letter Shoresh)`;
      }
      return `Hint: Starts with ${t.root[0]}`;
    case "WORD":
      return `Hint: Starts with "${t.hebrewPlain[0]}" (${t.hebrewPlain.length} letters unpointed)`;
    case "DEF":
    case "DECONSTRUCT_PATTERN":
      return `Hint: Pattern ID is "${t.basePattern}"`;
    case "TRANS":
    case "DECONSTRUCT_TRANS":
    case "DOJO_RECALL_MEANING": {
      const first = (state.phase === "DOJO_RECALL_MEANING" ? t.rootDefinition : t.targetTranslation)
        .split(/[,;/]/)[0]
        .replace(/^(?:to|an|a|the)\s+/i, "")
        .trim();
      return first ? `Hint: Starts with "${first[0]}…" (${first.length} letters)` : "";
    }
    case "DOJO_STUDY":
      return `Type ${t.root} (dashes optional) to lock this Shoresh into memory`;
    default:
      return "";
  }
}

export function revealCurrentStep(state) {
  if (!state.currentTarget) return { answerText: "", isSelect: false };
  const t = state.currentTarget;
  switch (state.phase) {
    case "ROOT":
    case "DECONSTRUCT_ROOT":
    case "DOJO_STUDY":
    case "DOJO_RECALL_ROOT":
      return { answerText: t.root.replace(/-/g, ""), isSelect: false };
    case "WORD":
      return { answerText: t.hebrewPlain || t.targetHebrew, isSelect: false };
    case "DEF":
    case "DECONSTRUCT_PATTERN":
      return { answerText: t.patternMeaning, isSelect: true };
    case "TRANS":
    case "DECONSTRUCT_TRANS":
    case "DOJO_RECALL_MEANING":
      return {
        answerText: (state.phase === "DOJO_RECALL_MEANING" ? t.rootDefinition : t.targetTranslation)
          .split(/[,;/]/)[0]
          .trim(),
        isSelect: false,
      };
    default:
      return { answerText: "", isSelect: false };
  }
}

export function advanceAssemblyStage(state) {
  if (state.isPaused) return state;
  if (state.phase === "ASSEMBLY_READY") {
    return { ...state, phase: "ASSEMBLY_DONE", lastEvent: "KINETIC_PULL" };
  }
  if (state.phase === "ASSEMBLY_DONE") {
    return { ...state, phase: "FLASH_WAIT", lastEvent: "SHOW_FLASHCARD" };
  }
  if (state.phase === "FLASH_WAIT") {
    const deployedWord = state.currentTarget;
    const nextState = {
      ...state,
      progressCount: state.progressCount + 1,
      lastEvent: "WORD_DEPLOYED",
      lastDeployed: deployedWord,
    };
    return pickNextChallenge(nextState);
  }
  return state;
}

export function advanceRoundModal(state) {
  if (state.phase !== "ROUND_MODAL") return state;
  if (state.half === 1 && state.half2Data.length > 0) {
    return startPhase({ ...state, half: 2 }, 2);
  }
  const nextRound = { ...state, round: state.round + 1, half: 1 };
  const rebuilt = buildRoundMatrix(nextRound);
  return startPhase(rebuilt, 1);
}
