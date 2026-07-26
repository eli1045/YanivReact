import { useMemo } from "react";
import { useNavigate } from "react-router-dom";

const VICTORY_RESULT_KEY = "yanivVictoryResult";

const readVictoryResult = () => {
  try {
    return JSON.parse(sessionStorage.getItem(VICTORY_RESULT_KEY) || "null");
  } catch {
    return null;
  }
};

function Victory() {
  const navigate = useNavigate();
  const result = useMemo(() => readVictoryResult(), []);

  if (!result) {
    return (
      <div style={page}>
        <main style={panel}>
          <h1 style={title}>YANIV</h1>
          <p style={subtitle}>אין תוצאת משחק להצגה</p>
          <button style={primaryBtn} onClick={() => navigate("/menu")}>
            חזרה לתפריט
          </button>
        </main>
      </div>
    );
  }

  const playerWon = result.winner === result.playerName;
  const isTournament = result.mode === "tournament";
  const heading = isTournament
    ? "אלוף הטורניר"
    : playerWon
      ? "ניצחון!"
      : "המשחק הסתיים";

  const playAgainPath =
    result.mode === "machine"
      ? "/machine-game?auto=1"
      : result.mode === "online"
        ? "/online-showdown"
        : "/tournament";

  return (
    <div style={page}>
      <main style={panel}>
        <div style={badge}>{playerWon || isTournament ? "🏆" : "🂡"}</div>
        <h1 style={title}>{heading}</h1>
        <p style={subtitle}>{result.winner} ניצח במשחק</p>

        <div style={scoreGrid}>
          {Object.entries(result.scores || {}).map(([name, score]) => (
            <div
              key={name}
              style={{
                ...scoreCard,
                ...(name === result.winner ? winnerCard : {}),
              }}
            >
              <span>{name}</span>
              <strong>{score}</strong>
            </div>
          ))}
        </div>

        {result.detail && <p style={detail}>{result.detail}</p>}

        <div style={actions}>
          <button style={primaryBtn} onClick={() => navigate(playAgainPath)}>
            {isTournament ? "טורניר חדש" : "משחק חדש"}
          </button>
          <button style={secondaryBtn} onClick={() => navigate(result.returnPath || "/menu")}>
            חזרה לתפריט
          </button>
        </div>
      </main>
    </div>
  );
}

const page = {
  minHeight: "100vh",
  background: "radial-gradient(circle at center, #173b2b 0%, #121212 62%)",
  color: "white",
  direction: "rtl",
  fontFamily: "Arial",
  display: "grid",
  placeItems: "center",
  padding: "20px",
  boxSizing: "border-box",
};

const panel = {
  width: "min(620px, 100%)",
  display: "grid",
  justifyItems: "center",
  gap: "18px",
  padding: "34px 24px",
  borderRadius: "12px",
  border: "1px solid rgba(250,204,21,0.55)",
  background: "rgba(18,18,18,0.9)",
  boxShadow: "0 22px 60px rgba(0,0,0,0.35)",
  textAlign: "center",
  boxSizing: "border-box",
};

const badge = {
  width: "92px",
  height: "92px",
  borderRadius: "50%",
  display: "grid",
  placeItems: "center",
  background: "#2b2719",
  border: "2px solid #facc15",
  fontSize: "46px",
};

const title = {
  margin: 0,
  color: "#facc15",
  fontSize: "clamp(40px, 9vw, 72px)",
  fontWeight: 900,
  letterSpacing: 0,
};

const subtitle = {
  margin: 0,
  color: "#e5e7eb",
  fontSize: "20px",
  fontWeight: 700,
};

const scoreGrid = {
  width: "100%",
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
  gap: "12px",
};

const scoreCard = {
  display: "grid",
  gap: "8px",
  padding: "16px",
  borderRadius: "10px",
  background: "#232328",
  border: "1px solid #4b5563",
};

const winnerCard = {
  background: "#14352c",
  borderColor: "#22c55e",
};

const detail = {
  margin: 0,
  color: "#cbd5e1",
};

const actions = {
  display: "flex",
  gap: "12px",
  justifyContent: "center",
  flexWrap: "wrap",
};

const primaryBtn = {
  minWidth: "150px",
  height: "44px",
  borderRadius: "10px",
  border: "none",
  background: "#0078ff",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

const secondaryBtn = {
  ...primaryBtn,
  background: "#50505f",
};

export default Victory;
