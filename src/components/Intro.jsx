import { FACTIONS } from '../game/config.js';

export default function Intro({ onGhost, onLive, onClose }) {
  return (
    <div className="intro-scrim" onClick={onClose}>
      <div className="intro" onClick={e => e.stopPropagation()}>
        <button className="intro-x" onClick={onClose}>✕</button>
        <div className="intro-logo"><span>▲</span> INTVL <b>TURF</b> <em>: NEON REIGN</em></div>
        <p className="intro-tag">Spread like wildfire. Own the grid.</p>

        <p className="intro-body">
          Your GPS is a spark. Every step ignites <b>Uber&nbsp;H3 hexagons</b> into glowing 3D towers —
          you literally set the map on fire and <b>claim it</b>. Rival AI factions hold cold territory
          you can <b>overrun</b>. Close a full <b>loop</b> and everything inside becomes yours.
        </p>

        <div className="intro-factions">
          {Object.values(FACTIONS).map(f => (
            <div key={f.id} className="intro-fac" style={{ '--c': f.color }}>
              <span className="ifac-dot" />
              <div>
                <b>{f.name} <i>{f.tag}</i></b>
                <p>{f.blurb}</p>
              </div>
            </div>
          ))}
        </div>

        <ul className="intro-how">
          <li><b>🔥 Heat combos</b> — keep claiming to stack up to 8× XP.</li>
          <li><b>⚡ Embers</b> — grab power-ups: Surge (2× XP), Blast (radar claim), Bulwark (freeze decay).</li>
          <li><b>🛡️ Decay</b> — unheld cells cool and fall neutral. Defend your turf.</li>
          <li><b>🚫 Anti-cheat</b> — Kalman-filtered GPS + kinematic velocity/jerk gates (per the spec).</li>
        </ul>

        <div className="intro-cta">
          <button className="btn ghost big" onClick={onGhost}>👻 GHOST RUN <em>watch it play</em></button>
          <button className="btn live big" onClick={onLive}>📡 CONNECT MY GPS <em>real world</em></button>
        </div>
        <p className="intro-note">
          Ghost Run is a simulated runner — perfect from your desk. Connect GPS uses your real location
          (allow the browser prompt); works best on a phone or a laptop that's moving.
        </p>
      </div>
    </div>
  );
}
