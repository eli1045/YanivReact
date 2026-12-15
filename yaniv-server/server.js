const express = require("express");
const cors = require("cors");
const path = require("path");
const { randomUUID } = require("crypto");
const sqlite3 = require("sqlite3").verbose();
const {
  hashPassword,
  isHashedPassword,
  verifyPassword,
} = require("./authUtils");

const app = express();
const PORT = process.env.PORT || 5050;
const SERVER_INSTANCE_ID = randomUUID();
const rooms = new Map();
const tournamentQueue = [];
const tournamentSessions = new Map();
const activeSessions = new Map();
const SESSION_TIMEOUT_MS = 90_000;
const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
const YANIV_LIMIT = 7;
const ASSAF_PENALTY = 30;
const MAX_SCORE = 100;

app.use(cors());
app.use(express.json({ limit: "3mb" }));

const db = new sqlite3.Database(path.join(__dirname, "yaniv.db"));

db.run(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    identityNumber TEXT,
    firstName TEXT,
    lastName TEXT,
    username TEXT UNIQUE,
    password TEXT,
    birthDate TEXT,
    email TEXT,
    phone TEXT,
    profileImage TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

db.run(`ALTER TABLE users ADD COLUMN identityNumber TEXT`, () => {});
db.run(`ALTER TABLE users ADD COLUMN birthDate TEXT`, () => {});
db.run(`ALTER TABLE users ADD COLUMN profileImage TEXT`, () => {});

db.run(`
  CREATE TABLE IF NOT EXISTS games (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    mode TEXT NOT NULL,
    playerUsername TEXT NOT NULL,
    opponentUsername TEXT NOT NULL,
    playerScore INTEGER NOT NULL,
    opponentScore INTEGER NOT NULL,
    winnerUsername TEXT NOT NULL,
    loserUsername TEXT NOT NULL,
    playedAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

db.run(`
  CREATE TABLE IF NOT EXISTS wins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    gameId INTEGER,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(gameId) REFERENCES games(id)
  )
`);

db.run(`
  CREATE TABLE IF NOT EXISTS losses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    gameId INTEGER,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(gameId) REFERENCES games(id)
  )
