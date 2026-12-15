import { useEffect, useRef, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { getAudioSettingsKey, readAudioSettings, SETTINGS_EVENT } from "../utils/audioSettings";

function AudioController() {
  const { user } = useAuth();
  const settingsKey = getAudioSettingsKey(user);
  const [settingsState, setSettingsState] = useState(() => ({
    key: settingsKey,
    value: readAudioSettings(settingsKey),
  }));
  const settings = settingsState.key === settingsKey
    ? settingsState.value
    : readAudioSettings(settingsKey);
  const audioRef = useRef(null);
  const musicTimerRef = useRef(null);
  const unlockedRef = useRef(false);
  const noteIndexRef = useRef(0);

  useEffect(() => {
    const loadSettings = () => ({
      key: settingsKey,
      value: readAudioSettings(settingsKey),
    });
    const syncSettings = (event) => {
      if (event.type === "storage" && event.key !== settingsKey) return;
      if (event.detail?.key && event.detail.key !== settingsKey) return;
      setSettingsState(loadSettings());
    };

    window.addEventListener(SETTINGS_EVENT, syncSettings);
    window.addEventListener("storage", syncSettings);

    return () => {
      window.removeEventListener(SETTINGS_EVENT, syncSettings);
      window.removeEventListener("storage", syncSettings);
    };
  }, [settingsKey]);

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
  }, [settings.mutedMusic]);

  useEffect(() => {
    if (!unlockedRef.current) return;

    startMusic(audioRef, musicTimerRef, noteIndexRef, settings);
  }, [settings.mutedMusic]);

  useEffect(() => {
    const playButtonSound = (event) => {
      const target = event.target;

      if (!(target instanceof Element)) return;

      if (target.closest("[data-game-vibrate]") && settings.vibration && typeof navigator.vibrate === "function") {
        navigator.vibrate(18);
      }

      if (!target.closest("button") || settings.sfx === false) return;
      playTone(audioRef, 660, 0.045, 0.035, "triangle");
    };

    document.addEventListener("click", playButtonSound);

    return () => {
      document.removeEventListener("click", playButtonSound);
    };
  }, [settings.sfx, settings.vibration]);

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

  if (settings.mutedMusic) {
    return;
  }

  const melody = [392, 493.88, 587.33, 523.25, 493.88, 440];
  const interval = 850;
  const volume = 0.035;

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
