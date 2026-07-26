import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { API_BASE_URL } from "../services/api";

function Login() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const login = async () => {
    const cleanUsername = username.trim();

    if (!cleanUsername || !password.trim()) {
      setMessage("נא להזין שם משתמש וסיסמה");
      return;
    }

    setIsSubmitting(true);
    setMessage("");

    try {
      const response = await fetch(`${API_BASE_URL}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: cleanUsername,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "שם משתמש או סיסמה שגויים");
        return;
      }

      setUser({
        username: data.user.username,
        isGuest: false,
        id: data.user.id,
        identityNumber: data.user.identityNumber,
        firstName: data.user.firstName,
        lastName: data.user.lastName,
        birthDate: data.user.birthDate,
        email: data.user.email,
        phone: data.user.phone,
        profileImage: data.user.profileImage,
      });

      navigate("/menu");
    } catch {
      setMessage("שגיאה בחיבור לשרת");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    login();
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
      <form style={form} onSubmit={handleSubmit}>
        <h1 style={title}>התחברות</h1>

        <label style={row}>
          <span style={label}>שם משתמש:</span>
          <input
            style={input}
            value={username}
            autoComplete="username"
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>

        <label style={row}>
          <span style={label}>סיסמה:</span>
          <span style={passwordBox}>
            <input
              style={passwordInput}
              type={showPassword ? "text" : "password"}
              value={password}
              autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              style={eyeBtn}
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              title={showPassword ? "הסתר סיסמה" : "הצג סיסמה"}
            >
              {showPassword ? "◉" : "◌"}
            </button>
          </span>
        </label>

        <button style={loginBtn} type="submit" disabled={isSubmitting}>
          {isSubmitting ? "מתחבר..." : "התחבר"}
        </button>

        {message && <div style={messageBox}>{message}</div>}

        <button style={guestBtn} type="button" onClick={guestLogin}>
          כניסה כאורח
        </button>

        <button style={linkBtn} type="button" onClick={() => navigate("/signup")}>
          מעבר להרשמה
        </button>

        <button style={backBtn} type="button" onClick={() => navigate("/")}>
          חזרה
        </button>
      </form>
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

const form = {
  width: "min(460px, 100%)",
  display: "grid",
  gap: "16px",
};

const title = {
  color: "#00aaff",
  textAlign: "center",
  fontSize: "56px",
  margin: "0 0 22px",
  fontWeight: 900,
};

const row = {
  display: "grid",
  gridTemplateColumns: "110px 1fr",
  alignItems: "center",
  gap: "12px",
};

const label = {
  color: "#aaaaaa",
  fontSize: "18px",
  fontWeight: "bold",
};

const input = {
  height: "50px",
  borderRadius: "10px",
  border: "2px solid #6f6f6f",
  background: "#282828",
  color: "white",
  fontSize: "18px",
  padding: "0 14px",
  outline: "none",
  boxSizing: "border-box",
};

const passwordBox = {
  ...input,
  padding: 0,
  display: "grid",
  gridTemplateColumns: "1fr 44px",
  overflow: "hidden",
};

const passwordInput = {
  border: "none",
  background: "transparent",
  color: "white",
  fontSize: "18px",
  padding: "0 14px",
  outline: "none",
  minWidth: 0,
};

const eyeBtn = {
  border: "none",
  borderRight: "1px solid #555",
  background: "#343434",
  color: "white",
  fontSize: "22px",
  cursor: "pointer",
};

const baseBtn = {
  height: "58px",
  borderRadius: "12px",
  border: "2px solid #ffffff",
  color: "white",
  fontSize: "19px",
  fontWeight: "bold",
  cursor: "pointer",
};

const loginBtn = {
  ...baseBtn,
  marginTop: "24px",
  background: "#0078ff",
};

const messageBox = {
  minHeight: "42px",
  borderRadius: "10px",
  border: "1px solid #8c7a22",
  background: "#2b2719",
  color: "#fef3c7",
  display: "grid",
  placeItems: "center",
  padding: "8px 12px",
  fontWeight: "bold",
  textAlign: "center",
};

const guestBtn = {
  ...baseBtn,
  background: "#666666",
};

const linkBtn = {
  border: "none",
  background: "transparent",
  color: "#38bdf8",
  fontSize: "16px",
  cursor: "pointer",
};

const backBtn = {
  width: "96px",
  height: "38px",
  borderRadius: "10px",
  border: "1px solid #ffffff",
  background: "#782828",
  color: "white",
  cursor: "pointer",
  justifySelf: "start",
};

export default Login;