`);

app.get("/", (req, res) => {
  res.send("Yaniv server is running");
});

app.get("/health", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ instanceId: SERVER_INSTANCE_ID });
});

const getActiveSession = (username) => {
  const session = activeSessions.get(username);
  if (!session) return null;
  if (Date.now() - session.lastSeen > SESSION_TIMEOUT_MS) {
    activeSessions.delete(username);
    return null;
  }
  return session;
};

const requireLocalAdmin = (req, res, next) => {
  if (process.env.NODE_ENV === "production") return res.sendStatus(404);
  const username = String(req.get("x-yaniv-username") || "").trim();
  const session = getActiveSession(username);
  if (username.toLowerCase() !== "eli1045") return res.sendStatus(403);
  if (!session || session.token !== String(req.get("x-yaniv-session") || "")) return res.sendStatus(401);
  session.lastSeen = Date.now();
  next();
};

app.get("/admin/users", requireLocalAdmin, (_req, res) => {
  db.all(`SELECT id, identityNumber, firstName, lastName, username, birthDate, email, phone, profileImage, createdAt FROM users ORDER BY id`, [], (err, users) => {
    if (err) return res.status(500).json({ message: "לא ניתן לטעון משתמשים" });
    res.set("Cache-Control", "no-store").json({ users });
  });
});

app.patch("/admin/users/:id/password", requireLocalAdmin, (req, res) => {
  const id = Number(req.params.id);
  const password = String(req.body?.password || "").trim();
  if (!Number.isInteger(id) || id < 1 || password.length < 4) return res.status(400).json({ message: "נא לבחור סיסמה בת ארבעה תווים לפחות" });
  db.run("UPDATE users SET password = ? WHERE id = ?", [hashPassword(password), id], function (err) {
    if (err) return res.status(500).json({ message: "לא ניתן לאפס סיסמה" });
    if (!this.changes) return res.status(404).json({ message: "המשתמש לא נמצא" });
    db.get("SELECT username FROM users WHERE id = ?", [id], (_selectErr, user) => {
      if (user?.username) activeSessions.delete(user.username);
      res.json({ message: "הסיסמה עודכנה ונשמרה בצורה מוצפנת" });
    });
  });
});

app.post("/auth/heartbeat", (req, res) => {
  const username = String(req.body?.username || "").trim();
  const sessionToken = String(req.body?.sessionToken || "");
  const session = getActiveSession(username);

  if (!session || session.token !== sessionToken) {
    return res.status(401).json({ message: "ההתחברות אינה פעילה" });
  }

  session.lastSeen = Date.now();
  res.json({ active: true });
});

app.post("/auth/logout", (req, res) => {
  const username = String(req.body?.username || "").trim();
  const sessionToken = String(req.body?.sessionToken || "");
  const session = activeSessions.get(username);

  if (session && session.token === sessionToken) {
    activeSessions.delete(username);
  }

  res.status(204).end();
});

const createRoomCode = () => {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";

  for (let i = 0; i < 5; i++) {
    code += letters[Math.floor(Math.random() * letters.length)];
  }

  if (rooms.has(code)) {
    return createRoomCode();
  }

  return code;
};

const serializeRoom = (room) => ({
  code: room.code,
  host: room.host,
  players: room.players,
  status: room.status,
  autoMatch: Boolean(room.autoMatch),
  tournamentMatch: Boolean(room.tournamentMatch),
  tournamentId: room.tournamentId || null,
  tournamentStage: room.tournamentStage || null,
  tournamentMatchIndex: Number.isInteger(room.tournamentMatchIndex)
    ? room.tournamentMatchIndex
    : null,
  createdAt: room.createdAt,
});

const shuffleCards = (cards) => {
  const shuffled = [...cards];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const randomIndex = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[i]];
  }

  return shuffled;
};

const createDeck = () => {
  const deck = [];

  SUITS.forEach((suit) => {
    RANKS.forEach((rank) => {
      deck.push({ id: `${suit}-${rank}`, suit, rank });
    });
  });

  deck.push({ id: "joker-1", suit: "joker", rank: 0 });
  deck.push({ id: "joker-2", suit: "joker", rank: 0 });

  return shuffleCards(deck);
};

const getCardValue = (card) => {
  if (card.rank === 0) return 0;
  if (card.rank >= 10) return 10;
  return card.rank;
};

const getHandSum = (hand) => {
  return hand.reduce((sum, card) => sum + getCardValue(card), 0);
};

const isTrackableUsername = (username) => {
  return Boolean(
    username &&
    username !== "Guest" &&
    username !== "Computer" &&
    !String(username).startsWith("Guest-")
  );
};

const isValidIsraeliId = (identityNumber) => {
  if (!/^\d{9}$/.test(String(identityNumber || ""))) return false;

  const total = String(identityNumber)
    .split("")
    .map((digit, index) => {
      const value = Number(digit) * (index % 2 === 0 ? 1 : 2);
      return value > 9 ? value - 9 : value;
    })
    .reduce((sum, value) => sum + value, 0);

  return total % 10 === 0;
};

const isValidEmail = (email) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || ""));
};

const isValidPhone = (phone) => {
  return /^05\d{8}$/.test(String(phone || ""));
};

const isValidBirthDate = (birthDate) => {
  const selectedDate = new Date(birthDate);
  const today = new Date();

  return Boolean(birthDate) && !Number.isNaN(selectedDate.getTime()) && selectedDate < today;
};

const saveGameResult = (
  {
    mode,
    playerUsername,
    opponentUsername,
    playerScore,
    opponentScore,
    winnerUsername,
  },
  callback
) => {
  const loserUsername =
    winnerUsername === playerUsername ? opponentUsername : playerUsername;

  db.run(
    `
    INSERT INTO games
    (mode, playerUsername, opponentUsername, playerScore, opponentScore, winnerUsername, loserUsername)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    [
      mode,
      playerUsername,
      opponentUsername,
      playerScore,
      opponentScore,
      winnerUsername,
      loserUsername,
    ],
    function (gameErr) {
      if (gameErr) {
        callback(gameErr);
        return;
      }

      const gameId = this.lastID;

      const insertResult = (table, username, done) => {
        if (!isTrackableUsername(username)) {
          done();
          return;
        }

        db.run(
          `INSERT INTO ${table} (username, gameId) VALUES (?, ?)`,
          [username, gameId],
          done
        );
      };

      insertResult("wins", winnerUsername, (winErr) => {
        if (winErr) {
          callback(winErr);
          return;
        }

        insertResult("losses", loserUsername, (lossErr) => {
          if (lossErr) {
            callback(lossErr);
            return;
          }

          callback(null, gameId);
        });
      });
    }
  );
};

const compareCards = (a, b) => {
  const suitOrder = { "♠": 1, "♥": 2, "♦": 3, "♣": 4, joker: 5 };

  if (a.rank !== b.rank) return a.rank - b.rank;
  return suitOrder[a.suit] - suitOrder[b.suit];
};

const sortCards = (cards) => {
  return [...cards].sort(compareCards);
};

const isSameRankDrop = (cards) => {
  if (cards.length < 2 || cards.length > 4) return false;
  if (cards.some((card) => card.rank === 0)) return false;

  const firstRank = cards[0].rank;
  return cards.every((card) => card.rank === firstRank);
};

