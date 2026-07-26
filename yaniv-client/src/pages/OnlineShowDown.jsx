import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { API_BASE_URL } from "../services/api";
import defaultProfileImage from "../assets/default_profile.jpg";
import { getGuestOnlineName } from "../utils/guestPlayer";
import {
  YANIV_LIMIT,
  chooseDiscardToTake,
  getCardLabel,
  getHandSum,
  isValidDrop,
  sortCards,
} from "../utils/yanivRules";

function OnlineShowdown() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [activeRoom, setActiveRoom] = useState(null);
  const [selectedCards, setSelectedCards] = useState([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("מחפשים יריב...");
  const didAutoQuickMatch = useRef(false);
  const didOpenVictory = useRef("");

  const playerName = user.isGuest ? getGuestOnlineName() : user.username;
  const playerAvatar = user.profileImage || defaultProfileImage;
  const linkedRoomCode = searchParams.get("room");
  const tournamentId = searchParams.get("tournamentId");
  const tournamentStage = searchParams.get("stage");
  const tournamentMatchIndex = searchParams.get("match");
  const returnPath = tournamentId ? "/tournament" : "/menu";
  const tournamentStageLabel =
    tournamentStage === "final"
      ? "גמר"
      : tournamentStage === "semifinal"
        ? "חצי גמר"
        : "";

  useEffect(() => {
    if (!activeRoom?.code) return undefined;

    const interval = setInterval(() => {
      const refreshActiveRoom = async () => {
        try {
          const response = await fetch(
            `${API_BASE_URL}/rooms/${
              activeRoom.code
            }?username=${encodeURIComponent(playerName)}`
          );
          const data = await response.json();

          if (response.ok) {
            setActiveRoom(data.room);
          }
        } catch {
          setStatus("אין חיבור לשרת כרגע");
        }
      };

      refreshActiveRoom();
    }, 2500);

    return () => clearInterval(interval);
  }, [activeRoom?.code, playerName]);

  useEffect(() => {
    if (!linkedRoomCode || activeRoom?.code === linkedRoomCode) {
      return undefined;
    }

    let isCancelled = false;

    const loadLinkedRoom = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/rooms/${linkedRoomCode}?username=${encodeURIComponent(
            playerName
          )}`
        );
        const data = await response.json();

        if (response.ok && !isCancelled) {
          setActiveRoom(data.room);
        }
      } catch {
        if (!isCancelled) {
          setStatus("אין חיבור לשרת כרגע");
        }
      }
    };

    loadLinkedRoom();

    return () => {
      isCancelled = true;
    };
  }, [activeRoom?.code, linkedRoomCode, playerName]);

  useEffect(() => {
    const finalResult = activeRoom?.game?.finalResult;

    if (
      !tournamentId ||
      !tournamentStage ||
      tournamentMatchIndex === null ||
      activeRoom?.status !== "finished" ||
      !finalResult?.winner
    ) {
      return;
    }

    localStorage.setItem(
      "yanivTournamentMatchResult",
      JSON.stringify({
        tournamentId,
        stage: tournamentStage,
        matchIndex: Number(tournamentMatchIndex),
        winner: finalResult.winner,
        roomCode: activeRoom.code,
        savedAt: new Date().toISOString(),
      })
    );
  }, [
    activeRoom?.code,
    activeRoom?.game?.finalResult,
    activeRoom?.status,
    tournamentId,
    tournamentMatchIndex,
    tournamentStage,
  ]);

  useEffect(() => {
    const finalResult = activeRoom?.game?.finalResult;

    if (
      activeRoom?.status !== "finished" ||
      !finalResult?.winner ||
      activeRoom?.tournamentStage === "semifinal"
    ) {
      return undefined;
    }

    const victoryKey = `${activeRoom.code}-${finalResult.winner}`;
    if (didOpenVictory.current === victoryKey) return undefined;

    const timer = setTimeout(() => {
      sessionStorage.setItem(
        "yanivVictoryResult",
        JSON.stringify({
          mode: activeRoom.tournamentStage === "final" ? "tournament" : "online",
          playerName,
          opponentName: activeRoom.game.opponent,
          winner: finalResult.winner,
          scores: finalResult.scores || activeRoom.game.scores,
          detail: activeRoom.tournamentStage === "final"
            ? "גמר הטורניר הסתיים"
            : "משחק אונליין הסתיים",
          returnPath,
          savedAt: new Date().toISOString(),
        })
      );
      didOpenVictory.current = victoryKey;
      navigate("/victory");
    }, 1400);

    return () => clearTimeout(timer);
  }, [
    activeRoom?.code,
    activeRoom?.game?.finalResult,
    activeRoom?.game?.opponent,
    activeRoom?.game?.scores,
    activeRoom?.status,
    activeRoom?.tournamentStage,
    navigate,
    playerName,
    returnPath,
  ]);

  const quickMatch = useCallback(async () => {
    setLoading(true);
    setStatus("מחפשים יריב...");

    try {
      const response = await fetch(`${API_BASE_URL}/matchmaking/showdown`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username: playerName }),
      });
      const data = await response.json();

      if (!response.ok) {
        setStatus(data.message || "לא הצלחנו למצוא יריב");
        return;
      }

      setActiveRoom(data.room);
      setStatus(
        data.room.status === "waiting"
          ? "נכנסת לתור, מחכים לשחקן נוסף"
          : "נמצא יריב, המשחק התחיל"
      );
    } catch {
      setStatus("אין חיבור לשרת כרגע");
    } finally {
      setLoading(false);
    }
  }, [playerName]);

  useEffect(() => {
    if (didAutoQuickMatch.current || linkedRoomCode) return;

    didAutoQuickMatch.current = true;
    quickMatch();
  }, [linkedRoomCode, quickMatch]);

  useEffect(() => {
    if (
      activeRoom?.status !== "finished" ||
      activeRoom?.tournamentStage !== "semifinal" ||
      !activeRoom?.tournamentId ||
      !activeRoom?.game?.finalResult?.winner
    ) {
      return undefined;
    }

    const checkFinalRoom = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/tournaments/${
            activeRoom.tournamentId
          }/next-room?username=${encodeURIComponent(playerName)}`
        );
        const data = await response.json();

        if (response.ok && data.room?.code) {
          const params = new URLSearchParams({
            room: data.room.code,
            tournamentId: data.room.tournamentId,
            stage: data.room.tournamentStage,
            match: String(data.room.tournamentMatchIndex),
          });

          navigate(`/online-showdown?${params.toString()}`, { replace: true });
          return;
        }

        if (response.ok) {
          setStatus(data.message || "מחכים לשחקן שיעלה לגמר");
        }
      } catch {
        setStatus("אין חיבור לשרת כרגע");
      }
    };

    const interval = setInterval(checkFinalRoom, 2500);
    checkFinalRoom();

    return () => clearInterval(interval);
  }, [
    activeRoom?.game?.finalResult?.winner,
    activeRoom?.status,
    activeRoom?.tournamentId,
    activeRoom?.tournamentStage,
    navigate,
    playerName,
  ]);

  const selectedCardObjects =
    activeRoom?.game?.playerHand.filter((card) =>
      selectedCards.includes(card.id)
    ) || [];
  const hasValidSelection =
    selectedCardObjects.length > 0 && isValidDrop(selectedCardObjects);
  const isMyTurn = activeRoom?.game?.currentTurn === playerName;
  const isRoundActive = activeRoom?.status === "playing";
  const canCallYaniv =
    isRoundActive && isMyTurn && activeRoom?.game?.playerSum <= YANIV_LIMIT;
  const sortedPlayerHand = activeRoom?.game?.playerHand
    ? sortCards(activeRoom.game.playerHand)
    : [];
  const handAfterSelectedDrop =
    activeRoom?.game?.playerHand.filter(
      (card) => !selectedCards.includes(card.id)
    ) || [];
  const automaticDiscardCard =
    hasValidSelection && activeRoom?.game
      ? chooseDiscardToTake(
          handAfterSelectedDrop,
          activeRoom.game.discardTop ? [activeRoom.game.discardTop] : [],
          activeRoom.game.playerSum
        )
      : null;
  const selectionHint = getOnlineSelectionHint({
    hasSelection: selectedCardObjects.length > 0,
    hasValidSelection,
    automaticDiscardCard,
    isMyTurn,
  });

  const toggleCard = (cardId) => {
    if (!isRoundActive || !isMyTurn || loading) return;

    setSelectedCards((currentCards) =>
      currentCards.includes(cardId)
        ? currentCards.filter((id) => id !== cardId)
        : [...currentCards, cardId]
    );
  };

  useEffect(() => {
    if (
      !activeRoom?.code ||
      !isRoundActive ||
      !isMyTurn ||
      !hasValidSelection ||
      loading
    ) {
      return undefined;
    }

    const timer = setTimeout(() => {
      const playAutomaticTurn = async () => {
        setLoading(true);
        setStatus("");

        try {
          const handAfterDrop = activeRoom.game.playerHand.filter(
            (card) => !selectedCards.includes(card.id)
          );
          const discardCardToTake = chooseDiscardToTake(
            handAfterDrop,
            activeRoom.game.discardTop ? [activeRoom.game.discardTop] : [],
            activeRoom.game.playerSum
          );
          const response = await fetch(
            `${API_BASE_URL}/rooms/${activeRoom.code}/play`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                username: playerName,
                cardIds: selectedCards,
                drawType: discardCardToTake ? "discard" : "deck",
                discardCardId: discardCardToTake?.id,
              }),
            }
          );
          const data = await response.json();

          if (!response.ok) {
            setStatus(data.message || "המהלך לא בוצע");
            return;
          }

          setSelectedCards([]);
          setActiveRoom(data.room);
        } catch {
          setStatus("אין חיבור לשרת כרגע");
        } finally {
          setLoading(false);
        }
      };

      playAutomaticTurn();
    }, 850);

    return () => clearTimeout(timer);
  }, [
    activeRoom?.code,
    activeRoom?.game?.discardTop,
    activeRoom?.game?.playerHand,
    activeRoom?.game?.playerSum,
    hasValidSelection,
    isMyTurn,
    isRoundActive,
    loading,
    playerName,
    selectedCards,
  ]);

  const callOnlineYaniv = async () => {
    if (!activeRoom?.code || !canCallYaniv) return;

    setLoading(true);
    setStatus("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/rooms/${activeRoom.code}/yaniv`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ username: playerName }),
        }
      );
      const data = await response.json();

      if (!response.ok) {
        setStatus(data.message || "לא הצלחנו לקרוא יניב");
        return;
      }

      setSelectedCards([]);
      setActiveRoom(data.room);
    } catch {
      setStatus("אין חיבור לשרת כרגע");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (
      !activeRoom?.code ||
      activeRoom.status !== "roundOver" ||
      activeRoom.host !== playerName ||
      loading
    ) {
      return undefined;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      setStatus("");

      try {
        const response = await fetch(
          `${API_BASE_URL}/rooms/${activeRoom.code}/new-round`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ username: playerName }),
          }
        );
        const data = await response.json();

        if (!response.ok) {
          setStatus(data.message || "לא הצלחנו להתחיל סיבוב");
          return;
        }

        setSelectedCards([]);
        setActiveRoom(data.room);
      } catch {
        setStatus("אין חיבור לשרת כרגע");
      } finally {
        setLoading(false);
      }
    }, 2400);

    return () => clearTimeout(timer);
  }, [activeRoom?.code, activeRoom?.host, activeRoom?.status, loading, playerName]);

  return (
    <div style={page}>
      <div style={gameNav}>
        <button style={navBtn} onClick={() => navigate(returnPath)}>
          {tournamentId ? "טורניר" : "תפריט"}
        </button>
        <button style={settingsGameBtn} onClick={() => navigate("/settings")}>
          הגדרות
        </button>
      </div>

      <main style={shell}>
        <section style={hero}>
          <div style={logoCircle}>🂡</div>
          <h1 style={title}>אונליין</h1>
          <p style={subtitle}>שידוך אוטומטי למשחק מול שחקן נוסף</p>
        </section>

        <section style={panel}>
          {status && <div style={statusBox}>{status}</div>}

          {activeRoom && (
            <div style={activeRoomBox}>
              <span>
                {getRoomStatusText(activeRoom)}
              </span>
              <span>{activeRoom.players.join(" מול ")}</span>
            </div>
          )}
        </section>

        {activeRoom?.game && (
          <section style={gamePanel}>
            <div style={gameHeader}>
              <div>
                <h2 style={roomsTitle}>
                  {tournamentStageLabel
                    ? `משחק אונליין | ${tournamentStageLabel}`
                    : "משחק אונליין"}
                </h2>
                <span style={mutedText}>
                  תור: {activeRoom.game.currentTurn}
                </span>
              </div>

              <div style={gameMeta}>
                {activeRoom.game.scores &&
                  Object.entries(activeRoom.game.scores).map(([name, score]) => (
                    <span key={name}>
                      {name}: {score}
                    </span>
                  ))}
                <span>קופה: {activeRoom.game.deckCount}</span>
                <span>יריב: {activeRoom.game.opponentCardCount} קלפים</span>
              </div>
            </div>

            {activeRoom.game.roundResult && (
              <div
                style={{
                  ...resultBox,
                  ...(activeRoom.game.roundResult.assaf ? assafResultBox : {}),
                  ...(activeRoom.status === "finished" ? finalResultBox : {}),
                }}
              >
                {activeRoom.game.roundResult.assaf && (
                  <span style={assafBadge}>אסף!</span>
                )}
                <strong>
                  {activeRoom.status === "finished" && activeRoom.game.finalResult
                    ? `${activeRoom.game.finalResult.winner} ניצח במשחק`
                    : renderOnlineWinner(activeRoom.game.roundResult)}
                </strong>
                <span>
                  {activeRoom.game.roundResult.assaf
                    ? "אסף"
                    : "יניב הצליח"}
                </span>
                <div style={resultStats}>
                  <OnlineResultStat
                    label="קורא יניב"
                    value={activeRoom.game.roundResult.caller}
                  />
                  <OnlineResultStat
                    label="יד שלך"
                    value={activeRoom.game.roundResult.sums?.[playerName] ?? "-"}
                  />
                  <OnlineResultStat
                    label="יד יריב"
                    value={
                      activeRoom.game.roundResult.sums?.[
                        activeRoom.game.opponent
                      ] ?? "-"
                    }
                  />
                  <OnlineResultStat
                    label="נקודות נוספו"
                    value={`${activeRoom.game.roundResult.pointsTarget} +${activeRoom.game.roundResult.pointsAdded}`}
                  />
                </div>

                {activeRoom.status === "roundOver" && (
                  <span style={finalOnlineText}>הסיבוב הבא יתחיל מיד...</span>
                )}

                {activeRoom.status === "finished" && (
                  <>
                    <span style={finalOnlineText}>
                      המשחק נשמר בסטטיסטיקות של השחקנים הרשומים
                    </span>
                    <button style={finishBtn} onClick={() => navigate(returnPath)}>
                      {tournamentId ? "חזרה לטורניר" : "חזרה לתפריט"}
                    </button>
                  </>
                )}
              </div>
            )}

            <div style={onlineBoard}>
              <div
                style={{
                  ...playerPanel,
                  ...(isMyTurn ? activePlayerPanel : {}),
                }}
              >
                <div style={avatarCircle}>
                  <img src={playerAvatar} alt="" style={avatarImg} />
                </div>
                <span style={panelName}>{playerName}</span>
                <span style={turnTag}>{isMyTurn ? "התור שלך" : "ממתין"}</span>
              </div>

              <div
                style={{
                  ...playerPanel,
                  ...(!isMyTurn ? activePlayerPanel : {}),
                }}
              >
                <div style={avatarCircle}>
                  <img src={defaultProfileImage} alt="" style={avatarImg} />
                </div>
                <span style={panelName}>{activeRoom.game.opponent}</span>
                <span style={turnTag}>
                  {!isMyTurn ? "בתור" : "ממתין"}
                </span>
                <span style={mutedText}>
                  {activeRoom.game.opponentCardCount} קלפים
                </span>
              </div>

              <div style={onlinePile}>
                <span style={mutedText}>קלף פתוח</span>
                <div
                  style={{
                    ...onlineCard,
                    color: getCardColor(activeRoom.game.discardTop),
                  }}
                >
                  {renderCard(activeRoom.game.discardTop)}
                </div>
              </div>

              <div style={onlineHand}>
                <span style={mutedText}>
                  היד שלך | סכום {activeRoom.game.playerSum}
                  {selectedCardObjects.length > 0 &&
                    ` | נבחר ${getHandSum(selectedCardObjects)}`}
                </span>
                {selectionHint && (
                  <div
                    style={{
                      ...selectionHintBox,
                      ...(selectedCardObjects.length > 0 && !hasValidSelection
                        ? invalidHintBox
                        : {}),
                    }}
                  >
                    {selectionHint}
                  </div>
                )}
                <div style={cardsRow}>
                  {sortedPlayerHand.map((card) => (
                    <div
                      key={card.id}
                      onClick={() => toggleCard(card.id)}
                      style={{
                        ...onlineCard,
                        color: getCardColor(card),
                        cursor: isMyTurn ? "pointer" : "default",
                        transform: selectedCards.includes(card.id)
                          ? "translateY(-12px)"
                          : "translateY(0)",
                        border: selectedCards.includes(card.id)
                          ? hasValidSelection
                            ? "3px solid #22c55e"
                            : "3px solid #ef4444"
                          : onlineCard.border,
                      }}
                    >
                      {renderCard(card)}
                    </div>
                  ))}
                </div>

                <div style={turnActions}>
                  <div style={yanivActionBox}>
                    <button
                      style={{
                        ...yanivActionBtn,
                        opacity: canCallYaniv ? 1 : 0.45,
                        cursor: canCallYaniv ? "pointer" : "default",
                      }}
                      onClick={callOnlineYaniv}
                      disabled={!canCallYaniv || loading}
                    >
                      יניב!
                    </button>
                    <span style={yanivHint}>
                      {canCallYaniv
                        ? "אפשר לקרוא יניב עכשיו"
                        : `יניב זמין רק בסכום ${YANIV_LIMIT} או פחות`}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

      </main>
    </div>
  );
}

function getRoomStatusText(room) {
  if (room.status === "playing") return "המשחק התחיל";
  if (room.status === "roundOver") return "הסיבוב הסתיים";
  if (room.status === "finished") return "המשחק הסתיים";
  if (room.status === "ready") return "החדר מוכן לשלב המשחק";
  if (room.autoMatch) return "מחכים לשחקן נוסף לשידוך";

  return "מחכים לשחקן נוסף";
}

function renderCard(card) {
  if (!card) return "-";
  if (card.rank === 0) return "JOKER";

  const rankNames = {
    1: "A",
    11: "J",
    12: "Q",
    13: "K",
  };

  return `${rankNames[card.rank] || card.rank}${card.suit}`;
}

function getCardColor(card) {
  if (!card) return "#111";
  if (card.rank === 0) return "#7c3aed";

  return card.suit === "♥" || card.suit === "♦" ? "#dc2626" : "#111";
}

function renderOnlineWinner(result) {
  if (!result) return "";

  return `${result.winner} ניצח בסיבוב`;
}

function OnlineResultStat({ label, value }) {
  return (
    <div style={resultStatCard}>
      <span style={resultStatLabel}>{label}</span>
      <strong style={resultStatValue}>{value}</strong>
    </div>
  );
}

function getOnlineSelectionHint({
  hasSelection,
  hasValidSelection,
  automaticDiscardCard,
  isMyTurn,
}) {
  if (!isMyTurn) return "ממתינים לתור שלך.";
  if (!hasSelection) return "בחר קלף, קבוצה או סדרה כדי לבצע מהלך.";
  if (!hasValidSelection) return "בחירה לא חוקית. צריך קלף בודד, קבוצה או סדרה.";
  if (automaticDiscardCard) {
    return `בחירה חוקית. המשחק ייקח מהזרוקים את ${getCardLabel(automaticDiscardCard)}.`;
  }

  return "בחירה חוקית. המשחק ימשוך קלף מהקופה.";
}

const page = {
  minHeight: "100vh",
  background: "#121212",
  color: "white",
  direction: "rtl",
  fontFamily: "Arial",
  padding: "24px",
  boxSizing: "border-box",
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

const shell = {
  width: "min(1040px, 100%)",
  margin: "0 auto",
  display: "grid",
  gap: "18px",
};

const hero = {
  textAlign: "center",
  paddingTop: "20px",
};

const logoCircle = {
  width: "78px",
  height: "78px",
  borderRadius: "50%",
  margin: "0 auto 10px",
  background: "#232328",
  border: "2px solid #00aaff",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "42px",
};

const title = {
  margin: "0",
  fontSize: "clamp(40px, 7vw, 62px)",
  letterSpacing: "0",
  color: "#00aaff",
  fontWeight: 900,
};

const subtitle = {
  margin: "8px 0 0",
  color: "#cbd5e1",
  fontSize: "18px",
};

const panel = {
  padding: "20px",
  borderRadius: "12px",
  background: "#1c1c20",
  border: "1px solid #5f5f6a",
};

const statusBox = {
  marginTop: "14px",
  padding: "11px 12px",
  borderRadius: "12px",
  background: "rgba(127,29,29,0.35)",
  color: "#fecaca",
  fontWeight: "bold",
};

const activeRoomBox = {
  marginTop: "14px",
  padding: "14px",
  display: "grid",
  gap: "6px",
  borderRadius: "12px",
  background: "#2b2719",
  border: "1px solid #8c7a22",
  color: "#fef3c7",
  textAlign: "center",
  fontWeight: "bold",
};

const yanivActionBtn = {
  width: "min(150px, 100%)",
  minHeight: "46px",
  padding: "11px 18px",
  borderRadius: "10px",
  border: "2px solid rgba(255,255,255,0.92)",
  background: "linear-gradient(180deg, #ef4444, #b91c1c)",
  color: "white",
  fontSize: "17px",
  fontWeight: "bold",
  cursor: "pointer",
  boxShadow: "0 10px 20px rgba(127,29,29,0.34)",
};

const gamePanel = {
  ...panel,
  overflow: "hidden",
};

const gameHeader = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "14px",
  marginBottom: "16px",
};

const mutedText = {
  color: "#cbd5e1",
  fontSize: "15px",
  fontWeight: "bold",
};

const gameMeta = {
  display: "flex",
  gap: "10px",
  flexWrap: "wrap",
  color: "#facc15",
  fontWeight: "bold",
};

const resultBox = {
  display: "grid",
  gap: "7px",
  marginBottom: "16px",
  padding: "14px",
  borderRadius: "12px",
  background: "#2b2719",
  border: "1px solid #8c7a22",
  color: "#fef3c7",
  textAlign: "center",
};

const assafResultBox = {
  background: "linear-gradient(180deg, #2b1114, #1c1c20)",
  border: "2px solid #ef4444",
  boxShadow: "0 0 0 4px rgba(239,68,68,0.14)",
};

const assafBadge = {
  width: "min(180px, 100%)",
  minHeight: "40px",
  display: "grid",
  placeItems: "center",
  justifySelf: "center",
  borderRadius: "10px",
  background: "#ef4444",
  color: "white",
  fontSize: "23px",
  fontWeight: 900,
};

const finalResultBox = {
  padding: "18px",
  background: "linear-gradient(135deg, #172554, #111827)",
  border: "2px solid #facc15",
};

const finalOnlineText = {
  color: "#cbd5e1",
  fontSize: "14px",
};

const resultStats = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
  gap: "10px",
  marginTop: "8px",
};

