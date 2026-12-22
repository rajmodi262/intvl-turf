import { useState } from 'react';
import { FACTIONS, CONFIG } from '../game/config.js';

const fmt = (n) => n.toLocaleString('en-US');
const km2 = (m2) => (m2 / 1e6).toFixed(3);

function Stat({ label, value, sub, accent }) {
  return (
    <div className="stat">
      <div className="stat-value" style={accent ? { color: accent } : null}>{value}</div>
      <div className="stat-label">{label}{sub && <span className="stat-sub"> {sub}</span>}</div>
    </div>
  );
}

export default function HUD({ engine, hud, muted, setMuted }) {
  const [showBoard, setShowBoard] = useState(true);
  const running = hud.mode !== 'IDLE';
  const comboPct = Math.min(1, (hud.combo || 0) / CONFIG.COMBO_MAX);
  const tally = hud.factionTally || {};
  const totalCells = Math.max(1, Object.values(tally).reduce((a, b) => a + b, 0));

  return (
    <>
      {/* ===== TOP BAR ===== */}
      <div className="hud top">
        <div className="brand">
          <span className="brand-mark">▲</span>
          <div className="brand-txt">
            <div className="brand-name">INTVL <b>TURF</b></div>
            <div className="brand-sub">NEON REIGN</div>
          </div>
          <span className={`mode-pill ${hud.mode.toLowerCase()}`}>
            <i className="dot" /> {hud.mode === 'GHOST' ? 'GHOST RUN' : hud.mode === 'LIVE' ? 'LIVE GPS' : 'STANDBY'}
          </span>
        </div>

        <div className="level-cluster">
          <div className="level-badge">
            <div className="lvl-num">{hud.level}</div>
            <div className="lvl-rank">{hud.rank}</div>
          </div>
          <div className="xp-wrap">
            <div className="xp-top">
              <span>XP {fmt(hud.xp)}</span>
              <span>{fmt(hud.nextXp)}</span>
            </div>
            <div className="xp-bar"><div className="xp-fill" style={{ width: `${hud.progress * 100}%` }} /></div>
            <div className={`combo ${hud.comboActive ? 'on' : ''}`}>
              <span className="combo-x">🔥 {hud.combo > 1 ? `${hud.combo}× HEAT` : 'BUILD COMBO'}</span>
              <div className="combo-bar"><div className="combo-fill" style={{ width: `${comboPct * 100}%` }} /></div>
            </div>
          </div>
        </div>

        <div className="top-actions">
          <button className="icon-btn" title="Toggle sound" onClick={() => setMuted(m => !m)}>
            {muted ? '🔇' : '🔊'}
          </button>
          <button className={`icon-btn ${showBoard ? 'active' : ''}`} title="Leaderboard"
            onClick={() => setShowBoard(s => !s)}>🏆</button>
        </div>
      </div>

      {/* ===== LEADERBOARD ===== */}
      {showBoard && (
        <div className="hud board">
          <div className="board-head">GLOBAL LEADERBOARD <span>live</span></div>
          {hud.leaderboard.map((r, i) => {
            const f = FACTIONS[r.faction];
            return (
              <div key={r.name + i} className={`board-row ${r.you ? 'you' : ''}`}>
                <span className="rank">{i + 1}</span>
                <span className="fac-dot" style={{ background: f.color, boxShadow: `0 0 8px ${f.color}` }} />
                <span className="pname">{r.name}</span>
                <span className="pkm">{r.km2.toFixed(2)} km²</span>
              </div>
            );
          })}
        </div>
      )}

      {/* ===== FACTION WAR ===== */}
      <div className="hud war">
        <div className="war-head">TERRITORY CONTROL</div>
        {Object.values(FACTIONS).map(f => (
          <div key={f.id} className="war-row">
            <span className="war-name" style={{ color: f.color }}>{f.tag === 'YOU' ? '★ ' : ''}{f.name}</span>
            <div className="war-bar">
              <div className="war-fill" style={{ width: `${(tally[f.id] || 0) / totalCells * 100}%`,
                background: f.color, boxShadow: `0 0 10px ${f.color}` }} />
            </div>
            <span className="war-count">{tally[f.id] || 0}</span>
          </div>
        ))}
      </div>

      {/* ===== BUFFS ===== */}
      {hud.buffs.length > 0 && (
        <div className="hud buffs">
          {hud.buffs.map((b, i) => {
            const left = Math.max(0, Math.ceil((b.expires - Date.now()) / 1000));
            return <div key={i} className="buff" style={{ '--c': b.color }}>
              <span>{b.icon}</span><b>{b.label}</b><i>{left}s</i>
            </div>;
          })}
        </div>
      )}

      {/* ===== STAT DOCK ===== */}
      <div className="hud stats">
        <Stat label="HEXES" value={fmt(hud.hexes)} accent={FACTIONS.EMBER.color} />
        <Stat label="AREA" sub="km²" value={km2(hud.areaM2)} />
        <Stat label="STOLEN" value={fmt(hud.stolen)} accent="#ffe066" />
        <Stat label="LOOPS" value={fmt(hud.loops)} />
        <Stat label="DIST" sub="m" value={fmt(Math.round(hud.distance))} />
        <Stat label="SPEED" sub="m/s" value={(hud.speed || 0).toFixed(1)} />
        <Stat label="GPS ±" sub="m" value={hud.accuracy != null ? Math.round(hud.accuracy) : '—'} />
      </div>

      {/* ===== CONTROL DECK ===== */}
      <div className="hud deck">
        {!running ? (
          <>
            <button className="btn ghost" onClick={() => engine.startGhost()}>
              👻 GHOST RUN <em>demo</em>
            </button>
            <button className="btn live" onClick={() => engine.startLive()}>
              📡 CONNECT GPS <em>real</em>
            </button>
          </>
        ) : (
          <button className="btn stop" onClick={() => engine.stop()}>⏹ STOP RUN</button>
        )}
        <button className="btn reset" onClick={() => { engine.stop(); engine.reset(true); }}>↺ RESET MAP</button>
      </div>
    </>
  );
}
