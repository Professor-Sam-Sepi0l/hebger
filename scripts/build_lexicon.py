#!/usr/bin/env python3
"""
Offline Hebrew Lexicon Compiler for Hebger v1.0.
Builds data/lexicon.json covering all 22 Hebrew letters (א–ת), 7 Binyanim x 4+ Tenses,
and 14 Noun/Adjective Mishkalim from English Wiktionary / Kaikki.org (CC-BY-SA 4.0)
cross-referenced with local Mishkal pattern tags.
"""

import argparse
import json
import os
import re
from collections import Counter, defaultdict

ALEF_TAV = list("אבגדהוזחטיכלמנסעפצקרשת")
SOFIT_TO_MEDIAL = str.maketrans("ךםןףץ", "כמנפצ")
MEDIAL_TO_SOFIT = {"כ": "ך", "מ": "ם", "נ": "ן", "פ": "ף", "צ": "ץ"}

NIQQUD_RE = re.compile(r"[\u0591-\u05C7]")
CLEAN_ARTIFACTS_RE = re.compile(r"[!\u200e\u200f\u05be]+$")
HEB_LETTERS_ONLY_RE = re.compile(r"^[א-ת]+$")

# Priority Modern Hebrew roots (including user's personal Obsidian Knowledge Graph roots across א–ת)
PRIORITY_ROOTS = {
    "ח-ש-ב", "ז-כ-ר", "י-ד-ע", "ל-מ-ד", "ש-כ-ח", "ד-מ-י-ן", "ב-י-ן", "ש-א-ל", "ק-ר-א", "ש-מ-ע",
    "ס-ד-ר", "ר-ג-ש", "ח-ר-ד", "י-ש-ן", "ח-ז-ה", "ר-צ-ה", "פ-ח-ד", "ח-פ-ש", "י-ש-ב", "ש-מ-ח",
    "ע-צ-ב", "א-כ-ז-ב", "ע-י-ף", "ע-ו-ר", "כ-ע-ס", "ל-ח-ץ", "ר-ג-ע", "א-ד-ש", "ט-ו-ב", "ר-ע-ע",
    "ק-ש-ה", "ק-ל-ל", "ע-נ-י-ן", "ע-צ-ב-ן", "ב-ל-ג-ן", "צ-ר-ך", "י-כ-ל", "ח-י-ב", "א-מ-ר", "כ-ו-ן",
    "א-נ-ש", "ח-ב-ר", "פ-ר-ע", "ע-ז-ר", "פ-ת-ח", "ס-ג-ר", "כ-ת-ב", "ע-ש-ה", "ב-צ-ע", "ה-ל-ך",
    "ק-ל-ט", "ב-ד-ק", "ש-מ-ר", "ש-ב-ר", "ג-מ-ר", "ס-פ-ר", "ש-ק-ר", "ד-ל-ק", "ש-ל-ם", "ר-ש-ם",
    "מ-ח-ק", "ב-ט-ל", "ת-פ-ס", "מ-ש-ך", "ד-ח-ף", "ק-ש-ר", "ח-ת-ך", "ש-ת-ף", "ג-ד-ר", "פ-ג-ש",
    "ע-מ-ס", "ס-ל-ק", "ד-ב-ר", "ע-ב-ד", "ר-א-ה", "ב-ו-א", "נ-ת-ן", "ל-ק-ח", "א-כ-ל", "ש-ת-ה",
    "נ-ס-ע", "ר-ו-ץ", "ט-ו-ס", "ש-ל-ח", "ק-ב-ל", "מ-צ-א", "ב-נ-ה", "ק-נ-ה", "מ-כ-ר", "ל-ב-ש",
    "נ-פ-ל", "ק-ו-ם", "ע-ל-ה", "י-ר-ד", "כ-נ-ס", "י-צ-א", "ח-ז-ר", "ע-ב-ר", "ע-מ-ד", "ה-פ-ך",
    "ח-ל-ק", "פ-ר-ד", "ג-ז-ר", "ק-צ-ץ", "ט-ח-ן", "ס-פ-ק", "ב-ד-ד", "ס-ב-ר", "פ-ת-ר", "ח-ק-ר",
}

BINYAN_MAP = {
    "pa": "pa'al",
    "pa'al": "pa'al",
    "nif": "nif'al",
    "ni": "nif'al",
    "nif'al": "nif'al",
    "pi": "pi'el",
    "pi'el": "pi'el",
    "pu": "pu'al",
    "pu'al": "pu'al",
    "hif": "hif'il",
    "hif'il": "hif'il",
    "huf": "huf'al",
    "huf'al": "huf'al",
    "hit": "hitpa'el",
    "hitpa'el": "hitpa'el",
}

# Maps Wiktionary Hebrew pattern templates (ק-ט-ל notation) -> canonical Mishkal hint
WIKT_PATTERN_MAP = {
    "קטילה": "ktila",
    "קְטִילָה": "ktila",
    "קיטול": "kittul",
    "קִטּוּל": "kittul",
    "הקטלה": "haktala",
    "הַקְטָלָה": "haktala",
    "התקטלות": "hitkattlut",
    "הִתְקַטְּלוּת": "hitkattlut",
    "קוטל": "kotel",
    "קֹטֵל": "kotel",
    "קוֹטֵל": "kotel",
    "קטול": "katul",
    "קָטוּל": "katul",
    "מקוטל": "mekuttal",
    "מְקֻטָּל": "mekuttal",
    "מְקוּטָל": "mekuttal",
    "קטיל": "katil",
    "קָטִיל": "katil",
    "קְטִיל": "katil",
    "מקטל": "miktal",
    "מִקְטָל": "miktal",
    "מַקְטֵל": "maktel",
    "מַקְטָל": "miktal",
    "מִקְטָלָה": "miktala",
    "מַקְטֵלָה": "maktela",
    "מִקְטֶלֶת": "miktelet",
    "מַקְטֶלֶת": "miktelet",
    "קַטָּל": "kattal",
    "קַטְלָן": "katlan",
    "קטלן": "katlan",
    "קֶטֶל": "ketel",
    "קֵטֶל": "ketel",
    "קֹטֶל": "ketel",
    "קְטָל": "ketel",
    "קָטָל": "ketel",
    "קִטְלָה": "ketel",
    "קַטְלָה": "ketel",
    "קֻטְלָה": "ketel",
    "קַטֶּלֶת": "kattelet",
    "קְטִילוּת": "ktilut",
    "קִטָּלוֹן": "kitalon",
    "קִטְלוֹן": "kitalon",
    "קֶטְלוֹן": "kitalon",
}

