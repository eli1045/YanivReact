import { useState, useEffect, useRef } from "react";
import { AuthContext } from "./AuthStateContext";
import { releaseAuthSession } from "../services/authSession";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    return {
      username: "Guest",
      isGuest: true,
    };
  });
  const userRef = useRef(user);
  userRef.current = user;

  useEffect(() => {
    localStorage.setItem("user", JSON.stringify(user));
  }, [user]);

  useEffect(() => {
    const clearSavedSession = () => {
      releaseAuthSession(userRef.current);
      localStorage.removeItem("user");
      localStorage.removeItem("yanivServerInstanceId");
    };

    window.addEventListener("pagehide", clearSavedSession);
    window.addEventListener("beforeunload", clearSavedSession);

    return () => {
      window.removeEventListener("pagehide", clearSavedSession);
      window.removeEventListener("beforeunload", clearSavedSession);
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
