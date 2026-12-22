import { useEffect, useRef, useState, useCallback } from 'react';
import * as maplibregl from 'maplibre-gl';
import { EMBERS, DEFAULT_CENTER } from '../game/config.js';

// Pre-configured global cities for instant Google Maps exploration
export const GOOGLE_MAP_CITIES = [
  { id: 'melbourne', name: 'Melbourne, CBD', flag: '🇦🇺', lat: -37.8136, lng: 144.9631, zoom: 15.2 },
  { id: 'tokyo', name: 'Tokyo, Shibuya', flag: '🇯🇵', lat: 35.6585, lng: 139.7016, zoom: 15.6 },
  { id: 'nyc', name: 'New York, Central Park', flag: '🇺🇸', lat: 40.7675, lng: -73.9745, zoom: 15.4 },
  { id: 'london', name: 'London, Hyde Park', flag: '🇬🇧', lat: 51.5065, lng: -0.1655, zoom: 15.2 },
  { id: 'sf', name: 'San Francisco, Embarcadero', flag: '🇺🇸', lat: 37.7955, lng: -122.3965, zoom: 15.5 },
  { id: 'mumbai', name: 'Mumbai, Marine Drive', flag: '🇮🇳', lat: 18.9325, lng: 72.8255, zoom: 15.6 },
];

export const GOOGLE_MAP_STYLES = [
  {
    id: 'google-streets',
    name: 'Google Maps',
    sub: 'Default Streets',
    icon: '🗺️',
    lyrs: 'm'
  },
  {
    id: 'google-satellite',
    name: 'Satellite',
    sub: 'Aerial Hybrid',
    icon: '🛰️',
    lyrs: 'y'
  },
  {
    id: 'google-terrain',
    name: 'Terrain',
    sub: 'Topography',
    icon: '⛰️',
    lyrs: 'p'
  },
  {
    id: 'google-dark',
    name: 'Night Mode',
    sub: 'Dark Navigation',
    icon: '🌙',
    isDark: true
  }
];

function getMapLibreStyleSpec(styleId) {
  if (styleId === 'google-dark') {
    return 'https://tiles.openfreemap.org/styles/dark';
  }

  const found = GOOGLE_MAP_STYLES.find(s => s.id === styleId) || GOOGLE_MAP_STYLES[0];
  const lyrs = found.lyrs || 'm';

  return {
    version: 8,
    glyphs: 'https://fonts.openmaptiles.org/{fontstack}/{range}.pbf',
    sources: {
      'google-basemap-source': {
        type: 'raster',
        tiles: [
          `https://mt0.google.com/vt/lyrs=${lyrs}&x={x}&y={y}&z={z}`,
          `https://mt1.google.com/vt/lyrs=${lyrs}&x={x}&y={y}&z={z}`,
          `https://mt2.google.com/vt/lyrs=${lyrs}&x={x}&y={y}&z={z}`,
          `https://mt3.google.com/vt/lyrs=${lyrs}&x={x}&y={y}&z={z}`,
        ],
        tileSize: 256,
        attribution: 'Map data © Google'
      }
    },
    layers: [
      {
        id: 'google-basemap-layer',
        type: 'raster',
        source: 'google-basemap-source',
        minzoom: 0,
        maxzoom: 22,
        paint: {
          'raster-opacity': 1.0,
          'raster-contrast': 0.05
        }
      }
    ]
  };
}