SKIP_GLOSS_PREFIXES = (
    "defective spelling of",
    "excessive spelling of",
    "plene spelling of",
    "alternative spelling of",
    "alternative form of",
    "misspelling of",
    "archaic form of",
    "obsolete form of",
    "eye dialect of",
    "abbreviation of",
    "acronym of",
    "initialism of",
)


def strip_niqqud(text: str) -> str:
    return NIQQUD_RE.sub("", text or "")


def clean_hebrew_token(text: str) -> str:
    if not text:
        return ""
    t = text.strip()
    t = CLEAN_ARTIFACTS_RE.sub("", t).strip()
    t = t.replace("\u200e", "").replace("\u200f", "")
    # Remove trailing maqaf used on construct forms
    if t.endswith("־") or t.endswith("-"):
        return ""
    return t


def format_root(raw_radicals: str) -> str:
    """Normalizes a root string like 'ש־מ־ר' or 'הלכ' into 'ש-מ-ר' / 'ה-ל-ך'."""
    letters = [ch.translate(SOFIT_TO_MEDIAL) for ch in strip_niqqud(raw_radicals) if "א" <= ch <= "ת"]
    if len(letters) < 2 or len(letters) > 4:
        return ""
    letters[-1] = MEDIAL_TO_SOFIT.get(letters[-1], letters[-1])
    return "-".join(letters)


def first_hebrew_letter(text: str) -> str:
    plain = strip_niqqud(text).translate(SOFIT_TO_MEDIAL)
    for ch in plain:
        if "א" <= ch <= "ת":
            return ch
    return ""


def transliterate_pointed_hebrew(pointed: str) -> str:
    """
    Deterministic Modern Israeli Hebrew transliterator from pointed (Niqqud) Hebrew.
    Used when Wiktionary forms don't supply an explicit romanization string.
    """
    if not pointed:
        return ""
    DAGESH = "\u05BC"
    SHIN_DOT = "\u05C1"
    SIN_DOT = "\u05C2"
    VOWELS = {
        "\u05B0": "",    # shva (simplified modern phonetic; initial handled below)
        "\u05B1": "e",   # hataf segol
        "\u05B2": "a",   # hataf patach
        "\u05B3": "o",   # hataf kamatz
        "\u05B4": "i",   # hiriq
        "\u05B5": "e",   # tsere
        "\u05B6": "e",   # segol
        "\u05B7": "a",   # patach
        "\u05B8": "a",   # kamatz
        "\u05B9": "o",   # holam
        "\u05BA": "o",   # holam haser
        "\u05BB": "u",   # qubuts
        "\u05C7": "o",   # kamatz katan
    }
    BASE_CONS = {
        "א": "", "ב": "v", "ג": "g", "ד": "d", "ה": "h", "ו": "v", "ז": "z",
        "ח": "kh", "ט": "t", "י": "y", "כ": "kh", "ך": "kh", "ל": "l",
        "מ": "m", "ם": "m", "נ": "n", "ן": "n", "ס": "s", "ע": "",
        "פ": "f", "ף": "f", "צ": "ts", "ץ": "ts", "ק": "k", "ר": "r",
        "ש": "sh", "ת": "t",
    }
    DAGESH_CONS = {"ב": "b", "כ": "k", "ך": "k", "פ": "p"}

    # Tokenize into clusters: (base_letter, set_of_marks)
    clusters = []
    for ch in pointed:
        if "א" <= ch <= "ת":
            clusters.append([ch, []])
        elif NIQQUD_RE.match(ch) and clusters:
            clusters[-1][1].append(ch)

    out = []
    n = len(clusters)
    for idx, (letter, marks) in enumerate(clusters):
        mset = set(marks)
        has_dagesh = DAGESH in mset
        vowels = [m for m in marks if m in VOWELS]

        # Special vav mater lectionis: וֹ -> o, וּ -> u (when not consonantal)
        if letter == "ו":
            if "\u05B9" in mset or "\u05BA" in mset:
                out.append("o")
                continue
            if has_dagesh and not vowels:
                out.append("u")
                continue

        # Special yod mater lectionis after i/e vowel without own vowel
        if letter == "י" and not vowels and not has_dagesh and idx > 0:
            prev_vowels = [m for m in clusters[idx - 1][1] if m in VOWELS]
            if any(pv in ("\u05B4", "\u05B5", "\u05B6") for pv in prev_vowels):
                continue

        # Final silent ה without mappiq
        if letter == "ה" and idx == n - 1 and not has_dagesh and not vowels:
            continue

        # Consonant sound
        if letter == "ש":
            cons = "s" if SIN_DOT in mset else "sh"
        elif has_dagesh and letter in DAGESH_CONS:
            cons = DAGESH_CONS[letter]
        else:
            cons = BASE_CONS.get(letter, "")

        # Furtive patach on final ח / ע / הּ (פָּתוּחַ -> patuakh)
        if idx == n - 1 and letter in ("ח", "ע") and "\u05B7" in mset:
            out.append("a" + cons)
            continue

        out.append(cons)
        for v in vowels:
            if v == "\u05B0":
                # Vocal shva at word start on common prefixes (מְ, לְ, בְ, כְ, תְ, יְ, נְ)
                if idx == 0 and letter in ("מ", "ל", "ב", "כ", "ת", "י", "נ", "ד", "ש", "פ", "ס", "ק", "ג", "ז", "ר"):
                    out.append("e")
            else:
                out.append(VOWELS[v])

    res = "".join(out)
    res = re.sub(r"([aeiou])\1+", r"\1", res)
    return res or strip_niqqud(pointed)


