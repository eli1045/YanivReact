import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import defaultProfileImage from "../assets/default_profile.jpg";

const createProfileForm = (user) => ({
  identityNumber: user.identityNumber || "",
  firstName: user.firstName || "",
  lastName: user.lastName || "",
  birthDate: user.birthDate || "",
  email: user.email || "",
  phone: user.phone || "",
  profileImage: user.profileImage || "",
});

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const isValidPhone = (phone) => /^05\d{8}$/.test(phone);
const isValidBirthDate = (birthDate) => {
  const selectedDate = new Date(birthDate);
  return Boolean(birthDate) && !Number.isNaN(selectedDate.getTime()) && selectedDate < new Date();
};

function EditProfile() {
  const navigate = useNavigate();
  const { user, setUser } = useAuth();
  const [form, setForm] = useState(() => createProfileForm(user));
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const updateField = (field, value) => {
    setMessage("");
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const updatePasswordField = (field, value) => {
    setMessage("");
    setPasswordForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const handleImageChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (file.size > 2_000_000) {
      setMessage("התמונה גדולה מדי. אפשר עד 2MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => updateField("profileImage", reader.result);
    reader.readAsDataURL(file);
  };

  const saveProfile = async () => {
    const cleanForm = {
      ...form,
      identityNumber: form.identityNumber.trim(),
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
    };

    if (
      !cleanForm.identityNumber ||
      !cleanForm.firstName ||
      !cleanForm.lastName ||
      !cleanForm.birthDate ||
      !cleanForm.email ||
      !cleanForm.phone
    ) {
      setMessage("חובה למלא את כל פרטי הפרופיל");
      return;
    }

    if (!isValidBirthDate(cleanForm.birthDate)) {
      setMessage("תאריך לידה לא תקין");
      return;
    }

    if (!isValidEmail(cleanForm.email)) {
      setMessage("כתובת אימייל לא תקינה");
      return;
    }

    if (!isValidPhone(cleanForm.phone)) {
      setMessage("טלפון חייב להיות מספר נייד ישראלי כמו 05XXXXXXXX");
      return;
    }

    setIsSaving(true);
    setMessage("");

    try {
      const response = await fetch(`${API_BASE_URL}/users/${user.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(cleanForm),
      });
      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "לא ניתן לשמור את הפרופיל");
        return;
      }

      setUser({
        ...user,
        ...data.user,
        isGuest: false,
      });
      setMessage("הפרופיל עודכן בהצלחה");
      window.setTimeout(() => navigate("/profile"), 700);
    } catch {
      setMessage("שגיאה בחיבור לשרת");
    } finally {
      setIsSaving(false);
    }
  };

  const savePassword = async () => {
    if (!passwordForm.currentPassword || !passwordForm.newPassword) {
      setMessage("חובה למלא סיסמה נוכחית וסיסמה חדשה");
      return;
    }

    if (passwordForm.newPassword.length < 4) {
      setMessage("הסיסמה החדשה חייבת להכיל לפחות 4 תווים");
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setMessage("הסיסמאות החדשות לא תואמות");
      return;
    }

    setIsSaving(true);
    setMessage("");

    try {
      const response = await fetch(`${API_BASE_URL}/users/${user.id}/password`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "לא ניתן לעדכן סיסמה");
        return;
      }

      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setMessage("הסיסמה עודכנה בהצלחה");
    } catch {
      setMessage("שגיאה בחיבור לשרת");
    } finally {
      setIsSaving(false);
    }
  };

  if (user.isGuest) {
    return (
      <div style={page}>
        <main style={shell}>
          <button style={backBtn} onClick={() => navigate("/profile")}>
            חזרה
          </button>
          <section style={panel}>
            <h1 style={title}>עריכת פרופיל</h1>
            <p style={messageStyle}>אורח לא יכול לערוך פרופיל.</p>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div style={page}>
      <main style={shell}>
        <header style={header}>
          <button style={backBtn} onClick={() => navigate("/profile")}>
            חזרה
          </button>
          <h1 style={title}>עריכת פרופיל</h1>
          <button style={saveTopBtn} onClick={saveProfile} disabled={isSaving}>
            שמור
          </button>
        </header>

        <section style={layout}>
          <aside style={photoPanel}>
            <div style={avatarWrap}>
              <img
                src={form.profileImage || defaultProfileImage}
                alt=""
                style={avatarImg}
              />
            </div>
            <label style={uploadBtn}>
              החלפת תמונה
              <input style={hiddenInput} type="file" accept="image/*" onChange={handleImageChange} />
            </label>
            {form.profileImage && (
              <button style={removeBtn} type="button" onClick={() => updateField("profileImage", "")}>
                הסרת תמונה
              </button>
            )}
          </aside>

          <section style={panel}>
            <h2 style={sectionTitle}>פרטים אישיים</h2>
            <div style={formGrid}>
              <Field label="תעודת זהות" value={form.identityNumber} inputMode="numeric" maxLength={9} onChange={(value) => updateField("identityNumber", value.replace(/\D/g, "").slice(0, 9))} />
              <Field label="שם פרטי" value={form.firstName} onChange={(value) => updateField("firstName", value)} />
              <Field label="שם משפחה" value={form.lastName} onChange={(value) => updateField("lastName", value)} />
              <Field label="תאריך לידה" type="date" value={form.birthDate} onChange={(value) => updateField("birthDate", value)} />
              <Field label="אימייל" type="email" value={form.email} onChange={(value) => updateField("email", value)} />
              <Field label="טלפון" type="tel" value={form.phone} inputMode="tel" maxLength={10} onChange={(value) => updateField("phone", value.replace(/\D/g, "").slice(0, 10))} />
            </div>
          </section>

          <section style={panel}>
            <h2 style={sectionTitle}>החלפת סיסמה</h2>
            <div style={formGrid}>
              <Field label="סיסמה נוכחית" type="password" value={passwordForm.currentPassword} onChange={(value) => updatePasswordField("currentPassword", value)} />
              <Field label="סיסמה חדשה" type="password" value={passwordForm.newPassword} onChange={(value) => updatePasswordField("newPassword", value)} />
              <Field label="אימות סיסמה" type="password" value={passwordForm.confirmPassword} onChange={(value) => updatePasswordField("confirmPassword", value)} />
            </div>
            <button style={passwordBtn} onClick={savePassword} disabled={isSaving}>
              עדכון סיסמה
            </button>
          </section>
        </section>

        {message && <div style={messageStyle}>{message}</div>}
      </main>
    </div>
  );
}

function Field({ label, value, onChange, type = "text", inputMode, maxLength }) {
  return (
    <label style={field}>
      <span style={labelStyle}>{label}</span>
      <input
        style={input}
        type={type}
        value={value}
        inputMode={inputMode}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

const page = {
  minHeight: "100vh",
  background: "#121212",
  color: "white",
  direction: "rtl",
  fontFamily: "Arial",
  padding: "24px",
  boxSizing: "border-box",
};

const shell = {
  width: "min(1080px, 100%)",
  margin: "0 auto",
};

const header = {
  display: "grid",
  gridTemplateColumns: "minmax(92px, 120px) 1fr minmax(92px, 120px)",
  alignItems: "center",
  gap: "14px",
  marginBottom: "20px",
};

const title = {
  margin: 0,
  textAlign: "center",
  color: "#38bdf8",
  fontSize: "clamp(30px, 5vw, 46px)",
};

const layout = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
  gap: "18px",
  alignItems: "start",
};

const panel = {
  borderRadius: "8px",
  background: "#1c1c20",
  border: "1px solid #5f5f6a",
  padding: "22px",
  boxSizing: "border-box",
};

const photoPanel = {
  ...panel,
  display: "grid",
  justifyItems: "center",
  gap: "14px",
};

const avatarWrap = {
  width: "142px",
  height: "142px",
  borderRadius: "50%",
  overflow: "hidden",
  border: "3px solid #38bdf8",
  background: "#202024",
};

const avatarImg = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
};

const sectionTitle = {
  margin: "0 0 14px",
  color: "#facc15",
  fontSize: "22px",
};

const formGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))",
  gap: "14px",
};

const field = {
  display: "grid",
  gap: "7px",
};

const labelStyle = {
  color: "#cbd5e1",
  fontSize: "14px",
  fontWeight: "bold",
};

const input = {
  width: "100%",
  padding: "12px",
  borderRadius: "8px",
  border: "1px solid rgba(255,255,255,0.18)",
  fontSize: "15px",
  background: "#f8fafc",
  outline: "none",
  boxSizing: "border-box",
};

const hiddenInput = {
  display: "none",
};

const baseBtn = {
  height: "42px",
  borderRadius: "8px",
  border: "1px solid rgba(255,255,255,0.2)",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

const backBtn = {
  ...baseBtn,
  background: "rgba(255,255,255,0.08)",
};

const saveTopBtn = {
  ...baseBtn,
  background: "#2563eb",
};

const uploadBtn = {
  ...baseBtn,
  width: "170px",
  display: "grid",
  placeItems: "center",
  background: "#2563eb",
};

const removeBtn = {
  ...baseBtn,
  width: "170px",
  background: "rgba(127,29,29,0.65)",
};

const passwordBtn = {
  ...saveTopBtn,
  width: "min(220px, 100%)",
  marginTop: "16px",
};

const messageStyle = {
  width: "min(520px, 100%)",
  margin: "18px auto 0",
  padding: "12px",
  borderRadius: "8px",
  background: "#2b2719",
  border: "1px solid #8c7a22",
  color: "#fef3c7",
  textAlign: "center",
  fontWeight: "bold",
};

export default EditProfile;
