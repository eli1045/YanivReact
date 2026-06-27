import { BrowserRouter, Routes, Route } from "react-router-dom";

import Welcome from "./pages/Welcome";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Menu from "./pages/Menu";
import MachineGame from "./pages/MachineGame";
import OnlineShowdown from "./pages/OnlineShowdown";
import Profile from "./pages/Profile";
import Instructions from "./pages/Instructions";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Welcome />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/menu" element={<Menu />} />
        <Route path="/machine-game" element={<MachineGame />} />
        <Route path="/online-showdown" element={<OnlineShowdown />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/instructions" element={<Instructions />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;