ACADEMIC_ROMAN_TRANSLATE = (
    ("š", "sh"), ("ṣ", "ts"), ("ʦ", "ts"),
    ("ḥ", "kh"), ("ḵ", "kh"), ("ḫ", "kh"), ("χ", "kh"),
    ("ṭ", "t"), ("ṯ", "t"), ("ḏ", "d"), ("ḡ", "g"), ("ḇ", "v"), ("w", "v"),
    ("ā", "a"), ("ă", "a"), ("â", "a"), ("á", "a"), ("à", "a"), ("ä", "a"), ("ɑ", "a"),
    ("ē", "e"), ("ĕ", "e"), ("ə", "e"), ("ě", "e"), ("ê", "e"), ("é", "e"), ("è", "e"), ("ɛ", "e"),
    ("ī", "i"), ("ĭ", "i"), ("î", "i"), ("í", "i"), ("ì", "i"), ("ɪ", "i"),
    ("ɔ", "o"), ("ō", "o"), ("ŏ", "o"), ("ô", "o"), ("ó", "o"), ("ò", "o"),
    ("ū", "u"), ("ŭ", "u"), ("û", "u"), ("ú", "u"), ("ù", "u"), ("ʊ", "u"),
    ("ʕ", ""), ("ʾ", ""), ("ʿ", ""), ("ʼ", ""), ("ˈ", ""), ("ˌ", ""), ("'", ""), ("’", ""), ("`", ""),
)


def format_modern_translit(pointed: str, head_roman: str = "") -> str:
    """Produces clean, everyday Modern Israeli ASCII transliteration (never IPA like ʕiwwɔrōn)."""
    has_niqqud = any("\u05B0" <= c <= "\u05C7" for c in (pointed or ""))
    has_academic = any(ord(c) > 127 or c == "w" for c in (head_roman or "").lower())

    if has_niqqud and (not head_roman or has_academic):
        raw = transliterate_pointed_hebrew(pointed)
    elif head_roman:
        raw = head_roman.lower()
    else:
        raw = transliterate_pointed_hebrew(pointed)

    s = raw.lower()
    for src, dst in ACADEMIC_ROMAN_TRANSLATE:
        s = s.replace(src, dst)
    # Collapse academic Biblical gemination (e.g. ivvaron -> ivaron, dibber -> diber)
    s = re.sub(r"([bcdfghklmnprstvz])\1+", r"\1", s)
    s = re.sub(r"[^a-z-]", "", s).strip("-")
    if not s and pointed:
        s = re.sub(r"[^a-z-]", "", transliterate_pointed_hebrew(pointed).lower()).strip("-")
    return s or "hebrew"


STOP_STEM_WORDS = {"with", "from", "into", "onto", "that", "this", "make", "made", "have", "been", "some", "someone", "something"}


def extract_gloss_stems(text: str) -> set:
    words = re.findall(r"[a-z]{4,}", (text or "").lower())
    return {w[:5] for w in words if w not in STOP_STEM_WORDS}


def pick_best_root_sense(entry_gloss: str, sense_candidates: list, fallback_def: str) -> str:
    if not sense_candidates:
        return fallback_def
    e_stems = extract_gloss_stems(entry_gloss)
    if e_stems:
        for cand in sense_candidates:
            c_stems = extract_gloss_stems(cand)
            if e_stems & c_stems:
                return cand
    return sense_candidates[0] or fallback_def


def derive_plene_variants(pointed: str, plain_known: set) -> list:
    """Builds acceptedPlain list containing both Ktiv Maleh (plene) and Ktiv Chaser (defective)."""
    variants = set()
    for p in plain_known:
        cp = strip_niqqud(clean_hebrew_token(p))
        if cp and HEB_LETTERS_ONLY_RE.match(cp):
            variants.add(cp)

    base_plain = strip_niqqud(clean_hebrew_token(pointed))
    if base_plain and HEB_LETTERS_ONLY_RE.match(base_plain):
        variants.add(base_plain)

    # Heuristic Ktiv Maleh synthesis from pointed text:
    # Insert ו after qubuts (\u05BB) or holam (\u05B9/\u05BA), and י after hiriq (\u05B4) before dagesh/medial
    if pointed and any("\u05B0" <= c <= "\u05C7" for c in pointed):
        clusters = []
        for ch in pointed:
            if "א" <= ch <= "ת":
                clusters.append([ch, set()])
            elif NIQQUD_RE.match(ch) and clusters:
                clusters[-1][1].add(ch)
        maleh_chars = []
        for i, (ch, mset) in enumerate(clusters):
            maleh_chars.append(ch)
            next_ch = clusters[i + 1][0] if i + 1 < len(clusters) else ""
            next_marks = clusters[i + 1][1] if i + 1 < len(clusters) else set()
            if ("\u05BB" in mset or "\u05B9" in mset or "\u05BA" in mset) and ch != "ו" and next_ch != "ו":
                maleh_chars.append("ו")
            elif "\u05B4" in mset and ch != "י" and next_ch not in ("י", "") and ("\u05BC" in next_marks or i == 0):
                # Avoid doubling prefix מִ / לִ / הִ before non-dagesh cluster like מִכְתָּב or הִגְדִּיר
                if not (i == 0 and ch in ("מ", "ל", "ה", "נ", "ת", "י", "א") and "\u05BC" not in next_marks):
                    maleh_chars.append("י")
        cand = "".join(maleh_chars)
        if cand and HEB_LETTERS_ONLY_RE.match(cand):
            variants.add(cand)

    # Put longest (Ktiv Maleh) first, then shorter (Ktiv Chaser)
    return sorted(variants, key=lambda s: (-len(s), s))


