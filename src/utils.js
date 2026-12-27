/*
SPDX-License-Identifier: PolyForm-Shield-1.0.0
License-URL: https://polyformproject.org/licenses/shield/1.0.0
Required Notice: Copyright (c) 2026 Professor-Sam-Sepi0l (https://github.com/Professor-Sam-Sepi0l/hebger)

================================================================================
🔴 SOCKET #1: src/utils.js — Pure Hebrew, Gloss & Array Circuits (Layer 0)
================================================================================
Run your live test pulse in a terminal next to your editor:
    npm run test:watch

Every time you wire one circuit below and press Save, watch its red test node
turn GREEN automatically!
*/

import { emitTrace } from "./xrayBus.js";

const SOFIT_MAP = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };

/**
 * CIRCUIT 1: stripNiqqud(text)
 * [Visual Pipeline]:  rawInput ──▶ String(x ?? "") ──▶ .replace(niqqudRegex, "") ──▶ plainText
 * [JS Mishkal]:       Regex Normalizer Pipe
 *
 * Spec:
 * - Convert null/undefined safely to "" using `String(text ?? "")`.
 * - Remove all Hebrew Niqqud/cantillation marks in Unicode range `\u0591` through `\u05C7` (global `/g`).
 * - Example: stripNiqqud("דִּבֵּר") === "דבר"
 */
export function stripNiqqud(text) {
  // TODO [SOCKET 1.1]: Replace the line below with your Regex Normalizer Pipe
  return String(text ?? "").replace(/[\u0591-\u05C7]/g, "");

}


/**
 * CIRCUIT 2: normalizeRoot(text)
 * [Visual Pipeline]:  "ה-ל-ך" ──▶ stripNiqqud ──▶ map Sofit (ך->כ) ──▶ keep only א..ת ──▶ "הלכ"
 * [JS Mishkal]:       Character Stream Filter + Lookup Map (`SOFIT_MAP`)
 *
 * Spec:
 * - Pass `text` through `stripNiqqud(text)`.
 * - Loop over each character `ch` (`for (const ch of plain)`):
 *     1. Convert final letters using `const mapped = SOFIT_MAP[ch] || ch;`
 *     2. Keep ONLY Hebrew letters (`mapped >= "א" && mapped <= "ת"`), ignoring `-`, `־`, spaces.
 * - Return the joined string (e.g. "ה-ל-ך" -> "הלכ", "הלך" -> "הלכ").
 */
export function normalizeRoot(text) {
  // TODO [SOCKET 1.2]: Wire normalizeRoot
  const plain = stripNiqqud(text);
  let result = "";

  for (const ch of plain) {
    const mapped = SOFIT_MAP[ch] || ch;
    if (mapped >= "א" && mapped <= "ת") {
      result += mapped;
    }
  }
  return result;
}


/**
 * CIRCUIT 3: checkRootMatch(userInput, targetRoot)
 * [Visual Pipeline]:  (userInput, targetRoot) ──▶ normalizeRoot both ──▶ non-empty && equal ──▶ bool
 * [JS Mishkal]:       Guard + Equality Check
 *
 * Spec:
 * - Normalize both `userInput` and `targetRoot` with `normalizeRoot(...)`.
 * - Return `true` ONLY if the normalized user input is non-empty (`length > 0`) AND equals normalized targetRoot.
 * - Call `emitTrace("utils", "state", "checkRootMatch", { userInput, targetRoot, ok });` before returning `ok`!
 */
export function checkRootMatch(userInput, targetRoot) {
  // TODO [SOCKET 1.3]: Wire checkRootMatch
  const a = normalizeRoot(userInput);
  const b = normalizeRoot(targetRoot);

  const valid = a.length > 0 && a === b;
  emitTrace("utils", "state", "checkRootMatch", { userInput, targetRoot, valid });
  return valid;
}

/**
 * 
  Your goal: Return true if userInput matches either the phonetic translit or any of the Hebrew
  spellings (hebrewPlain, hebrewNiqqud, or anything inside acceptedPlain) after stripping vowel marks,
  quotes, extra spaces, and case—and false otherwise.

 * CIRCUIT 4: checkHebrewMatch(userInput, entry)
 * [Visual Pipeline]:
 *   userInput ──▶ trim + toLowerCase ──▶ matches entry.translit? ──▶ true
 *                                    └─▶ stripNiqqud ──▶ in Set(hebrewPlain, hebrewNiqqud, ...acceptedPlain)? ──▶ bool
 * [JS Mishkal]:       Guard Clause + Set Membership Sieve (`new Set([...])`)
 *
 * Spec:
 * - Guard: if `!entry`, return `false`.  & lowercase `String(userInput ?? "")`; if empty, return `false`.
 * - Strip quotes `['"׳״]` and Niqqud from uTrimser input -> `cleanInput`.
 * - If `entry.translit` (lowercased, quotes stripped) is non-empty and equals `cleanInput`, return `true`.
 * - Build a `new Set(...)` of `stripNiqqud(...)` for `entry.hebrewPlain`, `entry.hebrewNiqqud`,
 *   and every string inside `entry.acceptedPlain ?? []` (delete `""` so empty strings never match!).
 * - Check `candidates.has(cleanInput)`, emitTrace("utils", "state", "checkHebrewMatch", { userInput, ok }), and return `ok`.
 */
