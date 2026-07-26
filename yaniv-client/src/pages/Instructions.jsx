import { useNavigate } from "react-router-dom";

function Instructions() {
  const navigate = useNavigate();

  return (
    <div style={page}>
      <main style={stage}>
        <header style={header}>
          <button style={backBtn} onClick={() => navigate("/menu")}>
            חזרה
          </button>
          <h1 style={title}>הוראות המשחק</h1>
          <span style={spacer} />
        </header>

        <section style={content}>
          <Rule title="מטרת המשחק">
            להישאר עם סכום קלפים נמוך ביד, לבחור זריקות חוקיות, ולהכריז יניב
            ברגע הנכון.
          </Rule>

          <Rule title="מהלך תור">
            בכל תור זורקים קלף בודד, זוג/שלישייה באותו ערך, או סדרה עולה מאותו
            סוג. אחרי בחירה חוקית המשחק מבצע את המהלך ומעביר את התור אוטומטית.
          </Rule>

          <Rule title="סדרות וקבוצות">
            קבוצה היא כמה קלפים באותו ערך. סדרה היא שלושה קלפים ומעלה מאותו סוג
            בסדר עולה. ג׳וקרים יכולים להשלים חורים בסדרה.
          </Rule>

          <Rule title="יניב ואסף">
            כאשר סכום היד הוא 7 או פחות אפשר להכריז יניב. אם ליריב יש סכום נמוך
            או שווה, זה אסף והקורא מקבל קנס.
          </Rule>

          <Rule title="סיום משחק">
            הניקוד מצטבר בין סיבובים. המשחק נגמר כששחקן מגיע ל־50 נקודות.
          </Rule>

          <Rule title="סוגי משחק">
            מול מחשב מתחיל מיד מהתפריט. אונליין וטורניר משתמשים בשידוך אוטומטי
            ומעבירים אותך למסך המשחק כשהשיבוץ מוכן.
          </Rule>

          <Rule title="הגדרות">
            במסך ההגדרות אפשר לשלוט במוזיקת הרקע, בהשתקה ובצלילי המשחק.
          </Rule>
        </section>
      </main>
    </div>
  );
}

function Rule({ title, children }) {
  return (
    <article style={rule}>
      <h2 style={ruleTitle}>{title}</h2>
      <p style={ruleText}>{children}</p>
    </article>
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
  width: "min(940px, 100%)",
  minHeight: "min(640px, calc(100vh - 36px))",
  display: "grid",
  gridTemplateRows: "auto 1fr",
  gap: "22px",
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
  color: "#facc15",
  fontSize: "clamp(34px, 6vw, 52px)",
  fontWeight: 900,
};

const spacer = {
  width: "120px",
};

const content = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))",
  gap: "14px",
  alignContent: "start",
};

const rule = {
  minHeight: "116px",
  borderRadius: "8px",
  border: "1px solid #666",
  background: "#202024",
  padding: "16px",
  boxSizing: "border-box",
};

const ruleTitle = {
  margin: "0 0 9px",
  color: "#facc15",
  fontSize: "22px",
};

const ruleText = {
  margin: 0,
  color: "#eeeeee",
  fontSize: "16px",
  lineHeight: 1.55,
};

const backBtn = {
  width: "105px",
  height: "42px",
  borderRadius: "10px",
  border: "1px solid #ffffff",
  background: "#50505f",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

export default Instructions;