const getRunStartRank = (cards) => {
  const regularCards = cards.filter((card) => card.rank !== 0);
  if (regularCards.length === 0) return null;

  const lowestRank = Math.min(...regularCards.map((card) => card.rank));
  const highestRank = Math.max(...regularCards.map((card) => card.rank));
  const minimumStart = Math.max(1, highestRank - cards.length + 1);
  const maximumStart = Math.min(lowestRank, 14 - cards.length);

  return minimumStart <= maximumStart ? maximumStart : null;
};

const isRunDrop = (cards) => {
  if (cards.length < 3) return false;

  const regularCards = cards.filter((card) => card.rank !== 0);
  if (regularCards.length === 0) return false;

  const firstSuit = regularCards[0].suit;
  const sameSuit = regularCards.every((card) => card.suit === firstSuit);
  if (!sameSuit) return false;

  const sorted = sortCards(regularCards);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].rank === sorted[i - 1].rank) return false;
  }

  return getRunStartRank(cards) !== null;
};

const isValidDrop = (cards) => {
  if (!cards || cards.length === 0) return false;
  if (cards.length === 1) return true;

  return isSameRankDrop(cards) || isRunDrop(cards);
};

const normalizeDropOrder = (cards) => {
  if (!cards || cards.length <= 1) return cards;

  if (isRunDrop(cards)) {
    const startRank = getRunStartRank(cards);
    const regularCards = sortCards(cards.filter((card) => card.rank !== 0));
    const jokers = cards.filter((card) => card.rank === 0);
    const orderedCards = [];

    for (let rank = startRank; rank < startRank + cards.length; rank++) {
      const regularCard = regularCards.find((card) => card.rank === rank);
      orderedCards.push(regularCard || jokers.shift());
    }

    return orderedCards;
  }

  if (isSameRankDrop(cards)) {
    return sortCards(cards);
  }

  return cards;
};

const getAllowedDiscardIds = (lastDropIds = []) => {
  if (lastDropIds.length <= 2) return lastDropIds;

  return [lastDropIds[0], lastDropIds[lastDropIds.length - 1]];
};

const recycleOnlineDiscardPile = (discardPile, lastDropIds = []) => {
  const visibleDiscardCards = discardPile.filter((card) =>
    lastDropIds.includes(card.id)
  );
  const recyclableCards = discardPile.filter(
    (card) => !lastDropIds.includes(card.id)
  );

  return {
    deck: shuffleCards(recyclableCards),
    discardPile: visibleDiscardCards,
  };
};

const createOnlineGame = (players) => {
  const deck = createDeck();
  const hands = {};

  players.forEach((player) => {
    hands[player] = deck.splice(0, 5);
  });
  const firstDiscard = deck.splice(0, 1);

  return {
    deck,
    hands,
    discardPile: firstDiscard,
    lastDropIds: firstDiscard.map((card) => card.id),
    currentTurn: players[0],
    startedAt: new Date().toISOString(),
  };
};

const createScoreBoard = (players) => {
  return Object.fromEntries(players.map((player) => [player, 0]));
};

const createStartedTournamentRoom = ({
  players,
  tournamentId,
  tournamentStage,
  tournamentMatchIndex,
}) => {
  const code = createRoomCode();
  const room = {
    code,
    host: players[0],
    players,
    status: "playing",
    scores: createScoreBoard(players),
    roundResult: null,
    finalResult: null,
    game: createOnlineGame(players),
    tournamentMatch: true,
    tournamentId,
    tournamentStage,
    tournamentMatchIndex,
    createdAt: new Date().toISOString(),
  };

  rooms.set(code, room);

  return room;
};

const findActiveTournamentRoomForPlayer = (username) => {
  return [...rooms.values()].find(
    (room) =>
      room.tournamentMatch &&
      room.players.includes(username) &&
      ["playing", "roundOver"].includes(room.status)
  );
};

const recordTournamentWinner = (room, winner) => {
  if (!room.tournamentMatch || !room.tournamentId || !winner) return;

  const session = tournamentSessions.get(room.tournamentId);
  if (!session) return;

  if (room.tournamentStage === "semifinal") {
    if (session.semifinalWinners[room.tournamentMatchIndex]) return;

    session.semifinalWinners[room.tournamentMatchIndex] = winner;

    if (session.semifinalWinners.every(Boolean) && !session.finalRoom) {
      const finalRoom = createStartedTournamentRoom({
        players: session.semifinalWinners,
        tournamentId: session.id,
        tournamentStage: "final",
        tournamentMatchIndex: 0,
      });

      session.finalRoom = finalRoom.code;
      session.status = "final";
    }

    return;
  }

  if (room.tournamentStage === "final") {
    session.champion = winner;
    session.status = "finished";
  }
};

