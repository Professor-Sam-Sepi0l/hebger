/*
SPDX-License-Identifier: PolyForm-Shield-1.0.0
License-URL: https://polyformproject.org/licenses/shield/1.0.0
Required Notice: Copyright (c) 2026 Professor-Sam-Sepi0l (https://github.com/Professor-Sam-Sepi0l/hebger)

================================================================================
🔴 SOCKET #3: src/gates.js — Bi-Radical Semantic Gates & Loanword Isolation
================================================================================
`BIRADICAL_GATES` and `parseRootRadicals` are pre-wired below.
Scroll down to wire CIRCUITS 3.1 – 3.3!
*/

import { stripNiqqud } from "./utils.js";
import { emitTrace } from "./xrayBus.js";

const SOFIT_MAP = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };

export const LOANWORD_GATE_ID = "Loanwords & Stems";

export const BIRADICAL_GATES = {
  // Cutting, Division & Separation
  "פ-ר": { cluster: "Cutting & Division", coreMeaning: "Splitting, breaking open, separating, or branching out" },
  "ג-ז": { cluster: "Cutting & Division", coreMeaning: "Shearing, trimming, slicing, or decreeing boundaries" },
  "ח-ת": { cluster: "Cutting & Division", coreMeaning: "Incising, severing, sealing, or decisive cutting" },
  "ק-צ": { cluster: "Cutting & Division", coreMeaning: "Chopping, allocating extremes, or bounding edges" },
  "ח-ל": { cluster: "Cutting & Division", coreMeaning: "Dividing into shares, piercing, or initiating cycles" },
  "ש-ב": { cluster: "Cutting & Division", coreMeaning: "Fracturing, interrupting, ceasing, or returning" },

  // Speech, Signal & Expression
  "ד-ב": { cluster: "Speech & Signal", coreMeaning: "Articulating speech, ordering words, or joining statements" },
  "א-מ": { cluster: "Speech & Signal", coreMeaning: "Voicing, affirming truth, or stating intent" },
  "ק-ר": { cluster: "Speech & Signal", coreMeaning: "Calling out, reading aloud, summoning, or encountering" },
  "ש-א": { cluster: "Speech & Signal", coreMeaning: "Querying, requesting, drawing breath, or borrowing" },
  "ס-פ": { cluster: "Speech & Signal", coreMeaning: "Counting, recounting narratives, or inscribing records" },
  "ש-ק": { cluster: "Speech & Signal", coreMeaning: "Distorting signal, falsifying, or weighing claims" },

  // Motion, Transfer & Path
  "ה-ל": { cluster: "Motion & Path", coreMeaning: "Walking, progressing step-by-step, or conducting flow" },
  "ב-ו": { cluster: "Motion & Path", coreMeaning: "Entering, arriving, or bringing across a threshold" },
  "נ-ס": { cluster: "Motion & Path", coreMeaning: "Traveling, pulling stakes, testing, or lifting banners" },
  "ע-ב": { cluster: "Motion & Path", coreMeaning: "Crossing over, traversing, or laboring through matter" },
  "י-צ": { cluster: "Motion & Path", coreMeaning: "Exiting outward, exporting, or stabilizing form" },
  "כ-נ": { cluster: "Motion & Path", coreMeaning: "Gathering inward, entering, or aligning straight" },
  "ע-ל": { cluster: "Motion & Path", coreMeaning: "Ascending, elevating, or rising in hierarchy" },
  "י-ר": { cluster: "Motion & Path", coreMeaning: "Descending, flowing downward, or projecting forth" },
  "ר-ו": { cluster: "Motion & Path", coreMeaning: "Running rapidly, coursing, or expanding space" },
  "ט-ו": { cluster: "Motion & Path", coreMeaning: "Soaring, flying swiftly, or spanning air" },
  "ח-ז": { cluster: "Motion & Path", coreMeaning: "Returning in orbit, holding fast, or envisioning" },
  "נ-פ": { cluster: "Motion & Path", coreMeaning: "Falling, dropping, or dispersing outward" },
  "ק-ו": { cluster: "Motion & Path", coreMeaning: "Rising upright, establishing, or tensioning lines" },

  // Cognition, Memory & Computation
  "ח-ש": { cluster: "Cognition & Memory", coreMeaning: "Computing, reckoning, sensing, or designing plans" },
  "ז-כ": { cluster: "Cognition & Memory", coreMeaning: "Retaining in memory, recalling, or clarifying" },
  "י-ד": { cluster: "Cognition & Memory", coreMeaning: "Knowing directly, identifying data, or extending reach" },
  "ל-מ": { cluster: "Cognition & Memory", coreMeaning: "Learning, training patterns, or teaching structure" },
  "ש-כ": { cluster: "Cognition & Memory", coreMeaning: "Forgetting, subsiding, or dwelling quietly" },
  "ב-י": { cluster: "Cognition & Memory", coreMeaning: "Discerning between intervals, understanding architecture" },
  "ד-מ": { cluster: "Cognition & Memory", coreMeaning: "Simulating likeness, imagining models, or stilling" },
  "ב-ד": { cluster: "Cognition & Memory", coreMeaning: "Inspecting, isolating variables, or testing truth" },
  "ח-ק": { cluster: "Cognition & Memory", coreMeaning: "Investigating deeply, engraving laws, or probing" },
  "פ-ת": { cluster: "Cognition & Memory", coreMeaning: "Opening portals, solving ciphers, or unfolding" },

  // Inscription, Creation & Action
  "כ-ת": { cluster: "Inscription & Creation", coreMeaning: "Writing, encoding text, or engraving characters" },
  "ר-ש": { cluster: "Inscription & Creation", coreMeaning: "Sketching, registering logs, or authorizing" },
  "מ-ח": { cluster: "Inscription & Creation", coreMeaning: "Erasing, wiping clean, or striking surfaces" },
  "ע-ש": { cluster: "Inscription & Creation", coreMeaning: "Executing, fabricating, or making concrete" },
  "ב-נ": { cluster: "Inscription & Creation", coreMeaning: "Building structures, compiling, or structuring" },
  "ב-צ": { cluster: "Inscription & Creation", coreMeaning: "Carrying out operations, slicing, or completing" },
  "נ-ת": { cluster: "Inscription & Creation", coreMeaning: "Giving, transmitting output, or placing" },
  "ל-ק": { cluster: "Inscription & Creation", coreMeaning: "Taking, acquiring input, or gathering" },
  "ש-ל": { cluster: "Inscription & Creation", coreMeaning: "Dispatching, completing wholes, or drawing out" },
  "ק-ב": { cluster: "Inscription & Creation", coreMeaning: "Receiving packets, welcoming, or fixing bounds" },

  // Enclosure, Order & Connection
  "ס-ג": { cluster: "Order & Enclosure", coreMeaning: "Closing gates, locking perimeters, or classifying" },
  "ש-מ": { cluster: "Order & Enclosure", coreMeaning: "Guarding state, listening closely, or rejoicing" },
  "ס-ד": { cluster: "Order & Enclosure", coreMeaning: "Arranging in sequence, ordering arrays" },
  "ק-ש": { cluster: "Order & Enclosure", coreMeaning: "Binding nodes, linking networks, or hardening" },
  "א-ח": { cluster: "Order & Enclosure", coreMeaning: "Grasping, uniting threads, or holding together" },
  "ת-פ": { cluster: "Order & Enclosure", coreMeaning: "Capturing, seizing hold, or stitching forms" },
  "ג-ד": { cluster: "Order & Enclosure", coreMeaning: "Fencing definitions, growing great, or bounding" },
  "ב-ט": { cluster: "Order & Enclosure", coreMeaning: "Canceling processes, securing trust, or pronouncing" },

  // Sensing, Force & State
  "ר-א": { cluster: "Sensing & State", coreMeaning: "Seeing visually, perceiving, or displaying" },
  "ר-ג": { cluster: "Sensing & State", coreMeaning: "Feeling emotion, vibrating, or calming down" },
  "פ-ח": { cluster: "Sensing & State", coreMeaning: "Fearing alertly, blowing air, or trapping" },
  "ח-ר": { cluster: "Sensing & State", coreMeaning: "Trembling, burning intensely, or engraving" },
  "כ-ע": { cluster: "Sensing & State", coreMeaning: "Fuming with anger or agitation" },
  "ל-ח": { cluster: "Sensing & State", coreMeaning: "Pressuring, compressing, or whispering" },
  "ד-ח": { cluster: "Sensing & State", coreMeaning: "Pushing, propelling, or deferring" },
  "מ-ש": { cluster: "Sensing & State", coreMeaning: "Pulling, drawing attraction, or touching" },
  "ע-ז": { cluster: "Sensing & State", coreMeaning: "Reinforcing strength, assisting, or leaving" },
  "ח-ב": { cluster: "Sensing & State", coreMeaning: "Connecting peers, loving, or owing duty" },
};

