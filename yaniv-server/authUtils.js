const crypto = require("crypto");

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(password), salt, 64).toString("hex");

  return `scrypt$${salt}$${hash}`;
};

const isHashedPassword = (storedPassword) => {
  return String(storedPassword || "").startsWith("scrypt$");
};

const verifyPassword = (password, storedPassword) => {
  if (!isHashedPassword(storedPassword)) {
    return String(storedPassword) === String(password);
  }

  const [, salt, storedHash] = String(storedPassword).split("$");

  if (!salt || !storedHash) return false;

  const hash = crypto.scryptSync(String(password), salt, 64);
  const storedBuffer = Buffer.from(storedHash, "hex");

  return (
    storedBuffer.length === hash.length &&
    crypto.timingSafeEqual(storedBuffer, hash)
  );
};

module.exports = {
  hashPassword,
  isHashedPassword,
  verifyPassword,
};