const serializeRoomForPlayer = (room, username) => {
  const serialized = serializeRoom(room);

  if (!room.game) {
    return serialized;
  }

  const playerHand = room.game.hands[username] || [];
  const opponent = room.players.find((player) => player !== username);
  const opponentHand = opponent ? room.game.hands[opponent] || [] : [];

  return {
    ...serialized,
    game: {
      playerHand,
      playerSum: getHandSum(playerHand),
      opponent,
      opponentCardCount: opponentHand.length,
      deckCount: room.game.deck.length,
      discardPile: room.game.discardPile,
      lastDropIds: room.game.lastDropIds,
      discardTop: room.game.discardPile.at(-1),
      currentTurn: room.game.currentTurn,
      scores: room.scores || createScoreBoard(room.players),
      roundResult: room.roundResult || null,
      finalResult: room.finalResult || null,
      isRoundOver: room.status === "roundOver" || room.status === "finished",
      startedAt: room.game.startedAt,
    },
  };
};

const finishOnlineRound = (room, caller) => {
  const opponent = room.players.find((player) => player !== caller);
  const callerSum = getHandSum(room.game.hands[caller] || []);
  const opponentSum = getHandSum(room.game.hands[opponent] || []);
  const assaf = opponentSum <= callerSum;
  const pointsTarget = assaf ? caller : opponent;
  const pointsAdded = assaf ? callerSum + ASSAF_PENALTY : opponentSum;

  room.scores[pointsTarget] += pointsAdded;
  room.roundResult = {
    caller,
    winner: assaf ? opponent : caller,
    assaf,
    pointsTarget,
    pointsAdded,
    sums: {
      [caller]: callerSum,
      [opponent]: opponentSum,
    },
  };
  const isGameFinished = Object.values(room.scores).some((score) => score >= MAX_SCORE);
  room.status = isGameFinished ? "finished" : "roundOver";

  if (isGameFinished) {
    const [playerOne, playerTwo] = room.players;
    const playerOneScore = room.scores[playerOne] || 0;
    const playerTwoScore = room.scores[playerTwo] || 0;
    const finalWinner = playerOneScore <= playerTwoScore ? playerOne : playerTwo;

    room.finalResult = {
      winner: finalWinner,
      loser: finalWinner === playerOne ? playerTwo : playerOne,
      scores: room.scores,
    };

    recordTournamentWinner(room, finalWinner);

    if (isTrackableUsername(playerOne) || isTrackableUsername(playerTwo)) {
      saveGameResult(
        {
          mode: "online",
          playerUsername: playerOne,
          opponentUsername: playerTwo,
          playerScore: playerOneScore,
          opponentScore: playerTwoScore,
          winnerUsername: finalWinner,
        },
        () => {}
      );
    }
  }
};

app.get("/rooms/:code", (req, res) => {
  const { code } = req.params;
  const { username } = req.query;
  const room = rooms.get(code.toUpperCase());

  if (!room) {
    return res.status(404).json({ message: "החדר לא נמצא" });
  }

  if (!room.players.includes(String(username || ""))) {
    return res.status(403).json({ message: "אין לך גישה לחדר הזה" });
  }

  res.json({ room: serializeRoomForPlayer(room, username) });
});

app.post("/rooms/:code/leave", (req, res) => {
  const { code } = req.params;
  const username = String(req.query.username || req.body?.username || "");
  const room = rooms.get(code.toUpperCase());

  if (!room) {
    return res.status(404).json({ message: "החדר לא נמצא" });
  }

  if (!room.players.includes(username)) {
    return res.status(403).json({ message: "אין לך גישה לחדר הזה" });
  }

  rooms.delete(room.code);
  res.json({ message: "יצאת מהחדר" });
});

app.post("/rooms/:code/new-round", (req, res) => {
  const { code } = req.params;
  const { username } = req.body;
  const room = rooms.get(code.toUpperCase());

  if (!room) {
    return res.status(404).json({ message: "החדר לא נמצא" });
  }

  if (room.host !== username) {
    return res.status(403).json({ message: "רק יוצר החדר יכול להתחיל סיבוב" });
  }

  if (room.status !== "roundOver") {
    return res.status(409).json({ message: "אי אפשר להתחיל סיבוב כרגע" });
  }

  room.status = "playing";
  room.roundResult = null;
  room.finalResult = null;
  room.game = createOnlineGame(room.players);

  res.json({ room: serializeRoomForPlayer(room, username) });
});

