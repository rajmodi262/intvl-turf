import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { ShieldCheck, Zap, Award, Share2, Check, Flame } from 'lucide-react';
import { soundEngine } from '../services/audioEngine';

export default function TerritoryControlModal({
  isOpen,
  onClose,
  territoryData,
  onSaveTerritory
}) {
  const [customName, setCustomName] = useState('');

  useEffect(() => {
    if (isOpen && territoryData) {
      setCustomName(territoryData.defaultName || 'NEON CITADEL SECTOR');
      soundEngine.playConquestFanfare();

      // Launch vibrant confetti explosion
      try {
        confetti({
          particleCount: 90,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#00f0ff', '#ff007f', '#39ff14', '#ffb800', '#8b5cf6']
        });
      } catch {
        // Fallback gracefully if canvas unavailable
      }
    }
  }, [isOpen, territoryData]);

  if (!isOpen || !territoryData) return null;

  const handleConfirm = () => {
    soundEngine.playClick();
    onSaveTerritory({
      ...territoryData,
      name: customName || 'UNNAMED TERRITORY'
    });
    onClose();
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      zIndex: 100,
      background: 'rgba(5, 7, 12, 0.85)',
      backdropFilter: 'blur(12px)',
      WebkitBackdropFilter: 'blur(12px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20
    }}>
      <div className="glass-panel glass-panel-cyan" style={{
        maxWidth: 480,
        width: '100%',
        padding: 28,
        borderRadius: 16,
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
        animation: 'pulseGlow 3s ease-in-out infinite'
      }}>
        {/* Header Badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 48,
            height: 48,
            borderRadius: 12,
            background: 'linear-gradient(135deg, #00f0ff, #39ff14)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 25px rgba(0, 240, 255, 0.8)'
          }}>
            <ShieldCheck size={28} color="#030816" />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--neon-lime)', fontWeight: 700 }} className="font-display">
              INTVL LOOP SEALED & AUDITED
            </div>
            <h2 className="font-display" style={{ fontSize: '1.4rem', fontWeight: 800 }}>
              TERRITORY CONQUERED!
            </h2>
          </div>
        </div>

        {/* Territory Name Input */}
        <div>
          <label style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }} className="font-display">
            ASSIGN CITADEL NAME
          </label>
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            className="font-mono"
            style={{
              width: '100%',
              padding: '10px 14px',
              background: 'rgba(0, 0, 0, 0.5)',
              border: '1px solid var(--border-neon)',
              borderRadius: 8,
              color: '#ffffff',
              fontSize: '0.95rem',
              outline: 'none',
              boxShadow: 'inset 0 0 10px rgba(0,240,255,0.1)'
            }}
          />
        </div>

        {/* Territory Statistics Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 12,
          background: 'rgba(0,0,0,0.35)',
          padding: 14,
          borderRadius: 10,
          border: '1px solid rgba(255,255,255,0.06)'
        }}>
          <div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>ENCLOSED SHOELACE AREA</div>
            <div className="font-mono" style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--neon-cyan)', marginTop: 2 }}>
              {Math.round(territoryData.areaSqM).toLocaleString()} <span style={{ fontSize: '0.7rem' }}>M²</span>
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>H3 HEXES POLYFILLED</div>
            <div className="font-mono" style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--neon-lime)', marginTop: 2 }}>
              +{territoryData.hexCount || 12} <span style={{ fontSize: '0.7rem' }}>CELLS</span>
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>PACE METRIC</div>
            <div className="font-mono" style={{ fontSize: '1.25rem', fontWeight: 800, color: '#ffffff', marginTop: 2 }}>
              {territoryData.pace || '4:20'} <span style={{ fontSize: '0.7rem' }}>/KM</span>
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>FACTION DOMINANCE BOOST</div>
            <div className="font-mono" style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--neon-gold)', marginTop: 2 }}>
              +250 <span style={{ fontSize: '0.7rem' }}>PTS</span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: 12, marginTop: 6 }}>
          <button 
            className="btn-cyber btn-cyber-primary" 
            onClick={handleConfirm}
            style={{ flex: 1, padding: 12, fontSize: '0.9rem' }}
          >
            <Check size={18} />
            DEFEND & REINFORCE TURF
          </button>
        </div>
      </div>
    </div>
  );
}
