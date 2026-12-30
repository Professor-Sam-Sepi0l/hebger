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

export function getFilteredPool(state) {
  const coreOnly = state.settings.conjugationMode !== "all";
  let pool = state.vocabData.filter((w) => {
    if (w.isLoanword) return false;
    if (coreOnly && !w.isCoreForm) return false;
    if (state.selectedCategory !== "ALL" && w.categoryId !== state.selectedCategory) return false;
    return true;
  });

  if (pool.length === 0) {
    pool = state.vocabData.filter((w) => !w.isLoanword && (!coreOnly || w.isCoreForm));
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
  const settings = { ...state.settings, ...(patch ?? {}) };
  let next = { ...state, settings };

  if (rebuildPool || settings.conjugationMode !== prevMode) {
    if (next.phase !== "BOOT") {
      next = buildRoundMatrix(next);
      next = startPhase(next, 1);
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

  return { state, accepted: false, beepLevel: 0 };
}

export function revealCurrentStep(state) {
  if (!state.currentTarget) return { answerText: "", isSelect: false };
  const t = state.currentTarget;
  switch (state.phase) {
    case "ROOT":
    case "DECONSTRUCT_ROOT":
      return { answerText: t.root.replace(/-/g, ""), isSelect: false };
    case "WORD":
      return { answerText: t.hebrewPlain || t.targetHebrew, isSelect: false };
    case "DEF":
    case "DECONSTRUCT_PATTERN":
      return { answerText: t.patternMeaning, isSelect: true };
    case "TRANS":
    case "DECONSTRUCT_TRANS":
      return { answerText: t.targetTranslation.split(/[,;/]/)[0].trim(), isSelect: false };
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
