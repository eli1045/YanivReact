const express = require("express");
const cors = require("cors");
const sqlite3 = require("sqlite3").verbose();

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

const db = new sqlite3.Database("./yaniv.db");

db.run(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    firstName TEXT,
    lastName TEXT,
    username TEXT UNIQUE,
    password TEXT,
    email TEXT,
    phone TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

app.get("/", (req, res) => {
  res.send("Yaniv server is running");
});

app.post("/signup", (req, res) => {
  const { firstName, lastName, username, password, email, phone } = req.body;

  if (!username || !password) {
    return res.status(400).json({ message: "חובה למלא שם משתמש וסיסמה" });
  }

  db.run(
    `
    INSERT INTO users 
    (firstName, lastName, username, password, email, phone)
    VALUES (?, ?, ?, ?, ?, ?)
    `,
    [firstName, lastName, username, password, email, phone],
    function (err) {
      if (err) {
        return res.status(400).json({ message: "שם המשתמש כבר קיים" });
      }

      res.json({
        message: "המשתמש נוצר בהצלחה",
        userId: this.lastID,
      });
    }
  );
});

app.post("/login", (req, res) => {
  const { username, password } = req.body;

  db.get(
    `
    SELECT id, firstName, lastName, username, email, phone
    FROM users
    WHERE username = ? AND password = ?
    `,
    [username, password],
    (err, user) => {
      if (err) {
        return res.status(500).json({ message: "שגיאת שרת" });
      }

      if (!user) {
        return res.status(401).json({ message: "שם משתמש או סיסמה שגויים" });
      }

      res.json({
        message: "התחברת בהצלחה",
        user,
      });
    }
  );
});

app.listen(PORT, () => {
  console.log(`Yaniv server running on http://localhost:${PORT}`);
});