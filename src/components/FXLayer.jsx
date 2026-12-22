import { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { FACTIONS, EMBERS } from '../game/config.js';

// tiny WebAudio blip synth (created lazily on first user gesture)
function makeAudio() {
  let ctx = null;
  const ensure = () => { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); return ctx; };
  const beep = (freq, dur = 0.08, type = 'triangle', gain = 0.05) => {
    try {
      const c = ensure();
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.value = gain;
      o.connect(g); g.connect(c.destination);
      const t = c.currentTime;
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.start(t); o.stop(t + dur);
    } catch { /* ignore */ }
  };
  return { beep };
}

export default function FXLayer({ engine, muted }) {
  const canvasRef = useRef(null);
  const partsRef = useRef([]);
  const audioRef = useRef(null);
  const mutedRef = useRef(muted);
  const [toasts, setToasts] = useState([]);
  const [banner, setBanner] = useState(null);
  const [flash, setFlash] = useState(null);

  useEffect(() => { mutedRef.current = muted; }, [muted]);

  const toast = (msg, kind = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts(t => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3200);
  };

  // particle system
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const resize = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
    resize(); addEventListener('resize', resize);
    let raf;
    const loop = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const parts = partsRef.current;
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.vy += 0.06; p.x += p.vx; p.y += p.vy; p.life -= 0.026;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 14; ctx.shadowColor = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.shadowBlur = 0;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', resize); };
  }, []);

  const MAX_PARTS = 260;
  const burst = (n, colors, opts = {}) => {
    const cx = opts.x ?? innerWidth / 2;
    const cy = opts.y ?? innerHeight * 0.52;
    // hard cap so a backgrounded tab (paused rAF) can't accumulate a frozen cloud
    if (partsRef.current.length > MAX_PARTS) partsRef.current.splice(0, n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (opts.spread ?? 5) * (0.4 + Math.random());
      partsRef.current.push({
        x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2,
        r: 1.5 + Math.random() * 3, life: 0.8 + Math.random() * 0.7,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  };

  useEffect(() => {
    if (!audioRef.current) audioRef.current = makeAudio();
    const a = audioRef.current;
    const sound = (...args) => { if (!mutedRef.current) a.beep(...args); };

    const off = engine.on('fx', (e) => {
      switch (e.type) {
        case 'claim': {
          burst(4, [FACTIONS.EMBER.hot, FACTIONS.EMBER.color, FACTIONS.EMBER.glow]);
          sound(320 + (e.combo || 1) * 40, 0.05, 'triangle', 0.035);
          break;
        }
        case 'steal': {
          burst(22, [FACTIONS.EMBER.hot, '#ffffff', FACTIONS.EMBER.color], { spread: 8 });
          toast('⚔️ Territory STOLEN', 'steal');
          sound(180, 0.12, 'sawtooth', 0.05); setTimeout(() => sound(420, 0.1, 'square', 0.04), 60);
          break;
        }
        case 'loop': {
          confetti({ particleCount: 160, spread: 90, origin: { y: 0.5 },
            colors: ['#ff5a1f', '#ffe066', '#ff8a3d', '#ffffff'] });
          setBanner({ title: 'LOOP CLOSED', sub: `+${e.cells} hexes · ${(e.area / 1e4).toFixed(2)} ha enclosed`, kind: 'loop' });
          setTimeout(() => setBanner(null), 2600);
          sound(523, 0.12); setTimeout(() => sound(784, 0.16), 120);
          break;
        }
        case 'levelup': {
          confetti({ particleCount: 120, spread: 120, startVelocity: 45, origin: { y: 0.4 },
            colors: ['#ffe066', '#ff5a1f', '#ffffff'] });
          setBanner({ title: `LEVEL ${e.level}`, sub: `RANK · ${e.rank.toUpperCase()}`, kind: 'level' });
          setTimeout(() => setBanner(null), 2600);
          sound(659, 0.12); setTimeout(() => sound(880, 0.14), 110); setTimeout(() => sound(1175, 0.18), 230);
          break;
        }
        case 'ember': {
          const def = EMBERS[e.ember];
          burst(26, [def.color, '#ffffff'], { spread: 7 });
          toast(`${def.icon} ${def.label} — ${def.desc}`, 'buff');
          sound(700, 0.1, 'sine', 0.05); setTimeout(() => sound(1046, 0.12, 'sine', 0.04), 90);
          break;
        }
        case 'lost': {
          setFlash('#ff2d2d'); setTimeout(() => setFlash(null), 260);
          toast('🛑 A cell was contested back', 'warn');
          sound(140, 0.16, 'sawtooth', 0.05);
          break;
        }
        case 'cheat': { toast(`🚫 ${e.message}`, 'warn'); sound(110, 0.2, 'square', 0.05); break; }
        case 'error': { toast(`⚠️ ${e.message}`, 'warn'); break; }
        case 'recenter': { toast('📍 Locked to your live position', 'info'); break; }
        case 'geo': {
          if (e.status === 'live') {
            confetti({ particleCount: 90, spread: 80, origin: { y: 0.5 }, colors: ['#00e5ff', '#ffe066', '#ffffff'] });
            toast('📍 GPS locked — you are LIVE. Move to claim turf!', 'buff');
            sound(659, 0.1); setTimeout(() => sound(988, 0.14), 110);
          } else if (e.status === 'locating') {
            toast('🛰️ Locating you…', 'info');
          }
          break;
        }
        case 'routing': { toast(`🛰️ Snapping to real streets — ${e.name}…`, 'info'); break; }
        case 'routed': {
          toast(e.snapped
            ? `🏙️ ${e.name} · ${(e.distanceM / 1000).toFixed(2)} km real route`
            : `🏙️ ${e.name} · approx route (routing offline)`, e.snapped ? 'buff' : 'warn');
          sound(523, 0.1); setTimeout(() => sound(784, 0.12), 110);
          break;
        }
        default: break;
      }
    });
    return off;
  }, [engine]);

  return (
    <>
      <canvas ref={canvasRef} className="fx-canvas" />
      {flash && <div className="fx-flash" style={{ background: flash }} />}
      {banner && (
        <div className={`fx-banner ${banner.kind}`}>
          <div className="fx-banner-title">{banner.title}</div>
          <div className="fx-banner-sub">{banner.sub}</div>
        </div>
      )}
      <div className="toast-stack">
        {toasts.map(t => <div key={t.id} className={`toast ${t.kind}`}>{t.msg}</div>)}
      </div>
    </>
  );
}