export function checkHebrewMatch(userInput, entry) {
  // TODO [SOCKET 1.4]: Wire checkHebrewMatch (handles both Ktiv Maleh "דיבר" & Ktiv Chaser "דבר"!)
  if (!entry) return false;
  const clean = (s) => stripNiqqud(s).trim().toLowerCase().replace(/['"׳״]/g, "");
  const uI = clean(userInput);
  if (!uI) return false;
  const candidates = new Set();
  candidates.add(clean(entry.hebrewPlain));
  candidates.add(clean(entry.hebrewNiqqud));
  candidates.add(clean(entry.translit));
  for (const item of entry.acceptedPlain ?? []){
    candidates.add(clean(item));
  }
  candidates.delete("");
  const ok = candidates.has(uI);
  emitTrace("utils", "state", "checkHebrewMatch", { userInput, ok });
  return ok;
 
}

/**
 * CIRCUIT 5: checkTranslationMatch(userInput, targetGloss)
 * [Visual Pipeline]:
 *   "to grind (coll.); crush" ──▶ split /[,;/]/ ──▶ strip (notes) & [notes] ──▶ add full + bare (no "to/a/an/the ") ──▶ Set.has(user)
 * [JS Mishkal]:       Helper Pipe + Set Expansion Sieve
 *
 * Spec:
 * - Write a small helper to clean an English phrase:
 *     lowercase -> remove `\([^)]*\)` and `\[[^\]]*\]` -> remove `[.!?'"`]` -> collapse `\s+` to `" "` -> `.trim()`.
 * - Write a small helper to strip leading `"to "`, `"a "`, `"an "`, `"the "` (`/^(?:to|an|a|the)\s+/i`).
 * - Split `String(targetGloss ?? "")` on `/[,;/]/`, clean each piece, and add BOTH the cleaned phrase AND its
 *   article/to-stripped bare phrase to a `Set` (ignoring empty strings).
 * - Clean `userInput` the same way; return `true` if `userInput` is non-empty and matches the `Set`!
 */
export function checkTranslationMatch(userInput, targetGloss) {
  const clean = (s) => stripNiqqud(s).toLowerCase().replace(/\([^)]*\)/g,"").replace(/\[[^\]]*\]/g, " ").replace(/[.!?'"`]/g, "").replace(/\s+/g, " ").trim();
  const stripPrfxs = (s) => s.replace(/^(?:to|an|a|the)\s+/i, "").trim();
  const uI = clean(userInput);
  if (!uI) return false;
  const bareuI = stripPrfxs(uI);
  const parts = String(targetGloss ?? "").split(/[,;/]/);
  const candidates = new Set();
 
  for (const part of parts) {
    const c = clean(part);
    candidates.add(c);
    candidates.add(stripPrfxs(c));
  }
  candidates.delete("");
  const ok = candidates.has(uI) || bareuI.length > 0 && candidates.has(bareuI);
  emitTrace("utils", "state", "checkTranslationMatch", { userInput, ok});
  return ok;
  

    

}

/**
 * CIRCUIT 6: shuffle(array)
 * [Visual Pipeline]:  array ──▶ shallow copy [...array] ──▶ Fisher-Yates backward swap loop ──▶ shuffledCopy
 * [JS Mishkal]:       Pure Non-Mutating Array Clone + Destructuring Swap `[a, b] = [b, a]`
 *
 * Spec:
 * - Clone first so you NEVER mutate the caller's array: `const copy = [...(array ?? [])];`
 * - Loop `i` from `copy.length - 1` down to `1`:
 *     pick random `j = Math.floor(Math.random() * (i + 1))` and swap `[copy[i], copy[j]] = [copy[j], copy[i]]`.
 * - Return `copy`.
 */
export function shuffle(array) {
  // TODO [SOCKET 1.6]: Wire pure Fisher-Yates shuffle
  const r_arr = [...(array ?? [])];

  for (let i = r_arr.length - 1; i > 0; i-- ){
    const j = Math.floor(Math.random() * (i + 1));
    [r_arr[i], r_arr[j]] = [r_arr[j], r_arr[i]]; 
  }
  return r_arr;
}

/**
 * PRE-WIRED SAFE DOM FACTORY (AppSec XSS-Safe Helper — zero innerHTML!)
 */
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "className") node.className = v;
    else if (k === "textContent") node.textContent = v;
    else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
    else if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else {
      node.setAttribute(k, String(v));
    }
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === "string" || typeof child === "number") {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}
