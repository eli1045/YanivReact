import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { API_BASE_URL } from "../services/api";
import defaultProfileImage from "../assets/default_profile.jpg";
import { getGuestOnlineName } from "../utils/guestPlayer";
import SettingsButton from "../components/SettingsButton";
import { releaseAuthSession } from "../services/authSession";

function Menu() {
  const navigate = useNavigate();
  const { user, setUser } = useAuth();
  const [matchmakingRoom, setMatchmakingRoom] = useState(null);
  const [matchmakingStatus, setMatchmakingStatus] = useState("");
  const [isMatchmaking, setIsMatchmaking] = useState(false);
  const [isTournamentMatching, setIsTournamentMatching] = useState(false);
  const [tournamentStatus, setTournamentStatus] = useState("");
  const [tournamentWaitingPlayers, setTournamentWaitingPlayers] = useState(1);
  const avatarSource = user.profileImage;

  const logout = () => {
    releaseAuthSession(user);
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
    if (isMatchmaking || isTournamentMatching) return;

    const onlinePlayerName = user.isGuest
      ? getGuestOnlineName()
      : user.username;

    setIsMatchmaking(true);
    setMatchmakingStatus("מחפשים יריב...");
    setTournamentStatus("");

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

  const startTournamentMatchmaking = () => {
    if (isMatchmaking || isTournamentMatching) return;
    setTournamentWaitingPlayers(1);
    setTournamentStatus("מחפשים שחקנים לטורניר...");
    setMatchmakingStatus("");
    setIsTournamentMatching(true);
  };

  useEffect(() => {
    if (!isTournamentMatching) return undefined;

    let isCancelled = false;
    let requestInFlight = false;

    const requestTournamentMatch = async () => {
      if (requestInFlight) return;
      requestInFlight = true;

      try {
        const response = await fetch(`${API_BASE_URL}/matchmaking/tournament`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: user.username }),
        });
        const data = await response.json();

        if (isCancelled) return;
        if (!response.ok) {
          setTournamentStatus(data.message || "לא הצלחנו להיכנס לטורניר");
          setIsTournamentMatching(false);
          return;
        }

        if (data.room?.code) {
          const params = new URLSearchParams({
            room: data.room.code,
            tournamentId: data.room.tournamentId,
            stage: data.room.tournamentStage,
            match: String(data.room.tournamentMatchIndex),
          });
          navigate(`/online-showdown?${params.toString()}`);
          return;
        }

        const waiting = data.waitingPlayers || 1;
        setTournamentWaitingPlayers(waiting);
        setTournamentStatus(`מחכים לשחקנים נוספים לטורניר · ${waiting}/4`);
      } catch {
        if (!isCancelled) {
          setTournamentStatus("אין חיבור לשרת כרגע");
          setIsTournamentMatching(false);
        }
      } finally {
        requestInFlight = false;
      }
    };

    requestTournamentMatch();
    const interval = setInterval(requestTournamentMatch, 2500);

    return () => {
      isCancelled = true;
      clearInterval(interval);
    };
  }, [isTournamentMatching, navigate, user.username]);

  return (
    <div style={page}>
      <main style={stage}>
        <header style={topBar}>
          <button
            style={{ ...profileButton, ...(user.isGuest ? disabledProfileButton : {}) }}
            onClick={() => navigate("/profile")}
            disabled={user.isGuest}
            title={user.isGuest ? "הפרופיל זמין למשתמשים רשומים" : "פרופיל"}
            aria-label="פרופיל"
          >
            <img src={avatarSource || defaultProfileImage} alt="" style={avatarImg} />
          </button>

          <div style={hello}>
            שלום, {user.firstName || user.username} {user.isGuest ? "(אורח)" : ""}
          </div>

          <button
            onClick={logout}
            style={logoutBtn}
            title="התנתקות"
            aria-label="התנתקות"
          >
            <svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5" />
              <path d="M9 7l-5 5 5 5" />
              <path d="M4 12h12" />
            </svg>
          </button>
        </header>

        <section style={center}>
          <h1 style={title}>YANIV</h1>

          <div style={buttonStack}>
            <button
              style={onlineBtn}
              onClick={startOnlineMatchmaking}
              disabled={isMatchmaking || isTournamentMatching}
            >
              <span style={buttonIcon}>⚔️</span>
              {isMatchmaking ? "מחפש יריב..." : "Online ShowDown"}
            </button>

            <button
              style={machineBtn}
              onClick={() => navigate("/machine-game?auto=1")}
            >
              <span style={buttonIcon}>👾</span>
              Machine Game
            </button>

            <button
              style={tournamentBtn}
              onClick={() => requireRegisteredUser(startTournamentMatchmaking)}
              disabled={isMatchmaking || isTournamentMatching}
            >
              <span style={buttonIcon}>🏆</span>
              {isTournamentMatching
                ? `מחכים לשחקנים · ${tournamentWaitingPlayers}/4`
                : "Online Tournament"}
            </button>
          </div>

          {import.meta.env.DEV && !user.isGuest && user.username?.toLowerCase() === "eli1045" && (
            <button style={adminUsersButton} onClick={() => navigate("/admin/users")}>ניהול משתמשים</button>
          )}

          {matchmakingStatus && (
            <div style={matchmakingBox}>{matchmakingStatus}</div>
          )}
          {tournamentStatus && (
            <div style={matchmakingBox}>{tournamentStatus}</div>
          )}
        </section>

        <footer style={bottomBar}>
          <SettingsButton onClick={() => navigate("/settings")} />

          <button
            style={instructionsBtn}
            onClick={() => navigate("/instructions")}
            title="הוראות"
            aria-label="הוראות"
          >
            <span style={instructionIcon}>!</span>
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
  padding: 0,
  background: "#232328",
  color: "white",
  cursor: "pointer",
  overflow: "hidden",
  display: "grid",
  placeItems: "center",
  boxSizing: "border-box",
};

const disabledProfileButton = {
  cursor: "not-allowed",
  opacity: 0.65,
};

const avatarImg = {
  display: "block",
  width: "100%",
  height: "100%",
  objectFit: "cover",
  borderRadius: "50%",
};

const hello = {
  justifySelf: "center",
  color: "#d6d6d6",
  fontSize: "20px",
};

const logoutBtn = {
  width: "50px",
  height: "50px",
  borderRadius: "12px",
  border: "1px solid #ffffff",
  background: "#8c2828",
  color: "white",
  padding: 0,
  display: "grid",
  placeItems: "center",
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

const buttonStack = {
  width: "min(320px, 100%)",
  display: "grid",
  gap: "14px",
};

const adminUsersButton = { border: "1px solid #777", borderRadius: "9px", background: "#222", color: "white", padding: "9px 15px", cursor: "pointer" };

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

const instructionsBtn = {
  width: "50px",
  height: "50px",
  borderRadius: "12px",
  border: "2px solid #8f8f8f",
  background: "#1c1c1e",
  color: "white",
  padding: 0,
  display: "grid",
  placeItems: "center",
  cursor: "pointer",
};

const instructionIcon = {
  width: "30px",
  height: "30px",
  border: "2px solid white",
  borderRadius: "50%",
  display: "grid",
  placeItems: "center",
  fontSize: "21px",
  fontWeight: "bold",
  lineHeight: 1,
  boxSizing: "border-box",
};

export default Menu;
