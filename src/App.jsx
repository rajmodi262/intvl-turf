import { useState } from 'react';
import { useGameEngine } from './game/useGameEngine.js';
import MapView from './components/MapView.jsx';
import FXLayer from './components/FXLayer.jsx';
import HUD from './components/HUD.jsx';
import Intro from './components/Intro.jsx';
import LiveStatus from './components/LiveStatus.jsx';

export default function App() {
  const { engine, hud } = useGameEngine();
  const [muted, setMuted] = useState(false);
  const [showIntro, setShowIntro] = useState(true);

  return (
    <div className="app">
      <MapView engine={engine} />
      <div className="vignette" />
      <FXLayer engine={engine} muted={muted} />
      <HUD engine={engine} hud={hud} muted={muted} setMuted={setMuted} />
      <LiveStatus engine={engine} hud={hud} />
      {showIntro && (
        <Intro
          onClose={() => setShowIntro(false)}
          onGhost={() => { setShowIntro(false); engine.startGhost(); }}
          onLive={() => { setShowIntro(false); engine.startLive(); }}
        />
      )}
    </div>
  );
}
