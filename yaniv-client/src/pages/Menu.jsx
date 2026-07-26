import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { API_BASE_URL } from "../services/api";
import defaultProfileImage from "../assets/default_profile.jpg";
import { getGuestOnlineName } from "../utils/guestPlayer";

function Menu() {
  const navigate = useNavigate();
  const { user, setUser } = useAuth();
  const [matchmakingRoom, setMatchmakingRoom] = useState(null);
  const [matchmakingStatus, setMatchmakingStatus] = useState("");
  const [isMatchmaking, setIsMatchmaking] = useState(false);
  const machineStats = JSON.parse(
    localStorage.getItem("yanivMachineStats") || "{}"
  );
  const hasMachineStats = (machineStats.games || 0) > 0;
  const avatarSource = user.profileImage;

  const logout = () => {
    localStorage.removeItem("user");

    setUser({
      username: "Guest",
      isGuest: true,
    });

    navigate("/");
  };

  const requireRegisteredUser = (targetAction) => {
    if (!user.isGuest) {
      targetAction();
      return;
    }

    setMatchmakingRoom(null);
    setIsMatchmaking(false);
    setMatchmakingStatus("כדי לשחק בטורניר צריך להתחבר או להירשם");
  };

  const startOnlineMatchmaking = async () => {
    if (isMatchmaking) return;

    const onlinePlayerName = user.isGuest
      ? getGuestOnlineName()
      : user.username;

    setIsMatchmaking(true);
    setMatchmakingStatus("מחפשים יריב...");

    try {
      const response = await fetch(`${API_BASE_URL}/matchmaking/showdown`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username: onlinePlayerName }),
      });
      const data = await response.json();

      if (!response.ok) {
        setMatchmakingStatus(data.message || "לא הצלחנו להתחיל שידוך");
        setIsMatchmaking(false);
        return;
      }

      if (data.room?.status === "playing") {
        navigate(`/online-showdown?room=${data.room.code}`);
        return;
      }

      setMatchmakingRoom(data.room);
      setMatchmakingStatus("מחכים לשחקן נוסף...");
    } catch {
      setMatchmakingStatus("אין חיבור לשרת כרגע");
      setIsMatchmaking(false);
    }
  };

  useEffect(() => {
    if (!matchmakingRoom?.code || matchmakingRoom.status === "playing") {
      return undefined;
    }

    const interval = setInterval(async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/rooms/${
            matchmakingRoom.code
          }?username=${encodeURIComponent(
            user.isGuest ? getGuestOnlineName() : user.username
          )}`
        );
        const data = await response.json();

        if (response.ok && data.room?.status === "playing") {
          navigate(`/online-showdown?room=${data.room.code}`);
        }
      } catch {
        setMatchmakingStatus("אין חיבור לשרת כרגע");
        setIsMatchmaking(false);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [matchmakingRoom, navigate, user.isGuest, user.username]);

  return (
    <div style={page}>
      <main style={stage}>
        <header style={topBar}>
          <button
            style={profileButton}
            onClick={() => (user.isGuest ? null : navigate("/profile"))}
            title="פרופיל"
          >
            <img src={avatarSource || defaultProfileImage} alt="" style={avatarImg} />
          </button>

          <div style={hello}>
            שלום, {user.username} {user.isGuest ? "(אורח)" : ""}
          </div>

          <button onClick={logout} style={logoutBtn}>
            התנתקות
          </button>
        </header>

        <section style={center}>
          <h1 style={title}>YANIV</h1>

          {hasMachineStats && (
            <div style={quickStats}>
              מול מחשב: {machineStats.wins || 0} ניצחונות /{" "}
              {machineStats.losses || 0} הפסדים
            </div>
          )}

          <div style={buttonStack}>
            <button
              style={onlineBtn}
              onClick={startOnlineMatchmaking}
              disabled={isMatchmaking}
            >
              <span style={buttonIcon}>🌐</span>
              {isMatchmaking ? "מחפש יריב..." : "Online ShowDown"}
            </button>

            <button
              style={machineBtn}
              onClick={() => navigate("/machine-game?auto=1")}
            >
              <span style={buttonIcon}>🃏</span>
              Machine Game
            </button>

            <button
              style={tournamentBtn}
              onClick={() =>
                requireRegisteredUser(() => navigate("/tournament"))
              }
            >
              <span style={buttonIcon}>🏆</span>
              Online Tournament
            </button>
          </div>

          {matchmakingStatus && (
            <div style={matchmakingBox}>{matchmakingStatus}</div>
          )}
        </section>

        <footer style={bottomBar}>
          <button style={settingsBtn} onClick={() => navigate("/settings")} title="הגדרות">
            ⚙
          </button>

          <button style={instructionsBtn} onClick={() => navigate("/instructions")}>
            הוראות
          </button>
        </footer>
      </main>
    </div>
  );
}

const page = {
  minHeight: "100vh",
  background: "#141414",
  color: "white",
  display: "grid",
  placeItems: "center",
  fontFamily: "Arial",
  direction: "rtl",
  padding: "18px",
  boxSizing: "border-box",
};

const stage = {
  width: "min(940px, 100%)",
  minHeight: "min(640px, calc(100vh - 36px))",
  position: "relative",
  display: "grid",
  gridTemplateRows: "auto 1fr auto",
};

const topBar = {
  display: "grid",
  gridTemplateColumns: "72px 1fr auto",
  alignItems: "center",
  gap: "14px",
};

const profileButton = {
  width: "64px",
  height: "64px",
  borderRadius: "50%",
  border: "2px solid #78b8ff",
  background: "#232328",
  color: "white",
  fontSize: "28px",
  cursor: "pointer",
  overflow: "hidden",
};

const avatarImg = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
};

const hello = {
  justifySelf: "center",
  color: "#d6d6d6",
  fontSize: "20px",
};

const logoutBtn = {
  minWidth: "105px",
  height: "42px",
  borderRadius: "10px",
  border: "1px solid #ffffff",
  background: "#8c2828",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

const center = {
  display: "grid",
  alignContent: "center",
  justifyItems: "center",
  gap: "18px",
};

const title = {
  margin: 0,
  color: "#00aaff",
  fontSize: "clamp(56px, 11vw, 86px)",
  fontWeight: 900,
  letterSpacing: 0,
};

const quickStats = {
  width: "min(320px, 100%)",
  padding: "10px 12px",
  borderRadius: "8px",
  background: "#272727",
  border: "1px solid #8c7a22",
  color: "#ffe89a",
  textAlign: "center",
  fontSize: "15px",
  fontWeight: "bold",
};

const buttonStack = {
  width: "min(320px, 100%)",
  display: "grid",
  gap: "14px",
};

const baseBtn = {
  height: "58px",
  borderRadius: "12px",
  border: "2px solid #ffffff",
  color: "white",
  fontSize: "18px",
  fontWeight: "bold",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "10px",
};

const buttonIcon = {
  fontSize: "24px",
};

const onlineBtn = {
  ...baseBtn,
  background: "#8c5adc",
};

const machineBtn = {
  ...baseBtn,
  background: "#0078ff",
};

const tournamentBtn = {
  ...baseBtn,
  background: "#32b478",
};

const matchmakingBox = {
  width: "min(320px, 100%)",
  minHeight: "42px",
  display: "grid",
  placeItems: "center",
  padding: "8px 12px",
  borderRadius: "10px",
  background: "#2b2719",
  border: "1px solid #8c7a22",
  color: "#fef3c7",
  fontWeight: "bold",
  textAlign: "center",
  boxSizing: "border-box",
};

const bottomBar = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  paddingBottom: "4px",
};

const settingsBtn = {
  width: "50px",
  height: "50px",
  borderRadius: "12px",
  border: "2px solid #8f8f8f",
  background: "#232328",
  color: "white",
  fontSize: "24px",
  cursor: "pointer",
};

const instructionsBtn = {
  minWidth: "112px",
  height: "46px",
  borderRadius: "10px",
  border: "1px solid #ffffff",
  background: "#40404a",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

export default Menu;