def infer_verb_root(binyan: str, canonical_pointed: str, plain_word: str) -> str:
    """Fallback morphological root extractor for canonical 3ms Hebrew verbs when rootbox is omitted."""
    p = strip_niqqud(canonical_pointed or plain_word)
    if not HEB_LETTERS_ONLY_RE.match(p):
        return ""
    if binyan in ("pa'al", "pi'el", "pu'al"):
        if len(p) == 3:
            return format_root(p)
        # Plene pi'el / pu'al 3ms (דיבר -> דבר, סודר -> סדר)
        if len(p) == 4 and p[1] in ("י", "ו"):
            return format_root(p[0] + p[2] + p[3])
        if len(p) == 4 and binyan in ("pi'el", "pu'al"):
            return format_root(p)
    elif binyan == "nif'al":
        if p.startswith("נ") and len(p) == 4:
            return format_root(p[1:])
    elif binyan in ("hif'il", "huf'al"):
        if p.startswith("ה"):
            stem = p[1:]
            if len(stem) == 3:
                return format_root(stem)
            if len(stem) == 4 and stem[2] == "י":
                return format_root(stem[0] + stem[1] + stem[3])
            if len(stem) == 4 and stem[0] == "ו":
                return format_root("י" + stem[1] + stem[2] if stem[2] != "י" else stem[1:])
    elif binyan == "hitpa'el":
        if p.startswith("הת") and len(p) in (5, 6):
            stem = p[2:]
            if len(stem) == 3:
                return format_root(stem)
            if len(stem) == 4:
                return format_root(stem)
        # Metathesis: הסתלק -> סלק, השתמש -> שמש, הזדמן -> זמן, הצטלם -> צלם
        if len(p) == 5 and p[0] == "ה" and p[1] in ("ס", "ש", "ז", "צ") and p[2] in ("ת", "ד", "ט"):
            return format_root(p[1] + p[3] + p[4])
    return ""


def infer_noun_mishkal(pointed: str, plain: str, root: str, pos: str, wikt_hint: str, db_hint: str) -> str:
    """
    Hybrid Noun/Adjective Mishkal classifier:
    1) Wiktionary explicit pattern tag
    2) Salvaged database.js Pealim pattern tag
    3) Deterministic Niqqud + Root-Skeleton morphological classifier
    """
    if wikt_hint:
        return wikt_hint
    if db_hint:
        return db_hint

    radicals = [r.translate(SOFIT_TO_MEDIAL) for r in root.split("-") if r] if "-" in root else []
    p_norm = plain.translate(SOFIT_TO_MEDIAL)

    # Suffix-driven Mishkalim
    if plain.endswith("ות") and len(plain) >= 4:
        if plain.startswith("הת"):
            return "hitkattlut"
        return "ktilut"
    if plain.endswith("ון") and len(plain) >= 4 and (not radicals or radicals[-1] != "נ"):
        return "kitalon"
    if plain.endswith("ן") and len(plain) >= 4 and (not radicals or radicals[-1] != "נ"):
        if "\u05B7" in pointed or "\u05B8" in pointed:
            return "katlan"

    # Prefix + suffix Mishkalim
    if len(radicals) >= 3:
        if plain.startswith("ה") and plain.endswith("ה") and len(plain) >= 5:
            return "haktala"
        if plain.startswith("מ") and not radicals[0] == "מ":
            if pos == "adj" or "\u05BB" in pointed or (len(plain) >= 5 and plain[2] == "ו"):
                return "mekuttal"
            return "miktal"
        # kittul: C1 + i + C2 (+ ו) + C3
        if len(plain) == 5 and plain[1] == "י" and plain[3] == "ו":
            return "kittul"
        if "\u05B4" in pointed and "\u05BB" in pointed or ("וּ" in pointed and "\u05B4" in pointed):
            return "kittul"
        # ktila: C1 + C2 + י + C3 + ה
        if plain.endswith("ה") and len(plain) == 5 and plain[2] == "י":
            return "ktila"
        # katul vs kotel
        if pos == "adj" and len(plain) == 4 and plain[2] == "ו":
            return "katul"
        if pos == "adj" and len(plain) == 4 and plain[2] == "י":
            return "katil"
        if len(plain) == 4 and plain[1] == "ו" and ("\u05B9" in pointed or "\u05BA" in pointed or "וֹ" in pointed) and "\u05BB" not in pointed:
            return "kotel"
        if len(plain) == 3 and p_norm == "".join(radicals[:3]):
            if "\u05BC" in pointed and ("\u05B7" in pointed or "\u05B8" in pointed):
                return "kattal"
            return "ketel"

    return "stem" if "-" not in root else "ketel"


def clean_gloss(senses: list) -> str:
    """Extracts a clean, playable English gloss from Wiktionary senses."""
    good = []
    for s in senses:
        glosses = s.get("glosses") or []
        if not glosses:
            continue
        g = glosses[0].strip()
        gl = g.lower()
        if any(gl.startswith(pref) for pref in SKIP_GLOSS_PREFIXES):
            continue
        if "form of " in gl or "participle of " in gl or "infinitive of " in gl or "construct state of " in gl:
            continue
        # Remove square-bracket grammar notes like [with בְּ־ (+ activity)]
        g = re.sub(r"\s*\[[^\]]*\]", "", g).strip()
        # Clean excessive wiki explanations after colon/period
        g = re.split(r"\.\s|:\s", g)[0].strip().rstrip(".")
        if g and len(g) <= 90 and g not in good:
            good.append(g)
        if len(good) >= 2:
            break
    return "; ".join(good)


def load_salvaged_db(db_path: str):
    """Loads existing database.js to salvage verified Pealim Mishkal labels and root definitions."""
    if not os.path.exists(db_path):
        return {}, {}
    with open(db_path, "r", encoding="utf-8") as f:
        text = f.read()
    start = text.index("{")
    data, _ = json.JSONDecoder().raw_decode(text[start:])
    word_mishkal = {}
    root_defs = {}
    for root, obj in data.items():
        norm_r = format_root(root) if "-" in root else strip_niqqud(root)
        if "-" in root and obj.get("definition"):
            root_defs[norm_r] = obj["definition"]
        for raw_pat, heb_word in obj.get("words", {}).items():
            plain = strip_niqqud(clean_hebrew_token(heb_word))
            rp = raw_pat.lower()
            for tag in ("ktila", "kittul", "haktala", "hitkattlut", "kotel", "katul",
                        "mekuttal", "katil", "miktal", "maktel", "maktela", "miktala",
                        "kattal", "katlan", "ketel", "ktal", "katal", "kattelet"):
                if tag in rp:
                    word_mishkal[(norm_r, plain)] = tag
                    break
    return word_mishkal, root_defs