const resultStatCard = {
  minHeight: "58px",
  display: "grid",
  alignContent: "center",
  gap: "4px",
  padding: "9px",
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
  fontSize: "15px",
  overflowWrap: "anywhere",
};

const finishBtn = {
  width: "min(220px, 100%)",
  minHeight: "44px",
  justifySelf: "center",
  marginTop: "8px",
  borderRadius: "10px",
  border: "2px solid #ffffff",
  background: "#0078ff",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

const onlineBoard = {
  display: "grid",
  gridTemplateColumns: "minmax(118px, 150px) minmax(118px, 150px) minmax(96px, 120px) minmax(260px, 1fr)",
  gap: "12px",
  alignItems: "stretch",
  padding: "14px",
  borderRadius: "16px",
  background: "radial-gradient(circle at center, #166534 0%, #14532d 54%, #0f3d24 100%)",
  border: "7px solid #6b3f1f",
  boxShadow: "inset 0 0 0 2px rgba(255,255,255,0.08)",
  overflowX: "auto",
};

const playerPanel = {
  minHeight: "148px",
  minWidth: 0,
  display: "grid",
  alignContent: "center",
  justifyItems: "center",
  gap: "7px",
  padding: "11px",
  borderRadius: "12px",
  background: "linear-gradient(180deg, #24242a, #1a1a1f)",
  border: "1px solid rgba(203,213,225,0.34)",
  overflow: "hidden",
};

const activePlayerPanel = {
  border: "2px solid #facc15",
  boxShadow: "0 0 0 4px rgba(250,204,21,0.16), 0 14px 30px rgba(0,0,0,0.22)",
};

const avatarCircle = {
  width: "58px",
  height: "58px",
  borderRadius: "50%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: "#2d2d35",
  border: "2px solid #78b8ff",
  fontSize: "28px",
  overflow: "hidden",
};

const avatarImg = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
};

