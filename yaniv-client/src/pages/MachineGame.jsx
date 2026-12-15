import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import BackButton from "../components/BackButton";
import SettingsButton from "../components/SettingsButton";
import { useAuth } from "../hooks/useAuth";
import { useGame } from "../hooks/useGame";
import { API_BASE_URL } from "../services/api";
import { getGuestOnlineName } from "../utils/guestPlayer";
import {
  MAX_SCORE,
  YANIV_LIMIT,
  getCardLabel,
  getAllowedDiscardIds,
  isValidDrop,
  sortCards,
} from "../utils/yanivRules";

function MachineGame() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const playerDisplayName = user?.isGuest
    ? getGuestOnlineName()
    : user?.username || "אורח";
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
  const canCallYaniv = currentTurn === "player" && playerSum <= YANIV_LIMIT;
  const allowedDiscardIds = getAllowedDiscardIds(lastDropIds);
  const canDrawFromDeck = currentTurn === "player" && hasValidSelection;
  const canTakeDiscardCard = (cardId) =>
    canDrawFromDeck && allowedDiscardIds.includes(cardId);
  const toggleCard = (cardId) => {
    if (currentTurn !== "player") return;

    if (selectedCards.includes(cardId)) {
      setSelectedCards(selectedCards.filter((id) => id !== cardId));
    } else {
      setSelectedCards([...selectedCards, cardId]);
    }
  };

  const drawFromDeck = useCallback(() => {
    if (!canDrawFromDeck) return;

    playPlayerTurn(selectedCards, "deck");
    setSelectedCards([]);
  }, [canDrawFromDeck, playPlayerTurn, selectedCards]);

  const drawFromDiscard = useCallback((cardId) => {
    if (!canTakeDiscardCard(cardId)) return;

    playPlayerTurn(selectedCards, "discard", cardId);
    setSelectedCards([]);
  }, [canTakeDiscardCard, playPlayerTurn, selectedCards]);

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

      if (event.key.toLowerCase() === "y" && canCallYaniv) {
        callYaniv();
        setSelectedCards([]);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [callYaniv, canCallYaniv, currentTurn]);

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
        <BackButton onClick={() => navigate("/menu")} label="חזרה לתפריט" />
        <SettingsButton
          onClick={() =>
            navigate("/settings", {
              state: { returnTo: `${location.pathname}${location.search}` },
            })
          }
        />
      </div>

      <h1 style={title}>MachineGame</h1>

      <div style={scoreBox}>
        <div style={scoreItem}>
          <div style={scoreLabel}>
            <span title={playerDisplayName} style={playerNameLabel}>{playerDisplayName}</span>
            <strong>{playerScore}</strong>
          </div>
          <ScoreLifeMeter score={playerScore} label={`חיים שנותרו ל${playerDisplayName}`} />
        </div>

        <div style={roundBadge}>
          <span>סיבוב {currentRoundNumber}</span>
          <small style={roundHint}>עד {MAX_SCORE}</small>
        </div>

        <div style={scoreItem}>
          <div style={scoreLabel}>
            <span aria-label="המחשב" title="המחשב" style={robotIcon}>👾</span>
            <strong>{computerScore}</strong>
          </div>
          <ScoreLifeMeter score={computerScore} label="חיים שנותרו למחשב" />
        </div>
      </div>

      <div style={{ ...enemyArea, ...(currentTurn === "computer" ? activePlayerArea : {}) }}>
        <h2 style={sectionHeading}><span aria-label="המחשב" title="המחשב" style={robotIcon}>👾</span></h2>

        {(currentTurn === "roundOver" || currentTurn === "gameOver") && (
          <p style={sumText}>{computerSum}</p>
        )}

        <div style={hand}>
          {sortCards(computerHand).map((card) => {
            const showComputerCards =
              currentTurn === "roundOver" || currentTurn === "gameOver";

            return (
              <div
                key={card.id}
                style={
                  showComputerCards
                    ? { ...cardFront, ...getCardFaceStyle(card), color: getCardColor(card) }
                    : cardBack
                }
              >
                {showComputerCards ? renderCard(card) : <CardBackArtwork />}
              </div>
            );
          })}
        </div>
      </div>

      <div style={board}>
        <div style={pileBox}>
          <h3 aria-hidden="true" style={{ ...pileTitle, visibility: "hidden" }}>
            זרוקים
          </h3>
          <button
            type="button"
            aria-label="לקחת קלף מהקופה"
            title={canDrawFromDeck ? "לחץ למשיכת קלף מהקופה" : "בחר תחילה קלפים חוקיים"}
            disabled={!canDrawFromDeck}
            style={{
              ...deckCard,
              padding: 0,
              font: "inherit",
              cursor: canDrawFromDeck ? "pointer" : "default",
              opacity: canDrawFromDeck ? 1 : 0.65,
              outline: canDrawFromDeck ? "3px solid #22c55e" : "none",
              outlineOffset: "2px",
            }}
            onClick={drawFromDeck}
          >
            <CardBackArtwork />
          </button>
        </div>

        <div style={pileBox}>
          <h3 style={pileTitle}>זרוקים</h3>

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
                    <CardBackArtwork />
                  </div>
                );
              })}

            {visibleDiscardCards.map((card, index) => {
              return (
                <button
                  key={card.id}
                  type="button"
                  aria-label={`לקחת ${getCardLabel(card)} מהזרוקים`}
                  title={canTakeDiscardCard(card.id) ? "לחץ לקחת את הקלף מהזרוקים" : "בחר תחילה קלפים חוקיים"}
                  disabled={!canTakeDiscardCard(card.id)}
                  style={{
                    ...cardFront,
                    ...getCardFaceStyle(card),
                    padding: 0,
                    font: "inherit",
                    color: getCardColor(card),
                    filter: "none",
                    boxShadow: cardFront.boxShadow,
                    position: "relative",
                    flex: "0 1 auto",
                    width: cardFront.width,
                    minWidth: 0,
                    maxWidth: cardFront.width,
                    margin: 0,
                    top: "auto",
                    left: "auto",
                    transform: "none",
                    zIndex: index + 10,
                    cursor: canTakeDiscardCard(card.id) ? "pointer" : "default",
                    outline: canTakeDiscardCard(card.id) ? "3px solid #22c55e" : "none",
                    outlineOffset: "2px",
                    opacity: 1,
                  }}
                  onClick={() => drawFromDiscard(card.id)}
                >
                  {renderCard(card)}
                </button>
              );
            })}
          </div>
        </div>

      </div>

      <div style={{ ...playerArea, ...(currentTurn === "player" ? activePlayerArea : {}) }}>
        <h2 style={sectionHeading}>{playerDisplayName}</h2>

        <div style={handAndYaniv}>
          <div style={hand}>
            {sortCards(playerHand).map((card) => {
              const isSelected = selectedCards.includes(card.id);

              return (
                <div
                  key={card.id}
                  data-game-vibrate="true"
                  onClick={() => toggleCard(card.id)}
                  style={{
                    ...cardFront,
                    ...getCardFaceStyle(card),
                    color: getCardColor(card),
                    cursor: currentTurn === "player" ? "pointer" : "default",
                    transition: "0.2s",
                    transform: isSelected
                      ? "translateY(-18px) scale(1.08)"
                      : "translateY(0) scale(1)",
                    zIndex: isSelected ? 2 : 1,
                    border: cardFront.border,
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
              <p style={{ ...sumText, margin: "0 0 44px" }}>{playerSum}</p>
              <button
                data-game-vibrate="true"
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
            </div>
          )}
        </div>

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
                  <BackButton onClick={() => navigate("/menu")} label="חזרה לתפריט" />
                </div>
              </div>
            )}

            {currentTurn === "roundOver" && (
              <div style={autoNextRoundText}>הסיבוב הבא יתחיל מיד...</div>
            )}

          </div>
        )}


      </div>
    </div>
  );
}

