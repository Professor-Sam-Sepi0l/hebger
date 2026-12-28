/*
SPDX-License-Identifier: PolyForm-Shield-1.0.0
License-URL: https://polyformproject.org/licenses/shield/1.0.0
Required Notice: Copyright (c) 2026 Professor-Sam-Sepi0l (https://github.com/Professor-Sam-Sepi0l/hebger)

================================================================================
🔴 SOCKET #3: src/gates.js — Phono-Semantic Bi-Radical Gates & Mouth Zones
================================================================================
1. `BIRADICAL_GATES`: 16 proven Semitic action-etymon pairs (4 tight micro-clusters).
2. `LETTER_TO_MOUTH_ZONE`: Classical Sefer Yetzirah 5-zone phonetic partition
   covering all 22 Hebrew letters (4 + 4 + 4 + 5 + 5 = 22 -> all 484 pairs!).
3. `parseRootRadicals`: Pre-wired dashed-root splitter & Sofit normalizer.

Scroll down to wire CIRCUITS 3.1 – 3.3!
*/

import { stripNiqqud } from "./utils.js";
import { emitTrace } from "./xrayBus.js";

const SOFIT_MAP = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };

export const LOANWORD_GATE_ID = "Loanwords & Stems";

// Layer 1: Only tight, proven Semitic bi-radical action etymons (4 gates per cluster)
export const BIRADICAL_GATES = {
  // Cutting & Splitting (4 gates)
  "פ-ר": { cluster: "Cutting & Splitting", coreMeaning: "Bursting open, separating, dividing, or branching apart" },
  "ג-ז": { cluster: "Cutting & Splitting", coreMeaning: "Shearing, trimming, slicing, or carving boundaries" },
  "ח-ת": { cluster: "Cutting & Splitting", coreMeaning: "Incising, severing cleanly, or sealing a cut" },
  "ק-צ": { cluster: "Cutting & Splitting", coreMeaning: "Chopping off, bounding edges, or marking an endpoint" },

  // Binding & Joining (4 gates)
  "ק-ש": { cluster: "Binding & Joining", coreMeaning: "Tying knots, linking nodes, or binding firm connections" },
  "ח-ב": { cluster: "Binding & Joining", coreMeaning: "Joining companions, coupling parts, or fastening together" },
  "א-ח": { cluster: "Binding & Joining", coreMeaning: "Grasping hold, uniting threads, or fusing into one" },
  "צ-מ": { cluster: "Binding & Joining", coreMeaning: "Coupling tightly, pairing yokes, or sprouting together" },

  // Voice & Utterance (4 gates)
  "ד-ב": { cluster: "Voice & Utterance", coreMeaning: "Articulating ordered speech or joining words in sequence" },
  "א-מ": { cluster: "Voice & Utterance", coreMeaning: "Voicing speech, affirming truth, or declaring intent" },
  "ק-ר": { cluster: "Voice & Utterance", coreMeaning: "Calling aloud, reading text, or summoning across space" },
  "ש-א": { cluster: "Voice & Utterance", coreMeaning: "Asking, querying, drawing breath, or requesting" },

  // Vector & Crossing (4 gates)
  "ב-ו": { cluster: "Vector & Crossing", coreMeaning: "Entering inward or arriving across a threshold" },
  "י-צ": { cluster: "Vector & Crossing", coreMeaning: "Exiting outward, emerging, or projecting form" },
  "ע-ל": { cluster: "Vector & Crossing", coreMeaning: "Ascending upward, rising, or elevating state" },
  "י-ר": { cluster: "Vector & Crossing", coreMeaning: "Descending downward, flowing, or casting forth" },
};

