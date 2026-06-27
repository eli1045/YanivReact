import { createContext, useContext, useState } from "react";

const GameContext = createContext();
const MAX_SCORE = 50;

const getCardValue = (card) => {
  if (card.rank === 0) return 0;
  if (card.rank >= 10) return 10;
  return card.rank;
};

const getHandSum = (hand) => {
  return hand.reduce((sum, card) => sum + getCardValue(card), 0);
};

const isValidDrop = (cards) => {
  if (!cards || cards.length === 0) return false;

  if (cards.length === 1) return true;

  const jokers = cards.filter((card) => card.rank === 0);
  const regularCards = cards.filter((card) => card.rank !== 0);

  // זוג / שלישייה / רביעייה באותו ערך, כולל ג'וקרים
  if (regularCards.length > 0) {
    const firstRank = regularCards[0].rank;
    const sameRank = regularCards.every((card) => card.rank === firstRank);

    if (sameRank && cards.length <= 4) {
      return true;
    }
  }

  // סדרה חייבת להיות לפחות 3 קלפים
  if (cards.length < 3) return false;

  // אי אפשר סדרה רק מג'וקרים
  if (regularCards.length === 0) return false;

  // כל הקלפים הרגילים חייבים להיות מאותו סוג
  const firstSuit = regularCards[0].suit;
  const sameSuit = regularCards.every((card) => card.suit === firstSuit);

  if (!sameSuit) return false;

  const sorted = [...regularCards].sort((a, b) => a.rank - b.rank);

  // אין כפילויות בסדרה
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].rank === sorted[i - 1].rank) {
      return false;
    }
  }

  // בודקים כמה חורים יש בין הקלפים
  let gaps = 0;

  for (let i = 1; i < sorted.length; i++) {
    gaps += sorted[i].rank - sorted[i - 1].rank - 1;
  }

  return gaps <= jokers.length;
};

const createDeck = () => {
  const suits = ["♠", "♥", "♦", "♣"];
  const ranks = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
  const deck = [];

  suits.forEach((suit) => {
    ranks.forEach((rank) => {
      deck.push({ id: `${suit}-${rank}`, suit, rank });
    });
  });

  deck.push({ id: "joker-1", suit: "joker", rank: 0 });
  deck.push({ id: "joker-2", suit: "joker", rank: 0 });

  return deck.sort(() => Math.random() - 0.5);
};

