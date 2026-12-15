function SettingsButton({ onClick }) {
  return (
    <button
      type="button"
      style={buttonStyle}
      onClick={onClick}
      title="הגדרות"
      aria-label="הגדרות"
    >
      ⚙
    </button>
  );
}

const buttonStyle = {
  width: "50px",
  height: "50px",
  borderRadius: "12px",
  border: "2px solid #8f8f8f",
  background: "#1c1c1e",
  color: "white",
  fontSize: "44px",
  lineHeight: 1,
  padding: 0,
  display: "grid",
  placeItems: "center",
  cursor: "pointer",
  pointerEvents: "auto",
};

export default SettingsButton;
