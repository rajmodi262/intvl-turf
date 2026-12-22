import React from 'react';
import { AlertTriangle, ShieldAlert, Zap, Skull, ShieldCheck } from 'lucide-react';

export default function ContestationFeed({ notifications }) {
  if (!notifications || notifications.length === 0) return null;

  return (
    <div style={{
      position: 'absolute',
      top: 86,
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 15,
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      maxWidth: 420,
      width: '90%',
      pointerEvents: 'none'
    }}>
      {notifications.slice(0, 3).map((note) => {
        const isWarning = note.type === 'breach' || note.type === 'contest';
        const isConquest = note.type === 'claim';

        return (
          <div
            key={note.id}
            className={`glass-panel ${isWarning ? 'glass-panel-magenta' : 'glass-panel-cyan'}`}
            style={{
              padding: '8px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              fontSize: '0.75rem',
              animation: 'slideDown 0.3s ease-out'
            }}
          >
            {isWarning && <ShieldAlert size={16} color="var(--neon-magenta)" />}
            {isConquest && <Zap size={16} color="var(--neon-cyan)" />}
            {!isWarning && !isConquest && <ShieldCheck size={16} color="var(--neon-lime)" />}

            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, color: isWarning ? 'var(--neon-magenta)' : '#ffffff' }} className="font-display">
                {note.title}
              </div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                {note.message}
              </div>
            </div>

            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }} className="font-mono">
              {note.time}
            </span>
          </div>
        );
      })}
    </div>
  );
}
