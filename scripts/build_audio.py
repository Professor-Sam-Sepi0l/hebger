#!/usr/bin/env python3
"""
Dual-Engine Universal Hebrew Audio Pack Builder for Hebger v1.0.

Supports BOTH engines behind one unified pipeline:
  Option A (--engine edge):
      Uses Microsoft Edge Neural TTS (`he-IL-HilaNeural`) reading pointed Hebrew (`hebrewNiqqud`).
  Option B (--engine piper):
      100% offline open-source FOSS TTS using `phonikud` (Hebrew Niqqud -> IPA phonemes)
      + `piper-tts` ONNX voice model (use `--setup-piper` once to fetch model weights).

Outputs:
  - audio/pack_01.mp3 .. audio/pack_22.mp3 (1 binary-concatenated 24kbps mono CBR MP3 per letter א–ת)
  - audio/manifest.json:
      {
        "engine": "edge" | "piper",
        "packs": { "1": "audio/pack_01.mp3", ... },
        "clips": { "<hebrewNiqqud>": [packIdx, byteOffset, byteLength], ... },
        "plainFallback": { "<hebrewPlain>": "<hebrewNiqqud>", ... }
      }
"""

import argparse
import asyncio
import concurrent.futures
import hashlib
import io
import json
import os
import re
import subprocess
import sys
import urllib.request
import wave

ALEF_TAV = list("אבגדהוזחטיכלמנסעפצקרשת")
LETTER_TO_PACK = {ch: idx + 1 for idx, ch in enumerate(ALEF_TAV)}
SOFIT_TO_MEDIAL = str.maketrans("ךםןףץ", "כמנפצ")
NIQQUD_RE = re.compile(r"[\u0591-\u05C7]")

PIPER_MODEL_URL = "https://huggingface.co/thewh1teagle/phonikud-tts-checkpoints/resolve/main/shaul.onnx"
PIPER_CONFIG_URL = "https://huggingface.co/thewh1teagle/phonikud-tts-checkpoints/resolve/main/shaul.onnx.json"


def strip_niqqud(text: str) -> str:
    return NIQQUD_RE.sub("", text or "")


def first_letter_pack(text: str) -> int:
    plain = strip_niqqud(text).translate(SOFIT_TO_MEDIAL)
    for ch in plain:
        if ch in LETTER_TO_PACK:
            return LETTER_TO_PACK[ch]
    return 1


def clip_hash(text: str) -> str:
    return hashlib.sha1(text.encode("utf-8")).hexdigest()[:16]


def load_core_targets(lexicon_path: str, limit: int = 0):
    with open(lexicon_path, "r", encoding="utf-8") as f:
        lex = json.load(f)

    # Map unique hebrewNiqqud -> pack index, and plainFallback -> hebrewNiqqud
    targets = {}
    plain_fallback = {}
    for entry in lex["entries"]:
        if not entry.get("isCoreForm"):
            continue
        pointed = entry["hebrewNiqqud"]
        plain = entry["hebrewPlain"]
        if pointed not in targets:
            targets[pointed] = first_letter_pack(plain or pointed)
        if plain and plain not in plain_fallback:
            plain_fallback[plain] = pointed
        for acc in entry.get("acceptedPlain", []):
            if acc and acc not in plain_fallback:
                plain_fallback[acc] = pointed

    items = sorted(targets.items(), key=lambda kv: (kv[1], kv[0]))
    if limit > 0:
        items = items[:limit]
    return items, plain_fallback


async def synthesize_edge_all(items, raw_dir: str, voice: str, concurrency: int):
    import edge_tts

    os.makedirs(raw_dir, exist_ok=True)
    todo = [(pointed, os.path.join(raw_dir, f"{clip_hash(pointed)}.mp3")) for pointed, _ in items]
    pending = [(p, out) for p, out in todo if not (os.path.exists(out) and os.path.getsize(out) > 128)]

    print(f"[edge-tts] Total core clips: {len(todo)} | Cached: {len(todo) - len(pending)} | To synthesize: {len(pending)}")
    if not pending:
        return

    sem = asyncio.Semaphore(concurrency)
    done_count = 0
    failed = []

    async def worker(text: str, out_path: str):
        nonlocal done_count
        tmp_path = out_path + ".tmp"
        async with sem:
            for attempt in range(4):
                try:
                    comm = edge_tts.Communicate(text, voice=voice, rate="-8%")
                    await comm.save(tmp_path)
                    if os.path.exists(tmp_path) and os.path.getsize(tmp_path) > 128:
                        os.replace(tmp_path, out_path)
                        done_count += 1
                        if done_count % 150 == 0 or done_count == len(pending):
                            print(f"  [edge-tts] Progress: {done_count}/{len(pending)} clips synthesized...")
                        return
                except Exception as exc:
                    if attempt == 3:
                        failed.append((text, str(exc)))
                    else:
                        await asyncio.sleep(0.8 * (attempt + 1))

    await asyncio.gather(*(worker(t, p) for t, p in pending))
    if failed:
        print(f"[edge-tts] WARNING: {len(failed)} clips failed after retries (sample: {failed[:3]})", file=sys.stderr)


