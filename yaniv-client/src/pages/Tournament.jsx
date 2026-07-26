import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { API_BASE_URL } from "../services/api";

const TOURNAMENT_RESULT_KEY = "yanivTournamentMatchResult";

const readFinalResult = () => {
  try {
    const result = JSON.parse(localStorage.getItem(TOURNAMENT_RESULT_KEY) || "null");

    if (result?.stage === "final" && result?.winner) {
      return result;
    }
  } catch {
    return null;
  }

  return null;
};

function Tournament() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [message, setMessage] = useState("מכינים שידוך טורניר...");
  const [waitingPlayers, setWaitingPlayers] = useState(1);
  const [neededPlayers, setNeededPlayers] = useState(4);
  const [isMatching, setIsMatching] = useState(false);
  const [finalResult, setFinalResult] = useState(readFinalResult);

  const requestTournamentMatch = useCallback(async () => {
    if (user.isGuest || finalResult) return;

    setIsMatching(true);

    try {
      const response = await fetch(`${API_BASE_URL}/matchmaking/tournament`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username: user.username }),
      });
      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "לא הצלחנו להיכנס לטורניר");
        setIsMatching(false);
        return;
      }

      if (data.room?.code) {
        const params = new URLSearchParams({
          room: data.room.code,
          tournamentId: data.room.tournamentId,
          stage: data.room.tournamentStage,
          match: String(data.room.tournamentMatchIndex),
        });

        navigate(`/online-showdown?${params.toString()}`, { replace: true });
        return;
      }

      setWaitingPlayers(data.waitingPlayers || 1);
      setNeededPlayers(data.neededPlayers || 4);
      setMessage("מחכים לשחקנים נוספים...");
    } catch {
      setMessage("אין חיבור לשרת כרגע");
      setIsMatching(false);
    }
  }, [finalResult, navigate, user.isGuest, user.username]);

  useEffect(() => {
    if (finalResult) {
      localStorage.removeItem(TOURNAMENT_RESULT_KEY);
      return undefined;
    }

    if (user.isGuest) return undefined;

    const firstRun = setTimeout(requestTournamentMatch, 0);
    const interval = setInterval(requestTournamentMatch, 2500);

    return () => {
      clearTimeout(firstRun);
      clearInterval(interval);
    };
  }, [finalResult, requestTournamentMatch, user.isGuest]);

  const resetTournament = () => {
    setFinalResult(null);
    setMessage("מכינים שידוך טורניר...");
    setWaitingPlayers(1);
    setNeededPlayers(4);
  };

  if (user.isGuest) {
    return (
      <div style={page}>
        <main style={stage}>
          <header style={header}>
            <button style={backBtn} onClick={() => navigate("/menu")}>
              חזרה
            </button>
            <h1 style={title}>Online Tournament</h1>
            <span />
          </header>

          <section style={panel}>
            <h2 style={sectionTitle}>צריך להתחבר</h2>
            <p style={hint}>טורניר אונליין זמין לשחקנים רשומים בלבד.</p>
            <button style={primaryBtn} onClick={() => navigate("/login")}>
              מעבר להתחברות
            </button>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div style={page}>
      <main style={stage}>
        <header style={header}>
          <button style={backBtn} onClick={() => navigate("/menu")}>
            חזרה
          </button>
          <h1 style={title}>Online Tournament</h1>
          <span />
        </header>

        <section style={panel}>
          <div style={tournamentIcon}>🏆</div>

          {finalResult ? (
            <>
              <h2 style={sectionTitle}>הטורניר הסתיים</h2>
              <div style={winnerBox}>
                <span>אלוף הטורניר</span>
                <strong>{finalResult.winner}</strong>
              </div>
              <button style={primaryBtn} onClick={resetTournament}>
                טורניר חדש
              </button>
            </>
          ) : (
            <>
              <h2 style={sectionTitle}>שידוך אוטומטי</h2>
              <p style={hint}>
                מחכים לארבעה שחקנים. ברגע שהשיבוץ מוכן תעברו ישר לחצי הגמר.
              </p>

              <div style={progressWrap}>
                {Array.from({ length: neededPlayers }).map((_, index) => (
                  <span
                    key={index}
                    style={{
                      ...progressDot,
                      ...(index < waitingPlayers ? progressDotActive : {}),
                    }}
                  />
                ))}
              </div>

              <div style={statusBox}>
                <strong>{message}</strong>
                <span>
                  {Math.min(waitingPlayers, neededPlayers)}/{neededPlayers} שחקנים
                </span>
              </div>

              {!isMatching && (
                <button style={primaryBtn} onClick={requestTournamentMatch}>
                  נסה שוב
                </button>
              )}
            </>
          )}
        </section>
      </main>
    </div>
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
  width: "min(880px, 100%)",
  minHeight: "min(620px, calc(100vh - 36px))",
  display: "grid",
  gridTemplateRows: "auto 1fr",
  gap: "18px",
};

const header = {
  display: "grid",
  gridTemplateColumns: "120px 1fr 120px",
  alignItems: "center",
  gap: "12px",
};

const title = {
  margin: 0,
  textAlign: "center",
  color: "#00aaff",
  fontSize: "clamp(34px, 7vw, 58px)",
  fontWeight: 900,
  letterSpacing: 0,
};

const backBtn = {
  height: "42px",
  borderRadius: "10px",
  border: "1px solid #ffffff",
  background: "#50505f",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

const panel = {
  alignSelf: "center",
  justifySelf: "center",
  width: "min(560px, 100%)",
  display: "grid",
  justifyItems: "center",
  gap: "16px",
  padding: "28px 22px",
  borderRadius: "12px",
  border: "1px solid #5f5f6a",
  background: "#1c1c20",
  textAlign: "center",
  boxSizing: "border-box",
};

const tournamentIcon = {
  width: "82px",
  height: "82px",
  display: "grid",
  placeItems: "center",
  borderRadius: "50%",
  background: "#2b2719",
  border: "2px solid #facc15",
  fontSize: "42px",
};

const sectionTitle = {
  margin: 0,
  color: "#facc15",
  fontSize: "28px",
};

const hint = {
  margin: 0,
  color: "#e2e8f0",
  fontSize: "17px",
  lineHeight: 1.55,
};

const progressWrap = {
  display: "flex",
  justifyContent: "center",
  gap: "10px",
};

const progressDot = {
  width: "18px",
  height: "18px",
  borderRadius: "50%",
  background: "#35353c",
  border: "1px solid #6b7280",
};

const progressDotActive = {
  background: "#32b478",
  borderColor: "#86efac",
  boxShadow: "0 0 0 4px rgba(50,180,120,0.18)",
};

const statusBox = {
  width: "min(360px, 100%)",
  minHeight: "66px",
  display: "grid",
  placeItems: "center",
  gap: "5px",
  padding: "12px",
  borderRadius: "10px",
  background: "#2b2719",
  border: "1px solid #8c7a22",
  color: "#fef3c7",
  boxSizing: "border-box",
};

const winnerBox = {
  width: "min(360px, 100%)",
  display: "grid",
  gap: "8px",
  padding: "18px",
  borderRadius: "12px",
  background: "#2b2719",
  border: "1px solid #facc15",
  color: "#fef3c7",
  boxSizing: "border-box",
  fontSize: "18px",
};

const primaryBtn = {
  minWidth: "190px",
  minHeight: "48px",
  borderRadius: "12px",
  border: "2px solid #ffffff",
  background: "#8c5adc",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

export default Tournament;