function CardBackArtwork() {
  return (
    <span aria-hidden="true" style={cardBackArtwork}>
      <span style={cardBackMedallion}>
        <span style={cardBackCenter} />
      </span>
    </span>
  );
}

function renderCard(card) {
  if (card.rank === 0) {
    return (
      <div role="img" aria-label="Joker" style={jokerArtwork}>
        <span style={jokerCornerTop}>✦</span>
        <svg viewBox="0 0 48 42" aria-hidden="true" style={jokerHat}>
          <path
            d="M5 32L10 14L20 27L24 7L29 27L39 14L43 32Q24 39 5 32Z"
            fill="#8b5cf6"
            stroke="#facc15"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M5 32Q24 39 43 32L41 38Q24 43 7 38Z" fill="#facc15" />
          <circle cx="10" cy="12" r="4" fill="#ef4444" stroke="#fff1c2" strokeWidth="1.5" />
          <circle cx="24" cy="5" r="4" fill="#38bdf8" stroke="#fff1c2" strokeWidth="1.5" />
          <circle cx="40" cy="12" r="4" fill="#22c55e" stroke="#fff1c2" strokeWidth="1.5" />
          <path d="M17 20L20 17L23 20L20 23Z" fill="#facc15" />
          <path d="M29 20L32 17L35 20L32 23Z" fill="#facc15" />
        </svg>
        <span style={jokerLabel}>JOKER</span>
        <span style={jokerCornerBottom}>✦</span>
      </div>
    );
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

function getCardFaceStyle(card) {
  if (card.rank !== 0) return {};

  return {
    background: "linear-gradient(145deg, #ffffff, #f1f5f9)",
    color: "#4c1d95",
    overflow: "hidden",
  };
}

function getCardColor(card) {
  if (card.rank === 0) return "#4c1d95";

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

function renderRoundWinner(result) {
  if (!result) return "הסיבוב הסתיים";
  if (result.winner === "player") return "השחקן ניצח בסיבוב";
  return "המחשב ניצח בסיבוב";
}

function renderCaller(caller) {
  return caller === "player" ? "השחקן" : "המחשב";
}

function renderPointsTarget(target) {
  return target === "player" ? "השחקן" : "המחשב";
}

function getRemainingLife(score) {
  return Math.max(0, Math.min(MAX_SCORE, MAX_SCORE - score));
}

function getScoreColor(score) {
  const remaining = getRemainingLife(score);

  if (remaining <= 30) return "#ef4444";
  if (remaining <= 70) return "#f59e0b";
  return "#22c55e";
}

function ScoreLifeMeter({ score, label }) {
  const remaining = getRemainingLife(score);

  return (
    <div
      style={scoreTrack}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={MAX_SCORE}
      aria-valuenow={remaining}
    >
      <div
        style={{
          ...scoreFill,
          width: `${remaining}%`,
          background: getScoreColor(score),
        }}
      />
    </div>
  );
}

const page = {
  width: "100%",
  height: "100dvh",
  minHeight: 0,
  background: "radial-gradient(circle at center, #166534 0%, #14532d 58%, #0f3d24 100%)",
  color: "white",
  fontFamily: "Arial",
  direction: "rtl",
  padding: "8px 12px 10px",
  boxSizing: "border-box",
  overflow: "hidden",
  display: "grid",
  gridTemplateRows: "auto auto minmax(0, 0.85fr) minmax(0, 0.7fr) minmax(0, 1.1fr)",
  gap: "7px",
};

const title = {
  textAlign: "center",
  fontFamily: "'Trebuchet MS', system-ui, sans-serif",
  margin: "28px 0 0",
  fontSize: "clamp(24px, 4.2vh, 42px)",
  lineHeight: 1,
  letterSpacing: "0",
  color: "#111827",
  WebkitTextStroke: "0.4px #f8fafc",
  textShadow: "0 2px 5px rgba(0,0,0,0.35)",
  fontWeight: 900,
  alignSelf: "center",
};

const scoreBox = {
  width: "min(620px, 100%)",
  maxWidth: "100%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  margin: "0 auto",
  padding: "6px 12px",
  color: "#facc15",
  background: "radial-gradient(circle at center, #166534 0%, #14532d 58%, #0f3d24 100%)",
  border: "1px solid rgba(203,213,225,0.28)",
  borderRadius: "12px",
  flexWrap: "nowrap",
  boxSizing: "border-box",
};

const scoreItem = {
  width: "min(180px, 30vw)",
  display: "grid",
  gap: "8px",
};

const scoreLabel = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  color: "#f8fafc",
  fontSize: "14px",
  fontWeight: "bold",
};

const scoreTrack = {
  direction: "ltr",
  height: "10px",
  overflow: "hidden",
  borderRadius: "999px",
  background: "rgba(255,255,255,0.18)",
};

const scoreFill = {
  height: "100%",
  borderRadius: "999px",
  transition: "width 0.35s ease, background 0.35s ease",
};

const roundBadge = {
  minWidth: "70px",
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
  top: "8px",
  right: "12px",
  left: "12px",
  display: "flex",
  justifyContent: "space-between",
  gap: "12px",
  pointerEvents: "none",
};

const enemyArea = {
  textAlign: "center",
  minHeight: 0,
  padding: "clamp(4px, 0.8vh, 8px)",
  borderRadius: "12px",
  background: "radial-gradient(circle at center, #166534 0%, #14532d 58%, #0f3d24 100%)",
  border: "1px solid rgba(203,213,225,0.28)",
  width: "min(820px, 100%)",
  marginInline: "auto",
  overflow: "hidden",
  display: "grid",
  alignContent: "center",
  justifyItems: "center",
  gap: "clamp(24px, 4vh, 34px)",
  boxSizing: "border-box",
};

const playerArea = {
  textAlign: "center",
  minHeight: 0,
  padding: "clamp(5px, 0.9vh, 9px)",
  borderRadius: "12px",
  background: "radial-gradient(circle at center, #166534 0%, #14532d 58%, #0f3d24 100%)",
  border: "1px solid rgba(203,213,225,0.28)",
  width: "min(900px, 100%)",
  marginInline: "auto",
  overflow: "hidden",
  display: "grid",
  alignContent: "center",
  justifyItems: "center",
  gap: "clamp(24px, 4vh, 34px)",
  boxSizing: "border-box",
};

const board = {
  display: "grid",
  gridTemplateColumns: "minmax(110px, 0.8fr) minmax(125px, 1.1fr)",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  width: "min(860px, 100%)",
  minHeight: 0,
  margin: "0 auto",
  padding: "6px",
  background: "radial-gradient(circle at center, #166534 0%, #14532d 58%, #0f3d24 100%)",
  border: "5px solid #6b3f1f",
  borderRadius: "16px",
  boxShadow:
    "inset 0 0 24px rgba(0,0,0,0.32), 0 10px 24px rgba(0,0,0,0.32)",
  overflow: "hidden",
  boxSizing: "border-box",
};

const handAndYaniv = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "clamp(6px, 2vw, 16px)",
  direction: "rtl",
  width: "100%",
  minWidth: 0,
};

const hand = {
  display: "grid",
  gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
  width: "min(100%, 350px)",
  direction: "ltr",
  justifyContent: "center",
  gap: "4px",
  alignItems: "center",
  minWidth: 0,
};

const discardStack = {
  position: "relative",
  display: "flex",
  direction: "ltr",
  alignItems: "center",
  justifyContent: "center",
  gap: "2px",
  width: "clamp(100px, 16vh, 140px)",
  height: "clamp(56px, 9vh, 74px)",
  margin: "0 auto",
};

const cardFront = {
  width: "clamp(40px, 6vh, 58px)",
  height: "clamp(56px, 8.8vh, 72px)",
  minHeight: 0,
  background: "linear-gradient(145deg, #ffffff, #f1f5f9)",
  color: "#111",
  borderRadius: "8px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "clamp(12px, 1.8vh, 16px)",
  fontWeight: "bold",
  boxShadow: "0 8px 16px rgba(0,0,0,0.33)",
  border: "5px solid #111111",
  boxSizing: "border-box",
  position: "relative",
  userSelect: "none",
  marginInline: "auto",
};

const cardBack = {
  ...cardFront,
  background: "linear-gradient(145deg, #fffef8, #e8e4d8)",
  border: "5px solid #111111",
  overflow: "hidden",
};

const cardBackArtwork = {
  position: "absolute",
  inset: 3,
  display: "grid",
  placeItems: "center",
  boxSizing: "border-box",
  border: "1px solid rgba(174,184,200,0.95)",
  borderRadius: "5px",
  background:
    "repeating-linear-gradient(45deg, rgba(25,29,36,0.12) 0 2px, transparent 2px 7px), repeating-linear-gradient(-45deg, rgba(25,29,36,0.08) 0 2px, transparent 2px 7px), linear-gradient(145deg, #fffef8, #e8e4d8)",
};

const cardBackMedallion = {
  width: "30%",
  aspectRatio: "1",
  display: "grid",
  placeItems: "center",
  transform: "rotate(45deg)",
  border: "2px solid #c4ccd8",
  borderRadius: "4px",
  background: "rgba(25,29,36,0.9)",
  boxShadow: "0 0 0 2px rgba(196,204,216,0.32)",
};

const cardBackCenter = {
  width: "38%",
  aspectRatio: "1",
  background: "linear-gradient(145deg, #f4f7fb, #aeb8c8)",
  borderRadius: "2px",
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
  minWidth: 0,
  padding: "4px 6px",
};

const activePlayerArea = {
  border: "2px solid #facc15",
  boxShadow: "0 0 12px rgba(250,204,21,0.24)",
};

const sumText = {
  color: "#facc15",
  fontSize: "clamp(12px, 1.8vh, 16px)",
  fontWeight: "bold",
  margin: "2px 0",
};

const playerNameLabel = {
  maxWidth: "75%",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

const robotIcon = {
  fontSize: "clamp(18px, 2.7vh, 23px)",
  lineHeight: 1,
};

const sectionHeading = {
  margin: "2px 0",
  fontSize: "clamp(15px, 2.2vh, 19px)",
};

const pileTitle = {
  margin: "2px 0 4px",
  fontSize: "clamp(13px, 1.8vh, 16px)",
};

const pileCaption = {
  margin: "4px 0 0",
  fontSize: "clamp(11px, 1.5vh, 13px)",
};

const actionBtn = {
  marginTop: "4px",
  marginInline: "4px",
  minHeight: "36px",
  padding: "6px 16px",
  borderRadius: "10px",
  border: "2px solid #ffffff",
  background: "#0078ff",
  color: "white",
  fontSize: "16px",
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
  gap: "2px",
  transform: "translateX(-35px)",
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

const saveStatusText = {
  color: "#cbd5e1",
  fontSize: "14px",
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
  fontSize: "clamp(19px, 3vh, 27px)",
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

const jokerArtwork = {
  position: "absolute",
  inset: "4px",
  border: "1px solid rgba(250,204,21,0.88)",
  borderRadius: "4px",
  background: "radial-gradient(circle at 50% 34%, #ffffff, #f1f5f9 82%)",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: "1px",
  overflow: "hidden",
};

const jokerCornerTop = {
  position: "absolute",
  top: "1px",
  left: "3px",
  color: "#6d28d9",
  fontSize: "8px",
  lineHeight: 1,
};

const jokerCornerBottom = {
  ...jokerCornerTop,
  top: "auto",
  left: "auto",
  right: "3px",
  bottom: "1px",
  transform: "rotate(180deg)",
};

const jokerHat = {
  width: "78%",
  height: "55%",
  overflow: "visible",
  flexShrink: 0,
};

const jokerLabel = {
  color: "#4c1d95",
  fontSize: "clamp(5px, 0.9vh, 7px)",
  fontWeight: 900,
  letterSpacing: "0.08em",
  lineHeight: 1,
  textShadow: "0 1px 2px rgba(76,29,149,0.12)",
};

export default MachineGame;