export function parseRootRadicals(root, isLoanword = false) {
  const stripped = stripNiqqud(String(root ?? ""));
  const raw = String(stripped ?? root ?? "").replace(/[\u0591-\u05C7]/g, "").trim();
  if (!raw || raw === "-" || isLoanword || !raw.includes("-")) {
    return [];
  }
  return raw
    .split("-")
    .map((part) => {
      let out = "";
      for (const ch of part) {
        const mapped = SOFIT_MAP[ch] || ch;
        if (mapped >= "א" && mapped <= "ת") out += mapped;
      }
      return out;
    })
    .filter(Boolean);
}

/**
 * CIRCUIT 3.1: assignGate(root, isLoanword = false)
 * [Visual Pipeline]:
 *   (root, isLoanword) ──▶ parseRootRadicals ──▶ length < 2? LOANWORD_GATE_ID : `Gate ${r[0]}-${r[1]}`
 * [JS Mishkal]: Guard Clause + Bi-Radical Slicer
 *
 * Spec:
 * - Call `const radicals = parseRootRadicals(root, isLoanword);`
 * - If `radicals.length < 2`, emitTrace and return `LOANWORD_GATE_ID` (keeps dashless loanwords out of root gates!).
 * - Otherwise return `` `Gate ${radicals[0]}-${radicals[1]}` `` (handles both 3-letter and 4-letter dashed roots!).
 */
