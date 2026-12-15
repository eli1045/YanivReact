import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import BackButton from "../components/BackButton";
import { useAuth } from "../hooks/useAuth";
import { API_BASE_URL } from "../services/api";

export default function AdminUsers() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [passwords, setPasswords] = useState({});
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const headers = { "x-yaniv-username": user.username, "x-yaniv-session": user.sessionToken || "" };
  const loadUsers = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/admin/users`, { headers });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "מסך זה זמין רק בשרת המקומי");
      setUsers(data.users || []);
      setMessage("");
    } catch (error) { setMessage(error.message); }
    finally { setLoading(false); }
  }, [user.username, user.sessionToken]);
  useEffect(() => { loadUsers(); }, [loadUsers]);
  const resetPassword = async (account) => {
    const password = passwords[account.id] || "";
    try {
      const response = await fetch(`${API_BASE_URL}/admin/users/${account.id}/password`, {
        method: "PATCH", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "לא ניתן לאפס סיסמה");
      setMessage(`${account.username}: ${data.message}`);
      setPasswords((current) => ({ ...current, [account.id]: "" }));
    } catch (error) { setMessage(error.message); }
  };
  return <main style={page}>
    <header style={header}><BackButton onClick={() => navigate("/menu")} label="חזרה לתפריט"/><h1>ניהול משתמשים</h1><span/></header>
    <p>המסך זמין בשרת המקומי בלבד. סיסמאות קיימות אינן מוצגות; אפשר לאפס אותן לסיסמה חדשה שתבחר.</p>
    {message && <p style={messageStyle}>{message}</p>}
    {loading ? <p>טוען…</p> : users.map((account) => <article key={account.id} style={card}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        {account.profileImage && <img src={account.profileImage} alt="" style={{ width: 52, height: 52, borderRadius: "50%", objectFit: "cover" }} />}
        <h2>{account.username}</h2>
      </div>
      <dl style={details}>
        <Detail label="תעודת זהות" value={account.identityNumber}/><Detail label="שם פרטי" value={account.firstName}/>
        <Detail label="שם משפחה" value={account.lastName}/><Detail label="תאריך לידה" value={account.birthDate}/>
        <Detail label="אימייל" value={account.email}/><Detail label="טלפון" value={account.phone}/>
        <Detail label="נוצר בתאריך" value={account.createdAt}/>
      </dl>
      <div style={form}><input type="text" placeholder="סיסמה חדשה" value={passwords[account.id] || ""} onChange={(event) => setPasswords((current) => ({ ...current, [account.id]: event.target.value }))}/><button onClick={() => resetPassword(account)}>אפס סיסמה</button></div>
    </article>)}
  </main>;
}
function Detail({ label, value }) { return <div><dt>{label}</dt><dd>{value || "—"}</dd></div>; }
const page = { minHeight: "100vh", background: "#141414", color: "white", padding: 20, boxSizing: "border-box", direction: "rtl", fontFamily: "Arial", display: "grid", alignContent: "start", gap: 14 };
const header = { display: "grid", gridTemplateColumns: "55px 1fr 55px", alignItems: "center", textAlign: "center" };
const details = { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10, margin: 0 };
const card = { background: "#222", border: "1px solid #555", borderRadius: 12, padding: 16, display: "grid", gap: 12 };
const form = { display: "flex", gap: 10, flexWrap: "wrap" };
const messageStyle = { background: "#194b2b", padding: 12, borderRadius: 8 };
