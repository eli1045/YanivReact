import { useContext } from "react";
import { GameContext } from "../context/GameStateContext";

export function useGame() {
  return useContext(GameContext);
}
