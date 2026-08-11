import { BrowserRouter, Routes, Route, useNavigate } from "react-router-dom";
import GameCanvas from "./GameCanvas";
import LandingPage from "./LandingPage";
import "./App.css";

function AppContent() {
  const navigate = useNavigate();

  const startGame = () => {
    navigate('/game');
  };

  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<LandingPage onStartGame={startGame} />} />
        <Route path="/game" element={<GameCanvas />} />
      </Routes>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

export default App;