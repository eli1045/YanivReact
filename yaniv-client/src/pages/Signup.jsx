import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import BackButton from "../components/BackButton";
import defaultProfileImage from "../assets/default_profile.jpg";
import { API_BASE_URL } from "../services/api";

const isValidIsraeliId = (idNumber) => {
  if (!/^\d{9}$/.test(idNumber)) return false;

  const total = idNumber
    .split("")
    .map((digit, index) => {
      const value = Number(digit) * (index % 2 === 0 ? 1 : 2);
      return value > 9 ? value - 9 : value;
    })
    .reduce((sum, value) => sum + value, 0);

  return total % 10 === 0;
};

const isValidEmail = (email) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

const isValidPhone = (phone) => {
  return /^05\d{8}$/.test(phone);
};

const isValidBirthDate = (birthDate) => {
  if (!birthDate) return false;

  const selectedDate = new Date(birthDate);
  const today = new Date();

  return !Number.isNaN(selectedDate.getTime()) && selectedDate < today;
};

function Signup() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const videoRef = useRef(null);
  const cameraStreamRef = useRef(null);

  const [form, setForm] = useState({
    identityNumber: "",
    firstName: "",
    lastName: "",
    username: "",
    password: "",
    confirmPassword: "",
    birthDate: "",
    email: "",
    phone: "",
    profileImage: "",
  });

  const updateField = (field, value) => {
    setMessage("");
    setForm({
      ...form,
      [field]: value,
    });
  };

  const stopCamera = () => {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    setIsCameraOpen(false);
  };

  useEffect(() => () => {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const openCamera = async () => {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("לא ניתן לפתוח מצלמה בדפדפן הזה. אפשר להעלות תמונה מהמכשיר.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: "user" },
      });
      cameraStreamRef.current = stream;
      setIsCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError("לא הצלחנו לפתוח את המצלמה. בדוק הרשאות מצלמה ונסה שוב.");
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video?.videoWidth || !video?.videoHeight) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    updateField("profileImage", canvas.toDataURL("image/jpeg", 0.85));
    stopCamera();
  };

  const handleImageChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (file.size > 2_000_000) {
      setMessageType("error");
      setMessage("התמונה גדולה מדי. אפשר עד 2MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => updateField("profileImage", reader.result);
    reader.readAsDataURL(file);
  };

  const signup = async (event) => {
    event.preventDefault();
    const normalizedForm = {
      identityNumber: form.identityNumber.trim(),
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      username: form.username.trim(),
      password: form.password.trim(),
      confirmPassword: form.confirmPassword.trim(),
      birthDate: form.birthDate,
      email: form.email.trim(),
      phone: form.phone.trim(),
      profileImage: form.profileImage,
    };

    if (
      !normalizedForm.identityNumber ||
      !normalizedForm.firstName ||
      !normalizedForm.lastName ||
      !normalizedForm.username ||
      !normalizedForm.password ||
      !normalizedForm.birthDate ||
      !normalizedForm.email ||
      !normalizedForm.phone
    ) {
      setMessageType("error");
      setMessage("חובה למלא את כל פרטי ההרשמה");
      return;
    }

    if (!isValidIsraeliId(normalizedForm.identityNumber)) {
      setMessageType("error");
      setMessage("תעודת זהות חייבת להכיל 9 ספרות תקינות");
      return;
    }

    if (normalizedForm.username.length < 3) {
      setMessageType("error");
      setMessage("שם משתמש חייב להכיל לפחות 3 תווים");
      return;
    }

    if (normalizedForm.password.length < 4) {
      setMessageType("error");
      setMessage("סיסמה חייבת להכיל לפחות 4 תווים");
      return;
    }

    if (normalizedForm.password !== normalizedForm.confirmPassword) {
      setMessageType("error");
      setMessage("הסיסמאות לא תואמות");
      return;
    }

    if (!isValidBirthDate(normalizedForm.birthDate)) {
      setMessageType("error");
      setMessage("תאריך לידה לא תקין");
      return;
    }

    if (!isValidEmail(normalizedForm.email)) {
      setMessageType("error");
      setMessage("כתובת אימייל לא תקינה");
      return;
    }

    if (!isValidPhone(normalizedForm.phone)) {
      setMessageType("error");
      setMessage("טלפון חייב להיות מספר נייד ישראלי כמו 05XXXXXXXX");
      return;
    }

    setIsSubmitting(true);
    setMessage("");

    try {
      const response = await fetch(`${API_BASE_URL}/signup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          identityNumber: normalizedForm.identityNumber,
          firstName: normalizedForm.firstName,
          lastName: normalizedForm.lastName,
          username: normalizedForm.username,
          password: normalizedForm.password,
          birthDate: normalizedForm.birthDate,
          email: normalizedForm.email,
          phone: normalizedForm.phone,
          profileImage: normalizedForm.profileImage,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessageType("error");
        setMessage(data.message || "לא ניתן להשלים הרשמה");
        return;
      }

      setMessageType("success");
      setMessage("ההרשמה בוצעה בהצלחה, עוברים להתחברות...");
      window.setTimeout(() => navigate("/login"), 900);
    } catch {
      setMessageType("error");
      setMessage("שגיאה בחיבור לשרת");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={page}>
      <form style={formStyle} onSubmit={signup}>
        <h1 style={title}>הרשמה</h1>

        <section style={fieldsGrid}>
          <div style={column}>
            <Field label="שם משתמש" value={form.username} autoComplete="username" onChange={(value) => updateField("username", value)} />

            <label style={field}>
              <span style={label}>סיסמה</span>
              <span style={passwordBox}>
                <input
                  style={passwordInput}
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  autoComplete="new-password"
                  onChange={(e) => updateField("password", e.target.value)}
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

            <Field
              label="אימות סיסמה"
              type={showPassword ? "text" : "password"}
              value={form.confirmPassword}
              onChange={(value) => updateField("confirmPassword", value)}
            />
            <Field label="שם פרטי" value={form.firstName} autoComplete="given-name" onChange={(value) => updateField("firstName", value)} />
            <Field label="שם משפחה" value={form.lastName} autoComplete="family-name" onChange={(value) => updateField("lastName", value)} />
          </div>

          <div style={column}>
            <Field label="תעודת זהות" value={form.identityNumber} inputMode="numeric" maxLength={9} onChange={(value) => updateField("identityNumber", value.replace(/\D/g, "").slice(0, 9))} />
            <Field label="אימייל" type="email" value={form.email} autoComplete="email" onChange={(value) => updateField("email", value)} />
            <Field label="טלפון" type="tel" value={form.phone} inputMode="tel" maxLength={10} autoComplete="tel" onChange={(value) => updateField("phone", value.replace(/\D/g, "").slice(0, 10))} />
            <Field label="תאריך לידה" type="date" value={form.birthDate} onChange={(value) => updateField("birthDate", value)} />
          </div>

          <aside style={previewPanel}>
            <h2 style={photoTitle}>תמונת פרופיל</h2>
            <div style={previewBox}>
              <img
                src={form.profileImage || defaultProfileImage}
                alt=""
                style={previewImg}
              />
            </div>

            <div style={photoActions}>
              <label style={uploadBtn}>
                {form.profileImage ? "החלפת תמונה" : "העלאת תמונה"}
                <input style={hiddenInput} type="file" accept="image/*" onChange={handleImageChange} />
              </label>
              <button style={cameraBtn} type="button" onClick={openCamera}>
                📷 צילום תמונה
              </button>
            </div>
            {cameraError && <p style={cameraErrorStyle}>{cameraError}</p>}
            {form.profileImage && (
              <button
                style={removePhotoBtn}
                type="button"
                onClick={() => updateField("profileImage", "")}
              >
                הסרת תמונה
              </button>
            )}
            <p style={photoHint}>התמונה תופיע בתפריט ובפרופיל שלך.</p>
          </aside>
        </section>

        <div style={actions}>
          <button style={signupBtn} type="submit" disabled={isSubmitting}>
            {isSubmitting ? "שולח..." : "הירשם"}
          </button>

          <button style={linkBtn} type="button" onClick={() => navigate("/login")}>
            יש לי משתמש
          </button>

          <BackButton onClick={() => navigate("/")} label="חזרה למסך הראשי" />
        </div>

        {message && (
          <div
            style={{
              ...messageBox,
              ...(messageType === "success" ? successMessage : {}),
            }}
          >
            {message}
          </div>
        )}
      </form>
      {isCameraOpen && (
        <div style={cameraOverlay} role="dialog" aria-modal="true" aria-label="צילום תמונת פרופיל">
          <div style={cameraDialog}>
            <h2 style={photoTitle}>צילום תמונת פרופיל</h2>
            <video ref={videoRef} style={cameraVideo} autoPlay playsInline muted />
            <div style={photoActions}>
              <button style={signupBtn} type="button" onClick={capturePhoto}>צלם תמונה</button>
              <button style={backBtn} type="button" onClick={stopCamera}>ביטול</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  autoComplete,
  inputMode,
  maxLength,
}) {
  return (
    <label style={field}>
      <span style={labelStyle}>{label}</span>
      <input
        style={input}
        type={type}
        value={value}
        autoComplete={autoComplete}
        inputMode={inputMode}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

const page = {
  minHeight: "100vh",
  background: "#1e1e1e",
  display: "grid",
  placeItems: "center",
  direction: "rtl",
  fontFamily: "Arial",
  padding: "20px",
  boxSizing: "border-box",
  color: "white",
};

const formStyle = {
  width: "min(940px, 100%)",
};

const title = {
  margin: "0 0 28px",
  color: "#00aaff",
  textAlign: "center",
  fontSize: "50px",
  fontWeight: 900,
};

const fieldsGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 250px), 1fr))",
  gap: "24px",
  alignItems: "start",
};

const column = {
  display: "grid",
  gap: "14px",
};

const field = {
  display: "grid",
  gap: "6px",
};

const label = {
  color: "#ffffff",
  fontSize: "15px",
  fontWeight: "bold",
};

const labelStyle = label;

const input = {
  width: "100%",
  height: "40px",
  borderRadius: "8px",
  border: "2px solid #6a6a6a",
  background: "#323232",
  color: "white",
  fontSize: "16px",
  padding: "0 12px",
  outline: "none",
  boxSizing: "border-box",
};

const passwordBox = {
  ...input,
  padding: 0,
  display: "grid",
  gridTemplateColumns: "1fr 42px",
  overflow: "hidden",
};

const passwordInput = {
  border: "none",
  background: "transparent",
  color: "white",
  fontSize: "16px",
  padding: "0 12px",
  outline: "none",
  minWidth: 0,
};

const eyeBtn = {
  border: "none",
  borderRight: "1px solid #555",
  background: "#404040",
  color: "white",
  fontSize: "20px",
  cursor: "pointer",
};

const previewPanel = {
  minHeight: "245px",
  borderRadius: "12px",
  border: "2px solid #5f5f6e",
  background: "#1a1a1e",
  display: "grid",
  justifyItems: "center",
  alignContent: "center",
  gap: "16px",
};

const photoTitle = {
  margin: 0,
  color: "#facc15",
  fontSize: "20px",
};

const previewBox = {
  width: "140px",
  height: "140px",
  borderRadius: "50%",
  border: "2px solid #7fbfff",
  background: "#2a2a2f",
  display: "grid",
  placeItems: "center",
  overflow: "hidden",
};

const previewImg = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
};

const uploadBtn = {
  width: "170px",
  height: "42px",
  borderRadius: "10px",
  border: "2px solid #008cff",
  background: "#323232",
  color: "white",
  fontWeight: "bold",
  display: "grid",
  placeItems: "center",
  cursor: "pointer",
};

const photoActions = {
  display: "flex",
  flexDirection: "column",
  gap: "9px",
  width: "100%",
};

const cameraBtn = {
  ...uploadBtn,
  background: "#243447",
  border: "1px solid #456078",
};

const cameraErrorStyle = {
  margin: "0",
  color: "#fecaca",
  fontSize: "13px",
  lineHeight: 1.5,
};

const cameraOverlay = {
  position: "fixed",
  inset: 0,
  zIndex: 10,
  background: "rgba(0, 0, 0, 0.82)",
  display: "grid",
  placeItems: "center",
  padding: "20px",
};

const cameraDialog = {
  width: "min(520px, 100%)",
  background: "#252525",
  border: "1px solid #444",
  borderRadius: "16px",
  padding: "20px",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "14px",
};

const cameraVideo = {
  width: "100%",
  maxHeight: "60vh",
  background: "#111",
  borderRadius: "12px",
  objectFit: "cover",
};

const removePhotoBtn = {
  width: "170px",
  height: "36px",
  borderRadius: "10px",
  border: "1px solid #ffffff",
  background: "#782828",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

const photoHint = {
  margin: 0,
  color: "#b8b8b8",
  fontSize: "14px",
  textAlign: "center",
};

const hiddenInput = {
  display: "none",
};

const actions = {
  marginTop: "30px",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  gap: "14px",
  flexWrap: "wrap",
};

const messageBox = {
  width: "min(520px, 100%)",
  minHeight: "44px",
  margin: "18px auto 0",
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

const successMessage = {
  border: "1px solid #00a078",
  background: "#14352c",
  color: "#bbf7d0",
};

const signupBtn = {
  width: "250px",
  height: "62px",
  borderRadius: "12px",
  border: "2px solid #ffffff",
  background: "#00a078",
  color: "white",
  fontSize: "20px",
  fontWeight: "bold",
  cursor: "pointer",
};

const linkBtn = {
  height: "42px",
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
};

export default Signup;