export function assignGate(root, isLoanword = false) {
  // TODO [SOCKET 3.1]: Wire assignGate
  return LOANWORD_GATE_ID;
}

/**
 * CIRCUIT 3.2: getGateInfo(gateId)
 * [Visual Pipeline]:
 *   gateId ──▶ !gateId or LOANWORD_GATE_ID? ──▶ Loanwords & Stems info
 *          └─▶ strip "Gate " -> pair ──▶ BIRADICAL_GATES[pair] ?? Extended Root Matrix fallback
 * [JS Mishkal]: Lookup Dispatch with Structured Fallback Object
 *
 * Return shape: `{ gateId, pair, cluster, coreMeaning }`
 */
export function getGateInfo(gateId) {
  // TODO [SOCKET 3.2]: Wire getGateInfo using BIRADICAL_GATES[pair]
  return {
    gateId: LOANWORD_GATE_ID,
    pair: null,
    cluster: "Loanwords & Stems",
    coreMeaning: "",
  };
}

/**
 * CIRCUIT 3.3: assignCategory(gateId)
 * [Visual Pipeline]:  gateId ──▶ getGateInfo(gateId).cluster
 * [JS Mishkal]:       Function Composition Pipe
 */
export function assignCategory(gateId) {
  // TODO [SOCKET 3.3]: Delegate to getGateInfo(gateId).cluster and emitTrace
  return "Loanwords & Stems";
}
