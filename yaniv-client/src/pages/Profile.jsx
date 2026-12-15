import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import BackButton from "../components/BackButton";
import { API_BASE_URL } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import defaultProfileImage from "../assets/default_profile.jpg";

const MACHINE_STATS_KEY = "yanivMachineStats";

const readMachineStats = () => {
  return JSON.parse(localStorage.getItem(MACHINE_STATS_KEY) || "{}");
};

function Profile() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [stats, setStats] = useState(readMachineStats);
  const [statsSource, setStatsSource] = useState("local");
  const displayName = useMemo(() => {
    const fullName = `${user.firstName || ""} ${user.lastName || ""}`.trim();
    return fullName || user.username;
  }, [user]);

  useEffect(() => {
    if (!user?.id || user.isGuest) return;

    const loadServerStats = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/users/${user.id}/stats`);
        const data = await response.json();

        if (!response.ok) {
          setStatsSource("local");
          return;
        }

        setStats(data.stats || {});
        setStatsSource("server");
      } catch {
        setStats(readMachineStats());
        setStatsSource("local");
      }
    };

    loadServerStats();
  }, [user]);

  return (
    <div style={page}>
      <main style={shell}>
        <header style={header}>
          <BackButton onClick={() => navigate("/menu")} label="חזרה לתפריט" />

          <div style={headerCenter}>
            <h1 style={title}>הפרופיל שלי</h1>
            <p style={subtitle}>{user.isGuest ? "משתמש אורח" : `@${user.username}`}</p>
          </div>

          {!user.isGuest ? (
            <button style={editBtn} onClick={() => navigate("/profile/edit")}>
              עריכת פרופיל
            </button>
          ) : (
            <span />
          )}
        </header>

        <section style={grid}>
          <section style={panel}>
            <div style={profileTop}>
              <div style={avatarWrap}>
                <img
                  style={avatarImg}
                  src={user.profileImage || defaultProfileImage}
                  alt=""
                />
              </div>

              <div style={profileNameBox}>
                <h2 style={name}>{displayName}</h2>
                <p style={muted}>{user.isGuest ? "אין פרטים שמורים לאורח" : "פרטים אישיים"}</p>
              </div>
            </div>

            <div style={detailsBox}>
              <Detail label="תעודת זהות" value={user.identityNumber || "-"} />
              <Detail label="שם פרטי" value={user.firstName || "-"} />
              <Detail label="שם משפחה" value={user.lastName || "-"} />
              <Detail label="תאריך לידה" value={user.birthDate || "-"} />
              <Detail label="אימייל" value={user.email || "-"} />
              <Detail label="טלפון" value={user.phone || "-"} />
            </div>
          </section>

          <section style={panel}>
            <h2 style={sectionTitle}>סטטיסטיקות</h2>
            <p style={statsHint}>
              {statsSource === "server"
                ? "נתונים שמורים במסד הנתונים"
                : "נתונים מקומיים מהמכשיר הזה"}
            </p>

            <div style={statsGrid}>
              <Stat label="משחקים" value={stats.games || 0} />
              <Stat label="ניצחונות" value={stats.wins || 0} />
              <Stat label="הפסדים" value={stats.losses || 0} />
              <Stat label="אחוז ניצחון" value={`${stats.winRate || 0}%`} />
              <Stat label="מול מחשב" value={stats.machineGames || 0} />
              <Stat label="אונליין" value={stats.onlineGames || 0} />
              <Stat label="שיא ניקוד" value={stats.bestScore ?? "-"} />
            </div>

            {stats.recentGames?.length > 0 && (
              <div style={recentBox}>
                <h3 style={recentTitle}>משחקים אחרונים</h3>
                {stats.recentGames.map((game, index) => (
                  <div key={`${game.playedAt}-${index}`} style={recentRow}>
                    <span>{game.mode === "online" ? "אונליין" : "מחשב"}</span>
                    <span>
                      {game.playerUsername} {game.playerScore}:{game.opponentScore}{" "}
                      {game.opponentUsername}
                    </span>
                    <strong>{game.winnerUsername} ניצח</strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        </section>
      </main>
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div style={detailRow}>
      <span style={detailLabel}>{label}</span>
      <span style={detailValue}>{value}</span>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div style={statCard}>
      <span style={statValue}>{value}</span>
      <span style={statLabel}>{label}</span>
    </div>
  );
}

const page = {
  minHeight: "100vh",
  background: "#121212",
  color: "white",
  fontFamily: "Arial",
  direction: "rtl",
  padding: "24px",
  boxSizing: "border-box",
};

const shell = {
  width: "min(1080px, 100%)",
  margin: "0 auto",
};

const header = {
  display: "grid",
  gridTemplateColumns: "120px 1fr 140px",
  alignItems: "center",
  gap: "16px",
  marginBottom: "22px",
};

const headerCenter = {
  textAlign: "center",
  minWidth: 0,
};

const title = {
  margin: 0,
  color: "#00aaff",
  fontSize: "clamp(32px, 6vw, 48px)",
  fontWeight: 900,
  letterSpacing: 0,
};

const subtitle = {
  margin: "6px 0 0",
  color: "#cbd5e1",
};

const grid = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 330px), 1fr))",
  gap: "20px",
  alignItems: "start",
};

const panel = {
  background: "#1c1c20",
  border: "1px solid #5f5f6a",
  borderRadius: "8px",
  padding: "24px",
  boxShadow: "0 18px 40px rgba(0,0,0,0.28)",
  boxSizing: "border-box",
};

const profileTop = {
  display: "flex",
  alignItems: "center",
  gap: "18px",
  flexWrap: "wrap",
  marginBottom: "22px",
};

const profileNameBox = {
  minWidth: 0,
};

const avatarWrap = {
  width: "118px",
  height: "118px",
  borderRadius: "50%",
  background: "#232328",
  border: "2px solid #78b8ff",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  overflow: "hidden",
  flex: "0 0 auto",
};

const avatarImg = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
};

const name = {
  margin: "0 0 8px",
  fontSize: "28px",
  overflowWrap: "anywhere",
};

const muted = {
  color: "#94a3b8",
  margin: 0,
};

const detailsBox = {
  display: "grid",
  gap: "12px",
};

const detailRow = {
  display: "flex",
  justifyContent: "space-between",
  gap: "14px",
  borderBottom: "1px solid rgba(255,255,255,0.1)",
  paddingBottom: "10px",
};

const detailLabel = {
  color: "#94a3b8",
  fontWeight: "bold",
};

const detailValue = {
  color: "white",
  textAlign: "left",
  overflowWrap: "anywhere",
};

const backBtn = {
  minHeight: "42px",
  borderRadius: "10px",
  border: "1px solid #ffffff",
  background: "#50505f",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

const editBtn = {
  ...backBtn,
  background: "#0078ff",
};

const sectionTitle = {
  margin: "0 0 16px",
  color: "#facc15",
  fontSize: "24px",
};

const statsHint = {
  margin: "-8px 0 14px",
  color: "#94a3b8",
  fontSize: "14px",
};

const statsGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "10px",
};

const statCard = {
  minHeight: "82px",
  display: "grid",
  alignContent: "center",
  padding: "16px",
  borderRadius: "8px",
  background: "#27272f",
  border: "1px solid rgba(255,255,255,0.1)",
  boxSizing: "border-box",
};

const statValue = {
  display: "block",
  color: "#facc15",
  fontSize: "28px",
  fontWeight: "bold",
  overflowWrap: "anywhere",
};

const statLabel = {
  color: "#cbd5e1",
  fontSize: "14px",
};

const recentBox = {
  marginTop: "18px",
  display: "grid",
  gap: "10px",
};

const recentTitle = {
  margin: 0,
  fontSize: "18px",
  color: "#facc15",
};

const recentRow = {
  display: "grid",
  gridTemplateColumns: "72px 1fr auto",
  gap: "10px",
  alignItems: "center",
  padding: "10px",
  borderRadius: "8px",
  background: "#27272f",
  color: "#e2e8f0",
  fontSize: "13px",
};

export default Profile;
