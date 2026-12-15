import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import BackButton from "../components/BackButton";
import { useAuth } from "../hooks/useAuth";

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
  const [finalResult, setFinalResult] = useState(readFinalResult);

  useEffect(() => {
    if (finalResult) localStorage.removeItem(TOURNAMENT_RESULT_KEY);
  }, [finalResult]);

  const startNewTournament = () => {
    localStorage.removeItem(TOURNAMENT_RESULT_KEY);
    setFinalResult(null);
    navigate("/menu");
  };

  if (user.isGuest) {
    return (
      <div style={page}>
        <main style={stage}>
          <header style={header}>
            <BackButton onClick={() => navigate("/menu")} label="חזרה לתפריט" />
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
          <BackButton onClick={() => navigate("/menu")} label="חזרה לתפריט" />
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
              <button style={primaryBtn} onClick={startNewTournament}>
                טורניר חדש
              </button>
            </>
          ) : (
            <>
              <h2 style={sectionTitle}>מבנה הטורניר</h2>
              <p style={hint}>
                ארבעה שחקנים מתחלקים לשני חצאי גמר. שני המנצחים נפגשים בחדר הגמר.
              </p>
              <button style={primaryBtn} onClick={() => navigate("/menu")}>
                חזרה לתפריט
              </button>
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