def setup_piper_environment(cache_dir: str):
    """Sets up local venv + downloads open-source Hebrew Piper ONNX checkpoint for Option B."""
    piper_dir = os.path.join(cache_dir, "piper")
    venv_dir = os.path.join(cache_dir, "audio_venv")
    os.makedirs(piper_dir, exist_ok=True)
    uv_bin = os.path.expanduser("~/.local/bin/uv")
    if not os.path.exists(os.path.join(venv_dir, "bin", "python")):
        if os.path.exists(uv_bin):
            subprocess.run([uv_bin, "venv", "--python", "/usr/bin/python3", venv_dir], check=True)
            subprocess.run([uv_bin, "pip", "install", "--python", os.path.join(venv_dir, "bin", "python"), "edge-tts", "phonikud", "piper-tts"], check=True)
        else:
            subprocess.run([sys.executable, "-m", "venv", venv_dir], check=True)
            subprocess.run([os.path.join(venv_dir, "bin", "pip"), "install", "edge-tts", "phonikud", "piper-tts"], check=True)

    model_path = os.path.join(piper_dir, "shaul.onnx")
    cfg_path = os.path.join(piper_dir, "shaul.onnx.json")
    for url, dst in ((PIPER_MODEL_URL, model_path), (PIPER_CONFIG_URL, cfg_path)):
        if not os.path.exists(dst) or os.path.getsize(dst) < 100:
            print(f"[piper] Downloading {url} -> {dst} ...")
            urllib.request.urlretrieve(url, dst)
    print("[piper] Offline FOSS Hebrew TTS environment ready.")


def synthesize_piper_all(items, raw_dir: str, cache_dir: str):
    """Synthesizes clips 100% offline using phonikud + piper-tts."""
    import phonikud
    try:
        from piper_tts.voice import PiperVoice
    except ImportError:
        from piper.voice import PiperVoice

    piper_dir = os.path.join(cache_dir, "piper")
    model_path = os.path.join(piper_dir, "shaul.onnx")
    if not os.path.exists(model_path):
        raise FileNotFoundError(
            f"Piper Hebrew model not found at {model_path}. Run with --setup-piper once to fetch shaul.onnx."
        )

    os.makedirs(raw_dir, exist_ok=True)
    voice = PiperVoice.load(model_path)
    todo = [
        (pointed, os.path.join(raw_dir, f"{clip_hash(pointed)}.wav"))
        for pointed, _ in items
        if not (os.path.exists(os.path.join(raw_dir, f"{clip_hash(pointed)}.wav")) and os.path.getsize(os.path.join(raw_dir, f"{clip_hash(pointed)}.wav")) > 128)
    ]
    print(f"[piper] Total core clips: {len(items)} | Cached: {len(items) - len(todo)} | To synthesize offline: {len(todo)}")
    for idx, (pointed, out_wav) in enumerate(todo, 1):
        phonemes = phonikud.phonemize(pointed)
        with wave.open(out_wav, "wb") as wf:
            voice.synthesize_wav(phonemes, wf)
        if idx % 200 == 0 or idx == len(todo):
            print(f"  [piper] Progress: {idx}/{len(todo)} clips...")


def _transcode_one(args):
    src_path, dst_path = args
    if os.path.exists(dst_path) and os.path.getsize(dst_path) > 128:
        return True
    if not os.path.exists(src_path):
        return False
    tmp_dst = dst_path + ".tmp.mp3"
    cmd = [
        "/usr/bin/ffmpeg", "-y", "-loglevel", "error",
        "-i", src_path,
        "-vn", "-ac", "1", "-ar", "24000",
        "-c:a", "libmp3lame", "-b:a", "24k",
        "-map_metadata", "-1", "-write_xing", "0", "-id3v2_version", "0",
        tmp_dst,
    ]
    res = subprocess.run(cmd, capture_output=True)
    if res.returncode == 0 and os.path.exists(tmp_dst) and os.path.getsize(tmp_dst) > 64:
        # Strip any residual ID3v2 header so byte 0 is guaranteed MPEG frame sync (0xFF)
        with open(tmp_dst, "rb") as f:
            raw = f.read()
        if raw[:3] == b"ID3" and len(raw) >= 10:
            # Synchsafe integer at bytes 6..9
            tag_size = ((raw[6] & 0x7F) << 21) | ((raw[7] & 0x7F) << 14) | ((raw[8] & 0x7F) << 7) | (raw[9] & 0x7F)
            raw = raw[10 + tag_size:]
        sync_idx = raw.find(b"\xff")
        if sync_idx > 0:
            raw = raw[sync_idx:]
        with open(tmp_dst, "wb") as f:
            f.write(raw)
        os.replace(tmp_dst, dst_path)
        return True
    return False


