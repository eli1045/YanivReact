import { useNavigate } from "react-router-dom";

function Welcome() {
  const navigate = useNavigate();

  const enterAsGuest = () => {
    localStorage.setItem("username", "Guest");
    localStorage.setItem("isGuest", "true");
    navigate("/menu");
  };

  return (
    <div style={page}>
      <div style={card}>
        <div style={logoCircle}>🂡</div>

        <h1 style={title}>YANIV ONLINE</h1>
        <p style={subtitle}>משחק הקלפים יניב אונליין</p>

        <button style={mainBtn} onClick={() => navigate("/login")}>
          התחברות
        </button>

        <button style={secondaryBtn} onClick={() => navigate("/signup")}>
          הרשמה
        </button>

        <div style={divider} />

        <button style={guestBtn} onClick={enterAsGuest}>
          כניסה כאורח
        </button>
      </div>
    </div>
  );
}

const page = {
  minHeight: "100vh",
  background:
    "radial-gradient(circle at top, #334155, #0f172a 55%, #020617)",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  direction: "rtl",
  fontFamily: "Arial",
  padding: "20px",
  boxSizing: "border-box",
};

const card = {
  width: "380px",
  background: "rgba(15, 23, 42, 0.92)",
  padding: "38px",
  borderRadius: "28px",
  display: "flex",
  flexDirection: "column",
  gap: "15px",
  boxShadow: "0 20px 45px rgba(0,0,0,0.45)",
  border: "1px solid rgba(255,255,255,0.12)",
};

const logoCircle = {
  width: "86px",
  height: "86px",
  borderRadius: "50%",
  background: "linear-gradient(135deg, #2563eb, #38bdf8)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "48px",
  margin: "0 auto 6px",
  boxShadow: "0 10px 25px rgba(37,99,235,0.45)",
};

const title = {
  color: "white",
  textAlign: "center",
  fontSize: "42px",
  margin: "0",
  letterSpacing: "2px",
};

const subtitle = {
  color: "#cbd5e1",
  textAlign: "center",
  margin: "0 0 15px",
  fontSize: "17px",
};

const mainBtn = {
  padding: "15px",
  borderRadius: "14px",
  border: "none",
  fontSize: "18px",
  background: "linear-gradient(135deg, #2563eb, #1d4ed8)",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

const secondaryBtn = {
  ...mainBtn,
  background: "linear-gradient(135deg, #0f766e, #115e59)",
};

const guestBtn = {
  ...mainBtn,
  background: "linear-gradient(135deg, #64748b, #475569)",
};

const divider = {
  width: "100%",
  height: "1px",
  background: "rgba(255,255,255,0.18)",
  margin: "12px 0",
};

export default Welcome;