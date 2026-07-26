import { useCallback, useState } from "react";
import { GameContext } from "./GameStateContext";
import {
  ASSAF_PENALTY,
  MAX_SCORE,
  YANIV_LIMIT,
  chooseDiscardToTake,
  createDeck,
  findBestDrop,
  getAllowedDiscardIds,
  getHandSum,
  isValidDrop,
  normalizeDropOrder,
  recycleDiscardPile,
} from "../utils/yanivRules";

const MACHINE_STATS_KEY = "yanivMachineStats";

const saveMachineGameResult = (winner, playerScore, computerScore) => {
  const currentStats = JSON.parse(
    localStorage.getItem(MACHINE_STATS_KEY) || "{}"
  );
  const playerWon = winner === "player";

  const nextStats = {
    games: (currentStats.games || 0) + 1,
    wins: (currentStats.wins || 0) + (playerWon ? 1 : 0),
    losses: (currentStats.losses || 0) + (playerWon ? 0 : 1),
    bestScore: Math.min(
      currentStats.bestScore ?? playerScore,
      playerScore
    ),
    lastGame: {
      winner,
      playerScore,
      computerScore,
      playedAt: new Date().toISOString(),
    },
  };

  localStorage.setItem(MACHINE_STATS_KEY, JSON.stringify(nextStats));
};

