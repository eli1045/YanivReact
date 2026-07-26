import { useEffect, useRef, useState } from "react";

const SETTINGS_KEY = "yanivSettings";
const SETTINGS_EVENT = "yanivSettingsChanged";

const DEFAULT_SETTINGS = {
  music: "classic",
  muted: false,
  sfx: true,
};

const readSettings = () => {
  try {
    return {
      ...DEFAULT_SETTINGS,
      ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
};

function AudioController() {
  const [settings, setSettings] = useState(readSettings);
  const audioRef = useRef(null);
  const musicTimerRef = useRef(null);
  const unlockedRef = useRef(false);
  const noteIndexRef = useRef(0);

  useEffect(() => {
    const syncSettings = () => {
      setSettings(readSettings());
    };

    window.addEventListener(SETTINGS_EVENT, syncSettings);
    window.addEventListener("storage", syncSettings);

    return () => {
      window.removeEventListener(SETTINGS_EVENT, syncSettings);
      window.removeEventListener("storage", syncSettings);
    };
  }, []);

  useEffect(() => {
    const unlockAudio = () => {
      if (unlockedRef.current) return;

      const audioContext = getAudioContext(audioRef);
      audioContext.resume();
      unlockedRef.current = true;
      startMusic(audioRef, musicTimerRef, noteIndexRef, settings);
    };

    window.addEventListener("pointerdown", unlockAudio, { once: true });
    window.addEventListener("keydown", unlockAudio, { once: true });

    return () => {
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    };
  }, [settings]);

  useEffect(() => {
    if (!unlockedRef.current) return;

    startMusic(audioRef, musicTimerRef, noteIndexRef, settings);
  }, [settings]);

  useEffect(() => {
    const playButtonSound = (event) => {
      const target = event.target;

      if (!(target instanceof Element)) return;
      if (!target.closest("button")) return;
      if (settings.muted || settings.sfx === false) return;

      playTone(audioRef, 660, 0.045, 0.035, "triangle");
    };

    document.addEventListener("click", playButtonSound);

    return () => {
      document.removeEventListener("click", playButtonSound);
    };
  }, [settings]);

  useEffect(() => {
    return () => {
      stopMusic(musicTimerRef);
    };
  }, []);

  return null;
}

function getAudioContext(audioRef) {
  if (!audioRef.current) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioRef.current = new AudioContextClass();
  }

  return audioRef.current;
}

function startMusic(audioRef, musicTimerRef, noteIndexRef, settings) {
  stopMusic(musicTimerRef);

  if (settings.muted || settings.music === "none") {
    return;
  }

  const melody = settings.music === "quiet"
    ? [261.63, 329.63, 392, 329.63]
    : [392, 493.88, 587.33, 523.25, 493.88, 440];
  const interval = settings.music === "quiet" ? 1300 : 850;
  const volume = settings.music === "quiet" ? 0.025 : 0.035;

  const playNextNote = () => {
    const note = melody[noteIndexRef.current % melody.length];
    noteIndexRef.current += 1;
    playTone(audioRef, note, 0.16, volume, "sine");
  };

  playNextNote();
  musicTimerRef.current = window.setInterval(playNextNote, interval);
}

function stopMusic(musicTimerRef) {
  if (!musicTimerRef.current) return;

  window.clearInterval(musicTimerRef.current);
  musicTimerRef.current = null;
}

function playTone(audioRef, frequency, duration, volume, type) {
  const audioContext = getAudioContext(audioRef);

  if (audioContext.state === "suspended") return;

  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const now = audioContext.currentTime;

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.02);
}

export default AudioController;
