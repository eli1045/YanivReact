const assert = require("node:assert/strict");
const sqlite3 = require("sqlite3").verbose();
const { test } = require("node:test");
const {
  hashPassword,
  isHashedPassword,
  verifyPassword,
} = require("./authUtils");
const {
  ASSAF_PENALTY,
  MAX_SCORE,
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
} = require("./server");

const run = (db, sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      err ? reject(err) : resolve(this);
    });
  });
};

const get = (db, sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      err ? reject(err) : resolve(row);
    });
  });
};

test("password hashing verifies hashes and supports legacy plain passwords", () => {
  const hashedPassword = hashPassword("1234");

  assert.equal(isHashedPassword(hashedPassword), true);
  assert.equal(hashedPassword === "1234", false);
  assert.equal(verifyPassword("1234", hashedPassword), true);
  assert.equal(verifyPassword("wrong", hashedPassword), false);
  assert.equal(verifyPassword("1234", "1234"), true);
});

test("only registered usernames are trackable for tournament and saved stats", () => {
  assert.equal(isTrackableUsername("yaniv"), true);
  assert.equal(isTrackableUsername("Guest"), false);
  assert.equal(isTrackableUsername("Guest-1234"), false);
  assert.equal(isTrackableUsername("Computer"), false);
  assert.equal(isTrackableUsername(""), false);
});

test("signup validation helpers accept only valid personal details", () => {
  assert.equal(isValidIsraeliId("000000018"), true);
  assert.equal(isValidIsraeliId("123456789"), false);
  assert.equal(isValidIsraeliId("1234"), false);

  assert.equal(isValidEmail("yaniv@example.com"), true);
  assert.equal(isValidEmail("yaniv@example"), false);
  assert.equal(isValidEmail("yaniv example.com"), false);

  assert.equal(isValidPhone("0501234567"), true);
  assert.equal(isValidPhone("0301234567"), false);
  assert.equal(isValidPhone("050123456"), false);

  assert.equal(isValidBirthDate("2000-01-01"), true);
  assert.equal(isValidBirthDate("2999-01-01"), false);
  assert.equal(isValidBirthDate("not-a-date"), false);
});

test("users can be stored with hashed passwords in sqlite", async () => {
  const db = new sqlite3.Database("./yaniv.db");
  const username = `test_user_${Date.now()}`;

  try {
    await run(db, "BEGIN TRANSACTION");
    await run(
      db,
      `
      INSERT INTO users
      (identityNumber, firstName, lastName, username, password, birthDate, email, phone, profileImage)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        "000000018",
        "Test",
        "User",
        username,
        hashPassword("1234"),
        "2000-01-01",
        `${username}@example.com`,
        "0501234567",
        "",
      ]
    );

    const user = await get(
      db,
      "SELECT username, password FROM users WHERE username = ?",
      [username]
    );

    assert.equal(user.username, username);
    assert.equal(isHashedPassword(user.password), true);
    assert.equal(verifyPassword("1234", user.password), true);
  } finally {
    await run(db, "ROLLBACK");
    db.close();
  }
});

test("online game deals two players and keeps a visible discard", () => {
  const game = createOnlineGame(["Guest-1111", "Guest-2222"]);

  assert.equal(game.hands["Guest-1111"].length, 5);
  assert.equal(game.hands["Guest-2222"].length, 5);
  assert.equal(game.discardPile.length, 1);
  assert.equal(game.lastDropIds.length, 1);
  assert.equal(game.currentTurn, "Guest-1111");
  assert.equal(game.deck.length, 43);
});

test("server validates Yaniv drops and discard edge-taking rules", () => {
  assert.equal(isValidDrop([{ id: "single", suit: "♠", rank: 9 }]), true);
  assert.equal(
    isValidDrop([
      { id: "h7", suit: "♥", rank: 7 },
      { id: "d7", suit: "♦", rank: 7 },
      { id: "s7", suit: "♠", rank: 7 },
    ]),
    true
  );
  assert.equal(
    isValidDrop([
      { id: "c4", suit: "♣", rank: 4 },
      { id: "c5", suit: "♣", rank: 5 },
      { id: "c6", suit: "♣", rank: 6 },
    ]),
    true
  );
  assert.equal(
    isValidDrop([
      { id: "c4", suit: "♣", rank: 4 },
      { id: "h5", suit: "♥", rank: 5 },
      { id: "c6", suit: "♣", rank: 6 },
    ]),
    false
  );

  assert.deepEqual(getAllowedDiscardIds(["a", "b", "c", "d"]), ["a", "d"]);
  assert.deepEqual(getAllowedDiscardIds(["a", "b"]), ["a", "b"]);
});

test("server recycles only hidden discarded cards back into the deck", () => {
  const recycled = recycleOnlineDiscardPile(
    [
      { id: "hidden-1", suit: "♠", rank: 2 },
      { id: "visible-1", suit: "♥", rank: 3 },
      { id: "visible-2", suit: "♥", rank: 4 },
      { id: "hidden-2", suit: "♣", rank: 5 },
    ],
    ["visible-1", "visible-2"]
  );

  assert.deepEqual(
    recycled.discardPile.map((card) => card.id),
    ["visible-1", "visible-2"]
  );
  assert.deepEqual(
    recycled.deck.map((card) => card.id).sort(),
    ["hidden-1", "hidden-2"]
  );
});

test("online Yaniv round applies Assaf penalty to the caller", () => {
  const room = {
    players: ["Guest-1111", "Guest-2222"],
    scores: createScoreBoard(["Guest-1111", "Guest-2222"]),
    status: "playing",
    game: {
      hands: {
        "Guest-1111": [{ id: "s4", suit: "♠", rank: 4 }],
        "Guest-2222": [{ id: "h3", suit: "♥", rank: 3 }],
      },
    },
  };

  finishOnlineRound(room, "Guest-1111");

  assert.equal(room.status, "roundOver");
  assert.equal(room.roundResult.assaf, true);
  assert.equal(room.roundResult.winner, "Guest-2222");
  assert.equal(room.scores["Guest-1111"], 4 + ASSAF_PENALTY);
});

test("online final result chooses the lower-score player when max score is reached", () => {
  const room = {
    players: ["Guest-1111", "Guest-2222"],
    scores: {
      "Guest-1111": 8,
      "Guest-2222": MAX_SCORE - 5,
    },
    status: "playing",
    game: {
      hands: {
        "Guest-1111": [{ id: "s4", suit: "♠", rank: 4 }],
        "Guest-2222": [{ id: "h8", suit: "♥", rank: 8 }],
      },
    },
  };

  finishOnlineRound(room, "Guest-1111");

  assert.equal(room.status, "finished");
  assert.equal(room.finalResult.winner, "Guest-1111");
  assert.equal(room.finalResult.loser, "Guest-2222");
  assert.equal(getHandSum(room.game.hands["Guest-2222"]), 8);
});
