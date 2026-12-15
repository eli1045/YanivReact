import { getGuestOnlineName } from "./guestPlayer";

export const SETTINGS_EVENT = "yanivSettingsChanged";

export const DEFAULT_AUDIO_SETTINGS = {
  music: "classic",
  mutedMusic: false,
  sfx: true,
  vibration: true,
  brightness: 95,
};

export const getAudioSettingsKey = (user) => {
  const identity = user?.isGuest
    ? `guest:${getGuestOnlineName()}`
    : `user:${user?.id ?? user?.username?.trim().toLowerCase() ?? "unknown"}`;

  return `yanivSettings:${encodeURIComponent(identity)}`;
};

export const readAudioSettings = (key) => {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "{}");
    const legacyMute = saved.muted === true;

    return {
      ...DEFAULT_AUDIO_SETTINGS,
      ...saved,
      music: "classic",
      mutedMusic: saved.mutedMusic ?? (legacyMute || saved.music === "none"),
      sfx: legacyMute && saved.mutedMusic == null ? false : saved.sfx ?? true,
      vibration: saved.vibration ?? DEFAULT_AUDIO_SETTINGS.vibration,
      brightness: Math.min(
        120,
        Math.max(
          70,
          Number.isFinite(Number(saved.brightness))
            ? Number(saved.brightness)
            : DEFAULT_AUDIO_SETTINGS.brightness
        )
      ),
    };
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
};
