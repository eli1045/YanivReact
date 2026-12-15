import { useEffect, useRef, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./hooks/useAuth";
import {
  DEFAULT_AUDIO_SETTINGS,
  getAudioSettingsKey,
  readAudioSettings,
  SETTINGS_EVENT,
} from "./utils/audioSettings";
import { API_BASE_URL } from "./services/api";
import { releaseAuthSession } from "./services/authSession";

import AudioController from "./components/AudioController";
import Welcome from "./pages/Welcome";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Menu from "./pages/Menu";
import MachineGame from "./pages/MachineGame";
import OnlineShowdown from "./pages/OnlineShowDown";
import Profile from "./pages/Profile";
import AdminUsers from "./pages/AdminUsers";
import EditProfile from "./pages/EditProfile";
import Instructions from "./pages/Instructions";
import Settings from "./pages/Settings";
import Tournament from "./pages/Tournament";
import Victory from "./pages/Victory";

function App() {
  return (
    <BrowserRouter>
      <AudioController />
      <AnimatedRoutes />
    </BrowserRouter>
  );
}

function AnimatedRoutes() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, setUser } = useAuth();
  const didHandleInitialRoute = useRef(false);
  const settingsKey = getAudioSettingsKey(user);
  const [settingsState, setSettingsState] = useState(() => ({
    key: settingsKey,
    value: readAudioSettings(settingsKey),
  }));
  const settings = settingsState.key === settingsKey
    ? settingsState.value
    : readAudioSettings(settingsKey);

  useEffect(() => {
    const defaults = { ...DEFAULT_AUDIO_SETTINGS };
    localStorage.setItem(settingsKey, JSON.stringify(defaults));
    setSettingsState({ key: settingsKey, value: defaults });
    window.dispatchEvent(
      new CustomEvent(SETTINGS_EVENT, { detail: { key: settingsKey } })
    );
  }, [settingsKey]);

  useEffect(() => {
    if (didHandleInitialRoute.current) return;
    didHandleInitialRoute.current = true;

    if (location.pathname !== "/") {
      navigate("/", { replace: true });
    }
  }, [location.pathname, navigate]);

  useEffect(() => {
    const resetAfterRestore = (event) => {
      if (!event.persisted) return;
      setUser({ username: "Guest", isGuest: true });
      navigate("/", { replace: true });
    };

    window.addEventListener("pageshow", resetAfterRestore);
    return () => window.removeEventListener("pageshow", resetAfterRestore);
  }, [navigate, setUser]);

  useEffect(() => {
    const sessionKey = "yanivServerInstanceId";

    if (user.isGuest) {
      localStorage.removeItem(sessionKey);
      return undefined;
    }

    let isActive = true;
    let requestInFlight = false;
    let consecutiveFailures = 0;
    let lastHeartbeatAt = 0;

    const logOut = () => {
      if (!isActive) return;
      releaseAuthSession(user);
      localStorage.removeItem("user");
      localStorage.removeItem(sessionKey);
      setUser({ username: "Guest", isGuest: true });
      navigate("/", { replace: true });
    };

    const checkServerSession = async () => {
      if (requestInFlight) return;
      requestInFlight = true;

      try {
        const response = await fetch(`${API_BASE_URL}/health`, {
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Server health check failed");

        const data = await response.json();
        if (!data.instanceId) throw new Error("Missing server instance id");
        if (!isActive) return;

        const previousInstanceId = localStorage.getItem(sessionKey);
        if (previousInstanceId && previousInstanceId !== data.instanceId) {
          logOut();
          return;
        }

        localStorage.setItem(sessionKey, data.instanceId);

        if (user.sessionToken && Date.now() - lastHeartbeatAt >= 15_000) {
          const sessionResponse = await fetch(`${API_BASE_URL}/auth/heartbeat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              username: user.username,
              sessionToken: user.sessionToken,
            }),
          });

          if (sessionResponse.status === 401) {
            logOut();
            return;
          }
          if (!sessionResponse.ok) throw new Error("Session heartbeat failed");
          lastHeartbeatAt = Date.now();
        }

        consecutiveFailures = 0;
      } catch {
        if (!isActive) return;
        consecutiveFailures += 1;
        if (consecutiveFailures >= 3) logOut();
      } finally {
        requestInFlight = false;
      }
    };

    checkServerSession();
    const interval = setInterval(checkServerSession, 1500);

    return () => {
      isActive = false;
      clearInterval(interval);
    };
  }, [navigate, setUser, user.isGuest, user.sessionToken, user.username]);

  useEffect(() => {
    const syncSettings = (event) => {
      if (event.type === "storage" && event.key !== settingsKey) return;
      if (event.detail?.key && event.detail.key !== settingsKey) return;
      setSettingsState({ key: settingsKey, value: readAudioSettings(settingsKey) });
    };

    window.addEventListener(SETTINGS_EVENT, syncSettings);
    window.addEventListener("storage", syncSettings);
    return () => {
      window.removeEventListener(SETTINGS_EVENT, syncSettings);
      window.removeEventListener("storage", syncSettings);
    };
  }, [settingsKey]);

  return (
    <>
      <style>
        {`
          @keyframes yaniv-screen-in {
            from {
              opacity: 0;
              transform: translateY(10px);
            }
            to {
              opacity: 1;
              transform: translateY(0);
            }
          }
        `}
      </style>

      <div key={location.pathname} style={{ ...routeFrame, filter: `brightness(${settings.brightness}%)` }}>
        <Routes location={location}>
          <Route path="/" element={<Welcome />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/menu" element={<Menu />} />
          <Route path="/machine-game" element={<MachineGame />} />
          <Route path="/online-showdown" element={<OnlineShowdown />} />
          <Route path="/profile" element={user.isGuest ? <Navigate to="/menu" replace /> : <Profile />} />
          <Route path="/admin/users" element={!import.meta.env.DEV || user.isGuest || user.username?.toLowerCase() !== "eli1045" ? <Navigate to="/menu" replace /> : <AdminUsers />} />
          <Route path="/profile/edit" element={user.isGuest ? <Navigate to="/menu" replace /> : <EditProfile />} />
          <Route path="/instructions" element={<Instructions />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/tournament" element={<Tournament />} />
          <Route path="/victory" element={<Victory />} />
        </Routes>
      </div>
    </>
  );
}

const routeFrame = {
  minHeight: "100vh",
  animation: "yaniv-screen-in 180ms ease-out",
};

export default App;
