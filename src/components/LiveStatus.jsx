/**
 * Real-time GPS status overlay.
 * Shows a "locating" pulse, or a clear help panel when the browser blocks location
 * (common inside embedded previews) with what to do to get real-time tracking.
 */
export default function LiveStatus({ engine, hud }) {
  const s = hud.geoStatus;
  if (!s || s === 'idle' || s === 'live') return null;

  if (s === 'locating') {
    return (
      <div className="geo-pill">
        <span className="geo-radar" /> Locating you… allow location access
      </div>
    );
  }

  const info = {
    denied: {
      title: 'Location access is blocked',
      body: 'Real-time tracking needs permission for this page. The in-app preview blocks it by default.',
    },
    unavailable: {
      title: 'Position unavailable',
      body: 'Your device could not get a GPS/Wi-Fi fix right now.',
    },
    timeout: {
      title: 'GPS timed out',
      body: 'No location fix arrived in time. A clear view of the sky helps.',
    },
  }[s] || { title: 'Location error', body: '' };

  return (
    <div className="geo-scrim">
      <div className="geo-card">
        <div className="geo-emoji">📡</div>
        <h3>{info.title}</h3>
        <p>{info.body}</p>
        <div className="geo-how">
          <b>Easiest — on this computer:</b>
          <ol>
            <li>Open <code>http://localhost:3000</code> in <b>Chrome / Edge</b>.</li>
            <li>When it asks for location, click <b>Allow</b> (or 🔒 padlock → Location → Allow, then reload).</li>
            <li>Hit <b>Connect GPS</b> — the map flies to you and hexes ignite under your feet.</li>
          </ol>
          <b>On your phone (true run tracking):</b>
          <p className="geo-note">GPS needs a secure (HTTPS) address — plain <code>http://192.168.1.7:3000</code> is blocked.
          Ask me to <b>enable HTTPS</b> or a tunnel and I'll give you a phone-ready link.</p>
        </div>
        <div className="geo-actions">
          <button className="btn live" onClick={() => engine.startLive()}>↻ Retry GPS</button>
          <button className="btn ghost" onClick={() => engine.startGhost()}>👻 Ghost Run instead</button>
          <button className="btn reset" onClick={() => engine.stop()}>Dismiss</button>
        </div>
      </div>
    </div>
  );
}