export default function MapView({ engine }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const emberMarkers = useRef(new Map());
  const playerMarker = useRef(null);
  const lastFollow = useRef(0);
  const readyRef = useRef(false);

  // Google Maps State
  const [currentStyle, setCurrentStyle] = useState('google-streets');
  const [showLayerMenu, setShowLayerMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [is3D, setIs3D] = useState(true);
  const [bearing, setBearing] = useState(-18);

  // Helper to re-add gamification layers on top of Google Maps
  const addGamificationLayers = useCallback((map) => {
    if (!map) return;

    // ---- SOURCES ----
    if (!map.getSource('world')) {
      map.addSource('world', { type: 'geojson', data: engine.getWorldGeoJSON() });
    }
    if (!map.getSource('trail')) {
      map.addSource('trail', { type: 'geojson', data: engine.getTrailGeoJSON() });
    }

    // ---- HEX FOOTPRINT GLOW (semi-transparent territory tint) ----
    if (!map.getLayer('hex-glow')) {
      map.addLayer({
        id: 'hex-glow',
        type: 'fill',
        source: 'world',
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': 0.35
        },
      });
    }

    // ---- 3D NEON HEX TOWERS (3D territory extrusions over Google streets) ----
    if (!map.getLayer('hex-3d')) {
      map.addLayer({
        id: 'hex-3d',
        type: 'fill-extrusion',
        source: 'world',
        paint: {
          'fill-extrusion-color': ['get', 'color'],
          'fill-extrusion-height': ['get', 'height'],
          'fill-extrusion-base': 0,
          'fill-extrusion-opacity': 0.85,
          'fill-extrusion-vertical-gradient': true,
        },
      });
    }

    // ---- GLOWING HEX EDGES ----
    if (!map.getLayer('hex-edge')) {
      map.addLayer({
        id: 'hex-edge',
        type: 'line',
        source: 'world',
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['case', ['==', ['get', 'mine'], 1], 2.8, 1.4],
          'line-blur': 1.5,
          'line-opacity': 0.95,
        },
      });
    }

    // ---- TRAIL: outer glow + hot core ----
    if (!map.getLayer('trail-glow')) {
      map.addLayer({
        id: 'trail-glow',
        type: 'line',
        source: 'trail',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ff5a1f', 'line-width': 12, 'line-blur': 8, 'line-opacity': 0.65 },
      });
    }

    if (!map.getLayer('trail-core')) {
      map.addLayer({
        id: 'trail-core',
        type: 'line',
        source: 'trail',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffe066', 'line-width': 4, 'line-blur': 0.5, 'line-opacity': 1.0 },
      });
    }
  }, [engine]);

  // Initialize Map with Google Maps
  useEffect(() => {
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: getMapLibreStyleSpec(currentStyle),
      center: [DEFAULT_CENTER.lng, DEFAULT_CENTER.lat],
      zoom: DEFAULT_CENTER.zoom,
      pitch: 55,
      bearing: -18,
      antialias: true,
      attributionControl: { compact: true },
    });
    mapRef.current = map;

    map.on('rotate', () => {
      setBearing(Math.round(map.getBearing()));
    });

    map.on('load', () => {
      addGamificationLayers(map);

      // ---- GOOGLE MAPS CLASSIC PULSING BLUE LOCATION DOT ----
      const el = document.createElement('div');
      el.className = 'google-player-dot';
      el.innerHTML = `
        <div class="google-heading-beam"></div>
        <div class="google-accuracy-circle"></div>
        <div class="google-blue-dot">
          <div class="google-white-ring"></div>
        </div>
      `;
      playerMarker.current = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([engine.player.lng, engine.player.lat]).addTo(map);

      readyRef.current = true;
      syncEmbers();
    });

    // Slow attract mode rotation while idle
    let raf;
    const spin = () => {
      if (mapRef.current && engine.mode === 'IDLE' && !mapRef.current.isMoving()) {
        mapRef.current.setBearing(mapRef.current.getBearing() + 0.02);
      }
      raf = requestAnimationFrame(spin);
    };
    raf = requestAnimationFrame(spin);

    return () => {
      cancelAnimationFrame(raf);
      map.remove();
      mapRef.current = null;
    };
  }, [engine, addGamificationLayers]);

  // Switch Google Maps Style
  const handleStyleChange = (styleId) => {
    setCurrentStyle(styleId);
    setShowLayerMenu(false);
    const map = mapRef.current;
    if (!map) return;

    readyRef.current = false;
    map.setStyle(getMapLibreStyleSpec(styleId));

    map.once('style.load', () => {
      addGamificationLayers(map);
      readyRef.current = true;
      syncEmbers();
    });
  };

  // Jump to specific City
  const handleFlyToCity = (city) => {
    setSearchQuery(city.name);
    setShowSearchResults(false);
    const map = mapRef.current;
    if (!map) return;

    map.flyTo({
      center: [city.lng, city.lat],
      zoom: city.zoom,
      pitch: is3D ? 55 : 0,
      duration: 1800,
      essential: true
    });
    playerMarker.current?.setLngLat([city.lng, city.lat]);

    // Run this city's REAL street-snapped running route (OSRM), claiming turf along it.
    engine.startCityRoute(city);
  };

  // Google Maps Navigation Controls
  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: [engine.player.lng, engine.player.lat],
      zoom: 16.2,
      duration: 1200,
      essential: true
    });
  };

  const handleResetNorth = () => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ bearing: 0, pitch: is3D ? 55 : 0, duration: 600 });
  };

  const handleToggle3D = () => {
    const map = mapRef.current;
    if (!map) return;
    const next3D = !is3D;
    setIs3D(next3D);
    map.easeTo({ pitch: next3D ? 55 : 0, duration: 800 });
  };

  const handleZoomIn = () => {
    mapRef.current?.zoomIn({ duration: 300 });
  };

  const handleZoomOut = () => {
    mapRef.current?.zoomOut({ duration: 300 });
  };

  function syncEmbers() {
    const map = mapRef.current;
    if (!map) return;
    const live = new Set(engine.embers.map(e => e.id));
    for (const [id, m] of emberMarkers.current) {
      if (!live.has(id)) { m.remove(); emberMarkers.current.delete(id); }
    }
    engine.embers.forEach(e => {
      if (emberMarkers.current.has(e.id)) return;
      const def = EMBERS[e.type];
      const el = document.createElement('div');
      el.className = 'ember-pickup';
      el.style.setProperty('--c', def.color);
      el.innerHTML = `<span class="ember-icon">${def.icon}</span>`;
      el.title = `${def.label} — ${def.desc}`;
      const m = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([e.lng, e.lat]).addTo(map);
      emberMarkers.current.set(e.id, m);
    });
  }

  // Subscribe to engine render events
  useEffect(() => {
    let pending = null;
    const apply = () => {
      pending = null;
      const map = mapRef.current;
      if (!map || !readyRef.current) return;
      map.getSource('world')?.setData(engine.getWorldGeoJSON());
      map.getSource('trail')?.setData(engine.getTrailGeoJSON());
      playerMarker.current?.setLngLat([engine.player.lng, engine.player.lat]);
      syncEmbers();

      // Camera follow while playing
      if (engine.mode !== 'IDLE' && Date.now() - lastFollow.current > 380) {
        lastFollow.current = Date.now();
        map.easeTo({
          center: [engine.player.lng, engine.player.lat],
          duration: 700,
          zoom: Math.max(map.getZoom(), 15.6)
        });
      }
    };
    const off = engine.on('render', () => { if (!pending) pending = requestAnimationFrame(apply); });
    return () => { off(); if (pending) cancelAnimationFrame(pending); };
  }, [engine]);

  // Fly the camera to the player's real GPS position on first fix
  useEffect(() => {
    const off = engine.on('fx', (e) => {
      if (e.type !== 'flyto') return;
      const map = mapRef.current;
      if (!map) return;
      map.flyTo({ center: [e.lng, e.lat], zoom: e.zoom || 16.5, pitch: is3D ? 55 : 0, duration: 2000, essential: true });
    });
    return off;
  }, [engine, is3D]);

  const activeStyleDef = GOOGLE_MAP_STYLES.find(s => s.id === currentStyle) || GOOGLE_MAP_STYLES[0];

  return (
    <div className="map-root">
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      {/* ========================================================= */}
      {/* 1. GOOGLE MAPS FLOATING SEARCH & LOCATION BAR (Top-Center) */}
      {/* ========================================================= */}
      <div className="google-search-wrapper">
        <div className="google-search-box">
          <div className="google-g-logo">
            <svg viewBox="0 0 24 24" width="18" height="18">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"/>
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.26v3.15C3.25 21.36 7.35 24 12 24z"/>
              <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.26C.46 8.16 0 9.94 0 12s.46 3.84 1.26 5.42l4.02-3.15z"/>
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.35 0 3.25 2.64 1.26 6.58l4.02 3.15c.95-2.83 3.6-4.98 6.72-4.98z"/>
            </svg>
          </div>
          <input
            type="text"
            className="google-search-input"
            placeholder="Search Google Maps or select city..."
            value={searchQuery}
            onFocus={() => setShowSearchResults(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowSearchResults(true);
            }}
          />
          <button 
            className="google-search-btn"
            title="Search"
            onClick={() => setShowSearchResults(!showSearchResults)}
          >
            🔍
          </button>
        </div>

        {/* Quick-Jump City Suggestions Dropdown */}
        {showSearchResults && (
          <div className="google-search-dropdown">
            <div className="google-dropdown-label">POPULAR TURF WAR ZONES</div>
            {GOOGLE_MAP_CITIES.map(city => (
              <div
                key={city.id}
                className="google-dropdown-item"
                onClick={() => handleFlyToCity(city)}
              >
                <span className="google-city-flag">{city.flag}</span>
                <span className="google-city-name">{city.name}</span>
                <span className="google-city-jump">Fly ➔</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* 2. GOOGLE MAPS BOTTOM-LEFT LAYER SWITCHER THUMBNAIL       */}
      {/* ========================================================= */}
      <div className="google-layer-card-wrapper">
        <button
          className="google-layer-card"
          onClick={() => setShowLayerMenu(!showLayerMenu)}
          title="Change Map Layer (Streets, Satellite, Terrain, Dark)"
        >
          <div className="google-layer-thumb">
            <span style={{ fontSize: 20 }}>{activeStyleDef.icon}</span>
          </div>
          <span className="google-layer-label">Layers</span>
        </button>

        {showLayerMenu && (
          <div className="google-layer-picker">
            <div className="google-picker-header">Map type</div>
            <div className="google-picker-grid">
              {GOOGLE_MAP_STYLES.map(style => (
                <div
                  key={style.id}
                  className={`google-picker-option ${currentStyle === style.id ? 'active' : ''}`}
                  onClick={() => handleStyleChange(style.id)}
                >
                  <div className="google-picker-icon-box">
                    <span style={{ fontSize: 22 }}>{style.icon}</span>
                  </div>
                  <div className="google-picker-name">{style.name}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* 3. GOOGLE MAPS BOTTOM-RIGHT NAVIGATION CONTROLS           */}
      {/* ========================================================= */}
      <div className="google-nav-controls">
        {/* Compass */}
        <button
          className="google-nav-btn google-compass-btn"
          onClick={handleResetNorth}
          title="Reset to North"
        >
          <div 
            className="google-compass-needle" 
            style={{ transform: `rotate(${-bearing}deg)` }}
          >
            <div className="needle-north" />
            <div className="needle-south" />
          </div>
        </button>

        {/* 3D / 2D Perspective Toggle */}
        <button
          className={`google-nav-btn ${is3D ? 'active-3d' : ''}`}
          onClick={handleToggle3D}
          title={is3D ? 'Switch to 2D flat map' : 'Switch to 3D tilted map'}
        >
          <span style={{ fontWeight: 800, fontSize: 11, fontFamily: 'sans-serif' }}>
            {is3D ? '3D' : '2D'}
          </span>
        </button>

        {/* Google Recenter Target Crosshair */}
        <button
          className="google-nav-btn google-recenter-btn"
          onClick={handleRecenter}
          title="Recenter on my location"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="#1a73e8">
            <path d="M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm8.94 3c-.46-4.17-3.77-7.48-7.94-7.94V1h-2v2.06C6.83 3.52 3.52 6.83 3.06 11H1v2h2.06c.46 4.17 3.77 7.48 7.94 7.94V23h2v-2.06c4.17-.46 7.48-3.77 7.94-7.94H23v-2h-2.06zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z"/>
          </svg>
        </button>

        {/* Zoom In & Out */}
        <div className="google-zoom-group">
          <button className="google-nav-btn google-zoom-btn" onClick={handleZoomIn} title="Zoom in">
            +
          </button>
          <div className="google-btn-divider" />
          <button className="google-nav-btn google-zoom-btn" onClick={handleZoomOut} title="Zoom out">
            −
          </button>
        </div>
      </div>
    </div>
  );
}