// Layer 2: Classical Sefer Yetzirah 5 Articulatory Mouth Zones (4+4+4+5+5 = all 22 letters!)
export const MOUTH_ZONE_GROUPS = [
  { letters: "אהחע", cluster: "Guttural Gates (א·ה·ח·ע)", zone: "Guttural (throat)" },
  { letters: "בומפ", cluster: "Labial Gates (ב·ו·מ·פ)", zone: "Labial (lips)" },
  { letters: "גיכק", cluster: "Palatal Gates (ג·י·כ·ק)", zone: "Palatal (palate)" },
  { letters: "דטלנת", cluster: "Lingual Gates (ד·ט·ל·נ·ת)", zone: "Lingual (tongue)" },
  { letters: "זסרשצ", cluster: "Sibilant & Dental Gates (ז·ס·ר·ש·צ)", zone: "Sibilant/Dental (teeth)" },
];

export const LETTER_TO_MOUTH_ZONE = {};
for (const grp of MOUTH_ZONE_GROUPS) {
  for (const ch of grp.letters) {
    LETTER_TO_MOUTH_ZONE[ch] = { cluster: grp.cluster, zone: grp.zone };
  }
}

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
 * [Contract]:
 *   ("פ-ר-ד", false)   ──▶ "Gate פ-ר"
 *   ("ד-מ-י-ן", false) ──▶ "Gate ד-מ"
 *   ("טורניר", true)   ──▶ LOANWORD_GATE_ID ("Loanwords & Stems")
 */
export function assignGate(root, isLoanword = false) {
  // TODO [SOCKET 3.1]: Wire assignGate using parseRootRadicals(root, isLoanword)
  const radicals = parseRootRadicals(root, isLoanword);
 
  const gateId = radicals.length >= 2 ? `Gate ${radicals[0]}-${radicals[1]}` : LOANWORD_GATE_ID;
  emitTrace("gates", "dataAdapter", "assignGate", {
  root, gateId });
  return gateId;

}

/**
 * CIRCUIT 3.2: getGateInfo(gateId)
 * [Contract]: Returns `{ gateId, pair, cluster, coreMeaning }`
 *   1. Loanword / empty (`!gateId || gateId === LOANWORD_GATE_ID`) -> Loanwords & Stems object (`pair: null`)
 *   2. Extract `pair` by stripping leading `"Gate "` from `String(gateId)`
 *   3. Check `BIRADICAL_GATES[pair]` first (Action Etymon hit!)
 *   4. Otherwise look up `LETTER_TO_MOUTH_ZONE[pair[0]]` (covers all 22x22 Hebrew pairs phonetically!)
 */
export function getGateInfo(gateId) {
  // TODO [SOCKET 3.2]: Wire 2-layer Phono-Semantic getGateInfo
  if (!gateId || gateId === LOANWORD_GATE_ID) return{LOANWORD_GATE_ID: gateId, pair:null, cluster: "Loanwords & Stems", coreMeaning: "Standalone stems & borrowed words "};
  const pair = String(gateId).replace(/^Gate\s+/i, "").trim();
  const hit = BIRADICAL_GATES[pair];

  if (hit) {
  return {
    gateId: gateId,
    pair: pair,
    cluster: hit.cluster,
    coreMeaning: hit.coreMeaning
  };
}
const zoneHit = LETTER_TO_MOUTH_ZONE[pair[0]];
if (zoneHit) return {
  gateId: gateId,
  pair: pair,
  cluster: zoneHit.cluster,
  coreMeaning: `Phonetic gate (${pair}) articulated in the
  ${zoneHit.zone} zone.`
  };

  return {
  gateId: gateId,
  pair: pair,
  cluster: "Extended Root Matrix",
  coreMeaning: `For non-conventional words`
};
}
/**
 * CIRCUIT 3.3: assignCategory(gateId)
 * [Contract]: Reuses getGateInfo(gateId), emits trace, and returns `.cluster`
 */
export function assignCategory(gateId) {
  // TODO [SOCKET 3.3]: Delegate to getGateInfo(gateId).cluster
  const info = getGateInfo(gateId);
  emitTrace("gates", "graph", "assignCategory", { gateId, cluster: info.cluster });
  return info.cluster; 
}
