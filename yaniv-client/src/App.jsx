import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";

import AudioController from "./components/AudioController";
import Welcome from "./pages/Welcome";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Menu from "./pages/Menu";
import MachineGame from "./pages/MachineGame";
import OnlineShowdown from "./pages/OnlineShowDown";
import Profile from "./pages/Profile";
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

      <div key={location.pathname} style={routeFrame}>
        <Routes location={location}>
          <Route path="/" element={<Welcome />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/menu" element={<Menu />} />
          <Route path="/machine-game" element={<MachineGame />} />
          <Route path="/online-showdown" element={<OnlineShowdown />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/profile/edit" element={<EditProfile />} />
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
