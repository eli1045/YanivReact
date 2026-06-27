import { useNavigate } from "react-router-dom";

function Instructions() {
  const navigate = useNavigate();

  return (
    <div style={page}>
      <div style={card}>
        <div style={logoCircle}>📘</div>

        <h1 style={title}>הוראות המשחק יניב</h1>
        <p style={subtitle}>איך משחקים ומה המטרה</p>

        <div style={section}>
          <h2 style={sectionTitle}>מטרת המשחק</h2>
          <p style={text}>
            להגיע לסכום קלפים נמוך ביד ולהכריז “יניב” בזמן הנכון.
          </p>
        </div>

        <div style={section}>
          <h2 style={sectionTitle}>מהלך תור</h2>
          <ul style={list}>
            <li>זורקים קלף בודד, זוג/שלישייה באותו ערך, או סדרה מאותו סוג.</li>
            <li>לאחר הזריקה חייבים לקחת קלף מהקופה או מערימת הזרוקים.</li>
            <li>לאחר הלקיחה התור עובר לשחקן הבא.</li>
          </ul>
        </div>

        <div style={section}>
          <h2 style={sectionTitle}>יניב ואסף</h2>
          <p style={text}>
            כאשר סכום הקלפים ביד הוא 7 או פחות ניתן להכריז “יניב”.
            אם ליריב יש סכום נמוך יותר או שווה — זה נקרא “אסף”.
          </p>
        </div>

        <div style={section}>
          <h2 style={sectionTitle}>סיום משחק</h2>
          <p style={text}>
            המשחק מסתיים כאשר אחד השחקנים מגיע ל־50 נקודות.
          </p>
        </div>

        <button style={btn} onClick={() => navigate("/menu")}>
          חזרה לתפריט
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
  color: "white",
  direction: "rtl",
  fontFamily: "Arial",
  padding: "20px",
  boxSizing: "border-box",
};

const card = {
  width: "760px",
  maxWidth: "95%",
  background: "rgba(15, 23, 42, 0.92)",
  padding: "38px",
  borderRadius: "28px",
  boxShadow: "0 20px 45px rgba(0,0,0,0.45)",
  border: "1px solid rgba(255,255,255,0.12)",
};

const logoCircle = {
  width: "76px",
  height: "76px",
  borderRadius: "50%",
  background: "linear-gradient(135deg, #2563eb, #38bdf8)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "36px",
  margin: "0 auto 10px",
};

const title = {
  textAlign: "center",
  fontSize: "38px",
  margin: "0",
};

const subtitle = {
  textAlign: "center",
  color: "#cbd5e1",
  margin: "8px 0 26px",
};

const section = {
  background: "rgba(255,255,255,0.07)",
  borderRadius: "18px",
  padding: "16px 20px",
  marginBottom: "14px",
};

const sectionTitle = {
  margin: "0 0 8px",
  color: "#38bdf8",
  fontSize: "21px",
};

const text = {
  fontSize: "18px",
  lineHeight: "1.7",
  margin: 0,
};

const list = {
  fontSize: "18px",
  lineHeight: "1.8",
  margin: 0,
  paddingRight: "22px",
};

const btn = {
  marginTop: "18px",
  width: "220px",
  padding: "14px",
  fontSize: "17px",
  borderRadius: "14px",
  border: "none",
  background: "linear-gradient(135deg, #2563eb, #1d4ed8)",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

export default Instructions;