import { useState } from "react";
import { useNavigate } from "react-router-dom";

const SETTINGS_KEY = "yanivSettings";
const SETTINGS_EVENT = "yanivSettingsChanged";

const readSettings = () => {
  try {
    return {
      music: "classic",
      muted: false,
      sfx: true,
      ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"),
    };
  } catch {
    return {
      music: "classic",
      muted: false,
      sfx: true,
    };
  }
};

function Settings() {
  const navigate = useNavigate();
  const [settings, setSettings] = useState(readSettings);

  const updateSettings = (nextSettings) => {
    setSettings(nextSettings);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(nextSettings));
    window.dispatchEvent(new Event(SETTINGS_EVENT));
  };

  const chooseMusic = (music) => {
    updateSettings({
      ...settings,
      music,
    });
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
          <button style={backBtn} onClick={() => navigate("/menu")}>
            חזרה
          </button>
          <h1 style={title}>הגדרות</h1>
          <button style={saveBtn} onClick={() => navigate("/menu")}>
            שמור
          </button>
        </header>

        <section style={panel}>
          <SettingRow title="מוזיקת רקע">
            <div style={optionsGrid}>
              <Choice active={settings.music === "classic"} onClick={() => chooseMusic("classic")}>
                קלאסי
              </Choice>
              <Choice active={settings.music === "quiet"} onClick={() => chooseMusic("quiet")}>
                רגוע
              </Choice>
              <Choice active={settings.music === "none"} onClick={() => chooseMusic("none")}>
                ללא
              </Choice>
            </div>
          </SettingRow>

          <SettingRow title="השתקה" hint="מכבה מוזיקה וצלילים במשחק.">
            <Toggle on={settings.muted} onClick={() => toggle("muted")} />
          </SettingRow>

          <SettingRow title="צלילי משחק" hint="צלילי קלפים, כפתורים וסיום סיבוב.">
            <Toggle on={settings.sfx !== false} onClick={() => toggle("sfx")} />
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

function Choice({ active, onClick, children }) {
  return (
    <button style={{ ...choiceBtn, ...(active ? choiceActive : {}) }} onClick={onClick}>
      {children}
    </button>
  );
}

function Toggle({ on, onClick }) {
  return (
    <button style={toggleTrack} onClick={onClick} title={on ? "פעיל" : "כבוי"}>
      <span style={{ ...toggleKnob, ...(on ? toggleKnobOn : {}) }} />
    </button>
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
  minWidth: "180px",
};

const optionsGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "8px",
};

const choiceBtn = {
  height: "38px",
  borderRadius: "10px",
  border: "1px solid #9a9a9a",
  background: "#2d2d35",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

const choiceActive = {
  background: "#00aaff",
  borderColor: "#ffffff",
};

const toggleTrack = {
  width: "74px",
  height: "38px",
  borderRadius: "999px",
  border: "2px solid #8a8a8a",
  background: "#37373d",
  padding: "3px",
  cursor: "pointer",
};

const toggleKnob = {
  display: "block",
  width: "28px",
  height: "28px",
  borderRadius: "50%",
  background: "#c85050",
  transition: "transform 0.16s ease",
};

const toggleKnobOn = {
  background: "#3cdc96",
  transform: "translateX(-32px)",
};

const baseTopBtn = {
  height: "42px",
  borderRadius: "10px",
  border: "1px solid #ffffff",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

const backBtn = {
  ...baseTopBtn,
  background: "#50505f",
};

const saveBtn = {
  ...baseTopBtn,
  background: "#008cff",
};

export default Settings;
