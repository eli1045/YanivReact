export const MAX_SCORE = 100;
export const YANIV_LIMIT = 7;
export const ASSAF_PENALTY = 30;

export const SUITS = ["♠", "♥", "♦", "♣"];
export const RANKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

export const shuffleCards = (cards) => {
  const shuffled = [...cards];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const randomIndex = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[i]];
  }

  return shuffled;
};

export const getCardValue = (card) => {
  if (card.rank === 0) return 0;
  if (card.rank >= 10) return 10;
  return card.rank;
};

export const getCardLabel = (card) => {
  if (card.rank === 0) return "JOKER";

  const rankNames = {
    1: "A",
    11: "J",
    12: "Q",
    13: "K",
  };

  return `${rankNames[card.rank] || card.rank}${card.suit}`;
};

export const getHandSum = (hand) => {
  return hand.reduce((sum, card) => sum + getCardValue(card), 0);
};

export const compareCards = (a, b) => {
  const suitOrder = { "♠": 1, "♥": 2, "♦": 3, "♣": 4, joker: 5 };

  if (a.rank !== b.rank) return a.rank - b.rank;
  return suitOrder[a.suit] - suitOrder[b.suit];
};

export const sortCards = (cards) => {
  return [...cards].sort(compareCards);
};

export const isSameRankDrop = (cards) => {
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

export const isRunDrop = (cards) => {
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

export const isValidDrop = (cards) => {
  if (!cards || cards.length === 0) return false;
  if (cards.length === 1) return true;

  return isSameRankDrop(cards) || isRunDrop(cards);
};

export const normalizeDropOrder = (cards) => {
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

export const createDeck = () => {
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

export const getAllowedDiscardIds = (lastDropIds) => {
  if (lastDropIds.length <= 2) return lastDropIds;

  return [lastDropIds[0], lastDropIds[lastDropIds.length - 1]];
};

const getCombinations = (cards) => {
  const combinations = [];
  const total = 1 << cards.length;

  for (let mask = 1; mask < total; mask++) {
    const combination = cards.filter((_, index) => mask & (1 << index));

    if (combination.length > 1) {
      combinations.push(combination);
    }
  }

  return combinations;
};

export const findBestDrop = (hand) => {
  const legalDrops = getCombinations(hand).filter(isValidDrop);

  if (legalDrops.length === 0) {
    return [
      [...hand].sort((a, b) => getCardValue(b) - getCardValue(a))[0],
    ];
  }

  return legalDrops.sort((a, b) => {
    const valueDiff = getHandSum(b) - getHandSum(a);
    if (valueDiff !== 0) return valueDiff;

    return b.length - a.length;
  })[0];
};

const getFutureHandScore = (hand) => {
  const bestNextDrop = findBestDrop(hand);
  const handAfterBestDrop = hand.filter(
    (card) => !bestNextDrop.some((dropCard) => dropCard.id === card.id)
  );

  return getHandSum(handAfterBestDrop);
};

export const chooseDiscardToTake = (handAfterDrop, visibleDiscardCards, previousHandSum) => {
  const deckDrawBaseline = getHandSum(handAfterDrop) + 5;
  const usefulDiscardCards = visibleDiscardCards
    .map((card) => {
      const nextHand = [...handAfterDrop, card];
      const immediateSum = getHandSum(nextHand);
      const futureScore = getFutureHandScore(nextHand);
      const bestFutureDrop = findBestDrop(nextHand);
      const comboBonus = bestFutureDrop.length > 1 ? bestFutureDrop.length * 2 : 0;

      return {
        card,
        score: futureScore - comboBonus,
        immediateSum,
      };
    })
    .filter(({ immediateSum, score }) => {
      return immediateSum < previousHandSum || score <= deckDrawBaseline;
    })
    .sort((a, b) => {
      if (a.score !== b.score) return a.score - b.score;
      if (a.immediateSum !== b.immediateSum) return a.immediateSum - b.immediateSum;

      return getCardValue(a.card) - getCardValue(b.card);
    });

  return usefulDiscardCards[0]?.card || null;
};

export const recycleDiscardPile = (discardPile, lastDropIds) => {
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
