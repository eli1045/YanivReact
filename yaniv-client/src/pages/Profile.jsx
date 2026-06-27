import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Profile() {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <div style={page}>
      <div style={card}>
        <div style={avatar}>👤</div>

        <h1 style={name}>{user.username}</h1>

        <p style={status}>
          {user.isGuest ? "משתמש אורח" : "משתמש רשום"}
        </p>

        <div style={detailsBox}>
          <Detail label="שם פרטי" value={user.firstName || "-"} />
          <Detail label="שם משפחה" value={user.lastName || "-"} />
          <Detail label="אימייל" value={user.email || "-"} />
          <Detail label="טלפון" value={user.phone || "-"} />
        </div>

        <button style={btn} onClick={() => navigate("/menu")}>
          חזרה לתפריט
        </button>
      </div>
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div style={detailRow}>
      <span style={detailLabel}>{label}</span>
      <span style={detailValue}>{value}</span>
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

const card = {
  width: "390px",
  background: "rgba(15, 23, 42, 0.92)",
  padding: "36px",
  borderRadius: "28px",
  textAlign: "center",
  boxShadow: "0 20px 45px rgba(0,0,0,0.45)",
  border: "1px solid rgba(255,255,255,0.12)",
};

const avatar = {
  width: "118px",
  height: "118px",
  borderRadius: "50%",
  margin: "0 auto 18px",
  background: "linear-gradient(135deg, #2563eb, #38bdf8)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "58px",
  boxShadow: "0 10px 25px rgba(37,99,235,0.45)",
};

const name = {
  fontSize: "34px",
  margin: "0 0 8px",
};

const status = {
  fontSize: "17px",
  color: "#cbd5e1",
  marginBottom: "24px",
};

const detailsBox = {
  background: "rgba(255,255,255,0.08)",
  borderRadius: "18px",
  padding: "18px",
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  textAlign: "right",
};

const detailRow = {
  display: "flex",
  justifyContent: "space-between",
  gap: "12px",
  borderBottom: "1px solid rgba(255,255,255,0.1)",
  paddingBottom: "8px",
};

const detailLabel = {
  color: "#94a3b8",
  fontWeight: "bold",
};

const detailValue = {
  color: "white",
};

const btn = {
  marginTop: "26px",
  width: "190px",
  padding: "14px",
  fontSize: "17px",
  borderRadius: "14px",
  border: "none",
  background: "linear-gradient(135deg, #2563eb, #1d4ed8)",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

export default Profile;