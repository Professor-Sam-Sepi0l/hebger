/*
SPDX-License-Identifier: PolyForm-Shield-1.0.0
License-URL: https://polyformproject.org/licenses/shield/1.0.0
Required Notice: Copyright (c) 2026 Professor-Sam-Sepi0l (https://github.com/Professor-Sam-Sepi0l/hebger)
*/

import { createAudioEngine } from "./audio.js";
import { loadLexiconFromUrl } from "./dataAdapter.js";
import { createGraphController } from "./graph.js";
import {
  advanceAssemblyStage,
  advanceRoundModal,
  createGameState,
  revealCurrentStep,
  startNewSession,
  submitAnswer,
  tickTimer,
  togglePause,
  updateSettings,
} from "./state.js";
import {
  clearAllSavedData,
  loadSavedState,
  saveMasterLexicon,
  saveRoundProgress,
  saveSettings,
} from "./storage.js";
import { createUiController } from "./ui.js";
import { mountXrayCircuitBoard } from "./xray.js";
import { emitTrace } from "./xrayBus.js";

async function bootHebger() {
  const saved = loadSavedState();
  const audio = createAudioEngine(saved.settings);

  let state = createGameState({ saved });
  let clockHandle = null;

  const ui = createUiController({
    audio,
    onSpeakWord: (entryOrText, opts) => audio.speakHebrew(entryOrText, opts),
    onPatternFilterToggle: (patId) => {
      const exists = state.activePatterns.includes(patId);
      const nextPatterns = exists
        ? state.activePatterns.filter((p) => p !== patId)
        : [...state.activePatterns, patId];
      if (nextPatterns.length > 0) {
        state = { ...state, activePatterns: nextPatterns };
        ui.renderCheatSheetGrid(state.vocabData, state.activePatterns);
      }
    },
  });

  const graph = createGraphController({
    onNodeClickSfx: () => audio.playNodeClick(),
    onInspectNode: (node) => ui.showNodeInfo(node),
  });

  // Mount Live Runtime D3 X-Ray Dev HUD (` Backtick Toggle) — all 4 co-coded sockets wired GREEN!
  const xrayDrawer = document.getElementById("xray-drawer");
  mountXrayCircuitBoard(document.getElementById("xray-drawer-mount"), {
    socketStatus: { utils: true, patterns: true, gates: true, state: true },
    standalone: false,
  });

  function toggleXrayDrawer(force = null) {
    const isOpen = xrayDrawer.style.display === "block";
    const next = typeof force === "boolean" ? force : !isOpen;
    xrayDrawer.style.display = next ? "block" : "none";
  }

  ui.syncSettingsControls(state.settings);
  ui.setBootStatus("Loading 22-letter Alef–Tav lexicon & neural audio manifest...");

  const [compiled] = await Promise.all([
    loadLexiconFromUrl("./data/lexicon.json"),
    audio.loadManifest("./audio/manifest.json"),
  ]);

  const rootedCount = compiled.vocabData.filter((w) => !w.isLoanword).length;
  state = createGameState({
    vocabData: compiled.vocabData,
    rootDictionary: compiled.rootDictionary,
    saved,
  });

  ui.populateBootModes(compiled.availableCategories, rootedCount);
  ui.setBootStatus(
    `Ready • ${compiled.vocabData.length} words across א–ת • ${
      Object.keys(compiled.rootDictionary.all).length
    } roots & stems • ${audio.getEngineStatusSummary()}`
  );

  function persistState() {
    saveMasterLexicon(state.masterLexicon);
    saveRoundProgress({ round: state.round, half: state.half });
    saveSettings(state.settings);
  }

  function syncAfterTransition() {
    if (state.phase === "ROUND_MODAL") {
      ui.showRoundModal(state);
      persistState();
      return;
    }
    ui.renderPrompt(state);
  }

  function enterAssemblyOrFlash() {
    persistState();
    const useKinetic = ui.dom.assemblyToggle.checked && !state.settings.deconstructMode;
    if (useKinetic && state.currentTarget) {
      ui.openAssemblyStage(state.currentTarget);
    } else if (state.currentTarget) {
      // Skip directly to FLASH_WAIT flashcard
      state = { ...state, phase: "FLASH_WAIT" };
      ui.openWordFlashcard(state.currentTarget);
    }
  }

  function handleAnswerSubmit() {
    if (state.isPaused || !state.currentTarget) return;
    ui.toggleCheatSheet(state.vocabData, state.activePatterns, false);
    const usesSelect = state.phase === "DEF" || state.phase === "DECONSTRUCT_PATTERN";
    const rawVal = usesSelect ? ui.dom.defSelect.value : ui.dom.answerInput.value;

    const result = submitAnswer(state, rawVal);
    state = result.state;

    if (!result.accepted) {
      ui.flashAnswerError();
      return;
    }

    audio.playSuccessBeep(result.beepLevel);
    if (state.phase === "ASSEMBLY_READY") {
      enterAssemblyOrFlash();
    } else {
      syncAfterTransition();
    }
  }

  function handleSpaceAdvance() {
    if (state.isPaused || ui.isAssemblyAnimating()) return;
    if (state.phase === "ASSEMBLY_READY") {
      ui.animateKineticPull(state.currentTarget, () => {
        state = advanceAssemblyStage(state); // -> ASSEMBLY_DONE
      });
      return;
    }
    if (state.phase === "ASSEMBLY_DONE") {
      audio.playSpacebarProgress();
      state = advanceAssemblyStage(state); // -> FLASH_WAIT
      if (state.currentTarget) ui.openWordFlashcard(state.currentTarget);
      return;
    }
    if (state.phase === "FLASH_WAIT") {
      const finishedWord = state.currentTarget;
      ui.closeFlashcards();
      if (finishedWord) {
        const rootRec = state.rootDictionary.all[finishedWord.root];
        graph.spawnCompiledWord(finishedWord, rootRec);
      }
      state = advanceAssemblyStage(state); // increments progressCount & picks next or ROUND_MODAL
      persistState();
      syncAfterTransition();
    }
  }

  function toggleMasterLexicon(force = null) {
    const isOpen = ui.dom.masterOverlay.style.display === "block";
    const next = typeof force === "boolean" ? force : !isOpen;
    if (next) {
      ui.dom.masterOverlay.style.display = "block";
      const count = graph.renderMastergraph(state.vocabData, state.masterLexicon);
      ui.dom.masterCount.textContent = `MASTER LEXICON NETWORK — ${count} Mastered Words`;
    } else {
      ui.dom.masterOverlay.style.display = "none";
      graph.stopMastergraph();
    }
  }

  function handlePauseToggle(force = null) {
    if (state.phase === "BOOT") return;
    state = togglePause(state, force);
    ui.setPauseModalVisible(state.isPaused);
  }

  function applySettingsPatch(patch, opts = {}) {
    state = updateSettings(state, patch, opts);
    ui.syncSettingsControls(state.settings);
    saveSettings(state.settings);
    if (state.phase !== "BOOT" && state.phase !== "ROUND_MODAL") {
      ui.renderPrompt(state);
    }
  }

  // --- BOOT & SESSION CONTROLS ---
  document.getElementById("boot-btn").addEventListener("click", () => {
    audio.init();
    audio.startGenerativeMusic();
    const category = ui.dom.modeSelect.value || "ALL";
    const conjMode = ui.dom.bootConjSelect.value || "core";
    state = startNewSession(state, {
      category,
      settingsPatch: { conjugationMode: conjMode },
    });
    ui.syncSettingsControls(state.settings);
    saveSettings(state.settings);
    graph.resetBoard();
    ui.showGameHud(true);
    ui.formatClock(state.elapsedSeconds);
    if (clockHandle) clearInterval(clockHandle);
    clockHandle = setInterval(() => {
      state = tickTimer(state);
      ui.formatClock(state.elapsedSeconds);
    }, 1000);
    syncAfterTransition();
    emitTrace("main", "state", "sessionStarted", { category, conjMode });
  });

  document.getElementById("boot-lexicon-btn").addEventListener("click", () => toggleMasterLexicon(true));

  document.getElementById("clear-data-btn").addEventListener("click", () => {
    if (window.confirm("Purge all saved Master Lexicon nodes and round progress?")) {
      clearAllSavedData();
      window.location.reload();
    }
  });

  // --- GAMEPLAY BUTTONS & INPUTS ---
  ui.dom.submitBtn.addEventListener("click", handleAnswerSubmit);
  ui.dom.answerInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleAnswerSubmit();
  });
  ui.dom.defSelect.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAnswerSubmit();
    }
  });

  ui.dom.revealBtn.addEventListener("click", () => {
    const rev = revealCurrentStep(state);
    if (!rev.answerText) return;
    if (rev.isSelect) {
      ui.dom.defSelect.value = rev.answerText;
      ui.dom.defSelect.focus();
    } else {
      ui.dom.answerInput.value = rev.answerText;
      ui.dom.answerInput.focus();
    }
  });

  ui.dom.assemblyCtaBtn.addEventListener("click", handleSpaceAdvance);
  ui.dom.flashCtaBtn.addEventListener("click", handleSpaceAdvance);

  // --- HUD & OVERLAY BUTTONS (TOUCH + MOUSE PARITY) ---
  document.getElementById("btn-open-patterns").addEventListener("click", () => {
    ui.toggleCheatSheet(state.vocabData, state.activePatterns);
  });
  document.getElementById("btn-open-lexicon").addEventListener("click", () => toggleMasterLexicon());
  document.getElementById("btn-close-mastergraph").addEventListener("click", () => toggleMasterLexicon(false));
  document.getElementById("btn-open-xray").addEventListener("click", () => toggleXrayDrawer());
  document.getElementById("btn-close-xray").addEventListener("click", () => toggleXrayDrawer(false));
  document.getElementById("btn-open-pause").addEventListener("click", () => handlePauseToggle());
  document.getElementById("btn-resume-game").addEventListener("click", () => handlePauseToggle(false));
  document.getElementById("btn-return-boot").addEventListener("click", () => {
    if (clockHandle) clearInterval(clockHandle);
    state = { ...state, phase: "BOOT", isPaused: false };
    ui.showGameHud(false);
    graph.resetBoard();
  });

  document.getElementById("close-info").addEventListener("click", () => {
    ui.dom.infoPanel.style.display = "none";
  });

  // --- CHEAT SHEET 2.0 CONTROLS ---
  ui.dom.csModeSelect.addEventListener("change", (e) => {
    ui.setCheatMode(e.target.value, state.vocabData, state.activePatterns);
  });
  ui.dom.csScriptBtn.addEventListener("click", () => {
    const nextScript = ui.toggleCheatScript(state.vocabData, state.activePatterns);
    applySettingsPatch({ cheatScript: nextScript });
  });
  document.getElementById("cs-close-btn").addEventListener("click", () => {
    ui.toggleCheatSheet(state.vocabData, state.activePatterns, false);
  });

  // --- ROUND COMPLETION MODAL ---
  document.getElementById("modal-cont-half2-btn").addEventListener("click", () => {
    ui.hideRoundModal();
    state = advanceRoundModal(state);
    graph.resetBoard();
    persistState();
    syncAfterTransition();
  });
  document.getElementById("modal-next-round-btn").addEventListener("click", () => {
    ui.hideRoundModal();
    state = advanceRoundModal(state);
    graph.resetBoard();
    persistState();
    syncAfterTransition();
  });
  document.getElementById("modal-view-lexicon-btn").addEventListener("click", () => toggleMasterLexicon(true));

  // --- SETTINGS, AUDIO & PHYSICS SLIDERS (SYNCED BETWEEN HUD & PAUSE MODAL) ---
  ui.dom.defDrillToggle.addEventListener("change", (e) => applySettingsPatch({ defDrill: e.target.checked }));
  ui.dom.transDrillToggle.addEventListener("change", (e) => applySettingsPatch({ transDrill: e.target.checked }));
  ui.dom.voiceToggle.addEventListener("change", (e) => {
    audio.setVoiceEnabled(e.target.checked);
    applySettingsPatch({ voiceEnabled: e.target.checked });
  });
  document.getElementById("pause-voice-toggle").addEventListener("change", (e) => {
    audio.setVoiceEnabled(e.target.checked);
    applySettingsPatch({ voiceEnabled: e.target.checked });
  });
  ui.dom.deconstructToggle.addEventListener("change", (e) =>
    applySettingsPatch({ deconstructMode: e.target.checked })
  );
  document.getElementById("pause-conj-select").addEventListener("change", (e) => {
    graph.resetBoard();
    applySettingsPatch({ conjugationMode: e.target.value }, { rebuildPool: true });
  });

  for (const id of ["fx-vol", "pause-fx-vol"]) {
    document.getElementById(id).addEventListener("input", (e) => {
      const v = parseFloat(e.target.value);
      audio.setMusicVolume(v);
      applySettingsPatch({ musicVolume: v });
    });
  }
  for (const id of ["sfx-vol", "pause-sfx-vol"]) {
    document.getElementById(id).addEventListener("input", (e) => {
      const v = parseFloat(e.target.value);
      audio.setSfxVolume(v);
      applySettingsPatch({ sfxVolume: v });
    });
  }
  for (const id of ["btn-mute-music", "pause-mute-btn"]) {
    document.getElementById(id).addEventListener("click", () => {
      const nextMuted = !state.settings.musicMuted;
      audio.setMusicMuted(nextMuted);
      applySettingsPatch({ musicMuted: nextMuted });
    });
  }

  for (const [ids, key] of [
    [["tension-slider", "pause-tension"], "tension"],
    [["repulsion-slider", "pause-repulsion"], "repulsion"],
    [["node-size-slider", "pause-scale"], "nodeScale"],
  ]) {
    for (const id of ids) {
      document.getElementById(id).addEventListener("input", (e) => {
        const val = parseFloat(e.target.value);
        for (const peer of ids) document.getElementById(peer).value = String(val);
        graph.setPhysics({ [key]: val });
      });
    }
  }

  // --- GLOBAL KEYBOARD ROUTER ---
  document.addEventListener("keydown", (e) => {
    if (e.key === "`") {
      const tag = document.activeElement?.tagName;
      if (tag !== "INPUT" && tag !== "TEXTAREA") {
        e.preventDefault();
        toggleXrayDrawer();
        return;
      }
    }

    if (e.code === "Tab") {
      e.preventDefault();
      toggleMasterLexicon();
      return;
    }

    if (e.code === "Escape") {
      e.preventDefault();
      if (ui.dom.masterOverlay.style.display === "block") {
        toggleMasterLexicon(false);
        return;
      }
      if (ui.dom.cheatOverlay.style.display === "block") {
        ui.toggleCheatSheet(state.vocabData, state.activePatterns, false);
        return;
      }
      if (xrayDrawer.style.display === "block") {
        toggleXrayDrawer(false);
        return;
      }
      if (state.phase !== "BOOT") {
        handlePauseToggle();
      }
      return;
    }

    if (e.code === "Space") {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (tag === "BUTTON") document.activeElement.blur();
      e.preventDefault();

      if (ui.dom.masterOverlay.style.display === "block") {
        toggleMasterLexicon(false);
        return;
      }
      if (state.isPaused) return;

      if (["ASSEMBLY_READY", "ASSEMBLY_DONE", "FLASH_WAIT"].includes(state.phase)) {
        handleSpaceAdvance();
        return;
      }

      if (
        [
          "ROOT",
          "WORD",
          "DEF",
          "TRANS",
          "DECONSTRUCT_ROOT",
          "DECONSTRUCT_PATTERN",
          "DECONSTRUCT_TRANS",
        ].includes(state.phase)
      ) {
        ui.toggleCheatSheet(state.vocabData, state.activePatterns);
      }
    }
  });
}

bootHebger().catch((err) => {
  const statusEl = document.getElementById("boot-status");
  if (statusEl) {
    statusEl.textContent = `Boot Error: ${err.message}`;
    statusEl.style.color = "#ef4444";
  }
});
