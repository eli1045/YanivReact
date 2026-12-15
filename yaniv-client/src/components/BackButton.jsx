import React from "react";

function BackButton({ onClick, label = "חזרה" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={buttonStyle}
      title={label}
      aria-label={label}
    >
      <span style={iconStyle} aria-hidden="true">↪</span>
    </button>
  );
}

const buttonStyle = {
  width: "50px",
  minWidth: "50px",
  height: "46px",
  boxSizing: "border-box",
  borderRadius: "10px",
  border: "1px solid #ffffff",
  background: "#1c1c1e",
  color: "white",
  padding: 0,
  display: "grid",
  placeItems: "center",
  cursor: "pointer",
  pointerEvents: "auto",
};

const iconStyle = {
  width: "100%",
  height: "100%",
  display: "grid",
  placeItems: "center",
  textAlign: "center",
  fontFamily: "Arial, sans-serif",
  fontSize: "30px",
  lineHeight: 1,
  transform: "translateY(5px)",
};

export default BackButton;