export function GameProvider({ children }) {
  const [deck, setDeck] = useState([]);
  const [playerHand, setPlayerHand] = useState([]);
  const [computerHand, setComputerHand] = useState([]);
  const [discardPile, setDiscardPile] = useState([]);
  const [lastDropIds, setLastDropIds] = useState([]);
  const [currentTurn, setCurrentTurn] = useState("player");
  const [lastRoundResult, setLastRoundResult] = useState(null);
  const [roundHistory, setRoundHistory] = useState([]);

  const [playerScore, setPlayerScore] = useState(0);
  const [computerScore, setComputerScore] = useState(0);

  const playerSum = getHandSum(playerHand);
  const computerSum = getHandSum(computerHand);

  const dealRound = useCallback(() => {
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
  }, []);

  const startGame = useCallback(() => {
    setPlayerScore(0);
    setComputerScore(0);
    setLastRoundResult(null);
    setRoundHistory([]);
    dealRound();
  }, [dealRound]);

  const startNewRound = useCallback(() => {
    setLastRoundResult(null);
    dealRound();
  }, [dealRound]);

  const finishRound = useCallback((newPlayerScore, newComputerScore, result) => {
    setPlayerScore(newPlayerScore);
    setComputerScore(newComputerScore);
    setLastRoundResult(result);
    setRoundHistory((history) => [
      {
        ...result,
        roundNumber: history.length + 1,
        playerScore: newPlayerScore,
        computerScore: newComputerScore,
      },
      ...history,
    ]);

    if (newPlayerScore >= MAX_SCORE) {
      saveMachineGameResult("computer", newPlayerScore, newComputerScore);
      setCurrentTurn("gameOver");
      return;
    }

    if (newComputerScore >= MAX_SCORE) {
      saveMachineGameResult("player", newPlayerScore, newComputerScore);
      setCurrentTurn("gameOver");
      return;
    }

    setCurrentTurn("roundOver");
  }, []);

  const playPlayerTurn = useCallback((cardsToDrop, drawType, discardCardId = null) => {
    if (currentTurn !== "player") return;

    if (!cardsToDrop || cardsToDrop.length === 0) {
      return;
    }

    const droppedCards = cardsToDrop
      .map((cardId) => playerHand.find((card) => card.id === cardId))
      .filter(Boolean);

    if (droppedCards.length !== cardsToDrop.length) {
      return;
    }

    if (!isValidDrop(droppedCards)) {
      return;
    }

    const orderedDroppedCards = normalizeDropOrder(droppedCards);
    const handAfterDrop = playerHand.filter(
      (card) => !cardsToDrop.includes(card.id)
    );

    let newDeck = [...deck];
    let newDiscardPile = [...discardPile];
    let cardToTake = null;

    if (drawType === "deck") {
      if (newDeck.length === 0) {
        const recycled = recycleDiscardPile(newDiscardPile, lastDropIds);

        if (recycled.deck.length === 0) {
          return;
        }

        newDeck = recycled.deck;
        newDiscardPile = recycled.discardPile;
      }

      cardToTake = newDeck.shift();
    }

    if (drawType === "discard") {
      const allowedIds = getAllowedDiscardIds(lastDropIds);

      if (!discardCardId) {
        return;
      }

      if (!allowedIds.includes(discardCardId)) {
        return;
      }

      cardToTake = newDiscardPile.find((card) => card.id === discardCardId);

      if (!cardToTake) return;

      newDiscardPile = newDiscardPile.filter(
        (card) => card.id !== discardCardId
      );
    }

    if (!cardToTake) return;

    const newLastDropIds = orderedDroppedCards.map((card) => card.id);

    setPlayerHand([...handAfterDrop, cardToTake]);
    setDeck(newDeck);
    setDiscardPile([...newDiscardPile, ...orderedDroppedCards]);
    setLastDropIds(newLastDropIds);
    setCurrentTurn("computer");
  }, [currentTurn, deck, discardPile, lastDropIds, playerHand]);

  const computerMove = useCallback(() => {
    if (currentTurn !== "computer") return;
    if (computerHand.length === 0) return;

    if (computerSum <= YANIV_LIMIT && computerSum < playerSum) {
      const newPlayerScore = playerScore + playerSum;

      finishRound(newPlayerScore, computerScore, {
        caller: "computer",
        winner: "computer",
        assaf: false,
        pointsAddedTo: "player",
        pointsAdded: playerSum,
        playerSum,
        computerSum,
      });

      return;
    }

    const cardsToDrop = normalizeDropOrder(findBestDrop(computerHand));
    const cardIdsToDrop = cardsToDrop.map((card) => card.id);

    const newComputerHand = computerHand.filter(
      (card) => !cardIdsToDrop.includes(card.id)
    );

    let newDeck = [...deck];
    let newDiscardPile = [...discardPile];
    const allowedDiscardIds = getAllowedDiscardIds(lastDropIds);
    const visibleDiscardCards = newDiscardPile.filter((card) =>
      allowedDiscardIds.includes(card.id)
    );
    const discardCardToTake = chooseDiscardToTake(
      newComputerHand,
      visibleDiscardCards,
      computerSum
    );

    if (discardCardToTake) {
      newComputerHand.push(discardCardToTake);
      newDiscardPile = newDiscardPile.filter(
        (card) => card.id !== discardCardToTake.id
      );
    } else {
      if (newDeck.length === 0) {
        const recycled = recycleDiscardPile(newDiscardPile, lastDropIds);
        newDeck = recycled.deck;
        newDiscardPile = recycled.discardPile;
      }

      if (newDeck.length === 0) {
        setCurrentTurn("player");
        return;
      }

      const cardFromDeck = newDeck.shift();
      newComputerHand.push(cardFromDeck);
    }

    setComputerHand(newComputerHand);
    setDeck(newDeck);
    setDiscardPile([...newDiscardPile, ...cardsToDrop]);
    setLastDropIds(cardIdsToDrop);
    setCurrentTurn("player");
  }, [
    computerHand,
    computerScore,
    computerSum,
    currentTurn,
    deck,
    discardPile,
    finishRound,
    lastDropIds,
    playerScore,
    playerSum,
  ]);

  const callYaniv = useCallback(() => {
    if (currentTurn !== "player") return;

    if (playerSum > YANIV_LIMIT) {
      return;
    }

    if (computerSum <= playerSum) {
      const penalty = playerSum + ASSAF_PENALTY;
      const newPlayerScore = playerScore + penalty;

      finishRound(newPlayerScore, computerScore, {
        caller: "player",
        winner: "computer",
        assaf: true,
        pointsAddedTo: "player",
        pointsAdded: penalty,
        playerSum,
        computerSum,
      });
    } else {
      const newComputerScore = computerScore + computerSum;

      finishRound(playerScore, newComputerScore, {
        caller: "player",
        winner: "player",
        assaf: false,
        pointsAddedTo: "computer",
        pointsAdded: computerSum,
        playerSum,
        computerSum,
      });
    }
  }, [
    computerScore,
    computerSum,
    currentTurn,
    finishRound,
    playerScore,
    playerSum,
  ]);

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
        lastRoundResult,
        roundHistory,
        startGame,
        startNewRound,
        playPlayerTurn,
        computerMove,
        callYaniv,
      }}
    >
      {children}
    </GameContext.Provider>
  );
}
