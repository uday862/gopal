import React from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { SkyBackdrop } from './components/SkyBackdrop';
import { HomePage } from './pages/HomePage';
import { ParentDashboard } from './pages/ParentDashboard';

import { HillRaceGame } from './games/HillRaceGame';
import { GateClimberGame } from './games/GateClimberGame';
import { GopalFlightGame } from './games/GopalFlightGame';
import { PhotoPuzzleGame } from './games/PhotoPuzzleGame';
import { BalloonPopGame } from './games/BalloonPopGame';
import { MathsJumpGame } from './games/MathsJumpGame';
import { MemoryMatchGame } from './games/MemoryMatchGame';
import { BikeRaceGame } from './games/BikeRaceGame';

const GAME_COMPONENTS = {
  'hill-race': HillRaceGame,
  'gopal-flight': GopalFlightGame,
  'gate-climber': GateClimberGame,
  'photo-puzzle': PhotoPuzzleGame,
  'balloon-pop': BalloonPopGame,
  'maths-jump': MathsJumpGame,
  'memory-match': MemoryMatchGame,
  'bike-race': BikeRaceGame,
};

function GameRoute() {
  const { gameId } = useParams();
  const GameComponent = GAME_COMPONENTS[gameId];
  if (!GameComponent) {
    return <Navigate to="/" replace />;
  }
  if (gameId === 'hill-race') {
    return <GameComponent />;
  }
  return (
    <div className="app-container">
      <GameComponent />
    </div>
  );
}

export default function App() {
  return (
    <>
      <SkyBackdrop />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/game/:gameId" element={<GameRoute />} />
        <Route path="/parent" element={<ParentDashboard />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