app.post("/rooms/:code/play", (req, res) => {
  const { code } = req.params;
  const { username, cardIds, drawType, discardCardId } = req.body;
  const room = rooms.get(code.toUpperCase());

  if (!room || !room.game) {
    return res.status(404).json({ message: "המשחק לא נמצא" });
  }

  if (room.status !== "playing") {
    return res.status(409).json({ message: "המשחק לא פעיל" });
  }

  if (room.game.currentTurn !== username) {
    return res.status(403).json({ message: "זה לא התור שלך" });
  }

  const playerHand = room.game.hands[username] || [];
  const droppedCards = cardIds
    .map((cardId) => playerHand.find((card) => card.id === cardId))
    .filter(Boolean);

  if (droppedCards.length !== cardIds.length || !isValidDrop(droppedCards)) {
    return res.status(400).json({ message: "הזריקה לא חוקית" });
  }

  let cardToTake = null;

  if (drawType === "deck") {
    if (room.game.deck.length === 0) {
      const recycled = recycleOnlineDiscardPile(
        room.game.discardPile,
        room.game.lastDropIds
      );

      if (recycled.deck.length === 0) {
        return res.status(400).json({ message: "אין קלפים בקופה" });
      }

      room.game.deck = recycled.deck;
      room.game.discardPile = recycled.discardPile;
    }

    cardToTake = room.game.deck.shift();
  }

  if (drawType === "discard") {
    const allowedDiscardIds = getAllowedDiscardIds(room.game.lastDropIds);

    if (!discardCardId || !allowedDiscardIds.includes(discardCardId)) {
      return res.status(400).json({ message: "אי אפשר לקחת את הקלף הזה" });
    }

    cardToTake = room.game.discardPile.find(
      (card) => card.id === discardCardId
    );

    if (cardToTake) {
      room.game.discardPile = room.game.discardPile.filter(
        (card) => card.id !== discardCardId
      );
    }
  }

  if (!cardToTake) {
    return res.status(400).json({ message: "אין קלף לקחת" });
  }

  const orderedDroppedCards = normalizeDropOrder(droppedCards);
  room.game.hands[username] = playerHand
    .filter((card) => !cardIds.includes(card.id))
    .concat(cardToTake);
  room.game.discardPile.push(...orderedDroppedCards);
  room.game.lastDropIds = orderedDroppedCards.map((card) => card.id);

  const nextPlayer = room.players.find((player) => player !== username);
  room.game.currentTurn = nextPlayer || username;

  res.json({ room: serializeRoomForPlayer(room, username) });
});

app.post("/rooms/:code/yaniv", (req, res) => {
  const { code } = req.params;
  const { username } = req.body;
  const room = rooms.get(code.toUpperCase());

  if (!room || !room.game) {
    return res.status(404).json({ message: "המשחק לא נמצא" });
  }

  if (room.status !== "playing") {
    return res.status(409).json({ message: "המשחק לא פעיל" });
  }

  if (room.game.currentTurn !== username) {
    return res.status(403).json({ message: "זה לא התור שלך" });
  }

  const playerSum = getHandSum(room.game.hands[username] || []);

  if (playerSum > YANIV_LIMIT) {
    return res.status(400).json({ message: "אי אפשר לקרוא יניב מעל 7" });
  }

  finishOnlineRound(room, username);

  res.json({ room: serializeRoomForPlayer(room, username) });
});

app.post("/matchmaking/showdown", (req, res) => {
  const { username } = req.body;

  if (!username) {
    return res.status(400).json({ message: "חסר שם שחקן" });
  }

  for (const [roomCode, room] of rooms) {
    if (
      room.autoMatch &&
      room.status === "waiting" &&
      room.players.includes(username)
    ) {
      rooms.delete(roomCode);
    }
  }

  const waitingRoom = [...rooms.values()].find(
    (room) =>
      room.autoMatch &&
      room.status === "waiting" &&
      room.players.length === 1 &&
      !room.players.includes(username)
  );

  if (waitingRoom) {
    waitingRoom.players.push(username);
    waitingRoom.status = "playing";
    waitingRoom.scores = createScoreBoard(waitingRoom.players);
    waitingRoom.roundResult = null;
    waitingRoom.finalResult = null;
    waitingRoom.game = createOnlineGame(waitingRoom.players);

    return res.json({ room: serializeRoomForPlayer(waitingRoom, username) });
  }

  const code = createRoomCode();
  const room = {
    code,
    host: username,
    players: [username],
    status: "waiting",
    scores: {},
    autoMatch: true,
    createdAt: new Date().toISOString(),
  };

  rooms.set(code, room);

  res.json({ room: serializeRoomForPlayer(room, username) });
});

