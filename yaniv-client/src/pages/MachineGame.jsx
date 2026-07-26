import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useGame } from "../hooks/useGame";
import { API_BASE_URL } from "../services/api";
import {
  MAX_SCORE,
  YANIV_LIMIT,
  chooseDiscardToTake,
  getCardLabel,
  getAllowedDiscardIds,
  getHandSum,
  isValidDrop,
  sortCards,
} from "../utils/yanivRules";

function MachineGame() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [selectedCards, setSelectedCards] = useState([]);
  const [savedGameKey, setSavedGameKey] = useState("");
  const [saveStatus, setSaveStatus] = useState("");
  const didOpenVictory = useRef("");

  const {
    deck,
    playerHand,
    computerHand,
    discardPile,
    lastDropIds,
    playPlayerTurn,
    computerMove,
    callYaniv,
    playerSum,
    computerSum,
    playerScore,
    computerScore,
    currentTurn,
    lastRoundResult,
    roundHistory,
    startGame,
    startNewRound,
  } = useGame();
  const shouldAutoStart = searchParams.get("auto") === "1";

  useEffect(() => {
    startGame();
  }, [shouldAutoStart, startGame]);

  useEffect(() => {
    if (currentTurn !== "computer") return;

    const timer = setTimeout(() => {
      computerMove();
    }, 1000);

    return () => clearTimeout(timer);
  }, [computerMove, currentTurn]);

  const selectedCardObjects = selectedCards
    .map((cardId) => playerHand.find((card) => card.id === cardId))
    .filter(Boolean);
  const hasSelection = selectedCardObjects.length > 0;
  const hasValidSelection = hasSelection && isValidDrop(selectedCardObjects);
  const selectedCardsSum = getHandSum(selectedCardObjects);
  const canCallYaniv = currentTurn === "player" && playerSum <= YANIV_LIMIT;
  const selectedCardBorder = hasValidSelection
    ? "3px solid #22c55e"
    : "3px solid #ef4444";
  const handAfterSelectedDrop = playerHand.filter(
    (card) => !selectedCards.includes(card.id)
  );
  const allowedDiscardIds = getAllowedDiscardIds(lastDropIds);
  const availableDiscardCards = discardPile.filter((card) =>
    allowedDiscardIds.includes(card.id)
  );
  const automaticDiscardCard =
    hasValidSelection
      ? chooseDiscardToTake(
          handAfterSelectedDrop,
          availableDiscardCards,
          playerSum
        )
      : null;
  const selectionHint = getSelectionHint({
    hasSelection,
    hasValidSelection,
    automaticDiscardCard,
  });

  const toggleCard = (cardId) => {
    if (currentTurn !== "player") return;

    if (selectedCards.includes(cardId)) {
      setSelectedCards(selectedCards.filter((id) => id !== cardId));
    } else {
      setSelectedCards([...selectedCards, cardId]);
    }
  };

  const playSelectedTurn = useCallback(() => {
    const discardCardToTake = chooseDiscardToTake(
      handAfterSelectedDrop,
      availableDiscardCards,
      playerSum
    );

    playPlayerTurn(
      selectedCards,
      discardCardToTake ? "discard" : "deck",
      discardCardToTake?.id
    );
    setSelectedCards([]);
  }, [
    availableDiscardCards,
    handAfterSelectedDrop,
    playPlayerTurn,
    playerSum,
    selectedCards,
  ]);

  useEffect(() => {
    if (currentTurn !== "player" || !hasValidSelection) return undefined;

    const timer = setTimeout(() => {
      playSelectedTurn();
    }, 850);

    return () => clearTimeout(timer);
  }, [
    currentTurn,
    discardPile,
    hasValidSelection,
    lastDropIds,
    playPlayerTurn,
    playSelectedTurn,
    playerHand,
    playerSum,
    selectedCards,
  ]);

  useEffect(() => {
    if (currentTurn !== "roundOver") return undefined;

    const timer = setTimeout(() => {
      setSelectedCards([]);
      startNewRound();
    }, 2400);

    return () => clearTimeout(timer);
  }, [currentTurn, startNewRound]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (currentTurn !== "player") return;

      if (event.key === "Escape") {
        setSelectedCards([]);
        return;
      }

      if (event.key === "Enter" && hasValidSelection) {
        playSelectedTurn();
        return;
      }

      if (event.key.toLowerCase() === "y" && canCallYaniv) {
        callYaniv();
        setSelectedCards([]);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    callYaniv,
    canCallYaniv,
    currentTurn,
    discardPile,
    hasValidSelection,
    lastDropIds,
    playPlayerTurn,
    playSelectedTurn,
    playerHand,
    playerSum,
    selectedCards,
  ]);

  const visibleDiscardCards = discardPile.filter((card) =>
    lastDropIds.includes(card.id)
  );

  const hiddenDiscardCards = discardPile.filter(
    (card) => !lastDropIds.includes(card.id)
  );

  const hasHiddenDiscardCards = hiddenDiscardCards.length > 0;
  const isRoundFinished = currentTurn === "roundOver" || currentTurn === "gameOver";
  const currentRoundNumber = roundHistory.length + 1;
  const playerWonFinalGame = currentTurn === "gameOver" && computerScore >= MAX_SCORE;
  const finalWinner = playerWonFinalGame
    ? "השחקן ניצח במשחק"
    : "המחשב ניצח במשחק";
  const gameOverKey = `${playerScore}-${computerScore}-${currentTurn}`;

  useEffect(() => {
    if (currentTurn !== "gameOver") return;
    if (!user || user.isGuest || !user.username) return;
    if (savedGameKey === gameOverKey) return;

    const saveResult = async () => {
      setSaveStatus("שומר תוצאה...");

      try {
        const response = await fetch(`${API_BASE_URL}/games/results`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            mode: "machine",
            playerUsername: user.username,
            opponentUsername: "Computer",
            playerScore,
            opponentScore: computerScore,
            winnerUsername: playerWonFinalGame ? user.username : "Computer",
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          setSaveStatus(data.message || "התוצאה לא נשמרה בשרת");
          return;
        }

        setSavedGameKey(gameOverKey);
        setSaveStatus("התוצאה נשמרה בפרופיל");
      } catch {
        setSaveStatus("אין חיבור לשרת, התוצאה נשמרה רק במכשיר");
      }
    };

    saveResult();
  }, [
    computerScore,
    currentTurn,
    gameOverKey,
    playerScore,
    playerWonFinalGame,
    savedGameKey,
    user,
  ]);

  useEffect(() => {
    if (currentTurn !== "gameOver") return undefined;
    if (didOpenVictory.current === gameOverKey) return undefined;

    const shouldWaitForRegisteredSave =
      user &&
      !user.isGuest &&
      user.username &&
      (!saveStatus || saveStatus === "שומר תוצאה...");

    if (shouldWaitForRegisteredSave) return undefined;

    const timer = setTimeout(() => {
      sessionStorage.setItem(
        "yanivVictoryResult",
        JSON.stringify({
          mode: "machine",
          playerName: "השחקן",
          opponentName: "המחשב",
          winner: playerWonFinalGame ? "השחקן" : "המחשב",
          scores: {
            השחקן: playerScore,
            המחשב: computerScore,
          },
          detail: saveStatus || "משחק מול מחשב הסתיים",
          returnPath: "/menu",
          savedAt: new Date().toISOString(),
        })
      );
      didOpenVictory.current = gameOverKey;
      navigate("/victory");
    }, 1400);

    return () => clearTimeout(timer);
  }, [
    computerScore,
    currentTurn,
    gameOverKey,
    navigate,
    playerScore,
    playerWonFinalGame,
    saveStatus,
    user,
  ]);

  return (
    <div style={page}>
      <div style={gameNav}>
        <button style={navBtn} onClick={() => navigate("/menu")}>
          תפריט
        </button>
        <button style={settingsGameBtn} onClick={() => navigate("/settings")}>
          הגדרות
        </button>
      </div>

      <h1 style={title}>משחק מול מחשב</h1>

      <div style={scoreBox}>
        <div style={scoreItem}>
          <div style={scoreLabel}>
            <span>השחקן</span>
            <strong>{playerScore}</strong>
          </div>
          <div style={scoreTrack}>
            <div
              style={{
                ...scoreFill,
                width: `${getScoreProgress(playerScore)}%`,
                background: getScoreColor(playerScore),
              }}
            />
          </div>
        </div>

        <div style={roundBadge}>
          <span>סיבוב {currentRoundNumber}</span>
          <small style={roundHint}>עד {MAX_SCORE}</small>
        </div>

        <div style={scoreItem}>
          <div style={scoreLabel}>
            <span>המחשב</span>
            <strong>{computerScore}</strong>
          </div>
          <div style={scoreTrack}>
            <div
              style={{
                ...scoreFill,
                width: `${getScoreProgress(computerScore)}%`,
                background: getScoreColor(computerScore),
              }}
            />
          </div>
        </div>
      </div>

      <div style={enemyArea}>
        <h2>המחשב</h2>

        <p style={sumText}>
          סכום מחשב:{" "}
          {currentTurn === "roundOver" || currentTurn === "gameOver"
            ? computerSum
            : "?"}
        </p>

        <div style={hand}>
          {sortCards(computerHand).map((card) => {
            const showComputerCards =
              currentTurn === "roundOver" || currentTurn === "gameOver";

            return (
              <div
                key={card.id}
                style={
                  showComputerCards
                    ? { ...cardFront, color: getCardColor(card) }
                    : cardBack
                }
              >
                {showComputerCards ? renderCard(card) : "🂠"}
              </div>
            );
          })}
        </div>
      </div>

      <div style={board}>
        <div style={pileBox}>
          <h3>קופה</h3>

          <div
            style={{
              ...deckCard,
              opacity: currentTurn === "player" ? 1 : 0.6,
            }}
          >
            🂠
          </div>

          <p>{deck.length} קלפים</p>
        </div>

        <div style={pileBox}>
          <h3>זרוקים</h3>

          <div style={discardStack}>
            {discardPile.length === 0 && <div style={emptyCard}>ריק</div>}

            {hasHiddenDiscardCards &&
              hiddenDiscardCards.slice(-6).map((card, index) => {
                const rotations = [-12, 9, -7, 13, -4, 6];

                return (
                  <div
                    key={card.id}
                    style={{
                      ...hiddenDiscardCard,
                      top: "14px",
                      left: "48px",
                      transform: `rotate(${rotations[index]}deg)`,
                      zIndex: index + 1,
                    }}
                  >
                    🂠
                  </div>
                );
              })}

            {visibleDiscardCards.map((card, index) => {
              return (
                <div
                  key={card.id}
                  style={{
                    ...cardFront,
                    color: getCardColor(card),
                    position: "absolute",
                    top: `${20 + index * 6}px`,
                    left: `${48 + index * 14}px`,
                    transform:
                      index === visibleDiscardCards.length - 1
                        ? "rotate(0deg)"
                        : `rotate(${index % 2 === 0 ? -4 : 4}deg)`,
                    zIndex: index + 10,
                  }}
                >
                  {renderCard(card)}
                </div>
              );
            })}
          </div>
        </div>

        <div
          style={{
            ...turnBox,
            ...(currentTurn === "player" ? playerTurnBox : {}),
            ...(currentTurn === "computer" ? computerTurnBox : {}),
          }}
        >
          <strong>תור: {renderTurn(currentTurn)}</strong>
          <small style={turnHint}>{renderTurnHint(currentTurn)}</small>
        </div>
      </div>

      <div style={playerArea}>
        <h2>השחקן</h2>
        <p style={sumText}>
          סכום יד: {playerSum}
          {hasSelection && (
            <span
              style={{
                ...selectionSum,
                color: hasValidSelection ? "#86efac" : "#fca5a5",
              }}
            >
              {" "}
              | נבחר: {selectedCardsSum}
            </span>
          )}
        </p>

        {selectionHint && (
          <div
            style={{
              ...selectionHintBox,
              ...(hasSelection && !hasValidSelection ? invalidHintBox : {}),
            }}
          >
            {selectionHint}
          </div>
        )}

        <div style={hand}>
          {sortCards(playerHand).map((card) => {
            const isSelected = selectedCards.includes(card.id);

            return (
              <div
                key={card.id}
                onClick={() => toggleCard(card.id)}
                style={{
                  ...cardFront,
                  color: getCardColor(card),
                  cursor: currentTurn === "player" ? "pointer" : "default",
                  transition: "0.2s",
                  transform: isSelected
                    ? "translateY(-18px) scale(1.08)"
                    : "translateY(0) scale(1)",
                  zIndex: isSelected ? 2 : 1,
                  border: isSelected ? selectedCardBorder : cardFront.border,
                  boxShadow: isSelected
                    ? hasValidSelection
                      ? "0 14px 26px rgba(34,197,94,0.42)"
                      : "0 14px 26px rgba(239,68,68,0.42)"
                    : cardFront.boxShadow,
                }}
              >
                {renderCard(card)}
              </div>
            );
          })}
        </div>

        {currentTurn !== "roundOver" && currentTurn !== "gameOver" && (
          <div style={yanivActionBox}>
            <button
              style={{
                ...yanivBtn,
                opacity: canCallYaniv ? 1 : 0.45,
                cursor: canCallYaniv ? "pointer" : "default",
                boxShadow: canCallYaniv
                  ? "0 0 0 4px rgba(34,197,94,0.22), 0 16px 32px rgba(0,0,0,0.28)"
                  : "none",
              }}
              onClick={() => {
                if (canCallYaniv) {
                  callYaniv();
                  setSelectedCards([]);
                }
              }}
            >
              יניב!
            </button>
            <span style={yanivHint}>
              {canCallYaniv
                ? "אפשר לקרוא יניב עכשיו"
                : `יניב זמין רק בסכום ${YANIV_LIMIT} או פחות`}
            </span>
          </div>
        )}

        {isRoundFinished && (
          <div
            style={{
              ...resultPanel,
              ...(lastRoundResult?.assaf ? assafResultPanel : {}),
            }}
          >
            {lastRoundResult?.assaf && (
              <div style={assafBadge}>אסף!</div>
            )}
            <div style={resultTitle}>
              {currentTurn === "gameOver"
                ? finalWinner
                : renderRoundWinner(lastRoundResult)}
            </div>

            {lastRoundResult && (
              <>
                <div style={resultMeta}>
                  {renderCaller(lastRoundResult.caller)} קרא יניב
                  {lastRoundResult.assaf ? " ונפל באסף" : ""}
                </div>

                <div style={resultStats}>
                  <ResultStat label="קורא יניב" value={renderCaller(lastRoundResult.caller)} />
                  <ResultStat label="יד השחקן" value={lastRoundResult.playerSum} />
                  <ResultStat label="יד המחשב" value={lastRoundResult.computerSum} />
                  <ResultStat
                    label="נקודות נוספו"
                    value={`${renderPointsTarget(lastRoundResult.pointsAddedTo)} +${lastRoundResult.pointsAdded}`}
                  />
                </div>
              </>
            )}

            {currentTurn === "gameOver" && (
              <div style={finalBox}>
                <span style={finalBadge}>
                  {playerWonFinalGame
                    ? "ניצחון במשחק"
                    : "המשחק הסתיים"}
                </span>
                <strong>
                  תוצאה סופית: השחקן {playerScore} | המחשב {computerScore}
                </strong>
                {saveStatus && <small style={saveStatusText}>{saveStatus}</small>}
                <div style={finalActions}>
                  <button
                    style={yanivBtn}
                    onClick={() => {
                      setSelectedCards([]);
                      startGame();
                    }}
                  >
                    משחק חדש
                  </button>
                  <button style={menuBtn} onClick={() => navigate("/menu")}>
                    חזרה לתפריט
                  </button>
                </div>
              </div>
            )}

            {currentTurn === "roundOver" && (
              <div style={autoNextRoundText}>הסיבוב הבא יתחיל מיד...</div>
            )}

          </div>
        )}

        {roundHistory.length > 0 && (
          <div style={historyPanel}>
            <div style={historyTitle}>סיבובים אחרונים</div>

            {roundHistory.slice(0, 4).map((round) => (
              <div key={round.roundNumber} style={historyRow}>
                <span>#{round.roundNumber}</span>
                <span>{renderRoundWinner(round)}</span>
                <span>
                  {renderPointsTarget(round.pointsAddedTo)} +{round.pointsAdded}
                </span>
                <span>
                  {round.playerScore}:{round.computerScore}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function renderCard(card) {
  if (card.rank === 0) {
    return <span style={jokerText}>JOKER</span>;
  }

  const rank = getCardLabel(card).replace(card.suit, "");

  return (
    <div style={cardFace}>
      <span style={cardCorner}>{rank}</span>
      <span style={cardSuit}>{card.suit}</span>
      <span style={cardCornerBottom}>{rank}</span>
    </div>
  );
}

function getCardColor(card) {
  if (card.rank === 0) return "#7c3aed";

  return card.suit === "♥" || card.suit === "♦" ? "#dc2626" : "#111";
}

function ResultStat({ label, value }) {
  return (
    <div style={resultStatCard}>
      <span style={resultStatLabel}>{label}</span>
      <strong style={resultStatValue}>{value}</strong>
    </div>
  );
}

function renderTurn(turn) {
  if (turn === "player") return "השחקן";
  if (turn === "computer") return "המחשב";
  if (turn === "roundOver") return "הסיבוב הסתיים";
  if (turn === "gameOver") return "המשחק נגמר";
  return turn;
}

function renderTurnHint(turn) {
  if (turn === "player") return "בחר קלפים חוקיים והמהלך יתבצע לבד";
  if (turn === "computer") return "המחשב חושב על המהלך הבא";
  if (turn === "roundOver") return "הסיבוב הבא מתחיל מיד";
  if (turn === "gameOver") return "המשחק הסתיים";
  return "";
}

function renderRoundWinner(result) {
  if (!result) return "הסיבוב הסתיים";
  if (result.winner === "player") return "השחקן ניצח בסיבוב";
  return "המחשב ניצח בסיבוב";
}

function getSelectionHint({
  hasSelection,
  hasValidSelection,
  automaticDiscardCard,
}) {
  if (!hasSelection) return "בחר קלף, זוג, שלישייה או סדרה כדי לבצע מהלך.";
  if (!hasValidSelection) return "בחירה לא חוקית. אפשר להוריד קלף בודד, קבוצה או סדרה.";
  if (automaticDiscardCard) {
    return `בחירה חוקית. המשחק ייקח מהזרוקים את ${getCardLabel(automaticDiscardCard)}.`;
  }

  return "בחירה חוקית. המשחק ימשוך קלף מהקופה.";
}

function renderCaller(caller) {
  return caller === "player" ? "השחקן" : "המחשב";
}

function renderPointsTarget(target) {
  return target === "player" ? "השחקן" : "המחשב";
}

function getScoreProgress(score) {
  return Math.min(100, Math.round((score / MAX_SCORE) * 100));
}

function getScoreColor(score) {
  const progress = getScoreProgress(score);

  if (progress >= 80) return "#ef4444";
  if (progress >= 55) return "#f59e0b";
  return "#22c55e";
}

const page = {
  minHeight: "100vh",
  background: "#121212",
  color: "white",
  fontFamily: "Arial",
  direction: "rtl",
  padding: "25px",
  boxSizing: "border-box",
  overflowX: "hidden",
};

const title = {
  textAlign: "center",
  marginBottom: "12px",
  fontSize: "clamp(34px, 6vw, 56px)",
  letterSpacing: "0",
  color: "#00aaff",
  fontWeight: 900,
};

const scoreBox = {
  width: "min(620px, 100%)",
  maxWidth: "100%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "16px",
  margin: "0 auto 22px",
  padding: "12px 16px",
  color: "#facc15",
  background: "#1c1c20",
  border: "1px solid #5f5f6a",
  borderRadius: "12px",
  flexWrap: "wrap",
};

const scoreItem = {
  width: "180px",
  display: "grid",
  gap: "8px",
};

const scoreLabel = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  color: "#f8fafc",
  fontSize: "16px",
  fontWeight: "bold",
};

const scoreTrack = {
  height: "9px",
  overflow: "hidden",
  borderRadius: "999px",
  background: "rgba(255,255,255,0.13)",
};

const scoreFill = {
  height: "100%",
  borderRadius: "999px",
  transition: "width 0.25s ease",
};

const roundBadge = {
  minWidth: "112px",
  display: "grid",
  gap: "2px",
  justifyItems: "center",
  color: "#facc15",
  fontWeight: "bold",
};

const roundHint = {
  color: "#cbd5e1",
  fontSize: "12px",
};

const gameNav = {
  position: "absolute",
  top: "20px",
  right: "20px",
  left: "20px",
  display: "flex",
  justifyContent: "space-between",
  gap: "12px",
  pointerEvents: "none",
};

const navBtn = {
  minWidth: "100px",
  height: "42px",
  padding: "0 18px",
  borderRadius: "10px",
  border: "1px solid #ffffff",
  background: "#50505f",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
  pointerEvents: "auto",
};

const settingsGameBtn = {
  ...navBtn,
  background: "#0078ff",
};

const enemyArea = {
  textAlign: "center",
  marginBottom: "18px",
  padding: "12px",
  borderRadius: "12px",
  background: "linear-gradient(180deg, #24242a, #1a1a1f)",
  border: "1px solid rgba(203,213,225,0.28)",
  width: "min(820px, 100%)",
  marginInline: "auto",
  overflow: "hidden",
};

const playerArea = {
  textAlign: "center",
  marginTop: "18px",
  padding: "12px",
  borderRadius: "12px",
  background: "linear-gradient(180deg, #24242a, #1a1a1f)",
  border: "1px solid rgba(203,213,225,0.28)",
  width: "min(900px, 100%)",
  marginInline: "auto",
  overflow: "hidden",
};

const board = {
  display: "grid",
  gridTemplateColumns: "minmax(120px, 150px) minmax(190px, 230px) minmax(150px, 1fr)",
  alignItems: "center",
  justifyContent: "center",
  gap: "18px",
  width: "min(860px, 100%)",
  minHeight: "210px",
  margin: "0 auto",
  padding: "18px",
  background: "radial-gradient(circle at center, #166534 0%, #14532d 58%, #0f3d24 100%)",
  border: "7px solid #6b3f1f",
  borderRadius: "16px",
  boxShadow:
    "inset 0 0 38px rgba(0,0,0,0.32), 0 18px 45px rgba(0,0,0,0.38)",
  overflowX: "auto",
};

const hand = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(48px, 66px))",
  direction: "ltr",
  justifyContent: "center",
  gap: "9px 8px",
  alignItems: "center",
  minWidth: 0,
};

const discardStack = {
  position: "relative",
  width: "180px",
  height: "138px",
  margin: "0 auto",
};

const cardFront = {
  width: "100%",
  maxWidth: "66px",
  aspectRatio: "2 / 2.92",
  minHeight: "78px",
  background: "linear-gradient(145deg, #ffffff, #f1f5f9)",
  color: "#111",
  borderRadius: "10px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "18px",
  fontWeight: "bold",
  boxShadow: "0 8px 16px rgba(0,0,0,0.33)",
  border: "1px solid rgba(15,23,42,0.16)",
  position: "relative",
  userSelect: "none",
  marginInline: "auto",
};

const cardBack = {
  ...cardFront,
  background:
    "repeating-linear-gradient(45deg, rgba(255,255,255,0.14) 0 8px, transparent 8px 16px), linear-gradient(135deg, #1d4ed8, #0f172a)",
  color: "white",
  fontSize: "36px",
  border: "1px solid rgba(255,255,255,0.24)",
};

const deckCard = {
  ...cardBack,
};

const hiddenDiscardCard = {
  ...cardBack,
  position: "absolute",
  opacity: 0.35,
  filter: "grayscale(1)",
  pointerEvents: "none",
};

const emptyCard = {
  ...cardFront,
  opacity: 0.4,
};

const pileBox = {
  textAlign: "center",
  minWidth: "120px",
  padding: "10px 12px",
  borderRadius: "12px",
  background: "rgba(18, 18, 18, 0.32)",
  border: "1px solid rgba(255,255,255,0.16)",
};

const turnBox = {
  background: "rgba(18, 18, 18, 0.52)",
  minHeight: "58px",
  padding: "12px 18px",
  borderRadius: "12px",
  fontSize: "18px",
  border: "1px solid rgba(255,255,255,0.18)",
  display: "grid",
  placeItems: "center",
  gap: "4px",
  fontWeight: "bold",
};

const turnHint = {
  color: "#cbd5e1",
  fontSize: "12px",
  fontWeight: "bold",
};

const playerTurnBox = {
  border: "2px solid #facc15",
  background: "rgba(74,59,16,0.78)",
  color: "#fef3c7",
};

const computerTurnBox = {
  border: "2px solid #60a5fa",
  background: "rgba(30,64,175,0.5)",
  color: "#dbeafe",
};

const sumText = {
  color: "#facc15",
  fontSize: "18px",
  fontWeight: "bold",
};

const selectionSum = {
  fontSize: "16px",
};

const selectionHintBox = {
  width: "min(520px, 100%)",
  minHeight: "38px",
  display: "grid",
  placeItems: "center",
  margin: "0 auto 14px",
  padding: "8px 12px",
  borderRadius: "10px",
  background: "rgba(22,101,52,0.28)",
  border: "1px solid rgba(134,239,172,0.34)",
  color: "#dcfce7",
  fontSize: "14px",
  fontWeight: "bold",
  boxSizing: "border-box",
};

const invalidHintBox = {
  background: "rgba(127,29,29,0.38)",
  border: "1px solid rgba(252,165,165,0.45)",
  color: "#fecaca",
};

const actionBtn = {
  marginTop: "20px",
  marginInline: "6px",
  minHeight: "46px",
  padding: "11px 22px",
  borderRadius: "10px",
  border: "2px solid #ffffff",
  background: "#0078ff",
  color: "white",
  fontSize: "18px",
  fontWeight: "bold",
  cursor: "pointer",
};

const yanivBtn = {
  ...actionBtn,
  background: "linear-gradient(180deg, #ef4444, #b91c1c)",
  color: "white",
};

const yanivActionBox = {
  display: "grid",
  justifyItems: "center",
  gap: "7px",
};

const yanivHint = {
  color: "#cbd5e1",
  fontSize: "13px",
  fontWeight: "bold",
};

const resultPanel = {
  width: "min(460px, 100%)",
  margin: "26px auto 0",
  padding: "18px",
  borderRadius: "12px",
  background: "#1c1c20",
  border: "2px solid #facc15",
};

const assafResultPanel = {
  border: "2px solid #ef4444",
  background: "linear-gradient(180deg, #2b1114, #1c1c20)",
  boxShadow: "0 0 0 4px rgba(239,68,68,0.14), 0 20px 40px rgba(0,0,0,0.28)",
};

const assafBadge = {
  width: "min(180px, 100%)",
  minHeight: "42px",
  display: "grid",
  placeItems: "center",
  margin: "0 auto 12px",
  borderRadius: "10px",
  background: "#ef4444",
  color: "white",
  fontSize: "24px",
  fontWeight: 900,
};

const resultTitle = {
  color: "#facc15",
  fontSize: "24px",
  fontWeight: "bold",
};

const autoNextRoundText = {
  marginTop: "16px",
  color: "#fef3c7",
  fontSize: "15px",
};

const resultMeta = {
  marginTop: "8px",
  color: "#e2e8f0",
  fontSize: "17px",
};

const resultStats = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
  gap: "10px",
  marginTop: "14px",
  color: "#f8fafc",
  fontSize: "16px",
};

const resultStatCard = {
  minHeight: "62px",
  display: "grid",
  alignContent: "center",
  gap: "4px",
  padding: "10px",
  borderRadius: "10px",
  background: "rgba(255,255,255,0.08)",
  border: "1px solid rgba(255,255,255,0.12)",
};

const resultStatLabel = {
  color: "#cbd5e1",
  fontSize: "12px",
  fontWeight: "bold",
};

const resultStatValue = {
  color: "#fef3c7",
  fontSize: "16px",
  overflowWrap: "anywhere",
};

const finalBox = {
  display: "grid",
  justifyItems: "center",
  gap: "10px",
  marginTop: "14px",
  padding: "18px",
  borderRadius: "12px",
  background: "linear-gradient(135deg, #172554, #111827)",
  border: "2px solid #facc15",
  color: "#fef3c7",
};

const finalBadge = {
  padding: "6px 12px",
  borderRadius: "999px",
  background: "rgba(250,204,21,0.18)",
  color: "#fde68a",
  fontSize: "15px",
};

const finalActions = {
  display: "flex",
  justifyContent: "center",
  gap: "10px",
  flexWrap: "wrap",
};

const menuBtn = {
  ...actionBtn,
  background: "#40404a",
};

const saveStatusText = {
  color: "#cbd5e1",
  fontSize: "14px",
};

const historyPanel = {
  width: "min(560px, 100%)",
  margin: "18px auto 0",
  padding: "14px",
  borderRadius: "12px",
  background: "#1c1c20",
  border: "1px solid #4f4f58",
};

const historyTitle = {
  color: "#facc15",
  fontSize: "16px",
  fontWeight: "bold",
  marginBottom: "10px",
};

const historyRow = {
  display: "grid",
  gridTemplateColumns: "42px 1fr 110px 64px",
  gap: "8px",
  alignItems: "center",
  padding: "8px 10px",
  color: "#e2e8f0",
  fontSize: "14px",
  borderTop: "1px solid rgba(255,255,255,0.08)",
};

const cardFace = {
  width: "100%",
  height: "100%",
  position: "relative",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const cardCorner = {
  position: "absolute",
  top: "7px",
  left: "8px",
  fontSize: "14px",
  lineHeight: 1,
};

const cardSuit = {
  fontSize: "31px",
  lineHeight: 1,
};

const cardCornerBottom = {
  ...cardCorner,
  top: "auto",
  left: "auto",
  right: "9px",
  bottom: "8px",
  transform: "rotate(180deg)",
};

const jokerText = {
  fontSize: "14px",
  letterSpacing: "0",
};

export default MachineGame;
