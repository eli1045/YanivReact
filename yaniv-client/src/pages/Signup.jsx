import { useState } from "react";
import { useNavigate } from "react-router-dom";

function Signup() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    username: "",
    password: "",
    confirmPassword: "",
    email: "",
    phone: "",
  });

  const updateField = (field, value) => {
    setForm({
      ...form,
      [field]: value,
    });
  };

  const signup = async () => {
  if (!form.username.trim() || !form.password.trim()) {
    alert("חובה למלא שם משתמש וסיסמה");
    return;
  }

  if (form.password !== form.confirmPassword) {
    alert("הסיסמאות לא תואמות");
    return;
  }

  try {
    const response = await fetch("http://localhost:5000/signup", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        firstName: form.firstName,
        lastName: form.lastName,
        username: form.username,
        password: form.password,
        email: form.email,
        phone: form.phone,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      alert(data.message);
      return;
    }

    alert("ההרשמה בוצעה בהצלחה");
    navigate("/login");
  } catch (error) {
    alert("שגיאה בחיבור לשרת");
  }
};

  return (
    <div style={page}>
      <div style={card}>
        <div style={logoCircle}>🂡</div>

        <h1 style={title}>הרשמה</h1>
        <p style={subtitle}>יצירת משתמש חדש למשחק יניב</p>

        <div style={row}>
          <input
            style={input}
            placeholder="שם פרטי"
            value={form.firstName}
            onChange={(e) => updateField("firstName", e.target.value)}
          />

          <input
            style={input}
            placeholder="שם משפחה"
            value={form.lastName}
            onChange={(e) => updateField("lastName", e.target.value)}
          />
        </div>

        <input
          style={input}
          placeholder="שם משתמש"
          value={form.username}
          onChange={(e) => updateField("username", e.target.value)}
        />

        <input
          style={input}
          type="password"
          placeholder="סיסמה"
          value={form.password}
          onChange={(e) => updateField("password", e.target.value)}
        />

        <input
          style={input}
          type="password"
          placeholder="אימות סיסמה"
          value={form.confirmPassword}
          onChange={(e) => updateField("confirmPassword", e.target.value)}
        />

        <input
          style={input}
          placeholder="אימייל"
          value={form.email}
          onChange={(e) => updateField("email", e.target.value)}
        />

        <input
          style={input}
          placeholder="טלפון"
          value={form.phone}
          onChange={(e) => updateField("phone", e.target.value)}
        />

        <button style={btn} onClick={signup}>
          הירשם
        </button>

        <button style={linkBtn} onClick={() => navigate("/login")}>
          כבר יש לך משתמש? התחברות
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
  width: "430px",
  background: "rgba(15, 23, 42, 0.92)",
  padding: "34px",
  borderRadius: "26px",
  display: "flex",
  flexDirection: "column",
  gap: "13px",
  boxShadow: "0 20px 45px rgba(0,0,0,0.45)",
  border: "1px solid rgba(255,255,255,0.12)",
};

const logoCircle = {
  width: "72px",
  height: "72px",
  borderRadius: "50%",
  background: "linear-gradient(135deg, #2563eb, #38bdf8)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "40px",
  margin: "0 auto 4px",
};

const title = {
  color: "white",
  textAlign: "center",
  fontSize: "38px",
  margin: "0",
};

const subtitle = {
  color: "#cbd5e1",
  textAlign: "center",
  margin: "0 0 10px",
  fontSize: "16px",
};

const row = {
  display: "flex",
  gap: "10px",
};

const input = {
  width: "100%",
  padding: "14px",
  borderRadius: "14px",
  border: "1px solid rgba(255,255,255,0.18)",
  fontSize: "16px",
  background: "#f8fafc",
  outline: "none",
  boxSizing: "border-box",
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
  marginTop: "5px",
};

const linkBtn = {
  background: "transparent",
  border: "none",
  color: "#38bdf8",
  fontSize: "15px",
  cursor: "pointer",
};

const backBtn = {
  background: "transparent",
  border: "none",
  color: "#cbd5e1",
  fontSize: "15px",
  cursor: "pointer",
};

export default Signup;