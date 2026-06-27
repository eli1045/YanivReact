import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Menu() {
  const navigate = useNavigate();
  const { user, setUser } = useAuth();

  const logout = () => {
    localStorage.removeItem("user");

    setUser({
      username: "Guest",
      isGuest: true,
    });

    navigate("/");
  };

  return (
    <div style={page}>
      <div style={topBar}>
        <div style={userBox}>
          שלום, {user.username} {user.isGuest ? "(אורח)" : ""}
        </div>

        <button onClick={logout} style={logoutBtn} title="התנתקות">
          🚪
        </button>
      </div>

      <div style={card}>
        <div style={logoCircle}>🂡</div>

        <h1 style={title}>YANIV</h1>
        <p style={subtitle}>בחר מצב משחק</p>

        <button style={mainBtn} onClick={() => navigate("/machine-game")}>
          משחק מול מחשב
        </button>

        <button style={mainBtn} onClick={() => navigate("/online-showdown")}>
          משחק אונליין
        </button>

        <button style={disabledBtn} onClick={() => alert("נבנה בהמשך")}>
          טורניר אונליין
        </button>

        <button style={secondaryBtn} onClick={() => navigate("/profile")}>
          פרופיל
        </button>

        <button style={secondaryBtn} onClick={() => navigate("/instructions")}>
          הוראות
        </button>
      </div>
    </div>
  );
}

const page = {
  minHeight: "100vh",
  background:
    "radial-gradient(circle at top, #334155, #0f172a 55%, #020617)",
  color: "white",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  fontFamily: "Arial",
  direction: "rtl",
  padding: "20px",
  boxSizing: "border-box",
};

const topBar = {
  position: "absolute",
  top: "20px",
  right: "20px",
  left: "20px",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
};

const userBox = {
  fontSize: "17px",
  background: "rgba(15, 23, 42, 0.85)",
  padding: "11px 17px",
  borderRadius: "14px",
  border: "1px solid rgba(255,255,255,0.14)",
};

const logoutBtn = {
  fontSize: "23px",
  background: "rgba(15, 23, 42, 0.85)",
  color: "white",
  border: "1px solid rgba(255,255,255,0.18)",
  borderRadius: "14px",
  padding: "9px 15px",
  cursor: "pointer",
};

const card = {
  width: "390px",
  background: "rgba(15, 23, 42, 0.92)",
  padding: "38px",
  borderRadius: "28px",
  display: "flex",
  flexDirection: "column",
  gap: "13px",
  boxShadow: "0 20px 45px rgba(0,0,0,0.45)",
  border: "1px solid rgba(255,255,255,0.12)",
};

const logoCircle = {
  width: "84px",
  height: "84px",
  borderRadius: "50%",
  background: "linear-gradient(135deg, #2563eb, #38bdf8)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "46px",
  margin: "0 auto 5px",
};

const title = {
  fontSize: "50px",
  margin: "0",
  textAlign: "center",
  letterSpacing: "3px",
};

const subtitle = {
  color: "#cbd5e1",
  textAlign: "center",
  margin: "0 0 12px",
  fontSize: "17px",
};

const mainBtn = {
  padding: "15px",
  fontSize: "18px",
  borderRadius: "14px",
  border: "none",
  cursor: "pointer",
  background: "linear-gradient(135deg, #2563eb, #1d4ed8)",
  color: "white",
  fontWeight: "bold",
};

const secondaryBtn = {
  ...mainBtn,
  background: "linear-gradient(135deg, #475569, #334155)",
};

const disabledBtn = {
  ...mainBtn,
  background: "linear-gradient(135deg, #64748b, #475569)",
  opacity: 0.75,
};

export default Menu;