export function GameProvider({ children }) {
  const [deck, setDeck] = useState([]);
  const [playerHand, setPlayerHand] = useState([]);
  const [computerHand, setComputerHand] = useState([]);
  const [discardPile, setDiscardPile] = useState([]);
  const [lastDropIds, setLastDropIds] = useState([]);
  const [currentTurn, setCurrentTurn] = useState("player");
  const [gameMessage, setGameMessage] = useState("");

  const [playerScore, setPlayerScore] = useState(0);
  const [computerScore, setComputerScore] = useState(0);

  const playerSum = getHandSum(playerHand);
  const computerSum = getHandSum(computerHand);

  const dealRound = () => {
    const newDeck = createDeck();
    const player = newDeck.splice(0, 5);
    const computer = newDeck.splice(0, 5);
    const firstDiscard = newDeck.splice(0, 1);

    setDeck(newDeck);
    setPlayerHand(player);
    setComputerHand(computer);
    setDiscardPile(firstDiscard);
    setLastDropIds(firstDiscard.map((card) => card.id));
    setCurrentTurn("player");
    setGameMessage("");
  };

  const startGame = () => {
    setPlayerScore(0);
    setComputerScore(0);
    dealRound();
  };

  const startNewRound = () => {
    dealRound();
  };

  const finishRound = (newPlayerScore, newComputerScore, message) => {
    setPlayerScore(newPlayerScore);
    setComputerScore(newComputerScore);

    if (newPlayerScore >= MAX_SCORE) {
      setGameMessage(`${message}\nהמשחק נגמר! המחשב ניצח.`);
      setCurrentTurn("gameOver");
      return;
    }

    if (newComputerScore >= MAX_SCORE) {
      setGameMessage(`${message}\nהמשחק נגמר! אתה ניצחת!`);
      setCurrentTurn("gameOver");
      return;
    }

    setGameMessage(message);
    setCurrentTurn("roundOver");
  };

  const dropCards = (cardsToDrop) => {
    if (currentTurn !== "player") return;
    if (!cardsToDrop || cardsToDrop.length === 0) return;

    const droppedCards = playerHand.filter((card) =>
      cardsToDrop.includes(card.id)
    );

    if (!isValidDrop(droppedCards)) {
      setGameMessage("זריקה לא חוקית");
      return;
    }

    setGameMessage("");

    setPlayerHand((prevHand) =>
      prevHand.filter((card) => !cardsToDrop.includes(card.id))
    );

    setDiscardPile((prevPile) => [...prevPile, ...droppedCards]);
    setLastDropIds(droppedCards.map((card) => card.id));
    setCurrentTurn("playerDraw");
  };

  const takeFromDeck = () => {
    if (currentTurn !== "playerDraw") return;
    if (deck.length === 0) return;

    const newDeck = [...deck];
    const card = newDeck.shift();

    setPlayerHand((prevHand) => [...prevHand, card]);
    setDeck(newDeck);
    setCurrentTurn("computer");
    setGameMessage("");
  };

  const takeFromDiscard = (cardId) => {
    if (currentTurn !== "playerDraw") return;
    if (discardPile.length === 0) return;

    const allowedIds =
      lastDropIds.length <= 2
        ? lastDropIds
        : [lastDropIds[0], lastDropIds[lastDropIds.length - 1]];

    if (!cardId) {
      setGameMessage("תבחר קלף מהזריקה האחרונה");
      return;
    }

    if (!allowedIds.includes(cardId)) {
      setGameMessage("אפשר לקחת רק קלף חיצוני מהזריקה האחרונה");
      return;
    }

    const card = discardPile.find((c) => c.id === cardId);
    if (!card) return;

    setPlayerHand((prevHand) => [...prevHand, card]);
    setDiscardPile((prevPile) => prevPile.filter((c) => c.id !== cardId));
    setLastDropIds((prev) => prev.filter((id) => id !== cardId));
    setCurrentTurn("computer");
    setGameMessage("");
  };

  const computerMove = () => {
    if (currentTurn !== "computer") return;
    if (computerHand.length === 0) return;

    if (computerSum <= 7) {
      if (playerSum <= computerSum) {
        const penalty = computerSum + 30;
        const newComputerScore = computerScore + penalty;

        finishRound(
          playerScore,
          newComputerScore,
          `אסף! המחשב הכריז יניב, אבל לך יש ${playerSum}. למחשב נוספו ${penalty} נקודות`
        );
      } else {
        const newPlayerScore = playerScore + playerSum;

        finishRound(
          newPlayerScore,
          computerScore,
          `המחשב הכריז יניב! נוספו לך ${playerSum} נקודות`
        );
      }

      return;
    }

    const cardToDrop = [...computerHand].sort(
      (a, b) => getCardValue(b) - getCardValue(a)
    )[0];

    const newComputerHand = computerHand.filter(
      (card) => card.id !== cardToDrop.id
    );

    const newDeck = [...deck];

    if (newDeck.length > 0) {
      const cardFromDeck = newDeck.shift();
      newComputerHand.push(cardFromDeck);
    }

    setComputerHand(newComputerHand);
    setDeck(newDeck);
    setDiscardPile((prevPile) => [...prevPile, cardToDrop]);
    setLastDropIds([cardToDrop.id]);
    setCurrentTurn("player");
    setGameMessage("");
  };

  const callYaniv = () => {
    if (currentTurn !== "player") return;

    if (playerSum > 7) {
      setGameMessage("אי אפשר להכריז יניב מעל 7 נקודות");
      return;
    }

    if (computerSum <= playerSum) {
      const penalty = playerSum + 30;
      const newPlayerScore = playerScore + penalty;

      finishRound(
        newPlayerScore,
        computerScore,
        `אסף! למחשב יש ${computerSum}, לך יש ${playerSum}. נוספו לך ${penalty} נקודות`
      );
    } else {
      const newComputerScore = computerScore + computerSum;

      finishRound(
        playerScore,
        newComputerScore,
        `יניב! ניצחת בסיבוב. למחשב נוספו ${computerSum} נקודות`
      );
    }
  };

  return (
    <GameContext.Provider
      value={{
        deck,
        playerHand,
        computerHand,
        discardPile,
        lastDropIds,
        currentTurn,
        playerSum,
        computerSum,
        playerScore,
        computerScore,
        gameMessage,
        startGame,
        startNewRound,
        dropCards,
        takeFromDeck,
        takeFromDiscard,
        computerMove,
        callYaniv,
      }}
    >
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  return useContext(GameContext);
}