def adapt_verb_gloss(base_inf_gloss: str, tense: str, pg: str) -> str:
    """Formats verb gloss appropriately for the tense so players aren't asked 'to write' for past/future."""
    # Strip parenthetical and bracketed notes BEFORE splitting on commas/semicolons
    stripped = re.sub(r"\s*\([^)]*\)", "", base_inf_gloss)
    stripped = re.sub(r"\s*\[[^\]]*\]", "", stripped)
    parts = [p.strip() for p in re.split(r"[;,]", stripped) if p.strip()][:2]
    cleaned = []
    seen = set()
    for core in parts:
        if core.lower().startswith("to "):
            bare = core[3:].strip()
        else:
            bare = core
        if not bare or bare.lower() in seen:
            continue
        seen.add(bare.lower())
        if tense == "infinitive":
            cleaned.append(f"to {bare}")
        elif tense == "future":
            cleaned.append(f"will {bare}; to {bare}")
        else:
            cleaned.append(f"{bare}; to {bare}")
    return "; ".join(cleaned) if cleaned else base_inf_gloss


def extract_entry_root(obj: dict) -> str:
    # 1. Check categories: 'Hebrew terms belonging to the root X־Y־Z'
    cats = list(obj.get("categories") or [])
    for s in obj.get("senses") or []:
        cats.extend(s.get("categories") or [])
    for c in cats:
        cname = c.get("name", "") if isinstance(c, dict) else str(c)
        if "belonging to the root " in cname:
            raw = cname.split("belonging to the root ", 1)[1].strip()
            r = format_root(raw)
            if r:
                return r
    # 2. Check etymology_templates: he-rootbox / root
    for et in obj.get("etymology_templates") or []:
        if et.get("name") in ("he-rootbox", "he-root", "root"):
            args = et.get("args") or {}
            for k in ("1", "2", "3"):
                val = args.get(k, "")
                if any("א" <= ch <= "ת" for ch in val):
                    r = format_root(val)
                    if r:
                        return r
    return ""


def extract_wikt_mishkal(obj: dict) -> str:
    for ht in obj.get("head_templates") or []:
        pat = (ht.get("args") or {}).get("pat", "")
        if pat:
            pat_clean = strip_niqqud(pat)
            if pat in WIKT_PATTERN_MAP:
                return WIKT_PATTERN_MAP[pat]
            if pat_clean in WIKT_PATTERN_MAP:
                return WIKT_PATTERN_MAP[pat_clean]
    cats = list(obj.get("categories") or [])
    for s in obj.get("senses") or []:
        cats.extend(s.get("categories") or [])
    for c in cats:
        cname = c.get("name", "") if isinstance(c, dict) else str(c)
        if "terms in the pattern " in cname:
            pat = cname.split("terms in the pattern ", 1)[1].strip()
            if pat in WIKT_PATTERN_MAP:
                return WIKT_PATTERN_MAP[pat]
            if strip_niqqud(pat) in WIKT_PATTERN_MAP:
                return WIKT_PATTERN_MAP[strip_niqqud(pat)]
    return ""