const panelName = {
  maxWidth: "100%",
  color: "white",
  fontSize: "14px",
  fontWeight: "bold",
  lineHeight: 1.2,
  textAlign: "center",
  overflowWrap: "anywhere",
};

const turnTag = {
  minHeight: "26px",
  padding: "5px 9px",
  borderRadius: "8px",
  background: "linear-gradient(180deg, #4a3b10, #2f260d)",
  color: "#fef3c7",
  fontSize: "12px",
  fontWeight: "bold",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
};

const onlinePile = {
  display: "grid",
  gap: "10px",
  justifyItems: "center",
  alignContent: "center",
  minWidth: 0,
};

const onlineHand = {
  display: "grid",
  gap: "11px",
  alignContent: "center",
  minWidth: 0,
  overflow: "hidden",
};

const selectionHintBox = {
  minHeight: "34px",
  display: "grid",
  placeItems: "center",
  padding: "7px 10px",
  borderRadius: "9px",
  background: "rgba(22,101,52,0.3)",
  border: "1px solid rgba(134,239,172,0.34)",
  color: "#dcfce7",
  fontSize: "13px",
  fontWeight: "bold",
  textAlign: "center",
};

const invalidHintBox = {
  background: "rgba(127,29,29,0.4)",
  border: "1px solid rgba(252,165,165,0.48)",
  color: "#fecaca",
};

const cardsRow = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(44px, 56px))",
  direction: "ltr",
  gap: "8px 7px",
  minWidth: 0,
  alignItems: "center",
};

const onlineCard = {
  width: "100%",
  maxWidth: "56px",
  aspectRatio: "2 / 2.9",
  minHeight: "64px",
  borderRadius: "9px",
  background: "linear-gradient(145deg, #ffffff, #f1f5f9)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "16px",
  fontWeight: "bold",
  border: "1px solid rgba(15,23,42,0.16)",
  boxShadow: "0 8px 16px rgba(0,0,0,0.3)",
  transition: "0.2s",
};

const turnActions = {
  display: "flex",
  gap: "10px",
  flexWrap: "wrap",
  justifyContent: "flex-start",
};

const yanivActionBox = {
  display: "grid",
  gap: "7px",
};

const yanivHint = {
  color: "#cbd5e1",
  fontSize: "13px",
  fontWeight: "bold",
};

const roomsTitle = {
  margin: 0,
  fontSize: "24px",
};

export default OnlineShowdown;
