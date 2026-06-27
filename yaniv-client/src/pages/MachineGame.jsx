import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useGame } from "../context/GameContext";

function MachineGame() {
  const navigate = useNavigate();
  const [selectedCards, setSelectedCards] = useState([]);

  const {
    deck,
    playerHand,
    computerHand,
    discardPile,
    lastDropIds,
    dropCards,
    takeFromDeck,
    takeFromDiscard,
    computerMove,
    callYaniv,
    playerSum,
    computerSum,
    playerScore,
    computerScore,
    gameMessage,
    currentTurn,
    startGame,
    startNewRound,
  } = useGame();

  useEffect(() => {
    startGame();
  }, []);

  useEffect(() => {
    if (currentTurn === "computer") {
      const timer = setTimeout(() => {
        computerMove();
      }, 1000);

      return () => clearTimeout(timer);
    }
  }, [currentTurn, computerMove]);

  const toggleCard = (cardId) => {
    if (currentTurn !== "player") return;

    if (selectedCards.includes(cardId)) {
      setSelectedCards(selectedCards.filter((id) => id !== cardId));
    } else {
      setSelectedCards([...selectedCards, cardId]);
    }
  };

  const handleDropCards = () => {
    if (currentTurn !== "player") return;
    if (selectedCards.length === 0) return;

    dropCards(selectedCards);
    setSelectedCards([]);
  };

  const canTakeDiscardCard = (cardId) => {
    if (currentTurn !== "playerDraw") return false;

    const allowedIds =
      lastDropIds.length <= 2
        ? lastDropIds
        : [lastDropIds[0], lastDropIds[lastDropIds.length - 1]];

    return allowedIds.includes(cardId);
  };

  return (
    <div style={page}>
      <button style={backBtn} onClick={() => navigate("/menu")}>
        חזרה
      </button>

      <h1 style={title}>משחק מול מחשב</h1>

      <div style={scoreBox}>
        ניקוד | השחקן: {playerScore} | המחשב: {computerScore}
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
          {computerHand.map((card) => {
            const showComputerCards =
              currentTurn === "roundOver" || currentTurn === "gameOver";

            return (
              <div key={card.id} style={showComputerCards ? cardFront : cardBack}>
                {showComputerCards ? renderCard(card) : "🂠"}
              </div>
            );
          })}
        </div>
      </div>

      <div style={board}>
        <div style={pileBox}>
          <h3>קופה</h3>
          <div style={deckCard}>🂠</div>
          <p>{deck.length} קלפים</p>
        </div>

        <div style={pileBox}>
          <h3>זרוקים</h3>

          <div style={discardArea}>
            {discardPile.length > 0 ? (
              discardPile.map((card) => {
                const canTake = canTakeDiscardCard(card.id);

                return (
                  <div
                    key={card.id}
                    style={{
                      ...cardFront,
                      opacity:
                        currentTurn === "playerDraw" && !canTake ? 0.45 : 1,
                      cursor: canTake ? "pointer" : "default",
                      border: canTake ? "3px solid #22c55e" : "none",
                    }}
                    onClick={() => {
                      if (canTake) takeFromDiscard(card.id);
                    }}
                  >
                    {renderCard(card)}
                  </div>
                );
              })
            ) : (
              <div style={emptyCard}>ריק</div>
            )}
          </div>
        </div>

        <div style={turnBox}>תור: {renderTurn(currentTurn)}</div>
      </div>

      {gameMessage && <div style={messageBox}>{gameMessage}</div>}

      <div style={playerArea}>
        <h2>השחקן</h2>
        <p style={sumText}>סכום יד: {playerSum}</p>

        <div style={hand}>
          {playerHand.map((card) => {
            const isSelected = selectedCards.includes(card.id);

            return (
              <div
                key={card.id}
                onClick={() => toggleCard(card.id)}
                style={{
                  ...cardFront,
                  cursor: currentTurn === "player" ? "pointer" : "default",
                  transition: "0.2s",
                  transform: isSelected ? "translateY(-20px)" : "translateY(0)",
                  border: isSelected ? "3px solid #facc15" : "none",
                }}
              >
                {renderCard(card)}
              </div>
            );
          })}
        </div>

        {currentTurn !== "roundOver" && currentTurn !== "gameOver" && (
          <>
            <button style={actionBtn} onClick={handleDropCards}>
              זרוק קלפים
            </button>

            <button style={yanivBtn} onClick={callYaniv}>
              יניב!
            </button>
          </>
        )}

        {currentTurn === "playerDraw" && (
          <div style={drawBtns}>
            <button style={actionBtn} onClick={takeFromDeck}>
              קח מהקופה
            </button>

            <span style={hintText}>או לחץ על קלף חיצוני מהזרוקים</span>
          </div>
        )}

        {currentTurn === "roundOver" && (
          <div>
            <button style={actionBtn} onClick={startNewRound}>
              סיבוב חדש
            </button>

            <button style={yanivBtn} onClick={startGame}>
              משחק חדש
            </button>
          </div>
        )}

        {currentTurn === "gameOver" && (
          <div>
            <button style={yanivBtn} onClick={startGame}>
              משחק חדש
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function renderCard(card) {
  if (card.rank === 0) return "JOKER";

  const names = {
    1: "A",
    11: "J",
    12: "Q",
    13: "K",
  };

  return `${names[card.rank] || card.rank}${card.suit}`;
}

function renderTurn(turn) {
  if (turn === "player") return "השחקן";
  if (turn === "playerDraw") return "השחקן - צריך לקחת קלף";
  if (turn === "computer") return "המחשב";
  if (turn === "roundOver") return "הסיבוב הסתיים";
  if (turn === "gameOver") return "המשחק נגמר";
  return turn;
}

const page = {
  minHeight: "100vh",
  background: "linear-gradient(135deg, #0f172a, #1e293b)",
  color: "white",
  fontFamily: "Arial",
  direction: "rtl",
  padding: "25px",
  boxSizing: "border-box",
};

const title = {
  textAlign: "center",
  marginBottom: "14px",
};

const scoreBox = {
  textAlign: "center",
  marginBottom: "20px",
  color: "#facc15",
  fontSize: "20px",
  fontWeight: "bold",
};

const backBtn = {
  position: "absolute",
  top: "20px",
  right: "20px",
  padding: "10px 18px",
  borderRadius: "10px",
  border: "none",
  cursor: "pointer",
};

const enemyArea = {
  textAlign: "center",
  marginBottom: "35px",
};

const playerArea = {
  textAlign: "center",
  marginTop: "35px",
};

const board = {
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  gap: "40px",
  flexWrap: "wrap",
};

const hand = {
  display: "flex",
  justifyContent: "center",
  gap: "10px",
  flexWrap: "wrap",
};

const discardArea = {
  display: "flex",
  justifyContent: "center",
  gap: "10px",
  flexWrap: "wrap",
  maxWidth: "420px",
};

const cardFront = {
  width: "75px",
  height: "110px",
  background: "white",
  color: "#111",
  borderRadius: "10px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "22px",
  fontWeight: "bold",
  boxShadow: "0 4px 10px rgba(0,0,0,0.35)",
};

const cardBack = {
  ...cardFront,
  background: "#2563eb",
  color: "white",
  fontSize: "36px",
};

const deckCard = {
  ...cardBack,
};

const emptyCard = {
  ...cardFront,
  opacity: 0.4,
};

const pileBox = {
  textAlign: "center",
};

const turnBox = {
  background: "rgba(255,255,255,0.12)",
  padding: "20px",
  borderRadius: "14px",
  fontSize: "20px",
};

const sumText = {
  color: "#facc15",
  fontSize: "18px",
  fontWeight: "bold",
};

const messageBox = {
  margin: "25px auto",
  padding: "18px",
  maxWidth: "520px",
  background: "rgba(250, 204, 21, 0.16)",
  border: "1px solid #facc15",
  borderRadius: "16px",
  textAlign: "center",
  fontSize: "22px",
  fontWeight: "bold",
  color: "#facc15",
};

const actionBtn = {
  marginTop: "20px",
  marginInline: "6px",
  padding: "12px 24px",
  borderRadius: "12px",
  border: "none",
  background: "#facc15",
  color: "#111",
  fontSize: "18px",
  fontWeight: "bold",
  cursor: "pointer",
};

const yanivBtn = {
  ...actionBtn,
  background: "#22c55e",
  color: "white",
};

const drawBtns = {
  marginTop: "15px",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  gap: "12px",
};

const hintText = {
  color: "#cbd5e1",
  fontSize: "16px",
};

export default MachineGame;