app.post("/matchmaking/tournament", (req, res) => {
  const { username } = req.body;

  if (!username) {
    return res.status(400).json({ message: "חסר שם שחקן" });
  }

  if (!isTrackableUsername(username)) {
    return res.status(403).json({ message: "צריך להתחבר כדי לשחק בטורניר" });
  }

  const activeRoom = findActiveTournamentRoomForPlayer(username);

  if (activeRoom) {
    return res.json({ room: serializeRoomForPlayer(activeRoom, username) });
  }

  if (!tournamentQueue.includes(username)) {
    tournamentQueue.push(username);
  }

  if (tournamentQueue.length < 4) {
    return res.json({
      status: "waiting",
      waitingPlayers: tournamentQueue.length,
      neededPlayers: 4,
    });
  }

  const players = tournamentQueue.splice(0, 4);
  const sessionId = createRoomCode();
  const firstSemifinal = createStartedTournamentRoom({
    players: [players[0], players[1]],
    tournamentId: sessionId,
    tournamentStage: "semifinal",
    tournamentMatchIndex: 0,
  });
  const secondSemifinal = createStartedTournamentRoom({
    players: [players[2], players[3]],
    tournamentId: sessionId,
    tournamentStage: "semifinal",
    tournamentMatchIndex: 1,
  });

  tournamentSessions.set(sessionId, {
    id: sessionId,
    players,
    semifinalRooms: [firstSemifinal.code, secondSemifinal.code],
    semifinalWinners: ["", ""],
    finalRoom: null,
    champion: "",
    status: "semifinal",
    createdAt: new Date().toISOString(),
  });

  const playerRoom = [firstSemifinal, secondSemifinal].find((room) =>
    room.players.includes(username)
  );

  res.json({ room: serializeRoomForPlayer(playerRoom, username) });
});

app.get("/tournaments/:id/next-room", (req, res) => {
  const { id } = req.params;
  const { username } = req.query;
  const session = tournamentSessions.get(id);

  if (!session) {
    return res.status(404).json({ message: "הטורניר לא נמצא" });
  }

  if (session.status === "finished") {
    return res.json({
      status: "finished",
      champion: session.champion,
    });
  }

  if (!session.finalRoom) {
    return res.json({
      status: "waiting",
      message: "מחכים לסיום חצי הגמר השני",
    });
  }

  const finalRoom = rooms.get(session.finalRoom);

  if (!finalRoom || !finalRoom.players.includes(username)) {
    return res.json({
      status: "waiting",
      message: "מחכים לשיבוץ לגמר",
    });
  }

  res.json({ room: serializeRoomForPlayer(finalRoom, username) });
});

