import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { getAudioSettingsKey, readAudioSettings, SETTINGS_EVENT } from "../utils/audioSettings";
import { useLocation, useNavigate } from "react-router-dom";
import BackButton from "../components/BackButton";

function Settings() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const settingsKey = getAudioSettingsKey(user);
  const [settingsState, setSettingsState] = useState(() => ({
    key: settingsKey,
    value: readAudioSettings(settingsKey),
  }));
  const settings = settingsState.key === settingsKey
    ? settingsState.value
    : readAudioSettings(settingsKey);

  const updateSettings = (nextSettings) => {
    setSettingsState({ key: settingsKey, value: nextSettings });
    localStorage.setItem(settingsKey, JSON.stringify(nextSettings));
    window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: { key: settingsKey } }));
  };

  const toggle = (key) => {
    updateSettings({
      ...settings,
      [key]: !settings[key],
    });
  };

  return (
    <div style={page}>
      <main style={stage}>
        <header style={header}>
          <BackButton
            onClick={() =>
              navigate(location.state?.returnTo || "/menu", {
                state: location.state?.returnState,
              })
            }
            label={
              location.state?.returnTo?.startsWith("/online-showdown") ||
              location.state?.returnTo?.startsWith("/machine-game")
                ? "חזרה למשחק"
                : "חזרה לתפריט"
            }
          />
          <h1 style={title}>הגדרות</h1>
          <div aria-hidden="true" />
        </header>

        <section style={panel}>
          <SettingRow title="השתקת מוזיקת רקע">
            <Toggle
              active={!settings.mutedMusic}
              icon="music"
              onClick={() => toggle("mutedMusic")}
              title={settings.mutedMusic ? "מוזיקת הרקע מושתקת" : "מוזיקת הרקע פעילה"}
            />
          </SettingRow>

          <SettingRow title="השתקת צלילי משחק">
            <Toggle
              active={settings.sfx}
              icon="sound"
              onClick={() => toggle("sfx")}
              title={settings.sfx ? "צלילי המשחק פעילים" : "צלילי המשחק מושתקים"}
            />
          </SettingRow>

          <SettingRow title="רטט במשחק" hint="רטט קצר בפעולות במשחק, במכשירים שתומכים בכך.">
            <Toggle
              active={settings.vibration}
              icon="vibration"
              onClick={() => toggle("vibration")}
              title={settings.vibration ? "רטט מופעל" : "רטט כבוי"}
            />
          </SettingRow>

          <SettingRow title="בהירות המשחק" hint={`${settings.brightness}%`}>
            <div style={brightnessControl}>
              <SettingIcon name="brightness" muted={false} />
              <input
                type="range"
                min="70"
                max="120"
                step="5"
                value={settings.brightness}
                onChange={(event) => updateSettings({ ...settings, brightness: Number(event.target.value) })}
                style={brightnessRange}
                aria-label="בהירות המשחק"
              />
            </div>
          </SettingRow>
        </section>
      </main>
    </div>
  );
}

function SettingRow({ title, hint, children }) {
  return (
    <div style={settingRow}>
      <div>
        <h2 style={rowTitle}>{title}</h2>
        {hint && <p style={hintStyle}>{hint}</p>}
      </div>
      <div style={rowControl}>{children}</div>
    </div>
  );
}

function Toggle({ active, icon, onClick, title }) {
  return (
    <button
      type="button"
      style={{ ...iconToggle, ...(active ? iconToggleActive : {}) }}
      onClick={onClick}
      title={title}
      aria-label={title}
      aria-pressed={active}
    >
      <SettingIcon name={icon} muted={!active} />
    </button>
  );
}

function SettingIcon({ name, muted }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="25"
      height="25"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === "music" && (
        <>
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
          {muted && <path d="m4 4 16 16" />}
        </>
      )}
      {name === "sound" && (
        <>
          <path d="M11 5 6 9H3v6h3l5 4V5Z" />
          {muted ? (
            <path d="m16 9 5 6m0-6-5 6" />
          ) : (
            <>
              <path d="M15 9a5 5 0 0 1 0 6" />
              <path d="M18 6a9 9 0 0 1 0 12" />
            </>
          )}
        </>
      )}
      {name === "vibration" && (
        <>
          <rect x="7" y="3" width="10" height="18" rx="2" />
          <path d="M11 17h2" />
          {muted ? (
            <path d="m4 4 16 16" />
          ) : (
            <>
              <path d="M4 8v8" />
              <path d="M20 8v8" />
            </>
          )}
        </>
      )}
      {name === "brightness" && (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
        </>
      )}
    </svg>
  );
}

const page = {
  minHeight: "100vh",
  background: "#121212",
  color: "white",
  direction: "rtl",
  fontFamily: "Arial",
  display: "grid",
  placeItems: "center",
  padding: "18px",
  boxSizing: "border-box",
};

const stage = {
  width: "min(940px, 100%)",
  minHeight: "min(640px, calc(100vh - 36px))",
  display: "grid",
  gridTemplateRows: "auto 1fr",
  gap: "24px",
};

const header = {
  display: "grid",
  gridTemplateColumns: "130px 1fr 130px",
  alignItems: "center",
  gap: "12px",
};

const title = {
  margin: 0,
  textAlign: "center",
  color: "#ffffff",
  fontSize: "44px",
  fontWeight: 900,
};

const panel = {
  borderRadius: "12px",
  border: "2px solid #50505a",
  background: "#1c1c20",
  padding: "28px",
  display: "grid",
  alignContent: "start",
  gap: "16px",
};

const settingRow = {
  minHeight: "70px",
  borderRadius: "12px",
  border: "1px solid #70707a",
  background: "#161618",
  display: "grid",
  gridTemplateColumns: "1fr auto",
  alignItems: "center",
  gap: "16px",
  padding: "14px 18px",
};

const rowTitle = {
  margin: 0,
  fontSize: "21px",
};

const hintStyle = {
  margin: "6px 0 0",
  color: "#b8b8b8",
  fontSize: "15px",
};

const rowControl = {
  display: "flex",
  justifyContent: "flex-start",
  width: "min(220px, 42vw)",
};

const brightnessControl = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  width: "100%",
  color: "#facc15",
};

const brightnessRange = {
  flex: 1,
  minWidth: 0,
  accentColor: "#00aaff",
  cursor: "pointer",
};

const iconToggle = {
  width: "52px",
  height: "46px",
  borderRadius: "11px",
  border: "1px solid #777780",
  background: "#303037",
  color: "#dedee5",
  padding: 0,
  display: "grid",
  placeItems: "center",
  cursor: "pointer",
  transition: "background 0.16s ease, color 0.16s ease, border-color 0.16s ease",
};

const iconToggleActive = {
  background: "#123d58",
  borderColor: "#42b8f5",
  color: "#7dd3fc",
};


export default Settings;