def pack_audio(items, plain_fallback: dict, raw_dir: str, norm_dir: str, out_dir: str, engine: str):
    os.makedirs(norm_dir, exist_ok=True)
    os.makedirs(out_dir, exist_ok=True)

    ext = ".wav" if engine == "piper" else ".mp3"
    jobs = []
    for pointed, _ in items:
        h = clip_hash(pointed)
        src = os.path.join(raw_dir, f"{h}{ext}")
        dst = os.path.join(norm_dir, f"{h}.mp3")
        jobs.append((src, dst))

    print(f"[pack] Normalizing {len(jobs)} clips to frame-aligned 24kbps mono MP3...")
    with concurrent.futures.ProcessPoolExecutor() as pool:
        results = list(pool.map(_transcode_one, jobs))
    ok_count = sum(1 for r in results if r)
    print(f"[pack] Normalized {ok_count}/{len(jobs)} clips.")

    packs_meta = {}
    clips_index = {}

    by_pack = {i: [] for i in range(1, 23)}
    for pointed, pack_idx in items:
        by_pack[pack_idx].append(pointed)

    total_bytes = 0
    for pack_idx in range(1, 23):
        rel_name = f"audio/pack_{pack_idx:02d}.mp3"
        abs_pack = os.path.join(out_dir, f"pack_{pack_idx:02d}.mp3")
        offset = 0
        with open(abs_pack, "wb") as pf:
            for pointed in by_pack[pack_idx]:
                norm_mp3 = os.path.join(norm_dir, f"{clip_hash(pointed)}.mp3")
                if not os.path.exists(norm_mp3):
                    continue
                with open(norm_mp3, "rb") as cf:
                    data = cf.read()
                if not data or data[0] != 0xFF:
                    continue
                pf.write(data)
                clips_index[pointed] = [pack_idx, offset, len(data)]
                offset += len(data)
        packs_meta[str(pack_idx)] = rel_name
        total_bytes += offset

    # Keep only plainFallback entries whose target clip actually exists
    clean_fallback = {k: v for k, v in plain_fallback.items() if v in clips_index}

    manifest = {
        "version": "1.0.0",
        "engine": engine,
        "bitrateKbps": 24,
        "sampleRateHz": 24000,
        "totalClips": len(clips_index),
        "totalSizeBytes": total_bytes,
        "packs": packs_meta,
        "clips": clips_index,
        "plainFallback": clean_fallback,
    }
    manifest_path = os.path.join(out_dir, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as mf:
        json.dump(manifest, mf, ensure_ascii=False, separators=(",", ":"))

    print(f"[pack] Wrote 22 packs + {manifest_path}: {len(clips_index)} clips, {total_bytes / (1024 * 1024):.2f} MB total.")


def main():
    parser = argparse.ArgumentParser(description="Dual-Engine Hebrew Audio Pack Builder (edge-tts + phonikud/piper)")
    parser.add_argument("--engine", choices=["edge", "piper"], default="edge", help="TTS engine: 'edge' (Option A) or 'piper' (Option B FOSS)")
    parser.add_argument("--phase", choices=["all", "synthesize", "pack"], default="all", help="Pipeline stage to execute")
    parser.add_argument("--setup-piper", action="store_true", help="Install/download offline phonikud + piper ONNX Hebrew voice")
    parser.add_argument("--voice", default="he-IL-HilaNeural", help="Edge TTS voice name")
    parser.add_argument("--concurrency", type=int, default=14, help="Async concurrency for edge-tts")
    parser.add_argument("--limit", type=int, default=0, help="Optional clip limit for testing")
    parser.add_argument("--lexicon", default="/home/alderson/GameDev/hebger/data/lexicon.json")
    parser.add_argument("--cache-dir", default="/home/alderson/GameDev/hebger/scripts/.cache")
    parser.add_argument("--out-dir", default="/home/alderson/GameDev/hebger/audio")
    args = parser.parse_args()

    venv_py = os.path.join(args.cache_dir, "audio_venv", "bin", "python")
    if os.path.exists(venv_py) and os.path.abspath(sys.executable) != os.path.abspath(venv_py):
        os.execv(venv_py, [venv_py] + sys.argv)

    if args.setup_piper:
        setup_piper_environment(args.cache_dir)
        if args.phase == "synthesize" and args.limit == 0:
            pass

    items, plain_fallback = load_core_targets(args.lexicon, args.limit)
    raw_dir = os.path.join(args.cache_dir, f"raw_{args.engine}")
    norm_dir = os.path.join(args.cache_dir, f"norm_{args.engine}")

    if args.phase in ("all", "synthesize"):
        if args.engine == "edge":
            asyncio.run(synthesize_edge_all(items, raw_dir, args.voice, args.concurrency))
        else:
            synthesize_piper_all(items, raw_dir, args.cache_dir)

    if args.phase in ("all", "pack"):
        pack_audio(items, plain_fallback, raw_dir, norm_dir, args.out_dir, args.engine)


if __name__ == "__main__":
    main()
