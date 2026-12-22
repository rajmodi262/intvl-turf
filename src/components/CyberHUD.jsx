import React from 'react';
import { 
  Play, Pause, RotateCcw, Shield, Compass, Zap, 
  MapPin, Volume2, VolumeX, Eye, Activity, Flame, 
  ChevronRight, AlertTriangle, Radio, Navigation
} from 'lucide-react';
import { soundEngine } from '../services/audioEngine';
import { PRESET_CITIES } from '../services/presetRoutes';

export default function CyberHUD({
  // State
  isRunning,
  onToggleRun,
  onResetTrack,
  onForceClaimLoop,
  selectedCity,
  onSelectCity,
  speedMode,
  onChangeSpeedMode,
  gpsInputMode,
  onChangeGpsInputMode,
  cameraMode,
  onToggleCameraMode,
  isMuted,
  onToggleMute,
  // Telemetry
  speedKmh,
  paceMinKm,
  distanceMeters,
  elapsedSeconds,
  calories,
  currentH3Cell,
  ownedH3Count,
  totalAreaClaimedSqM,
  loopValidation,
  antiCheatStatus,
  // Faction Dominance
  factionDominance,
  onMoveManual
}) {
  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const distanceKm = (distanceMeters / 1000).toFixed(2);
  const areaKm2 = (totalAreaClaimedSqM / 1000000).toFixed(3);

  const isLoopClaimable = loopValidation && loopValidation.isClosed;

  return (
    <>
      {/* 1. TOP HEADER BAR */}
      <div style={{
        position: 'absolute',
        top: 14,
        left: 14,
        right: 14,
        zIndex: 10,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        pointerEvents: 'none'
      }}>
        {/* Logo & Brand */}
        <div className="glass-panel glass-panel-cyan" style={{
          padding: '8px 18px',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          pointerEvents: 'auto'
        }}>
          <div style={{
            width: 34,
            height: 34,
            borderRadius: 8,
            background: 'linear-gradient(135deg, #00f0ff, #ff007f)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 15px rgba(0,240,255,0.6)'
          }}>
            <Zap size={20} color="#ffffff" />
          </div>
          <div>
            <div className="font-display" style={{ fontSize: '1.1rem', fontWeight: 800, letterSpacing: '0.1em' }}>
              INTVL <span className="neon-glow-cyan">TURF</span>
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', letterSpacing: '0.05em' }}>
              SPATIAL TERRITORY DOMINATION // V3.2
            </div>
          </div>
        </div>

        {/* Global Faction War Dominance Bar */}
        <div className="glass-panel" style={{
          flex: 1,
          maxWidth: 540,
          padding: '8px 16px',
          pointerEvents: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 6
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', fontWeight: 700 }} className="font-display">
            <span style={{ color: 'var(--neon-cyan)' }}>
              NEON SYNDICATE ({factionDominance.user}%)
            </span>
            <span style={{ color: 'var(--neon-magenta)' }}>
              CYBER VIPERS ({factionDominance.vipers}%)
            </span>
            <span style={{ color: 'var(--neon-gold)' }}>
              VOLT RAIDERS ({factionDominance.raiders}%)
            </span>
          </div>

          {/* Triple Segment Dominance Bar */}
          <div style={{
            width: '100%',
            height: 7,
            borderRadius: 4,
            background: 'rgba(255,255,255,0.06)',
            display: 'flex',
            overflow: 'hidden',
            border: '1px solid rgba(255,255,255,0.1)'
          }}>
            <div style={{ width: `${factionDominance.user}%`, background: 'var(--neon-cyan)', boxShadow: '0 0 10px var(--neon-cyan)' }} />
            <div style={{ width: `${factionDominance.vipers}%`, background: 'var(--neon-magenta)', boxShadow: '0 0 10px var(--neon-magenta)' }} />
            <div style={{ width: `${factionDominance.raiders}%`, background: 'var(--neon-gold)', boxShadow: '0 0 10px var(--neon-gold)' }} />
          </div>
        </div>

        {/* Top Right Quick Controls */}
        <div style={{ display: 'flex', gap: 8, pointerEvents: 'auto' }}>
          {/* City Selector */}
          <select 
            value={selectedCity} 
            onChange={(e) => onSelectCity(e.target.value)}
            className="glass-panel font-display"
            style={{
              padding: '8px 12px',
              background: 'var(--bg-surface)',
              color: '#ffffff',
              border: '1px solid var(--border-neon)',
              borderRadius: 8,
              fontSize: '0.78rem',
              cursor: 'pointer',
              outline: 'none'
            }}
          >
            {Object.entries(PRESET_CITIES).map(([key, city]) => (
              <option key={key} value={key} style={{ background: '#0a0f1d' }}>
                📍 {city.name}
              </option>
            ))}
          </select>

          {/* Camera View Mode */}
          <button 
            className="glass-panel btn-cyber" 
            onClick={onToggleCameraMode}
            style={{ padding: '8px 12px' }}
            title={cameraMode === 'follow' ? 'Follow 3D Camera Active' : 'Tactical Overhead Camera Active'}
          >
            <Eye size={16} color={cameraMode === 'follow' ? 'var(--neon-cyan)' : '#ffffff'} />
            <span style={{ fontSize: '0.75rem' }}>{cameraMode.toUpperCase()}</span>
          </button>

          {/* Audio Mute */}
          <button 
            className="glass-panel btn-cyber" 
            onClick={onToggleMute}
            style={{ padding: '8px 12px' }}
            title="Toggle Audio Feedback"
          >
            {isMuted ? <VolumeX size={16} color="#ef4444" /> : <Volume2 size={16} color="var(--neon-cyan)" />}
          </button>
        </div>
      </div>

      {/* 2. LEFT TELEMETRY PANEL (Biometrics & Velocity) */}
      <div style={{
        position: 'absolute',
        top: 86,
        left: 14,
        zIndex: 10,
        width: 250,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        pointerEvents: 'none'
      }}>
        {/* Live Velocity & Pace Card */}
        <div className="glass-panel" style={{ padding: 14, pointerEvents: 'auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }} className="font-display">
              VELOCITY // SENSOR
            </span>
            <Activity size={15} color="var(--neon-cyan)" />
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
            <span className="font-mono neon-glow-cyan" style={{ fontSize: '2.3rem', fontWeight: 800, lineHeight: 1 }}>
              {speedKmh.toFixed(1)}
            </span>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              KM/H
            </span>
          </div>

          {/* Velocity Anti-Cheat Safety Bar */}
          <div style={{ marginTop: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.65rem', color: 'var(--text-muted)' }}>
              <span>0</span>
              <span>HUMAN LIMIT (45 km/h)</span>
            </div>
            <div style={{
              width: '100%',
              height: 4,
              borderRadius: 2,
              background: 'rgba(255,255,255,0.1)',
              overflow: 'hidden',
              marginTop: 3
            }}>
              <div style={{
                width: `${Math.min((speedKmh / 45) * 100, 100)}%`,
                height: '100%',
                background: speedKmh > 40 ? 'var(--neon-magenta)' : 'var(--neon-cyan)',
                transition: 'width 0.2s ease'
              }} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12, borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 10 }}>
            <div>
              <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>PACE</div>
              <div className="font-mono" style={{ fontSize: '1.05rem', fontWeight: 700, color: '#ffffff' }}>
                {paceMinKm} <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>/KM</span>
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>ACTIVE TIME</div>
              <div className="font-mono" style={{ fontSize: '1.05rem', fontWeight: 700, color: '#ffffff' }}>
                {formatTime(elapsedSeconds)}
              </div>
            </div>
          </div>
        </div>

        {/* Distance & Energy Card */}
        <div className="glass-panel" style={{ padding: 14, pointerEvents: 'auto' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                <MapPin size={12} color="var(--neon-cyan)" />
                DISTANCE
              </div>
              <div className="font-mono" style={{ fontSize: '1.4rem', fontWeight: 800, color: '#ffffff', marginTop: 3 }}>
                {distanceKm}
                <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginLeft: 3 }}>KM</span>
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                <Flame size={12} color="var(--neon-magenta)" />
                CALORIES
              </div>
              <div className="font-mono" style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--neon-magenta)', marginTop: 3 }}>
                {Math.round(calories)}
                <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginLeft: 3 }}>KCAL</span>
              </div>
            </div>
          </div>
        </div>

        {/* INTVL Loop Status Card */}
        <div className={`glass-panel ${isLoopClaimable ? 'glass-panel-cyan loop-ready-pulse' : ''}`} style={{
          padding: 14,
          pointerEvents: 'auto',
          background: isLoopClaimable ? 'rgba(0, 240, 255, 0.15)' : 'var(--bg-surface-glass)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: '0.7rem', color: isLoopClaimable ? 'var(--neon-cyan)' : 'var(--text-secondary)', fontWeight: 700 }} className="font-display">
              {isLoopClaimable ? '⚡ LOOP SEALED & READY' : 'INTVL LOOP DETECTOR'}
            </span>
            <Radio size={14} color={isLoopClaimable ? 'var(--neon-lime)' : 'var(--text-muted)'} />
          </div>

          {loopValidation && loopValidation.distanceToStart !== null ? (
            <div>
              <div style={{ fontSize: '0.75rem', color: '#ffffff', marginBottom: 4 }}>
                Distance to Start: <span className="font-mono" style={{ color: loopValidation.distanceToStart <= 50 ? 'var(--neon-lime)' : 'var(--neon-gold)', fontWeight: 700 }}>
                  {loopValidation.distanceToStart.toFixed(1)}m
                </span> (limit &le; 50m)
              </div>
              <div style={{ fontSize: '0.75rem', color: '#ffffff' }}>
                Enclosed Area: <span className="font-mono" style={{ color: loopValidation.area >= 2500 ? 'var(--neon-cyan)' : 'var(--neon-magenta)', fontWeight: 700 }}>
                  {Math.round(loopValidation.area)} m²
                </span> (min 2,500 m²)
              </div>
              {loopValidation.reason && (
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.3 }}>
                  {loopValidation.reason}
                </div>
              )}
            </div>
          ) : (
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              Navigate a loop and return within 50m of your starting point to conquer territory.
            </div>
          )}

          {isLoopClaimable && (
            <button 
              className="btn-cyber btn-cyber-primary" 
              onClick={onForceClaimLoop}
              style={{ width: '100%', marginTop: 10, padding: '8px 12px', fontSize: '0.78rem' }}
            >
              <Shield size={16} />
              CLAIM TERRITORY NOW!
            </button>
          )}
        </div>
      </div>

      {/* 3. RIGHT PANEL (DGGS Hex & Territory Warfare) */}
      <div style={{
        position: 'absolute',
        top: 86,
        right: 14,
        zIndex: 10,
        width: 270,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        pointerEvents: 'none'
      }}>
        {/* Uber H3 DGGS Cell Telemetry */}
        <div className="glass-panel" style={{ padding: 14, pointerEvents: 'auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }} className="font-display">
              UBER H3 SPATIAL INDEX
            </span>
            <span className="font-mono" style={{ fontSize: '0.65rem', color: 'var(--neon-cyan)', background: 'rgba(0,240,255,0.1)', padding: '2px 6px', borderRadius: 4 }}>
              RES 10
            </span>
          </div>

          <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>CURRENT 64-BIT HEX CELL:</div>
          <div className="font-mono" style={{
            fontSize: '0.85rem',
            fontWeight: 700,
            color: 'var(--neon-cyan)',
            wordBreak: 'break-all',
            background: 'rgba(0,0,0,0.4)',
            padding: '6px 8px',
            borderRadius: 6,
            border: '1px solid rgba(0,240,255,0.2)',
            marginTop: 3
          }}>
            {currentH3Cell || 'INDEXING SPATIAL FIX...'}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 }}>
            <div>
              <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>HEXES OWNED</div>
              <div className="font-mono" style={{ fontSize: '1.2rem', fontWeight: 800, color: '#ffffff' }}>
                {ownedH3Count}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>CLAIMED AREA</div>
              <div className="font-mono" style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--neon-lime)' }}>
                {areaKm2} <span style={{ fontSize: '0.65rem' }}>KM²</span>
              </div>
            </div>
          </div>
        </div>

        {/* Loss Aversion / Anti-Cheat Status Alert */}
        {antiCheatStatus && !antiCheatStatus.valid && (
          <div className="glass-panel glass-panel-magenta" style={{ padding: 12, pointerEvents: 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--neon-magenta)', fontSize: '0.75rem', fontWeight: 700 }} className="font-display">
              <AlertTriangle size={16} />
              KINEMATIC AUDIT FAILED
            </div>
            <div style={{ fontSize: '0.68rem', color: '#ffffff', marginTop: 4 }}>
              {antiCheatStatus.reason}
            </div>
          </div>
        )}
      </div>

      {/* 4. BOTTOM COMMAND DOCK */}
      <div style={{
        position: 'absolute',
        bottom: 18,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 10,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 10,
        pointerEvents: 'none'
      }}>
        {/* Floating Action Bar */}
        <div className="glass-panel" style={{
          padding: '10px 18px',
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          pointerEvents: 'auto',
          boxShadow: '0 12px 40px rgba(0,0,0,0.8)'
        }}>
          {/* Main Run Play/Pause Button */}
          <button 
            className={`btn-cyber ${isRunning ? 'btn-cyber-danger' : 'btn-cyber-primary'}`}
            onClick={onToggleRun}
            style={{ minWidth: 140 }}
          >
            {isRunning ? (
              <>
                <Pause size={18} />
                PAUSE RUN
              </>
            ) : (
              <>
                <Play size={18} fill="#030816" />
                START RUN
              </>
            )}
          </button>

          {/* Reset Track Button */}
          <button 
            className="btn-cyber" 
            onClick={onResetTrack}
            title="Reset current trajectory"
          >
            <RotateCcw size={16} />
            RESET
          </button>

          <div style={{ width: 1, height: 26, background: 'rgba(255,255,255,0.15)' }} />

          {/* GPS Input Mode Selector */}
          <div style={{ display: 'flex', gap: 6 }}>
            <button 
              className={`btn-cyber ${gpsInputMode === 'simulator' ? 'btn-cyber-primary' : ''}`}
              onClick={() => onChangeGpsInputMode('simulator')}
              style={{ fontSize: '0.72rem', padding: '6px 10px' }}
            >
              🔄 AUTO LOOP
            </button>
            <button 
              className={`btn-cyber ${gpsInputMode === 'joystick' ? 'btn-cyber-primary' : ''}`}
              onClick={() => onChangeGpsInputMode('joystick')}
              style={{ fontSize: '0.72rem', padding: '6px 10px' }}
            >
              🕹️ JOYSTICK / WASD
            </button>
            <button 
              className={`btn-cyber ${gpsInputMode === 'real' ? 'btn-cyber-primary' : ''}`}
              onClick={() => onChangeGpsInputMode('real')}
              style={{ fontSize: '0.72rem', padding: '6px 10px' }}
            >
              📡 REAL GPS
            </button>
          </div>

          <div style={{ width: 1, height: 26, background: 'rgba(255,255,255,0.15)' }} />

          {/* Speed Presets (Simulation) */}
          <div style={{ display: 'flex', gap: 4 }}>
            {['walk', 'jog', 'sprint', 'cycle'].map(mode => (
              <button
                key={mode}
                onClick={() => onChangeSpeedMode(mode)}
                style={{
                  background: speedMode === mode ? 'var(--neon-cyan)' : 'rgba(255,255,255,0.05)',
                  color: speedMode === mode ? '#030816' : '#ffffff',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 6,
                  padding: '5px 8px',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  textTransform: 'uppercase'
                }}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive On-Screen D-Pad / Joystick when in Joystick Mode */}
        {gpsInputMode === 'joystick' && (
          <div className="glass-panel" style={{
            padding: 8,
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 40px)',
            gridTemplateRows: 'repeat(2, 40px)',
            gap: 5,
            pointerEvents: 'auto'
          }}>
            <div />
            <button className="btn-cyber" style={{ padding: 0 }} onClick={() => onMoveManual('north')}>⬆️</button>
            <div />
            <button className="btn-cyber" style={{ padding: 0 }} onClick={() => onMoveManual('west')}>⬅️</button>
            <button className="btn-cyber" style={{ padding: 0 }} onClick={() => onMoveManual('south')}>⬇️</button>
            <button className="btn-cyber" style={{ padding: 0 }} onClick={() => onMoveManual('east')}>➡️</button>
          </div>
        )}
      </div>
    </>
  );
}
