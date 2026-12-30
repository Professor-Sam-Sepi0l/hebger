/*
SPDX-License-Identifier: PolyForm-Shield-1.0.0
License-URL: https://polyformproject.org/licenses/shield/1.0.0
Required Notice: Copyright (c) 2026 Professor-Sam-Sepi0l (https://github.com/Professor-Sam-Sepi0l/hebger)
*/

import {
  PATTERN_CATALOG,
  PATTERN_COLORS,
  VERB_TENSES,
  buildRtlAssembly,
  filterPatternExamples,
  getPatternMeta,
} from "./patterns.js";
import { el } from "./utils.js";
import { emitTrace } from "./xrayBus.js";

const TENSE_TAB_LABELS = {
  present: "Present (הווה)",
  past: "Past (עבר)",
  future: "Future (עתיד)",
  infinitive: "Infinitive (שם הפועל)",
};

export function createUiController({ audio, onSpeakWord, onPatternFilterToggle }) {
  let cheatSheetMode = "SCAN";
  let selectedCheatPattern = "Katav";
  let selectedCheatTense = "present";
  let cheatScript = "hebrew"; // "hebrew" | "translit"
  let activeRootEls = [];
  let activeSlotEls = [];
  let assemblyAnimating = false;

  const dom = {
    bootScreen: document.getElementById("boot-screen"),
    modeSelect: document.getElementById("mode-select"),
    bootConjSelect: document.getElementById("boot-conj-select"),
    bootStatus: document.getElementById("boot-status"),
    hudBar: document.getElementById("hud-bar"),
    topControls: document.getElementById("top-controls"),
    clockDisplay: document.getElementById("clock-display"),
    roundIndicator: document.getElementById("round-indicator"),
    uiPanel: document.getElementById("ui-panel"),
    promptText: document.getElementById("prompt-text"),
    answerInput: document.getElementById("answer-input"),
    defSelect: document.getElementById("def-select"),
    submitBtn: document.getElementById("submit-btn"),
    revealBtn: document.getElementById("reveal-btn"),
    progressText: document.getElementById("progress-text"),
    totalText: document.getElementById("total-text"),
    defDrillToggle: document.getElementById("def-drill-toggle"),
    transDrillToggle: document.getElementById("trans-drill-toggle"),
    assemblyToggle: document.getElementById("assembly-toggle"),
    voiceToggle: document.getElementById("voice-toggle"),
    deconstructToggle: document.getElementById("deconstruct-toggle"),
    assemblyFlash: document.getElementById("assembly-flash"),
    kineticStage: document.getElementById("kinetic-stage"),
    assemRule: document.getElementById("assem-rule"),
    assemblyCtaBtn: document.getElementById("assembly-cta-btn"),
    wordFlash: document.getElementById("word-flash"),
    flashHebrew: document.getElementById("flash-hebrew"),
    flashSpeakerBtn: document.getElementById("flash-speaker-btn"),
    flashTranslit: document.getElementById("flash-translit"),
    flashDef: document.getElementById("flash-def"),
    flashCtaBtn: document.getElementById("flash-cta-btn"),
    roundModal: document.getElementById("round-modal"),
    modalTitle: document.getElementById("modal-title"),
    modalHalf1: document.getElementById("modal-actions-half1"),
    modalHalf2: document.getElementById("modal-actions-half2"),
    pauseModal: document.getElementById("pause-modal"),
    pauseAudioStatus: document.getElementById("pause-audio-status"),
    cheatOverlay: document.getElementById("cheat-sheet-overlay"),
    csModeSelect: document.getElementById("cs-mode-select"),
    csScriptBtn: document.getElementById("cs-script-btn"),
    csBinyanim: document.getElementById("cs-binyanim"),
    csMishkalim: document.getElementById("cs-mishkalim"),
    csDetails: document.getElementById("cs-details"),
    infoPanel: document.getElementById("info-panel"),
    infoTitle: document.getElementById("info-title"),
    infoSubtitle: document.getElementById("info-subtitle"),
    infoDesc: document.getElementById("info-desc"),
    infoSpeakerWrap: document.getElementById("info-speaker-wrap"),
    masterOverlay: document.getElementById("mastergraph-overlay"),
    masterCount: document.getElementById("mastergraph-count"),
  };

  function clearChildren(node) {
    while (node && node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function buildSpeakerButton(entryOrText) {
    const status = audio.resolveWordClip(entryOrText);
    const unavailable = status.mode === "unavailable";
    return el(
      "button",
      {
        type: "button",
        className: `speaker-btn${unavailable ? " unavailable" : ""}`,
        title: unavailable
          ? "No neural MP3 clip or local Hebrew OS voice available for this form"
          : status.mode === "mp3"
            ? "Play Israeli Hebrew pronunciation (Neural MP3)"
            : "Play Hebrew pronunciation (Browser he-IL TTS)",
        onClick: (ev) => {
          ev.stopPropagation();
          if (!unavailable) onSpeakWord(entryOrText, { force: true });
        },
      },
      ["🔊"]
    );
  }

  function populateDefSelect() {
    clearChildren(dom.defSelect);
    dom.defSelect.appendChild(el("option", { value: "", textContent: "Select Pattern / Binyan Logic..." }));
    const seen = new Set();
    for (const pat of PATTERN_CATALOG) {
      if (pat.kind === "stem" || seen.has(pat.meaning)) continue;
      seen.add(pat.meaning);
      dom.defSelect.appendChild(
        el("option", {
          value: pat.meaning,
          textContent: `${pat.meaning} — [${pat.title}]`,
        })
      );
    }
  }

  function populateBootModes(availableCategories = [], totalRootedCount = 0) {
    clearChildren(dom.modeSelect);
    dom.modeSelect.appendChild(
      el("option", {
        value: "ALL",
        textContent: `Global Matrix — All Alef–Tav Roots (${totalRootedCount})`,
      })
    );
    for (const cat of availableCategories) {
      dom.modeSelect.appendChild(
        el("option", {
          value: cat.id,
          textContent: cat.label,
        })
      );
    }
  }

  function setBootStatus(text) {
    if (dom.bootStatus) dom.bootStatus.textContent = text;
  }

  function syncSettingsControls(settings) {
    dom.defDrillToggle.checked = Boolean(settings.defDrill);
    dom.transDrillToggle.checked = Boolean(settings.transDrill);
    dom.voiceToggle.checked = Boolean(settings.voiceEnabled);
    dom.deconstructToggle.checked = Boolean(settings.deconstructMode);
    if (dom.bootConjSelect) dom.bootConjSelect.value = settings.conjugationMode || "core";
    cheatScript = settings.cheatScript === "translit" ? "translit" : "hebrew";
    if (dom.csScriptBtn) {
      dom.csScriptBtn.textContent = cheatScript === "hebrew" ? "Script: עברית" : "Script: Translit";
    }

    for (const id of ["fx-vol", "pause-fx-vol"]) {
      const n = document.getElementById(id);
      if (n) n.value = String(settings.musicVolume ?? 0.3);
    }
    for (const id of ["sfx-vol", "pause-sfx-vol"]) {
      const n = document.getElementById(id);
      if (n) n.value = String(settings.sfxVolume ?? 0.8);
    }
    for (const id of ["btn-mute-music", "pause-mute-btn"]) {
      const n = document.getElementById(id);
      if (n) n.textContent = settings.musicMuted ? "Unmute Music" : "Mute Music";
    }
    const pVoice = document.getElementById("pause-voice-toggle");
    if (pVoice) pVoice.checked = Boolean(settings.voiceEnabled);
    const pConj = document.getElementById("pause-conj-select");
    if (pConj) pConj.value = settings.conjugationMode || "core";
  }

  function formatClock(seconds) {
    const m = String(Math.floor(seconds / 60)).padStart(2, "0");
    const s = String(seconds % 60).padStart(2, "0");
    dom.clockDisplay.textContent = `${m}:${s}`;
  }

  function renderPrompt(state) {
    const target = state.currentTarget;
    dom.progressText.textContent = String(state.progressCount);
    dom.totalText.textContent = String(state.activeChallenges.length);
    dom.roundIndicator.textContent = `R_${state.round}.${state.half}`;

    if (!target) return;

    clearChildren(dom.promptText);
    const patColor = PATTERN_COLORS[target.basePattern] || "#facc15";
    const rootDef = state.rootDictionary?.all?.[target.root]?.definition || target.rootDefinition || "Root";

    const showTextInput = (placeholder) => {
      dom.answerInput.style.display = "inline-block";
      dom.defSelect.style.display = "none";
      dom.revealBtn.style.display = "inline-block";
      dom.answerInput.value = "";
      dom.answerInput.placeholder = placeholder;
      dom.answerInput.focus();
    };

    const showSelectInput = () => {
      dom.answerInput.style.display = "none";
      dom.defSelect.style.display = "inline-block";
      dom.revealBtn.style.display = "inline-block";
      dom.defSelect.value = "";
      dom.defSelect.focus();
    };

    if (state.phase === "ROOT") {
      dom.promptText.append(
        el("span", { style: { color: "#facc15", fontWeight: "700" }, textContent: "Step 1 — Retrieve Root: " }),
        el("span", { textContent: `${rootDef} ` }),
        el("span", {
          style: { color: "#64748b", fontSize: "13px" },
          textContent: `[${target.gateId}]`,
        })
      );
      showTextInput("Type Hebrew root (e.g. כ-ת-ב or כתב)...");
    } else if (state.phase === "WORD") {
      dom.promptText.append(
        el("span", { style: { color: patColor, fontWeight: "700" }, textContent: "Step 2 — Compile Word: " }),
        el("strong", { textContent: target.root }),
        el("span", { textContent: `  +  ${target.grammarBadge}` })
      );
      showTextInput("Type עברית (Ktiv Maleh or Pointed) or transliteration...");
    } else if (state.phase === "DEF") {
      const meta = getPatternMeta(target.basePattern);
      dom.promptText.append(
        el("span", { style: { color: "#10b981", fontWeight: "700" }, textContent: "Step 3 — Match Pattern Logic: " }),
        el("strong", { style: { color: patColor }, textContent: `${meta.title} (${meta.hebrewTitle})` })
      );
      showSelectInput();
    } else if (state.phase === "TRANS") {
      dom.promptText.append(
        el("span", { style: { color: "#38bdf8", fontWeight: "700" }, textContent: "Step 4 — Deduce English Meaning: " }),
        el("strong", { textContent: `${target.hebrewNiqqud}` }),
        el("span", { style: { color: "#94a3b8" }, textContent: ` (${rootDef} + ${target.grammarBadge})` })
      );
      showTextInput("Type English meaning (leading 'to / a / the' optional)...");
    } else if (state.phase === "DECONSTRUCT_ROOT") {
      dom.promptText.append(
        el("span", { style: { color: "#a855f7", fontWeight: "700" }, textContent: "Deconstruct 1 — Extract Root: " }),
        el("strong", { style: { fontSize: "22px" }, textContent: target.hebrewNiqqud }),
        el("span", { style: { color: "#94a3b8" }, textContent: ` (${target.translit})` }),
        buildSpeakerButton(target)
      );
      showTextInput("Extract the root consonants (e.g. כ-ת-ב or כתב)...");
    } else if (state.phase === "DECONSTRUCT_PATTERN") {
      dom.promptText.append(
        el("span", { style: { color: "#10b981", fontWeight: "700" }, textContent: "Deconstruct 2 — Identify Pattern Logic: " }),
        el("strong", { textContent: target.hebrewNiqqud }),
        el("span", { style: { color: "#94a3b8" }, textContent: ` [Root ${target.root}]` })
      );
      showSelectInput();
    } else if (state.phase === "DECONSTRUCT_TRANS") {
      dom.promptText.append(
        el("span", { style: { color: "#38bdf8", fontWeight: "700" }, textContent: "Deconstruct 3 — Deduce Meaning: " }),
        el("strong", { textContent: target.hebrewNiqqud }),
        el("span", { style: { color: "#94a3b8" }, textContent: ` (${rootDef} + ${target.patternMeaning})` })
      );
      showTextInput("Type English meaning...");
    }
  }

  function flashAnswerError() {
    const activeEl = dom.defSelect.style.display !== "none" ? dom.defSelect : dom.answerInput;
    activeEl.classList.add("error");
    setTimeout(() => activeEl.classList.remove("error"), 420);
  }

  // --- PURE HEBREW RTL KINETIC ASSEMBLY ---
  function openAssemblyStage(target) {
    clearChildren(dom.kineticStage);
    activeRootEls = [];
    activeSlotEls = [];
    assemblyAnimating = false;

    const rtl = buildRtlAssembly(target);
    const meta = getPatternMeta(target.basePattern);
    const color = PATTERN_COLORS[target.basePattern] || "#f59e0b";

    dom.assemblyFlash.style.borderColor = color;
    dom.assemRule.textContent = `${meta.hebrewTitle} • ${target.grammarBadge}`;
    dom.assemblyCtaBtn.textContent = "⚡ Assemble Word [Space]";

    const templateRow = el("div", { className: "template-container", dir: "rtl" });
    const slotByIndex = {};
    for (const tok of rtl.tokens) {
      if (tok.kind === "slot") {
        const blank = el("span", { className: "target-blank", textContent: tok.placeholder });
        slotByIndex[tok.slotIndex] = blank;
        templateRow.appendChild(blank);
      } else {
        templateRow.appendChild(el("span", { className: "affix-char", textContent: tok.text }));
      }
    }

    const rootRow = el("div", { className: "root-container", dir: "rtl" });
    rtl.radicals.forEach((rad, idx) => {
      const chip = el("span", { className: "floating-root", textContent: rad });
      rootRow.appendChild(chip);
      if (slotByIndex[idx]) {
        activeRootEls.push(chip);
        activeSlotEls.push(slotByIndex[idx]);
      }
    });

    dom.kineticStage.append(templateRow, rootRow);
    dom.assemblyFlash.classList.add("active");
    emitTrace("ui", "patterns", "openAssemblyStage", { id: target.id, isCanonical: rtl.isCanonical });
  }

  function animateKineticPull(target, onComplete) {
    if (assemblyAnimating) return;
    assemblyAnimating = true;
    const color = PATTERN_COLORS[target?.basePattern] || "#f59e0b";
    audio.playSpacebarProgress();

    activeRootEls.forEach((rootEl, i) => {
      setTimeout(() => {
        const slotEl = activeSlotEls[i];
        if (!slotEl) return;
        const rRect = rootEl.getBoundingClientRect();
        const bRect = slotEl.getBoundingClientRect();
        const dx = bRect.left - rRect.left + (bRect.width - rRect.width) / 2;
        const dy = bRect.top - rRect.top + (bRect.height - rRect.height) / 2;
        rootEl.style.transform = `translate(${dx}px, ${dy}px)`;
        setTimeout(() => {
          rootEl.style.opacity = "0";
          slotEl.style.color = color;
          slotEl.style.borderColor = color;
          slotEl.style.borderStyle = "solid";
          slotEl.textContent = rootEl.textContent;
          audio.playNodeClick();
        }, 440);
      }, i * 170);
    });

    const totalMs = activeRootEls.length * 170 + 540;
    setTimeout(() => {
      assemblyAnimating = false;
      dom.assemblyCtaBtn.textContent = "✨ Reveal Compiled Word [Space]";
      audio.playSuccessBeep(4);
      if (onComplete) onComplete();
    }, totalMs);
  }

  function openWordFlashcard(target) {
    dom.assemblyFlash.classList.remove("active");
    const color = PATTERN_COLORS[target.basePattern] || "#38bdf8";
    dom.wordFlash.style.borderColor = color;
    dom.flashHebrew.textContent = target.hebrewNiqqud || target.targetHebrew;
    const plainDiff =
      target.hebrewPlain && target.hebrewPlain !== target.hebrewNiqqud ? ` · ${target.hebrewPlain}` : "";
    dom.flashTranslit.textContent = `${(target.translit || "").toUpperCase()}${plainDiff}`;
    dom.flashDef.textContent = target.targetTranslation;

    clearChildren(dom.flashSpeakerBtn);
    dom.flashSpeakerBtn.appendChild(buildSpeakerButton(target));

    dom.wordFlash.classList.add("active");
    onSpeakWord(target, { force: false });
  }

  function closeFlashcards() {
    dom.assemblyFlash.classList.remove("active");
    dom.wordFlash.classList.remove("active");
  }

  // --- CHEAT SHEET 2.0 (4-TENSE TABS + HEBREW/TRANSLIT TOGGLE + INLINE AUDIO) ---
  function renderCheatSheetGrid(vocabData, activePatterns) {
    clearChildren(dom.csBinyanim);
    clearChildren(dom.csMishkalim);

    for (const pat of PATTERN_CATALOG) {
      if (pat.kind === "stem") continue;
      const isEnabled = activePatterns.includes(pat.id);
      const isSelected = cheatSheetMode === "SCAN" && selectedCheatPattern === pat.id;
      const pill = el(
        "button",
        {
          type: "button",
          className: `cs-node${!isEnabled && cheatSheetMode === "FILTER" ? " disabled" : ""}${
            isSelected ? " active-scan" : ""
          }`,
          style: { borderColor: pat.color },
          onClick: () => {
            if (cheatSheetMode === "SCAN") {
              selectedCheatPattern = pat.id;
              renderCheatSheetGrid(vocabData, activePatterns);
              renderCheatSheetDetails(vocabData, pat.id);
            } else {
              onPatternFilterToggle(pat.id);
            }
          },
        },
        [cheatScript === "hebrew" ? `${pat.hebrewTitle} · ${pat.id}` : pat.title]
      );

      if (pat.kind === "binyan") dom.csBinyanim.appendChild(pill);
      else dom.csMishkalim.appendChild(pill);
    }

    if (cheatSheetMode === "SCAN") {
      renderCheatSheetDetails(vocabData, selectedCheatPattern);
    } else {
      clearChildren(dom.csDetails);
      dom.csDetails.style.borderLeftColor = "#a855f7";
      dom.csDetails.appendChild(
        el("p", {
          style: { color: "#cbd5e1", margin: 0 },
          textContent:
            "Filter Mode: Tap pattern pills above to enable or disable specific Binyanim & Mishkalim for your next round.",
        })
      );
    }
  }

  function renderCheatSheetDetails(vocabData, patternId) {
    const meta = getPatternMeta(patternId);
    clearChildren(dom.csDetails);
    dom.csDetails.style.borderLeftColor = meta.color;

    const templateKey = meta.kind === "binyan" ? selectedCheatTense : "default";
    const rtlArr = meta.rtlTemplates?.[templateKey];
    const PE = ["פ", "ע", "ל"];
    const skeletonStr = Array.isArray(rtlArr)
      ? rtlArr.map((t) => (t === "{0}" || t === "{1}" || t === "{2}" ? PE[Number(t[1])] : t)).join("")
      : "—";

    const headerRow = el(
      "div",
      { style: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" } },
      [
        el("div", {}, [
          el("h3", {
            style: { color: meta.color, margin: "0 0 4px" },
            textContent: `${meta.title} — ${meta.hebrewTitle}`,
          }),
          el("p", { style: { color: "#94a3b8", fontSize: "13px", margin: 0 }, textContent: `Logic: ${meta.meaning}` }),
        ]),
        el("div", {
          dir: "rtl",
          style: {
            background: "#151925",
            border: `1.5px solid ${meta.color}`,
            padding: "8px 14px",
            borderRadius: "8px",
            fontSize: "22px",
            fontWeight: "800",
            letterSpacing: "2px",
          },
          textContent: skeletonStr,
        }),
      ]
    );
    dom.csDetails.appendChild(headerRow);

    if (meta.kind === "binyan") {
      const tabRow = el("div", { className: "tense-tabs" });
      for (const tense of VERB_TENSES) {
        tabRow.appendChild(
          el(
            "button",
            {
              type: "button",
              className: `tense-tab${selectedCheatTense === tense ? " active" : ""}`,
              onClick: () => {
                selectedCheatTense = tense;
                renderCheatSheetDetails(vocabData, patternId);
              },
            },
            [TENSE_TAB_LABELS[tense]]
          )
        );
      }
      dom.csDetails.appendChild(tabRow);
    }

    if (meta.kind === "binyan" && selectedCheatTense === "infinitive" && meta.hasInfinitive === false) {
      dom.csDetails.appendChild(
        el("p", {
          style: { color: "#fbbf24", fontSize: "13px", marginTop: "10px" },
          textContent:
            "Hebrew Grammar Note: Pure passive Binyanim (Pu'al & Huf'al) have no infinitive (שם הפועל) in Hebrew — switch to Present, Past, or Future above!",
        })
      );
      return;
    }

    const examples = filterPatternExamples(vocabData, patternId, {
      tense: meta.kind === "binyan" ? selectedCheatTense : "",
      limit: 30,
    });

    const ul = el("ul", { className: "cs-example-list" });
    if (examples.length === 0) {
      ul.appendChild(el("li", { style: { color: "#64748b", padding: "8px 0" }, textContent: "No examples for this filter." }));
    } else {
      for (const ex of examples) {
        const primaryLabel =
          cheatScript === "hebrew"
            ? `${ex.hebrewNiqqud}${ex.hebrewPlain !== ex.hebrewNiqqud ? ` / ${ex.hebrewPlain}` : ""}`
            : `${ex.translit} (${ex.hebrewNiqqud})`;

        ul.appendChild(
          el("li", { className: "cs-example-row" }, [
            el("div", {}, [
              el("strong", { style: { color: meta.color, fontSize: "16.5px" }, textContent: primaryLabel }),
              el("span", {
                style: { color: "#94a3b8", fontSize: "12.5px", marginLeft: "8px" },
                textContent: cheatScript === "hebrew" ? `(${ex.translit})` : `[${ex.root}]`,
              }),
              el("span", { style: { color: "#e2e8f0", marginLeft: "8px" }, textContent: `— ${ex.targetTranslation}` }),
              el("span", {
                style: { color: "#64748b", fontSize: "12px", marginLeft: "8px" },
                textContent: `[Root: ${ex.root}]`,
              }),
            ]),
            buildSpeakerButton(ex),
          ])
        );
      }
    }
    dom.csDetails.appendChild(ul);
  }

  // --- NODE INSPECTION PANEL (SHOWS GATE CORE MEANING & SEFER YETZIRAH ZONES) ---
  function showNodeInfo(node) {
    clearChildren(dom.infoSpeakerWrap);
    dom.infoTitle.textContent = node.label;
    dom.infoSubtitle.textContent = "";

    if (node.type === "core") {
      dom.infoSubtitle.textContent = "Tier 1 • Shoresh Matrix Core";
      dom.infoDesc.textContent = "Central semantic hub linking Hebrew phono-semantic clusters, bi-radical gates, roots, and compiled words.";
    } else if (node.type === "category") {
      dom.infoSubtitle.textContent = "Tier 2 • Phono-Semantic Domain Hub";
      dom.infoDesc.textContent = `${node.fullCategory || node.label}: Groups related bi-radical action etymons or Sefer Yetzirah articulatory mouth-zone gates.`;
    } else if (node.type === "gate") {
      const gInfo = node.gateInfo;
      dom.infoSubtitle.textContent = `Tier 3 • ${gInfo?.cluster || "Bi-Radical Gate"}`;
      dom.infoDesc.textContent = gInfo?.coreMeaning || "Bi-radical consonant onset connecting related roots.";
    } else if (node.type === "tri") {
      const arityLabel = (node.arity || 3) >= 4 ? "Quad-Radical Root (4-Letter Shoresh)" : "Tri-Radical Root (3-Letter Shoresh)";
      dom.infoSubtitle.textContent = `Tier 4 • ${arityLabel}`;
      dom.infoDesc.textContent = `Core Meaning: ${node.rootDefinition || "Hebrew root kernel."}`;
    } else if (node.type === "word" && node.entry) {
      const w = node.entry;
      dom.infoSubtitle.textContent = `${w.translit} • ${w.grammarBadge}`;
      dom.infoDesc.textContent = `"${w.targetTranslation}" — Root ${w.root} (${w.patternMeaning}). Unpointed: ${w.hebrewPlain}.`;
      dom.infoSpeakerWrap.appendChild(buildSpeakerButton(w));
    }
    dom.infoPanel.style.display = "block";
  }

  function showGameHud(visible) {
    dom.bootScreen.style.display = visible ? "none" : "flex";
    dom.hudBar.style.display = visible ? "flex" : "none";
    dom.topControls.style.display = visible ? "flex" : "none";
    dom.uiPanel.style.display = visible ? "block" : "none";
    if (!visible) {
      dom.infoPanel.style.display = "none";
      dom.pauseModal.style.display = "none";
      dom.cheatOverlay.style.display = "none";
      closeFlashcards();
    }
  }

  function setPauseModalVisible(visible) {
    if (visible && dom.pauseAudioStatus) {
      dom.pauseAudioStatus.textContent = audio.getEngineStatusSummary();
    }
    dom.pauseModal.style.display = visible ? "flex" : "none";
  }

  function showRoundModal(state) {
    dom.uiPanel.style.display = "none";
    if (state.half === 1 && state.half2Data.length > 0) {
      dom.modalTitle.textContent = `Round ${state.round} — Phase 1 Complete`;
      dom.modalHalf1.style.display = "block";
      dom.modalHalf2.style.display = "none";
    } else {
      dom.modalTitle.textContent = `Round ${state.round} Complete!`;
      dom.modalHalf1.style.display = "none";
      dom.modalHalf2.style.display = "block";
    }
    dom.roundModal.style.display = "flex";
  }

  function hideRoundModal() {
    dom.roundModal.style.display = "none";
    dom.uiPanel.style.display = "block";
  }

  function toggleCheatSheet(vocabData, activePatterns, force = null) {
    const isOpen = dom.cheatOverlay.style.display === "block";
    const next = typeof force === "boolean" ? force : !isOpen;
    dom.cheatOverlay.style.display = next ? "block" : "none";
    if (next) renderCheatSheetGrid(vocabData, activePatterns);
    return next;
  }

  function setCheatMode(mode, vocabData, activePatterns) {
    cheatSheetMode = mode;
    renderCheatSheetGrid(vocabData, activePatterns);
  }

  function toggleCheatScript(vocabData, activePatterns) {
    cheatScript = cheatScript === "hebrew" ? "translit" : "hebrew";
    if (dom.csScriptBtn) {
      dom.csScriptBtn.textContent = cheatScript === "hebrew" ? "Script: עברית" : "Script: Translit";
    }
    renderCheatSheetGrid(vocabData, activePatterns);
    return cheatScript;
  }

  populateDefSelect();

  return {
    dom,
    isAssemblyAnimating: () => assemblyAnimating,
    populateBootModes,
    setBootStatus,
    syncSettingsControls,
    formatClock,
    renderPrompt,
    flashAnswerError,
    openAssemblyStage,
    animateKineticPull,
    openWordFlashcard,
    closeFlashcards,
    renderCheatSheetGrid,
    toggleCheatSheet,
    setCheatMode,
    toggleCheatScript,
    showNodeInfo,
    showGameHud,
    setPauseModalVisible,
    showRoundModal,
    hideRoundModal,
  };
}