app.post("/signup", (req, res) => {
  const identityNumber = String(req.body.identityNumber || "").trim();
  const firstName = String(req.body.firstName || "").trim();
  const lastName = String(req.body.lastName || "").trim();
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "").trim();
  const birthDate = String(req.body.birthDate || "").trim();
  const email = String(req.body.email || "").trim();
  const phone = String(req.body.phone || "").trim();
  const profileImage = req.body.profileImage || "";

  if (
    !identityNumber ||
    !firstName ||
    !lastName ||
    !username ||
    !password ||
    !birthDate ||
    !email ||
    !phone
  ) {
    return res.status(400).json({ message: "חובה למלא את כל פרטי ההרשמה" });
  }

  if (!isValidIsraeliId(identityNumber)) {
    return res.status(400).json({ message: "תעודת זהות לא תקינה" });
  }

  if (username.length < 3) {
    return res.status(400).json({ message: "שם משתמש חייב להכיל לפחות 3 תווים" });
  }

  if (password.length < 4) {
    return res.status(400).json({ message: "סיסמה חייבת להכיל לפחות 4 תווים" });
  }

  if (!isValidBirthDate(birthDate)) {
    return res.status(400).json({ message: "תאריך לידה לא תקין" });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({ message: "כתובת אימייל לא תקינה" });
  }

  if (!isValidPhone(phone)) {
    return res.status(400).json({ message: "טלפון חייב להיות מספר נייד ישראלי תקין" });
  }

  db.get(
    "SELECT username, identityNumber FROM users WHERE username = ? OR identityNumber = ?",
    [username, identityNumber],
    (lookupErr, existingUser) => {
      if (lookupErr) {
        return res.status(500).json({ message: "שגיאת שרת" });
      }

      if (existingUser?.username === username) {
        return res.status(409).json({ message: "שם המשתמש כבר קיים" });
      }

      if (existingUser?.identityNumber === identityNumber) {
        return res.status(409).json({ message: "תעודת הזהות כבר רשומה במערכת" });
      }

      db.run(
        `
        INSERT INTO users
        (identityNumber, firstName, lastName, username, password, birthDate, email, phone, profileImage)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          identityNumber,
          firstName,
          lastName,
          username,
          hashPassword(password),
          birthDate,
          email,
          phone,
          profileImage,
        ],
        function (err) {
          if (err) {
            return res.status(400).json({ message: "לא ניתן ליצור משתמש" });
          }

          res.json({
            message: "המשתמש נוצר בהצלחה",
            userId: this.lastID,
          });
        }
      );
    }
  );
});

app.patch("/users/:id", (req, res) => {
  const { id } = req.params;
  const identityNumber = String(req.body.identityNumber || "").trim();
  const firstName = String(req.body.firstName || "").trim();
  const lastName = String(req.body.lastName || "").trim();
  const birthDate = String(req.body.birthDate || "").trim();
  const email = String(req.body.email || "").trim();
  const phone = String(req.body.phone || "").trim();
  const profileImage = req.body.profileImage;

  if (!identityNumber || !firstName || !lastName || !birthDate || !email || !phone) {
    return res.status(400).json({ message: "חובה למלא את כל פרטי הפרופיל" });
  }

  if (!isValidIsraeliId(identityNumber)) {
    return res.status(400).json({ message: "תעודת זהות לא תקינה" });
  }

  if (!isValidBirthDate(birthDate)) {
    return res.status(400).json({ message: "תאריך לידה לא תקין" });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({ message: "כתובת אימייל לא תקינה" });
  }

  if (!isValidPhone(phone)) {
    return res.status(400).json({ message: "טלפון חייב להיות מספר נייד ישראלי תקין" });
  }

  db.get(
    "SELECT id FROM users WHERE identityNumber = ? AND id != ?",
    [identityNumber, id],
    (lookupErr, existingUser) => {
      if (lookupErr) {
        return res.status(500).json({ message: "שגיאת שרת" });
      }

      if (existingUser) {
        return res.status(409).json({ message: "תעודת הזהות כבר רשומה במערכת" });
      }

      db.run(
        `
        UPDATE users
        SET identityNumber = ?,
            firstName = ?,
            lastName = ?,
            birthDate = ?,
            email = ?,
            phone = ?,
            profileImage = COALESCE(?, profileImage)
        WHERE id = ?
        `,
        [
          identityNumber,
          firstName,
          lastName,
          birthDate,
          email,
          phone,
          profileImage,
          id,
        ],
        function (err) {
          if (err) {
            return res.status(400).json({ message: "לא ניתן לעדכן את הפרופיל" });
          }

          if (this.changes === 0) {
            return res.status(404).json({ message: "המשתמש לא נמצא" });
          }

          db.get(
            `
            SELECT id, identityNumber, firstName, lastName, username, birthDate, email, phone, profileImage
            FROM users
            WHERE id = ?
            `,
            [id],
            (selectErr, user) => {
              if (selectErr || !user) {
                return res.status(500).json({ message: "הפרופיל עודכן, אבל לא נטען מחדש" });
              }

              res.json({
                message: "הפרופיל עודכן בהצלחה",
                user,
              });
            }
          );
        }
      );
    }
  );
});

app.patch("/users/:id/password", (req, res) => {
  const { id } = req.params;
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ message: "חובה למלא סיסמה נוכחית וסיסמה חדשה" });
  }

  if (newPassword.length < 4) {
    return res.status(400).json({ message: "הסיסמה החדשה חייבת להכיל לפחות 4 תווים" });
  }

  db.get(
    "SELECT password FROM users WHERE id = ?",
    [id],
    (err, user) => {
      if (err) {
        return res.status(500).json({ message: "שגיאת שרת" });
      }

      if (!user) {
        return res.status(404).json({ message: "המשתמש לא נמצא" });
      }

      if (!verifyPassword(currentPassword, user.password)) {
        return res.status(401).json({ message: "הסיסמה הנוכחית שגויה" });
      }

      db.run(
        "UPDATE users SET password = ? WHERE id = ?",
        [hashPassword(newPassword), id],
        (updateErr) => {
          if (updateErr) {
            return res.status(400).json({ message: "לא ניתן לעדכן סיסמה" });
          }

          res.json({ message: "הסיסמה עודכנה בהצלחה" });
        }
      );
    }
  );
});

app.get("/users/:id/stats", (req, res) => {
  const { id } = req.params;

  db.get(
    "SELECT username FROM users WHERE id = ?",
    [id],
    (userErr, user) => {
      if (userErr) {
        return res.status(500).json({ message: "שגיאת שרת" });
      }

      if (!user) {
        return res.status(404).json({ message: "המשתמש לא נמצא" });
      }

      const username = user.username;

      db.get(
        `
        SELECT
          (SELECT COUNT(*) FROM games WHERE playerUsername = ? OR opponentUsername = ?) AS games,
          (SELECT COUNT(*) FROM wins WHERE username = ?) AS wins,
          (SELECT COUNT(*) FROM losses WHERE username = ?) AS losses,
          (
            SELECT MIN(
              CASE
                WHEN playerUsername = ? THEN playerScore
                WHEN opponentUsername = ? THEN opponentScore
              END
            )
            FROM games
            WHERE playerUsername = ? OR opponentUsername = ?
          ) AS bestScore
        `,
        [username, username, username, username, username, username, username, username],
        (statsErr, stats) => {
          if (statsErr) {
            return res.status(500).json({ message: "לא ניתן לטעון סטטיסטיקות" });
          }

          db.all(
            `
            SELECT mode, COUNT(*) AS total
            FROM games
            WHERE playerUsername = ? OR opponentUsername = ?
            GROUP BY mode
            `,
            [username, username],
            (modeErr, modes) => {
              if (modeErr) {
                return res.status(500).json({ message: "לא ניתן לטעון סטטיסטיקות" });
              }

              db.all(
                `
                SELECT mode, playerUsername, opponentUsername, playerScore, opponentScore, winnerUsername, playedAt
                FROM games
                WHERE playerUsername = ? OR opponentUsername = ?
                ORDER BY playedAt DESC
                LIMIT 5
                `,
                [username, username],
                (recentErr, recentGames) => {
                  if (recentErr) {
                    return res.status(500).json({ message: "לא ניתן לטעון סטטיסטיקות" });
                  }

                  const modeTotals = Object.fromEntries(
                    modes.map((modeRow) => [modeRow.mode, modeRow.total])
                  );
                  const games = stats.games || 0;
                  const wins = stats.wins || 0;

                  res.json({
                    stats: {
                      games,
                      wins,
                      losses: stats.losses || 0,
                      bestScore: stats.bestScore ?? null,
                      winRate: games > 0 ? Math.round((wins / games) * 100) : 0,
                      machineGames: modeTotals.machine || 0,
                      onlineGames: modeTotals.online || 0,
                      recentGames: recentGames || [],
                    },
                  });
                }
              );
            }
          );
        }
      );
    }
  );
});

app.post("/games/results", (req, res) => {
  const {
    mode = "machine",
    playerUsername,
    opponentUsername = "Computer",
    playerScore,
    opponentScore,
    winnerUsername,
  } = req.body;

  if (!isTrackableUsername(playerUsername)) {
    return res.status(400).json({ message: "אי אפשר לשמור משחק של אורח" });
  }

  if (!winnerUsername) {
    return res.status(400).json({ message: "חסר מנצח" });
  }

  const normalizedPlayerScore = Number(playerScore);
  const normalizedOpponentScore = Number(opponentScore);

  if (!Number.isFinite(normalizedPlayerScore) || !Number.isFinite(normalizedOpponentScore)) {
    return res.status(400).json({ message: "ניקוד משחק לא תקין" });
  }

  saveGameResult(
    {
      mode,
      playerUsername,
      opponentUsername,
      playerScore: normalizedPlayerScore,
      opponentScore: normalizedOpponentScore,
      winnerUsername,
    },
    (gameErr, gameId) => {
      if (gameErr) {
        return res.status(500).json({ message: "לא ניתן לשמור משחק" });
      }

      res.json({
        message: "תוצאת המשחק נשמרה",
        gameId,
      });
    }
  );
});

app.post("/login", (req, res) => {
  const { username, password } = req.body;

  db.get(
    `
    SELECT id, identityNumber, firstName, lastName, username, password, birthDate, email, phone, profileImage
    FROM users
    WHERE username = ?
    `,
    [username],
    (err, user) => {
      if (err) {
        return res.status(500).json({ message: "שגיאת שרת" });
      }

      if (!user || !verifyPassword(password, user.password)) {
        return res.status(401).json({ message: "שם משתמש או סיסמה שגויים" });
      }

      if (getActiveSession(user.username)) {
        return res.status(409).json({
          message: "המשתמש הזה כבר מחובר כרגע ממכשיר או מחלון אחר",
        });
      }

      const sessionToken = randomUUID();
      activeSessions.set(user.username, {
        token: sessionToken,
        lastSeen: Date.now(),
      });

      if (!isHashedPassword(user.password)) {
        db.run("UPDATE users SET password = ? WHERE id = ?", [
          hashPassword(password),
          user.id,
        ]);
      }

      const { password: _password, ...safeUser } = user;

      res.json({
        message: "התחברת בהצלחה",
        user: safeUser,
        sessionToken,
      });
    }
  );
});

if (require.main === module) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Yaniv server running on port ${PORT}`);
  });
}

module.exports = {
  ASSAF_PENALTY,
  MAX_SCORE,
  app,
  createOnlineGame,
  createScoreBoard,
  finishOnlineRound,
  getAllowedDiscardIds,
  getHandSum,
  isTrackableUsername,
  isValidBirthDate,
  isValidEmail,
  isValidIsraeliId,
  isValidDrop,
  isValidPhone,
  recycleOnlineDiscardPile,
};
