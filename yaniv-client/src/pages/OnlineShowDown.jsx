import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import BackButton from "../components/BackButton";
import SettingsButton from "../components/SettingsButton";
import { useAuth } from "../hooks/useAuth";
import { API_BASE_URL } from "../services/api";
import defaultProfileImage from "../assets/default_profile.jpg";
import { getGuestOnlineName } from "../utils/guestPlayer";
import {
  MAX_SCORE,
  YANIV_LIMIT,
  getAllowedDiscardIds,
  getCardLabel,
  getHandSum,
  isValidDrop,
  sortCards,
} from "../utils/yanivRules";

function OnlineShowdown() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [activeRoom, setActiveRoom] = useState(null);
  const [selectedCards, setSelectedCards] = useState(
    () => location.state?.selectedCards || []
  );
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("מחפשים יריב...");
  const didOpenVictory = useRef("");

  const playerName = user.isGuest ? getGuestOnlineName() : user.username;
  const playerAvatar = user.profileImage || defaultProfileImage;
  const activeRoomRef = useRef(activeRoom);
  const playerNameRef = useRef(playerName);
  activeRoomRef.current = activeRoom;
  playerNameRef.current = playerName;
  const linkedRoomCode = searchParams.get("room");
  const tournamentId = searchParams.get("tournamentId");
  const tournamentStage = searchParams.get("stage");
  const tournamentMatchIndex = searchParams.get("match");
  const returnPath = tournamentId ? "/tournament" : "/menu";
  const tournamentStageLabel =
    tournamentStage === "final"
      ? "Online Game: Final"
      : tournamentStage === "semifinal"
        ? "Online Game: Semi Final"
        : "";

  useEffect(() => {
    const leaveRoomOnExit = () => {
      const room = activeRoomRef.current;
      if (!room?.code || room.status === "finished") return;

      sendRoomLeaveBeacon(room.code, playerNameRef.current);
    };

    window.addEventListener("popstate", leaveRoomOnExit);
    window.addEventListener("beforeunload", leaveRoomOnExit);

    return () => {
      window.removeEventListener("popstate", leaveRoomOnExit);
      window.removeEventListener("beforeunload", leaveRoomOnExit);
    };
  }, []);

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
          } else if ([403, 404].includes(response.status)) {
            navigate("/menu", { replace: true });
          }
        } catch {
          setStatus("אין חיבור לשרת כרגע");
        }
      };

      refreshActiveRoom();
    }, 2500);

    return () => clearInterval(interval);
  }, [activeRoom?.code, navigate, playerName, tournamentId]);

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
          return;
        }

        if ([403, 404].includes(response.status) && !isCancelled) {
          navigate("/menu", { replace: true });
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
  }, [activeRoom?.code, linkedRoomCode, navigate, playerName, tournamentId]);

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
  const discardPile = activeRoom?.game?.discardPile || [];
  const lastDropIds = getOnlineLastDropIds(activeRoom?.game);
  const allowedDiscardIds = getAllowedDiscardIds(lastDropIds);
  const canDrawFromDeck =
    isRoundActive && isMyTurn && hasValidSelection && !loading;
  const canTakeDiscardCard = (cardId) =>
    canDrawFromDeck && allowedDiscardIds.includes(cardId);
  const visibleDiscardCards = discardPile.filter((card) =>
    lastDropIds.includes(card.id)
  );
  const hiddenDiscardCards = discardPile.filter(
    (card) => !lastDropIds.includes(card.id)
  );
  const sortedPlayerHand = activeRoom?.game?.playerHand
    ? sortCards(activeRoom.game.playerHand)
    : [];
  const opponentName = activeRoom?.game?.opponent || "היריב";
  const onlinePlayerScore = activeRoom?.game?.scores?.[playerName] ?? 0;
  const onlineOpponentScore = activeRoom?.game?.scores?.[opponentName] ?? 0;

  const toggleCard = (cardId) => {
    if (!isRoundActive || !isMyTurn || loading) return;

    setSelectedCards((currentCards) =>
      currentCards.includes(cardId)
        ? currentCards.filter((id) => id !== cardId)
        : [...currentCards, cardId]
    );
  };

  const leaveOnlineRoom = async () => {
    const roomCode = activeRoomRef.current?.code || linkedRoomCode;

    if (roomCode && activeRoomRef.current?.status !== "finished") {
      const leaveUrl = `${API_BASE_URL}/rooms/${encodeURIComponent(
        roomCode
      )}/leave?username=${encodeURIComponent(playerName)}`;

      try {
        const response = await fetch(leaveUrl, { method: "POST" });
        if (!response.ok && response.status !== 404) {
          sendRoomLeaveBeacon(roomCode, playerName);
        }
      } catch {
        sendRoomLeaveBeacon(roomCode, playerName);
      }
    }

    navigate(returnPath);
  };

  const playOnlineTurn = async (drawType, discardCardId) => {
    if (!activeRoom?.code || !canDrawFromDeck) return;
    if (drawType === "discard" && !canTakeDiscardCard(discardCardId)) return;

    setLoading(true);
    setStatus("");

    try {
      const response = await fetch(`${API_BASE_URL}/rooms/${activeRoom.code}/play`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: playerName,
          cardIds: selectedCards,
          drawType,
          discardCardId,
        }),
      });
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
    <div style={activeRoom?.game ? onlineGamePage : page}>
      <div style={gameNav}>
        <BackButton
          onClick={leaveOnlineRoom}
          label={tournamentId ? "חזרה לטורניר" : "חזרה לתפריט"}
        />
        <SettingsButton
          onClick={() =>
            navigate("/settings", {
              state: {
                returnTo: `${location.pathname}${location.search}`,
                returnState: { selectedCards },
              },
            })
          }
        />
      </div>

      <main style={activeRoom?.game ? onlineGameShell : shell}>
        {!activeRoom?.game && (
          <>
            <section style={hero}>
              <div style={logoCircle}>🂡</div>
              <h1 style={title}>אונליין</h1>
              <p style={subtitle}>שידוך אוטומטי למשחק מול שחקן נוסף</p>
            </section>

            <section style={panel}>
              {status && <div style={statusBox}>{status}</div>}

              {activeRoom && (
                <div style={activeRoomBox}>
                  <span>{getRoomStatusText(activeRoom)}</span>
                  <span>{activeRoom.players.join(" מול ")}</span>
                </div>
              )}
            </section>
          </>
        )}

        {activeRoom?.game && (
          <>
            <h1 style={onlineGameTitle}>
              {tournamentStageLabel || "OnlineGame"}
            </h1>

            <div style={onlineScoreBox}>
              <div style={onlineScoreItem}>
                <div style={onlineScoreLabel}>
                  <span style={onlineScoreName}>{playerName}</span>
                  <strong>{onlinePlayerScore}</strong>
                </div>
                <OnlineScoreMeter score={onlinePlayerScore} label={`חיים שנותרו ל${playerName}`} />
              </div>

              <div style={onlineRoundBadge}>
                <span>סיבוב 1</span>
                <small style={onlineRoundHint}>עד {MAX_SCORE}</small>
              </div>

              <div style={onlineScoreItem}>
                <div style={onlineScoreLabel}>
                  <span style={onlineScoreName}>{opponentName}</span>
                  <strong>{onlineOpponentScore}</strong>
                </div>
                <OnlineScoreMeter score={onlineOpponentScore} label={`חיים שנותרו ל${opponentName}`} />
              </div>
            </div>

            <section
              style={{
                ...onlineOpponentArea,
                ...(activeRoom.game.currentTurn === opponentName && isRoundActive
                  ? onlineActiveArea
                  : {}),
              }}
            >
              <h2 style={onlineSectionHeading}>{opponentName}</h2>
              <div style={onlineOpponentHand}>
                {Array.from(
                  { length: activeRoom.game.opponentCardCount },
                  (_, index) => (
                    <div key={index} style={onlineCardBack} aria-hidden="true">
                      <OnlineCardBackArtwork />
                    </div>
                  )
                )}
              </div>
            </section>

            <section style={onlineGameBoard}>
              <div style={onlinePileBox}>
                <button
                  type="button"
                  aria-label="לקחת קלף מהקופה"
                  title={canDrawFromDeck ? "לזרוק את הבחירה ולקחת מהקופה" : "בחר תחילה קלפים חוקיים"}
                  disabled={!canDrawFromDeck}
                  style={{
                    ...onlineCardBack,
                    padding: 0,
                    font: "inherit",
                    cursor: canDrawFromDeck ? "pointer" : "default",
                    opacity: canDrawFromDeck ? 1 : 0.65,
                    outline: canDrawFromDeck ? "3px solid #22c55e" : "none",
                    outlineOffset: "2px",
                    appearance: "none",
                  }}
                  onClick={() => playOnlineTurn("deck")}
                >
                  <OnlineCardBackArtwork />
                </button>
              </div>

              <div style={onlinePileBox}>
                <h3 style={onlinePileTitle}>זרוקים</h3>
                <div style={onlineDiscardStack}>
                  {discardPile.length === 0 && <div style={onlineEmptyCard}>ריק</div>}

                  {hiddenDiscardCards.slice(-6).map((card, index) => {
                    const rotations = [-12, 9, -7, 13, -4, 6];

                    return (
                      <div
                        key={card.id}
                        style={{
                          ...onlineHiddenDiscardCard,
                          top: "14px",
                          left: "48px",
                          transform: `rotate(${rotations[index]}deg)`,
                          zIndex: index + 1,
                        }}
                      >
                        <OnlineCardBackArtwork />
                      </div>
                    );
                  })}

                  {visibleDiscardCards.map((card, index) => {
                    const canTakeCard = canTakeDiscardCard(card.id);

                    return (
                    <button
                      key={card.id}
                      type="button"
                      aria-label={`לזרוק את הבחירה ולקחת ${getCardLabel(card)} מהזרוקים`}
                      title={canTakeCard ? `לקחת ${getCardLabel(card)} מהזרוקים` : "בחר תחילה קלפים חוקיים"}
                      disabled={!canTakeCard}
                      style={{
                        ...onlineGameCard,
                        ...getOnlineCardFaceStyle(card),
                        padding: 0,
                        font: "inherit",
                        color: getCardColor(card),
                        flex: "0 1 auto",
                        width: "clamp(40px, 6vh, 58px)",
                        minWidth: 0,
                        maxWidth: "clamp(40px, 6vh, 58px)",
                        margin: 0,
                        top: "auto",
                        left: "auto",
                        transform: "none",
                        zIndex: index + 10,
                        filter: "none",
                        boxShadow: onlineGameCard.boxShadow,
                        cursor: canTakeCard ? "pointer" : "default",
                        opacity: 1,
                        outline: canTakeCard ? "3px solid #22c55e" : "none",
                        outlineOffset: "2px",
                        appearance: "none",
                      }}
                      onClick={() => playOnlineTurn("discard", card.id)}
                    >
                      {renderCard(card)}
                    </button>
                    );
                  })}
                </div>
              </div>
            </section>

            <section
              style={{
                ...onlinePlayerArea,
                ...(isMyTurn && isRoundActive ? onlineActiveArea : {}),
              }}
            >
              <h2 style={onlineSectionHeading}>{playerName}</h2>
              <div style={onlineHandAndYaniv}>
                <div style={onlinePlayerHand}>
                  <div style={onlineCardsRow}>
                    {sortedPlayerHand.map((card) => {
                      const isSelected = selectedCards.includes(card.id);

                      return (
                        <div
                          key={card.id}
                          data-game-vibrate="true"
                          onClick={() => toggleCard(card.id)}
                          style={{
                            ...onlineGameCard,
                            ...getOnlineCardFaceStyle(card),
                            color: getCardColor(card),
                            cursor: isMyTurn && isRoundActive ? "pointer" : "default",
                            transform: isSelected ? "translateY(-12px)" : "translateY(0)",
                            outline: isSelected
                              ? hasValidSelection
                                ? "3px solid #22c55e"
                                : "3px solid #ef4444"
                              : "none",
                            outlineOffset: "2px",
                          }}
                        >
                          {renderCard(card)}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div style={onlineYanivControls}>
                  <p style={onlinePlayerSum}>{activeRoom.game.playerSum}</p>
                  <button
                    data-game-vibrate="true"
                    style={{
                      ...onlineYanivButton,
                      opacity: canCallYaniv && !loading ? 1 : 0.45,
                      cursor: canCallYaniv && !loading ? "pointer" : "default",
                    }}
                    onClick={callOnlineYaniv}
                    disabled={!canCallYaniv || loading}
                  >
                    יניב!
                  </button>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {activeRoom?.game &&
        status &&
        !["מחפשים יריב...", "נמצא יריב, המשחק התחיל", "נכנסת לתור, מחכים לשחקן נוסף"].includes(status) && (
          <div style={onlineStatusToast} role="status">{status}</div>
        )}

      {activeRoom?.game?.roundResult && (
        <div
          style={{
            ...resultBox,
            ...onlineResultOverlay,
            ...(activeRoom.game.roundResult.assaf ? assafResultBox : {}),
            ...(activeRoom.status === "finished" ? finalResultBox : {}),
          }}
        >
          {activeRoom.game.roundResult.assaf && <span style={assafBadge}>אסף!</span>}
          <strong>
            {activeRoom.status === "finished" && activeRoom.game.finalResult
              ? `${activeRoom.game.finalResult.winner} ניצח במשחק`
              : renderOnlineWinner(activeRoom.game.roundResult)}
          </strong>
          <span>{activeRoom.game.roundResult.assaf ? "אסף" : "יניב הצליח"}</span>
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
              value={activeRoom.game.roundResult.sums?.[opponentName] ?? "-"}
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
              <span style={finalOnlineText}>המשחק נשמר בסטטיסטיקות של השחקנים הרשומים</span>
              <BackButton
                onClick={leaveOnlineRoom}
                label={tournamentId ? "חזרה לטורניר" : "חזרה לתפריט"}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}

function sendRoomLeaveBeacon(roomCode, username) {
  if (!navigator.sendBeacon) return;

  const url = `${API_BASE_URL}/rooms/${encodeURIComponent(
    roomCode
  )}/leave?username=${encodeURIComponent(username)}`;
  navigator.sendBeacon(url, new Blob([], { type: "text/plain" }));
}

function OnlineCardBackArtwork() {
  return (
    <span aria-hidden="true" style={onlineCardBackArtwork}>
      <span style={onlineCardBackMedallion}>
        <span style={onlineCardBackCenter} />
      </span>
    </span>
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
  if (card.rank === 0) {
    return (
      <div role="img" aria-label="Joker" style={onlineJokerArtwork}>
        <span style={onlineJokerCornerTop}>✦</span>
        <svg viewBox="0 0 48 42" aria-hidden="true" style={onlineJokerHat}>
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
        <span style={onlineJokerLabel}>JOKER</span>
        <span style={onlineJokerCornerBottom}>✦</span>
      </div>
    );
  }

  const rank = getCardLabel(card).replace(card.suit, "");

  return (
    <div style={onlineCardFace}>
      <span style={onlineCardCorner}>{rank}</span>
      <span style={onlineCardSuit}>{card.suit}</span>
      <span style={onlineCardCornerBottom}>{rank}</span>
    </div>
  );
}

function getCardColor(card) {
  if (!card) return "#111";
  if (card.rank === 0) return "#4c1d95";

  return card.suit === "♥" || card.suit === "♦" ? "#dc2626" : "#111";
}

function getOnlineCardFaceStyle(card) {
  if (card?.rank !== 0) return {};

  return {
    background: "linear-gradient(145deg, #ffffff, #f1f5f9)",
    color: "#4c1d95",
  };
}

function getOnlineLastDropIds(game) {
  if (game?.lastDropIds?.length) return game.lastDropIds;

  const discardPile = game?.discardPile || [];
  const maxGroupSize = Math.min(4, discardPile.length);

  for (let groupSize = maxGroupSize; groupSize > 1; groupSize -= 1) {
    const possibleDrop = discardPile.slice(-groupSize);
    if (isValidDrop(possibleDrop)) return possibleDrop.map((card) => card.id);
  }

  const topCard = game?.discardTop || discardPile.at(-1);
  return topCard ? [topCard.id] : [];
}

function getRemainingLife(score) {
  return Math.max(0, Math.min(MAX_SCORE, MAX_SCORE - score));
}

function getOnlineScoreColor(score) {
  const remaining = getRemainingLife(score);
  if (remaining <= 30) return "#ef4444";
  if (remaining <= 70) return "#f59e0b";
  return "#22c55e";
}

function OnlineScoreMeter({ score, label }) {
  const remaining = getRemainingLife(score);

  return (
    <div
      style={onlineScoreTrack}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={MAX_SCORE}
      aria-valuenow={remaining}
    >
      <div
        style={{
          ...onlineScoreFill,
          width: `${remaining}%`,
          background: getOnlineScoreColor(score),
        }}
      />
    </div>
  );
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

const onlineGamePage = {
  minHeight: 0,
  height: "100dvh",
  position: "relative",
  overflow: "hidden",
  background: "radial-gradient(circle at center, #166534 0%, #14532d 58%, #0f3d24 100%)",
  color: "white",
  direction: "rtl",
  fontFamily: "Arial",
  padding: "8px 12px 10px",
  boxSizing: "border-box",
};

const onlineGameShell = {
  width: "min(860px, 100%)",
  height: "100%",
  minHeight: 0,
  margin: "0 auto",
  display: "grid",
  gridTemplateRows: "auto auto minmax(0, 0.85fr) minmax(0, 0.7fr) minmax(0, 1.1fr)",
  gap: "7px",
  overflow: "hidden",
  boxSizing: "border-box",
};

const onlineGameTitle = {
  alignSelf: "center",
  margin: "28px 0 0",
  color: "#111827",
  fontFamily: "'Trebuchet MS', system-ui, sans-serif",
  fontSize: "clamp(24px, 4.2vh, 42px)",
  fontWeight: 900,
  lineHeight: 1,
  textAlign: "center",
  WebkitTextStroke: "0.4px #f8fafc",
  textShadow: "0 2px 5px rgba(0,0,0,0.35)",
};

const onlineScoreBox = {
  width: "min(620px, 100%)",
  maxWidth: "100%",
  margin: "0 auto",
  padding: "6px 12px",
  color: "#facc15",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  flexWrap: "nowrap",
  border: "1px solid rgba(203,213,225,0.28)",
  borderRadius: "12px",
  background: "radial-gradient(circle at center, #166534 0%, #14532d 58%, #0f3d24 100%)",
  boxSizing: "border-box",
};

const onlineScoreItem = {
  width: "min(180px, 30vw)",
  display: "grid",
  gap: "8px",
};

const onlineScoreLabel = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  color: "#f8fafc",
  fontSize: "14px",
  fontWeight: "bold",
};

const onlineScoreName = {
  maxWidth: "75%",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

const onlineScoreTrack = {
  direction: "ltr",
  height: "10px",
  overflow: "hidden",
  borderRadius: "999px",
  background: "rgba(255,255,255,0.18)",
};

const onlineScoreFill = {
  height: "100%",
  borderRadius: "999px",
  transition: "width 0.35s ease, background 0.35s ease",
};

const onlineRoundBadge = {
  minWidth: "70px",
  display: "grid",
  gap: "2px",
  justifyItems: "center",
  color: "#facc15",
  fontWeight: "bold",
};

const onlineRoundHint = {
  color: "#cbd5e1",
  fontSize: "12px",
};

const onlineOpponentArea = {
  width: "min(820px, 100%)",
  minHeight: 0,
  margin: "0 auto",
  padding: "clamp(5px, 0.9vh, 9px)",
  display: "grid",
  alignContent: "center",
  justifyItems: "center",
  gap: "clamp(12px, 2vh, 20px)",
  border: "1px solid rgba(203,213,225,0.28)",
  borderRadius: "12px",
  background: "radial-gradient(circle at center, #166534 0%, #14532d 58%, #0f3d24 100%)",
  boxSizing: "border-box",
  overflow: "hidden",
};

const onlineActiveArea = {
  border: "2px solid #facc15",
  boxShadow: "0 0 0 4px rgba(250,204,21,0.16), 0 14px 30px rgba(0,0,0,0.22)",
};

const onlineSectionHeading = {
  margin: 0,
  maxWidth: "90%",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  color: "#f8fafc",
  fontSize: "clamp(14px, 2.4vh, 19px)",
};

const onlineOpponentHand = {
  display: "flex",
  direction: "ltr",
  justifyContent: "center",
  gap: "clamp(4px, 1vw, 10px)",
  width: "min(100%, 350px)",
  minHeight: 0,
};

const onlineGameBoard = {
  width: "min(860px, 100%)",
  minHeight: 0,
  margin: "0 auto",
  padding: "6px",
  display: "grid",
  gridTemplateColumns: "minmax(100px, 0.8fr) minmax(125px, 1.1fr)",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  border: "5px solid #6b3f1f",
  borderRadius: "16px",
  background: "radial-gradient(circle at center, #166534 0%, #14532d 58%, #0f3d24 100%)",
  boxShadow: "inset 0 0 24px rgba(0,0,0,0.32), 0 10px 24px rgba(0,0,0,0.32)",
  overflow: "hidden",
  boxSizing: "border-box",
};

const onlinePileBox = {
  minWidth: 0,
  display: "grid",
  justifyItems: "center",
  alignContent: "center",
  gap: "4px",
  textAlign: "center",
};

const onlinePileTitle = {
  margin: 0,
  color: "#f8fafc",
  fontSize: "clamp(12px, 2vh, 16px)",
};

const onlineDiscardStack = {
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

const onlinePlayerArea = {
  width: "min(900px, 100%)",
  minHeight: 0,
  margin: "0 auto",
  padding: "clamp(5px, 0.9vh, 9px)",
  display: "grid",
  alignContent: "center",
  justifyItems: "center",
  gap: "clamp(12px, 2vh, 20px)",
  border: "1px solid rgba(203,213,225,0.28)",
  borderRadius: "12px",
  background: "radial-gradient(circle at center, #166534 0%, #14532d 58%, #0f3d24 100%)",
  boxSizing: "border-box",
  overflow: "hidden",
};

const onlineHandAndYaniv = {
  width: "100%",
  minWidth: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "clamp(6px, 2vw, 16px)",
  direction: "rtl",
};

const onlinePlayerHand = {
  width: "min(100%, 350px)",
  minWidth: 0,
  display: "grid",
  justifyItems: "center",
  gap: "clamp(6px, 1vh, 10px)",
};

const onlineCardsRow = {
  width: "100%",
  minWidth: 0,
  display: "grid",
  gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
  alignItems: "center",
  justifyItems: "center",
  gap: "4px",
  direction: "ltr",
};

const onlineGameCard = {
  position: "relative",
  width: "clamp(40px, 6vh, 58px)",
  height: "clamp(56px, 8.8vh, 72px)",
  minHeight: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  border: "5px solid #111111",
  borderRadius: "8px",
  boxSizing: "border-box",
  background: "linear-gradient(145deg, #ffffff, #f1f5f9)",
  color: "#111",
  fontSize: "clamp(12px, 1.8vh, 16px)",
  fontWeight: "bold",
  boxShadow: "0 8px 16px rgba(0,0,0,0.33)",
  userSelect: "none",
};

const onlineCardFace = {
  width: "100%",
  height: "100%",
  position: "relative",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const onlineCardCorner = {
  position: "absolute",
  top: "7px",
  left: "8px",
  fontSize: "14px",
  lineHeight: 1,
};

const onlineCardSuit = {
  fontSize: "clamp(19px, 3vh, 27px)",
  lineHeight: 1,
};

const onlineCardCornerBottom = {
  ...onlineCardCorner,
  top: "auto",
  left: "auto",
  right: "9px",
  bottom: "8px",
  transform: "rotate(180deg)",
};

const onlineJokerArtwork = {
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

const onlineJokerCornerTop = {
  position: "absolute",
  top: "1px",
  left: "3px",
  color: "#6d28d9",
  fontSize: "8px",
  lineHeight: 1,
};

const onlineJokerCornerBottom = {
  ...onlineJokerCornerTop,
  top: "auto",
  left: "auto",
  right: "3px",
  bottom: "1px",
  transform: "rotate(180deg)",
};

const onlineJokerHat = {
  width: "78%",
  height: "55%",
  overflow: "visible",
  flexShrink: 0,
};

const onlineJokerLabel = {
  color: "#4c1d95",
  fontSize: "clamp(5px, 0.9vh, 7px)",
  fontWeight: 900,
  letterSpacing: "0.08em",
  lineHeight: 1,
  textShadow: "0 1px 2px rgba(76,29,149,0.12)",
};

const onlineCardBack = {
  ...onlineGameCard,
  flex: "0 1 auto",
  overflow: "hidden",
  background: "linear-gradient(145deg, #fffef8, #e8e4d8)",
};

const onlineCardBackArtwork = {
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

const onlineCardBackMedallion = {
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

const onlineCardBackCenter = {
  width: "38%",
  aspectRatio: "1",
  background: "linear-gradient(145deg, #f4f7fb, #aeb8c8)",
  borderRadius: "2px",
};

const onlineEmptyCard = {
  ...onlineGameCard,
  opacity: 0.45,
  color: "#64748b",
};

const onlineHiddenDiscardCard = {
  ...onlineCardBack,
  position: "absolute",
  opacity: 0.35,
  filter: "grayscale(1)",
  pointerEvents: "none",
};

const onlineYanivControls = {
  display: "grid",
  justifyItems: "center",
  gap: "2px",
  transform: "translateX(-35px)",
};

const onlinePlayerSum = {
  margin: "0 0 44px",
  color: "#facc15",
  fontSize: "clamp(12px, 1.8vh, 16px)",
  fontWeight: "bold",
};

const onlineYanivButton = {
  minHeight: "36px",
  margin: "4px",
  padding: "6px 16px",
  border: "2px solid #ffffff",
  borderRadius: "10px",
  background: "linear-gradient(180deg, #ef4444, #b91c1c)",
  color: "white",
  fontSize: "16px",
  fontWeight: "bold",
  cursor: "pointer",
};

const onlineStatusToast = {
  position: "absolute",
  zIndex: 15,
  top: "60px",
  left: "50%",
  transform: "translateX(-50%)",
  maxWidth: "min(90%, 520px)",
  padding: "8px 12px",
  borderRadius: "10px",
  background: "rgba(127,29,29,0.94)",
  color: "#fecaca",
  fontSize: "13px",
  fontWeight: "bold",
  textAlign: "center",
};

const onlineResultOverlay = {
  position: "fixed",
  zIndex: 20,
  top: "50%",
  left: "50%",
  width: "min(460px, calc(100% - 32px))",
  maxHeight: "80dvh",
  overflow: "auto",
  margin: 0,
  transform: "translate(-50%, -50%)",
  background: "rgba(15,23,42,0.97)",
  boxShadow: "0 18px 45px rgba(0,0,0,0.45)",
};

export default OnlineShowdown;
