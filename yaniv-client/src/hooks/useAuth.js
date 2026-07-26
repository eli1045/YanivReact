import { useContext } from "react";
import { AuthContext } from "../context/AuthStateContext";

export function useAuth() {
  return useContext(AuthContext);
}