def build_lexicon(kaikki_path: str, db_path: str, out_path: str):
    salvaged_mishkal, salvaged_root_defs = load_salvaged_db(db_path)
    root_defs = {}
    root_sense_candidates = defaultdict(list)

    def register_root_sense(r_key: str, sense_text: str, prepend: bool = False):
        st = (sense_text or "").strip()
        if not r_key or "-" not in r_key or not st:
            return
        existing_lower = [x.lower() for x in root_sense_candidates[r_key]]
        if st.lower() not in existing_lower:
            if prepend:
                root_sense_candidates[r_key].insert(0, st)
            else:
                root_sense_candidates[r_key].append(st)

    # First pass: collect Wiktionary pos=='root' senses first (prioritized over single-homograph database.js)
    plene_pairs = defaultdict(set)
    raw_objects = []
    with open(kaikki_path, "r", encoding="utf-8") as f:
        for line in f:
            obj = json.loads(line)
            pos = obj.get("pos")
            if pos == "root":
                r = format_root(obj.get("word", ""))
                if r:
                    glosses = []
                    for s in obj.get("senses") or []:
                        for g in s.get("glosses") or []:
                            g2 = re.sub(r"^Forming words (pertaining|relating) to\s+", "", g, flags=re.I).rstrip(".")
                            if g2:
                                glosses.append(g2)
                                register_root_sense(r, g2)
                    if glosses and r not in root_defs:
                        root_defs[r] = "; ".join(glosses[:2])
                continue

            # Harvest "defective spelling of X" / "excessive spelling of X" into plene_pairs
            w = clean_hebrew_token(obj.get("word", ""))
            for s in obj.get("senses") or []:
                for g in s.get("glosses") or []:
                    m = re.match(r"^(?:defective|excessive|plene) spelling of\s+([א-ת\u0591-\u05C7]+)", g.strip(), re.I)
                    if m and w:
                        other = strip_niqqud(clean_hebrew_token(m.group(1)))
                        w_plain = strip_niqqud(w)
                        if other and w_plain:
                            plene_pairs[other].add(w_plain)
                            plene_pairs[w_plain].add(other)

            if pos in ("verb", "noun", "adj"):
                raw_objects.append(obj)

    entries = []
    seen_keys = set()

    def add_entry(item: dict):
        key = (item["root"], item["patternHint"], item.get("tense", ""), item.get("personGender", ""), item["hebrewPlain"])
        if key in seen_keys:
            return
        if not item["root"] or item["root"] == "-" or not item["hebrewPlain"]:
            return
        if not first_hebrew_letter(item["hebrewPlain"]):
            return
        seen_keys.add(key)
        entries.append(item)

    for obj in raw_objects:
        pos = obj.get("pos")
        word_raw = clean_hebrew_token(obj.get("word", ""))
        if not word_raw or " " in word_raw:
            continue
        gloss = clean_gloss(obj.get("senses") or [])
        if not gloss:
            continue

        # Canonical pointed & head romanization
        canonical_pointed = ""
        head_roman = ""
        binyan_code = ""
        for ht in obj.get("head_templates") or []:
            args = ht.get("args") or {}
            if not canonical_pointed and args.get("wv"):
                canonical_pointed = clean_hebrew_token(args["wv"])
            if not head_roman and args.get("tr"):
                head_roman = args["tr"].split(",")[0].strip()
            if ht.get("name") == "he-verb":
                binyan_code = BINYAN_MAP.get(args.get("1", "").strip().lower(), "")

        for fm in obj.get("forms") or []:
            tags = fm.get("tags") or []
            if "canonical" in tags and not canonical_pointed:
                canonical_pointed = clean_hebrew_token(fm.get("form", ""))
            if "romanization" in tags and not head_roman:
                head_roman = fm.get("form", "").split(",")[0].strip()

        if not canonical_pointed:
            canonical_pointed = word_raw
        word_plain = strip_niqqud(word_raw)
        if not HEB_LETTERS_ONLY_RE.match(word_plain):
            continue

        root = extract_entry_root(obj)

        # --- VERBS ---
        if pos == "verb" and binyan_code:
            if not root:
                root = infer_verb_root(binyan_code, canonical_pointed, word_plain)
            if not root or "-" not in root:
                continue
            register_root_sense(root, gloss, prepend=(binyan_code == "pa'al" and root not in root_defs))
            if root not in root_defs:
                root_defs[root] = gloss

            # Group conjugation forms by slot: (tense, personGender)
            # Slots we extract:
            # Core (isCoreForm=True): ('present','m.sg'), ('past','3ms'), ('future','3ms'), ('infinitive','inf')
            # Extended (isCoreForm=False): present f.sg/m.pl/f.pl, past 1s/1p/2ms/2fs/3fs/3p, future 1s/1p/2ms/3p, imperative 2ms
            slot_forms = defaultdict(lambda: {"pointed": "", "plains": set()})

            # Canonical headword is 3ms past
            slot_forms[("past", "3ms")]["pointed"] = canonical_pointed
            slot_forms[("past", "3ms")]["plains"].update([word_plain, strip_niqqud(canonical_pointed)])

            seen_noun_from_verb = False
            for fm in obj.get("forms") or []:
                f_val = clean_hebrew_token(fm.get("form", ""))
                tags = set(fm.get("tags") or [])
                if "noun-from-verb" in tags:
                    seen_noun_from_verb = True
                if not f_val or " " in f_val or "+" in f_val:
                    continue
                f_plain = strip_niqqud(f_val)
                if not HEB_LETTERS_ONLY_RE.match(f_plain):
                    continue
                has_niqqud = f_val != f_plain

                # Collect linked plain target if present
                linked_plains = {f_plain}
                for lnk in fm.get("links") or []:
                    if len(lnk) >= 2:
                        lp = strip_niqqud(clean_hebrew_token(lnk[1].split("#")[0]))
                        if lp and HEB_LETTERS_ONLY_RE.match(lp):
                            linked_plains.add(lp)

                slot = None
                # Infinitive in Kaikki he-conj appears right before noun-from-verb with 'error-unrecognized-form' and starts with ל
                if ("infinitive" in tags) or (
                    "error-unrecognized-form" in tags
                    and fm.get("source") == "conjugation"
                    and not seen_noun_from_verb
                    and f_plain.startswith("ל")
                    and len(f_plain) >= 3
                ):
                    slot = ("infinitive", "inf")
                elif "present" in tags and "participle" not in tags or ("present" in tags):
                    if "singular" in tags and "masculine" in tags and "feminine" not in tags:
                        slot = ("present", "m.sg")
                    elif "singular" in tags and "feminine" in tags and "masculine" not in tags:
                        slot = ("present", "f.sg")
                    elif "plural" in tags and "masculine" in tags and "feminine" not in tags:
                        slot = ("present", "m.pl")
                    elif "plural" in tags and "feminine" in tags and "masculine" not in tags:
                        slot = ("present", "f.pl")
                elif "past" in tags:
                    if "first-person" in tags and "singular" in tags:
                        slot = ("past", "1s")
                    elif "first-person" in tags and "plural" in tags:
                        slot = ("past", "1p")
                    elif "second-person" in tags and "singular" in tags and "masculine" in tags:
                        slot = ("past", "2ms")
                    elif "second-person" in tags and "singular" in tags and "feminine" in tags:
                        slot = ("past", "2fs")
                    elif "second-person" in tags and "plural" in tags and "masculine" in tags and "feminine" not in tags:
                        slot = ("past", "2mp")
                    elif "second-person" in tags and "plural" in tags and "feminine" in tags and "masculine" not in tags:
                        slot = ("past", "2fp")
                    elif "third-person" in tags and "singular" in tags and "masculine" in tags and "feminine" not in tags:
                        slot = ("past", "3ms")
                    elif "third-person" in tags and "singular" in tags and "feminine" in tags and "masculine" not in tags:
                        slot = ("past", "3fs")
                    elif "third-person" in tags and "plural" in tags:
                        slot = ("past", "3p")
                elif "future" in tags:
                    if not ("first-person" in tags or "second-person" in tags or "third-person" in tags):
                        # Head summary future form is 3ms
                        slot = ("future", "3ms")
                    elif "first-person" in tags and "singular" in tags:
                        slot = ("future", "1s")
                    elif "first-person" in tags and "plural" in tags:
                        slot = ("future", "1p")
                    elif "second-person" in tags and "singular" in tags and "masculine" in tags and "feminine" not in tags:
                        slot = ("future", "2ms")
                    elif "second-person" in tags and "singular" in tags and "feminine" in tags and "masculine" not in tags:
                        slot = ("future", "2fs")
                    elif "second-person" in tags and "plural" in tags and "masculine" in tags and "feminine" not in tags:
                        slot = ("future", "2mp")
                    elif "third-person" in tags and "singular" in tags and "masculine" in tags and "feminine" not in tags:
                        slot = ("future", "3ms")
                    elif "third-person" in tags and "singular" in tags and "feminine" in tags and "masculine" not in tags:
                        slot = ("future", "3fs")
                    elif "third-person" in tags and "plural" in tags and "masculine" in tags:
                        slot = ("future", "3mp")
                elif "imperative" in tags and "negative" not in tags:
                    if "singular" in tags and "masculine" in tags and "feminine" not in tags:
                        slot = ("imperative", "2ms")
                    elif "singular" in tags and "feminine" in tags and "masculine" not in tags:
                        slot = ("imperative", "2fs")

                if slot:
                    if has_niqqud and not slot_forms[slot]["pointed"]:
                        slot_forms[slot]["pointed"] = f_val
                    slot_forms[slot]["plains"].update(linked_plains)

            for (tense, pg), sdata in slot_forms.items():
                pointed = sdata["pointed"] or next(iter(sdata["plains"]), "")
                if not pointed:
                    continue
                accepted = derive_plene_variants(pointed, sdata["plains"])
                if not accepted:
                    continue
                display_plain = accepted[0]
                is_core = (tense, pg) in (
                    ("present", "m.sg"),
                    ("past", "3ms"),
                    ("future", "3ms"),
                    ("infinitive", "inf"),
                )
                is_base_fem = (tense, pg) in (
                    ("present", "f.sg"),
                    ("past", "3fs"),
                    ("future", "3fs"),
                )
                # Keep extended person/gender drills focused on priority + well-attested roots so file size stays crisp
                if not is_core and not is_base_fem and root not in PRIORITY_ROOTS and len(entries) > 5500:
                    continue

                translit_ascii = format_modern_translit(
                    pointed,
                    head_roman if (tense == "past" and pg == "3ms") else "",
                )

                add_entry({
                    "root": root,
                    "isLoanword": False,
                    "pos": "verb",
                    "patternHint": f"Verb – {binyan_code}",
                    "binyan": binyan_code,
                    "tense": tense,
                    "personGender": pg,
                    "hebrewNiqqud": pointed,
                    "hebrewPlain": display_plain,
                    "acceptedPlain": accepted,
                    "translit": translit_ascii,
                    "gloss": adapt_verb_gloss(gloss, tense, pg),
                    "baseVerbGloss": gloss,
                    "isCoreForm": is_core,
                })

        # --- NOUNS & ADJECTIVES ---
        elif pos in ("noun", "adj"):
            is_loan = False
            if not root:
                # Check if we can match a salvaged 3-letter root in database.js
                is_loan = True
                # Keep only clean, concise loanwords/stems so root gameplay remains primary
                if len(word_plain) < 2 or len(word_plain) > 7:
                    continue
                root = word_plain

            wikt_hint = extract_wikt_mishkal(obj)
            db_hint = salvaged_mishkal.get((root, word_plain), "")
            mishkal = infer_noun_mishkal(canonical_pointed, word_plain, root, pos, wikt_hint, db_hint)

            plains = {word_plain, strip_niqqud(canonical_pointed)}
            accepted = derive_plene_variants(canonical_pointed, plains)
            if not accepted:
                continue
            display_plain = accepted[0]

            if not is_loan and root not in root_defs:
                if root in salvaged_root_defs:
                    root_defs[root] = salvaged_root_defs[root]
                    register_root_sense(root, salvaged_root_defs[root])
                else:
                    root_defs[root] = gloss

            translit_ascii = format_modern_translit(canonical_pointed, head_roman)

            # Determine noun/adjective grammatical gender (m.sg vs f.sg)
            head_gender = ""
            adj_fem_pointed = ""
            adj_fem_plain = ""
            for ht in obj.get("head_templates") or []:
                args = ht.get("args") or {}
                g_arg = (args.get("g") or "").strip().lower()
                if g_arg.startswith("f"):
                    head_gender = "f.sg"
                elif g_arg.startswith("m"):
                    head_gender = "m.sg"
                if pos == "adj":
                    if args.get("fwv"):
                        adj_fem_pointed = clean_hebrew_token(args["fwv"])
                    if args.get("f"):
                        adj_fem_plain = strip_niqqud(clean_hebrew_token(args["f"]))

            for fm in obj.get("forms") or []:
                ftags = set(fm.get("tags") or [])
                fval = clean_hebrew_token(fm.get("form", ""))
                if "canonical" in ftags and not head_gender:
                    if "feminine" in ftags and "masculine" not in ftags:
                        head_gender = "f.sg"
                    elif "masculine" in ftags and "feminine" not in ftags:
                        head_gender = "m.sg"
                if pos == "adj" and "feminine" in ftags and "plural" not in ftags and "masculine" not in ftags and fval:
                    fp = strip_niqqud(fval)
                    if HEB_LETTERS_ONLY_RE.match(fp):
                        if fval != fp and not adj_fem_pointed:
                            adj_fem_pointed = fval
                        if not adj_fem_plain:
                            adj_fem_plain = fp

            if not head_gender:
                if mishkal in ("ktila", "haktala", "hitkattlut", "ut"):
                    head_gender = "f.sg"
                else:
                    head_gender = "m.sg"

            pos_label = "Adjective" if pos == "adj" else "Noun"
            add_entry({
                "root": root,
                "isLoanword": is_loan,
                "pos": pos,
                "patternHint": f"{pos_label} – {mishkal} pattern" if mishkal != "stem" else pos_label,
                "mishkal": mishkal,
                "tense": "",
                "personGender": head_gender,
                "hebrewNiqqud": canonical_pointed,
                "hebrewPlain": display_plain,
                "acceptedPlain": accepted,
                "translit": translit_ascii,
                "gloss": gloss,
                "isCoreForm": not is_loan,
            })

            # Also emit feminine singular adjective form when attested
            if pos == "adj" and not is_loan and head_gender == "m.sg" and (adj_fem_pointed or adj_fem_plain):
                fem_pt = adj_fem_pointed or adj_fem_plain
                fem_pl = strip_niqqud(fem_pt)
                if HEB_LETTERS_ONLY_RE.match(fem_pl) and fem_pl != display_plain:
                    fem_plains = {fem_pl}
                    if adj_fem_plain and HEB_LETTERS_ONLY_RE.match(adj_fem_plain):
                        fem_plains.add(adj_fem_plain)
                    fem_acc = derive_plene_variants(fem_pt, fem_plains)
                    if fem_acc:
                        add_entry({
                            "root": root,
                            "isLoanword": False,
                            "pos": "adj",
                            "patternHint": f"Adjective – {mishkal} pattern",
                            "mishkal": mishkal,
                            "tense": "",
                            "personGender": "f.sg",
                            "hebrewNiqqud": fem_pt,
                            "hebrewPlain": fem_acc[0],
                            "acceptedPlain": fem_acc,
                            "translit": format_modern_translit(fem_pt, ""),
                            "gloss": gloss,
                            "isCoreForm": False,
                        })

    # Balanced Selection & Pruning:
    # Keep ALL priority roots + ensure rich, balanced representation across all 22 letters (א–ת),
    # all 7 Binyanim x 4 Tenses, and all 14 Mishkalim without bloated 20MB payload.
    selected = []
    letter_core_counts = Counter()
    pattern_counts = Counter()

    # Sort so priority roots, rooted words with Niqqud, and shorter common everyday words come first
    def rank_key(e):
        in_prio = 0 if e["root"] in PRIORITY_ROOTS else 1
        loan_pen = 1 if e["isLoanword"] else 0
        has_niq = 0 if e["hebrewNiqqud"] != e["hebrewPlain"] else 1
        return (in_prio, loan_pen, has_niq, len(e["hebrewPlain"]), e["root"])

    entries.sort(key=rank_key)

    MAX_CORE_PER_ROOT_LETTER = 85
    MAX_BASE_FEM_PER_LETTER = 70
    MAX_LOANWORDS_TOTAL = 80
    MAX_EXTENDED_CONJ = 1400
    letter_fem_counts = Counter()
    loan_count = 0
    ext_count = 0

    for e in entries:
        root_fl = first_hebrew_letter(e["root"])
        pkey = (e.get("binyan") or e.get("mishkal") or "stem", e.get("tense", ""))
        is_prio = e["root"] in PRIORITY_ROOTS

        if e["isLoanword"]:
            if loan_count >= MAX_LOANWORDS_TOTAL:
                continue
            loan_count += 1
            selected.append(e)
            continue

        if e["isCoreForm"]:
            # Balance across all 22 ROOT starting letters (so ה/ל/מ prefixes don't crowd out ה-*/ל-*/מ-* roots!)
            if is_prio or letter_core_counts[root_fl] < MAX_CORE_PER_ROOT_LETTER or pattern_counts[pkey] < 30:
                letter_core_counts[root_fl] += 1
                pattern_counts[pkey] += 1
                selected.append(e)
        elif (e["pos"] == "verb" and (e.get("tense"), e.get("personGender")) in (("present", "f.sg"), ("past", "3fs"), ("future", "3fs"))) or (
            e["pos"] == "adj" and e.get("personGender") == "f.sg"
        ):
            if is_prio or letter_fem_counts[root_fl] < MAX_BASE_FEM_PER_LETTER:
                letter_fem_counts[root_fl] += 1
                selected.append(e)
        else:
            if is_prio or ext_count < MAX_EXTENDED_CONJ:
                ext_count += 1
                selected.append(e)

    # Merge salvaged root senses as secondary candidates & attach homograph-aligned rootDef per entry
    for r_key, sal_def in salvaged_root_defs.items():
        register_root_sense(r_key, sal_def)
        if r_key not in root_defs:
            root_defs[r_key] = sal_def

    for idx, item in enumerate(selected):
        item["id"] = f"heb_{idx:04d}"
        r = item["root"]
        base_verb_g = item.pop("baseVerbGloss", "")
        if item["isLoanword"]:
            item["rootDef"] = item["gloss"]
        elif base_verb_g:
            item["rootDef"] = base_verb_g
        else:
            item["rootDef"] = pick_best_root_sense(
                item["gloss"],
                root_sense_candidates.get(r, []),
                root_defs.get(r, item["gloss"]),
            )

    # Build filtered roots dictionary for only roots present in selected entries
    used_roots = {}
    for item in selected:
        r = item["root"]
        if r not in used_roots:
            used_roots[r] = {
                "hebrew": r,
                "definition": root_defs.get(r, item["gloss"]),
                "isLoanword": item["isLoanword"],
            }

    payload = {
        "meta": {
            "version": "1.0.0",
            "license": "CC-BY-SA-4.0",
            "source": "English Wiktionary via Kaikki.org (see data/DATA_LICENSE.md)",
            "totalEntries": len(selected),
            "coreAudioEntries": sum(1 for x in selected if x["isCoreForm"]),
            "totalRoots": len(used_roots),
        },
        "roots": used_roots,
        "entries": selected,
    }

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

    # Audit printout
    by_word_letter = Counter(first_hebrew_letter(x["hebrewPlain"]) for x in selected)
    by_root_letter = Counter(first_hebrew_letter(r) for r in used_roots if "-" in r)
    by_binyan_tense = Counter((x.get("binyan"), x.get("tense")) for x in selected if x["pos"] == "verb")
    by_mishkal = Counter(x.get("mishkal") for x in selected if x["pos"] != "verb")

    print(f"Wrote {out_path} ({os.path.getsize(out_path) / 1024:.1f} KB)")
    print("Meta:", payload["meta"])
    print("\nWord coverage across all 22 letters (א–ת):")
    missing_w = [ch for ch in ALEF_TAV if by_word_letter[ch] == 0]
    for ch in ALEF_TAV:
        print(f"  {ch}: {by_word_letter[ch]:4d} words | {by_root_letter[ch]:3d} roots")
    if missing_w:
        raise RuntimeError(f"Missing Hebrew letters in word coverage: {missing_w}")

    print("\nVerb Binyan x Tense counts:")
    for (b, t), c in sorted(by_binyan_tense.items()):
        print(f"  {b:10s} | {t:12s} : {c:4d}")

    print("\nNoun/Adj Mishkal counts:")
    for m, c in by_mishkal.most_common():
        print(f"  {str(m):14s} : {c:4d}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--kaikki", default="/home/alderson/GameDev/hebger/scripts/.cache/kaikki-hebrew.jsonl")
    parser.add_argument("--db", default="/home/alderson/GameDev/hebger/database.js")
    parser.add_argument("--out", default="/home/alderson/GameDev/hebger/data/lexicon.json")
    args = parser.parse_args()
    build_lexicon(args.kaikki, args.db, args.out)
