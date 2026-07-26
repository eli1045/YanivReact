import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

function Welcome() {
  const navigate = useNavigate();
  const { setUser } = useAuth();

  const enterAsGuest = () => {
    setUser({
      username: "Guest",
      isGuest: true,
    });
    navigate("/menu");
  };

  return (
    <div style={page}>
      <main style={stage}>
        <h1 style={title}>YANIV</h1>

        <div style={buttonStack}>
          <button style={loginBtn} onClick={() => navigate("/login")}>
            התחברות
          </button>

          <button style={signupBtn} onClick={() => navigate("/signup")}>
            הרשמה
          </button>

          <button style={guestBtn} onClick={enterAsGuest}>
            כניסה כאורח
          </button>
        </div>
      </main>
    </div>
  );
}

const page = {
  minHeight: "100vh",
  background: "#121212",
  color: "white",
  display: "grid",
  placeItems: "center",
  direction: "rtl",
  fontFamily: "Arial",
  padding: "20px",
  boxSizing: "border-box",
};

const stage = {
  width: "min(940px, 100%)",
  minHeight: "min(640px, calc(100vh - 40px))",
  display: "grid",
  alignContent: "center",
  justifyItems: "center",
  gap: "46px",
};

const title = {
  margin: 0,
  color: "#00aaff",
  fontSize: "clamp(58px, 12vw, 92px)",
  fontWeight: 900,
  letterSpacing: 0,
};

const buttonStack = {
  width: "min(280px, 100%)",
  display: "grid",
  gap: "15px",
};

const baseBtn = {
  height: "65px",
  borderRadius: "12px",
  border: "2px solid #ffffff",
  color: "white",
  fontSize: "20px",
  fontWeight: "bold",
  cursor: "pointer",
};

const loginBtn = {
  ...baseBtn,
  background: "#0078ff",
};

const signupBtn = {
  ...baseBtn,
  background: "#00a078",
};

const guestBtn = {
  ...baseBtn,
  background: "#8c6e00",
};

export default Welcome;
