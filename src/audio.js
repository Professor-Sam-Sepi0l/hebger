/*
SPDX-License-Identifier: PolyForm-Shield-1.0.0
License-URL: https://polyformproject.org/licenses/shield/1.0.0
Required Notice: Copyright (c) 2026 Professor-Sam-Sepi0l (https://github.com/Professor-Sam-Sepi0l/hebger)
*/

import { emitTrace } from "./xrayBus.js";

const CHORDS = [
  [164.81, 196.0, 246.94],
  [130.81, 164.81, 196.0],
  [146.83, 174.61, 220.0],
  [110.0, 130.81, 164.81],
];

export function createAudioEngine(initialSettings = {}) {
  let audioCtx = null;
  let musicGain = null;
  let sfxGain = null;
  let audioReady = false;
  let isMusicStarted = false;
  let chordIndex = 0;

  let musicVolume = initialSettings.musicVolume ?? 0.3;
  let sfxVolume = initialSettings.sfxVolume ?? 0.8;
  let isMusicMuted = Boolean(initialSettings.musicMuted);
  let voiceEnabled = initialSettings.voiceEnabled ?? true;

  let manifest = null;
  const packBufferCache = new Map();
  let verifiedHebrewVoice = null;

  function detectHebrewOsVoice() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const voices = window.speechSynthesis.getVoices() || [];
    verifiedHebrewVoice = voices.find((v) => /^he(-|_|$)/i.test(v.lang || "")) || null;
  }

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    detectHebrewOsVoice();
    if (typeof window.speechSynthesis.addEventListener === "function") {
      window.speechSynthesis.addEventListener("voiceschanged", detectHebrewOsVoice);
    }
  }

  function init() {
    if (!audioCtx && typeof window !== "undefined") {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) {
        try {
          audioCtx = new Ctx();
          musicGain = audioCtx.createGain();
          sfxGain = audioCtx.createGain();
          musicGain.gain.value = isMusicMuted ? 0 : musicVolume;
          sfxGain.gain.value = sfxVolume;
          musicGain.connect(audioCtx.destination);
          sfxGain.connect(audioCtx.destination);
          audioReady = true;
        } catch (_) {
          audioReady = false;
        }
      }
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioReady;
  }

  async function loadManifest(url = "./audio/manifest.json") {
    try {
      const res = await fetch(url);
      if (res.ok) {
        manifest = await res.json();
        emitTrace("audio", "main", "manifestLoaded", {
          clips: manifest?.totalClips ?? 0,
          hasOsHebrewVoice: Boolean(verifiedHebrewVoice),
        });
      }
    } catch (_) {
      manifest = null;
    }
    detectHebrewOsVoice();
    return manifest;
  }

  function startGenerativeMusic() {
    if (!init() || !audioCtx || isMusicStarted) return;
    isMusicStarted = true;
    function scheduleChord() {
      if (!audioCtx || !musicGain) return;
      const freqs = CHORDS[chordIndex];
      const now = audioCtx.currentTime;
      for (const freq of freqs) {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.05, now + 3);
        gain.gain.linearRampToValueAtTime(0, now + 8);
        osc.connect(gain);
        gain.connect(musicGain);
        osc.start(now);
        osc.stop(now + 8);
      }
      chordIndex = (chordIndex + 1) % CHORDS.length;
      setTimeout(scheduleChord, 6000);
    }
    scheduleChord();
  }

  function setMusicVolume(val) {
    musicVolume = Math.max(0, Math.min(1, Number(val) || 0));
    if (musicGain && !isMusicMuted) {
      musicGain.gain.value = musicVolume;
    }
  }

  function setMusicMuted(muted) {
    isMusicMuted = Boolean(muted);
    if (musicGain) {
      musicGain.gain.value = isMusicMuted ? 0 : musicVolume;
    }
    return isMusicMuted;
  }

  function setSfxVolume(val) {
    sfxVolume = Math.max(0, Math.min(1, Number(val) || 0));
    if (sfxGain) {
      sfxGain.gain.value = sfxVolume;
    }
  }

  function setVoiceEnabled(enabled) {
    voiceEnabled = Boolean(enabled);
  }

  function playSuccessBeep(level = 1) {
    if (!init() || !audioCtx || !sfxGain) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const freqs = [880, 1046.5, 1318.51, 1500];
    const now = audioCtx.currentTime;
    osc.type = "square";
    osc.frequency.setValueAtTime(freqs[level - 1] || 880, now);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  function playSpacebarProgress() {
    if (!init() || !audioCtx || !sfxGain) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const now = audioCtx.currentTime;
    osc.type = "triangle";
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.1);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  function playNodeClick() {
    if (!init() || !audioCtx || !sfxGain) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const now = audioCtx.currentTime;
    osc.type = "triangle";
    osc.frequency.setValueAtTime(800, now);
    osc.frequency.exponentialRampToValueAtTime(100, now + 0.05);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  function resolveWordClip(entryOrText) {
    const pointed = typeof entryOrText === "object" && entryOrText
      ? entryOrText.hebrewNiqqud || entryOrText.targetHebrew || ""
      : String(entryOrText ?? "");
    const plain = typeof entryOrText === "object" && entryOrText
      ? entryOrText.hebrewPlain || entryOrText.targetPlain || ""
      : String(entryOrText ?? "").replace(/[\u0591-\u05C7]/g, "");

    if (manifest?.clips) {
      if (pointed && manifest.clips[pointed]) {
        return { mode: "mp3", slice: manifest.clips[pointed], text: pointed };
      }
      const mappedFromPlain =
        (plain && manifest.plainFallback?.[plain]) ||
        (pointed && manifest.plainFallback?.[pointed.replace(/[\u0591-\u05C7]/g, "")]);
      if (mappedFromPlain && manifest.clips[mappedFromPlain]) {
        return { mode: "mp3", slice: manifest.clips[mappedFromPlain], text: mappedFromPlain };
      }
    }

    detectHebrewOsVoice();
    if (verifiedHebrewVoice && (pointed || plain)) {
      return { mode: "tts", voice: verifiedHebrewVoice, text: pointed || plain };
    }
    return { mode: "unavailable", text: pointed || plain };
  }

  async function fetchPackArrayBuffer(packIdx) {
    const key = String(packIdx);
    if (packBufferCache.has(key)) return packBufferCache.get(key);
    const relUrl = manifest?.packs?.[key];
    if (!relUrl) throw new Error(`Missing audio pack ${key}`);
    const res = await fetch(`./${relUrl.replace(/^\.?\//, "")}`);
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${relUrl}`);
    const buf = await res.arrayBuffer();
    packBufferCache.set(key, buf);
    return buf;
  }

  async function speakHebrew(entryOrText, { force = false } = {}) {
    if (!force && !voiceEnabled) return { played: false, mode: "muted" };
    const info = resolveWordClip(entryOrText);

    if (info.mode === "mp3") {
      init();
      if (audioCtx) {
        try {
          const [packIdx, byteOffset, byteLength] = info.slice;
          const packBuf = await fetchPackArrayBuffer(packIdx);
          // Decode ONLY the ~4 KB single-word byte slice (prevents 600 MB iOS Safari PCM RAM crash)
          const singleWordBytes = packBuf.slice(byteOffset, byteOffset + byteLength);
          const decoded = await audioCtx.decodeAudioData(singleWordBytes);
          const src = audioCtx.createBufferSource();
          const voiceGain = audioCtx.createGain();
          src.buffer = decoded;
          voiceGain.gain.value = Math.max(0.35, sfxVolume);
          src.connect(voiceGain);
          voiceGain.connect(audioCtx.destination);
          src.start(0);
          emitTrace("audio", "ui", "speakMp3Slice", { text: info.text, packIdx, byteLength });
          return { played: true, mode: "mp3" };
        } catch (_) {
          // Fall through to verified TTS if available
        }
      }
    }

    if (info.mode === "tts" || verifiedHebrewVoice) {
      if (typeof window !== "undefined" && "speechSynthesis" in window && verifiedHebrewVoice) {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(info.text);
        utt.voice = verifiedHebrewVoice;
        utt.lang = "he-IL";
        utt.rate = 0.86;
        window.speechSynthesis.speak(utt);
        emitTrace("audio", "ui", "speakBrowserTts", { text: info.text });
        return { played: true, mode: "tts" };
      }
    }

    emitTrace("audio", "ui", "audioUnavailable", { text: info.text });
    return { played: false, mode: "unavailable" };
  }

  function getEngineStatusSummary() {
    const clipCount = manifest?.totalClips ?? 0;
    detectHebrewOsVoice();
    if (clipCount > 0 && verifiedHebrewVoice) {
      return `Neural MP3 Packs (${clipCount} words) + OS Hebrew TTS Ready`;
    }
    if (clipCount > 0) {
      return `Neural MP3 Packs Ready (${clipCount} core words)`;
    }
    if (verifiedHebrewVoice) {
      return `OS Hebrew TTS Active (${verifiedHebrewVoice.name})`;
    }
    return "No Hebrew voice pack detected";
  }

  return {
    init,
    loadManifest,
    startGenerativeMusic,
    setMusicVolume,
    setMusicMuted,
    setSfxVolume,
    setVoiceEnabled,
    playSuccessBeep,
    playSpacebarProgress,
    playNodeClick,
    resolveWordClip,
    speakHebrew,
    getEngineStatusSummary,
  };
}
