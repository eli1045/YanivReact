import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Login() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const login = async () => {
  if (!username.trim() || !password.trim()) {
    alert("תכניס שם משתמש וסיסמה");
    return;
  }

  try {
    const response = await fetch("http://localhost:5000/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        username,
        password,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      alert(data.message);
      return;
    }

    setUser({
      username: data.user.username,
      isGuest: false,
      id: data.user.id,
      firstName: data.user.firstName,
      lastName: data.user.lastName,
      email: data.user.email,
      phone: data.user.phone,
    });

    navigate("/menu");
  } catch (error) {
    alert("שגיאה בחיבור לשרת");
  }
  };
  const guestLogin = () => {
    setUser({
      username: "Guest",
      isGuest: true,
    });

    navigate("/menu");
  };

  return (
    <div style={page}>
      <div style={card}>
        <div style={logoCircle}>🂡</div>

        <h1 style={title}>YANIV</h1>
        <p style={subtitle}>התחברות למשחק</p>

        <input
          style={input}
          placeholder="שם משתמש"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />

        <input
          style={input}
          type="password"
          placeholder="סיסמה"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button style={btn} onClick={login}>
          התחבר
        </button>

        <button style={guestBtn} onClick={guestLogin}>
          כניסה כאורח
        </button>

        <button style={linkBtn} onClick={() => navigate("/signup")}>
          אין לך משתמש? הרשמה
        </button>

        <button style={backBtn} onClick={() => navigate("/")}>
          חזרה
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
  width: "360px",
  background: "rgba(15, 23, 42, 0.92)",
  padding: "34px",
  borderRadius: "26px",
  display: "flex",
  flexDirection: "column",
  gap: "14px",
  boxShadow: "0 20px 45px rgba(0,0,0,0.45)",
  border: "1px solid rgba(255,255,255,0.12)",
};

const logoCircle = {
  width: "78px",
  height: "78px",
  borderRadius: "50%",
  background: "linear-gradient(135deg, #2563eb, #38bdf8)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "42px",
  margin: "0 auto 4px",
  boxShadow: "0 10px 25px rgba(37,99,235,0.45)",
};

const title = {
  color: "white",
  textAlign: "center",
  fontSize: "44px",
  margin: "0",
  letterSpacing: "3px",
};

const subtitle = {
  color: "#cbd5e1",
  textAlign: "center",
  margin: "0 0 12px",
  fontSize: "17px",
};

const input = {
  padding: "15px",
  borderRadius: "14px",
  border: "1px solid rgba(255,255,255,0.18)",
  fontSize: "17px",
  background: "#f8fafc",
  outline: "none",
};

const btn = {
  padding: "15px",
  borderRadius: "14px",
  border: "none",
  fontSize: "18px",
  background: "linear-gradient(135deg, #2563eb, #1d4ed8)",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

const guestBtn = {
  ...btn,
  background: "linear-gradient(135deg, #64748b, #475569)",
};

const linkBtn = {
  background: "transparent",
  border: "none",
  color: "#38bdf8",
  fontSize: "15px",
  cursor: "pointer",
  marginTop: "4px",
};

const backBtn = {
  background: "transparent",
  border: "none",
  color: "#cbd5e1",
  fontSize: "15px",
  cursor: "pointer",
};

export default Login;