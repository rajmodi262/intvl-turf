import { useEffect, useRef, useState } from 'react';
import * as h3 from 'h3-js';
import {
  GPSKalmanFilter,
  AntiCheatValidator,
  validateClosedLoop,
  calculateContestWinProbability,
} from '../services/spatialEngine.js';
import {
  CONFIG, FACTIONS, RIVALS, EMBERS, DEFAULT_CENTER,
  levelFromXp, xpForLevel, rankForLevel, MOCK_LEADERBOARD,
} from './config.js';
import { CITY_ROUTES, fetchStreetRoute } from './cityRoutes.js';

const now = () => Date.now();
const uid = () => Math.random().toString(36).slice(2, 9);
function hexArea(cell) {
  try { return h3.cellArea(cell, 'm2'); } catch { return 15000; }
}
function jitter(v, amt) { return v + (Math.random() - 0.5) * amt; }

/**
 * GameEngine — headless simulation core. Emits 'render', 'fx' and 'hud' events
 * so the map + particle layers can react at 60fps without churning React state.
 */
export class GameEngine {
  constructor() {
    this.world = new Map();          // cellId -> { faction, energy, claimedAt, fresh }
    this.trail = [];                 // [{lng,lat}] current run trajectory
    this.embers = [];                // power-up pickups on the map
    this.player = { lng: DEFAULT_CENTER.lng, lat: DEFAULT_CENTER.lat };
    this.center = { ...DEFAULT_CENTER };

    this.kalmanLat = new GPSKalmanFilter();
    this.kalmanLng = new GPSKalmanFilter();
    this.antiCheat = new AntiCheatValidator();

    this.listeners = { render: [], fx: [], hud: [] };
    this.versions = { world: 0, trail: 0, embers: 0, player: 0 };

    this.stats = {
      xp: 0, level: 1, rank: rankForLevel(1),
      hexes: 0, stolen: 0, areaM2: 0,
      combo: 0, comboExpires: 0, distance: 0,
      speed: 0, accuracy: null, mode: 'IDLE',
      loops: 0, buffs: [], warnings: 0, geoStatus: 'idle',
    };

    this.mode = 'IDLE';              // IDLE | LIVE | GHOST
    this._geoWatch = null;
    this._simTimer = null;
    this._aiTimer = null;
    this._decayTimer = null;
    this._emberTimer = null;
    this._simPath = null;
    this._simIdx = 0;
    this._routeReqId = 0;
    this._lastClaimCell = null;
    this._lastMoveTs = 0;
  }

  on(evt, cb) { this.listeners[evt].push(cb); return () => {
    this.listeners[evt] = this.listeners[evt].filter(f => f !== cb);
  }; }
  emit(evt, payload) { this.listeners[evt].forEach(f => f(payload)); }
  bumpRender(kind) { this.versions[kind]++; this.emit('render', { kind }); }
  pushHud() { this.emit('hud', this.snapshot()); }

  snapshot() {
    const s = this.stats;
    const nextXp = xpForLevel(s.level + 1);
    const curBase = xpForLevel(s.level);
    return {
      ...s,
      progress: Math.min(1, (s.xp - curBase) / Math.max(1, nextXp - curBase)),
      nextXp, curBase,
      comboActive: s.combo > 1 && now() < s.comboExpires,
      buffs: [...s.buffs],
      leaderboard: this.leaderboard(),
      factionTally: this.factionTally(),
    };
  }

  factionTally() {
    const t = { EMBER: 0, VOLT: 0, HEX: 0, ACID: 0 };
    for (const c of this.world.values()) t[c.faction] = (t[c.faction] || 0) + 1;
    return t;
  }

  leaderboard() {
    const mine = {
      name: 'YOU', faction: 'EMBER', you: true,
      km2: +(this.stats.areaM2 / 1e6).toFixed(2),
      hexes: this.stats.hexes,
    };
    return [...MOCK_LEADERBOARD, mine]
      .sort((a, b) => b.km2 - a.km2)
      .slice(0, 8);
  }

  // ---------- World seeding ----------
  seedWorld(center = this.center) {
    this.world.clear();
    RIVALS.forEach((rv, i) => {
      const ang = (i / RIVALS.length) * Math.PI * 2;
      const oLat = center.lat + Math.cos(ang) * 0.006;
      const oLng = center.lng + Math.sin(ang) * 0.008;
      const seed = h3.latLngToCell(oLat, oLng, CONFIG.H3_RES);
      // organic blob: two overlapping disks
      const cells = new Set([
        ...h3.gridDisk(seed, 3),
        ...h3.gridDisk(h3.latLngToCell(oLat + 0.0015, oLng + 0.0015, CONFIG.H3_RES), 2),
      ]);
      [...cells].forEach(cell => {
        if (Math.random() < 0.82) {
          this.world.set(cell, {
            faction: rv.id, energy: 55 + Math.random() * 45,
            claimedAt: now() - Math.random() * 6e5, fresh: 0,
          });
        }
      });
    });
    this.bumpRender('world');
  }

  getWorldGeoJSON() {
    const features = [];
    for (const [cell, d] of this.world.entries()) {
      let boundary;
      try {
        boundary = h3.cellToBoundary(cell).map(([la, ln]) => [ln, la]);
        boundary.push(boundary[0]);
      } catch { continue; }
      const f = FACTIONS[d.faction];
      const isFresh = d.fresh && now() - d.fresh < 900;
      features.push({
        type: 'Feature', id: cell,
        properties: {
          faction: d.faction,
          color: isFresh ? f.hot : f.color,
          energy: d.energy,
          height: 30 + (d.energy / 100) * CONFIG.HEX_MAX_HEIGHT,
          mine: d.faction === 'EMBER' ? 1 : 0,
        },
        geometry: { type: 'Polygon', coordinates: [boundary] },
      });
    }
    return { type: 'FeatureCollection', features };
  }
  getTrailGeoJSON() {
    return {
      type: 'FeatureCollection',
      features: this.trail.length > 1 ? [{
        type: 'Feature', properties: {},
        geometry: { type: 'LineString', coordinates: this.trail.map(p => [p.lng, p.lat]) },
      }] : [],
    };
  }
  getEmbersGeoJSON() {
    return {
      type: 'FeatureCollection',
      features: this.embers.map(e => ({
        type: 'Feature', id: e.id,
        properties: { type: e.type, icon: EMBERS[e.type].icon, color: EMBERS[e.type].color },
        geometry: { type: 'Point', coordinates: [e.lng, e.lat] },
      })),
    };
  }
  getPlayerGeoJSON() {
    return {
      type: 'FeatureCollection',
      features: [{
        type: 'Feature', properties: {},
        geometry: { type: 'Point', coordinates: [this.player.lng, this.player.lat] },
      }],
    };
  }

  // ---------- Core claim logic ----------
  hasBuff(id) { return this.stats.buffs.some(b => b.id === id && now() < b.expires); }
  addXp(amount) {
    const mult = this.hasBuff('SURGE') ? 2 : 1;
    const combo = Math.max(1, this.stats.combo);
    this.stats.xp += Math.round(amount * mult * (1 + (combo - 1) * 0.25));
    const newLevel = levelFromXp(this.stats.xp);
    if (newLevel > this.stats.level) {
      this.stats.level = newLevel;
      this.stats.rank = rankForLevel(newLevel);
      this.emit('fx', { type: 'levelup', level: newLevel, rank: this.stats.rank,
        lng: this.player.lng, lat: this.player.lat });
    }
  }

  bumpCombo() {
    const t = now();
    if (t < this.stats.comboExpires) {
      this.stats.combo = Math.min(CONFIG.COMBO_MAX, this.stats.combo + 1);
    } else {
      this.stats.combo = 1;
    }
    this.stats.comboExpires = t + CONFIG.COMBO_WINDOW_MS;
  }

  claimCell(cell, { burst = false } = {}) {
    const prev = this.world.get(cell);
    const wasEnemy = prev && prev.faction !== 'EMBER';
    if (prev && prev.faction === 'EMBER') {
      prev.energy = 100; prev.fresh = now();      // refresh / defend
    } else {
      this.world.set(cell, { faction: 'EMBER', energy: 100, claimedAt: now(), fresh: now() });
      this.stats.hexes++;
      this.stats.areaM2 += hexArea(cell);
      if (wasEnemy) {
        this.stats.stolen++;
        this.addXp(CONFIG.STEAL_XP);
      } else {
        this.addXp(CONFIG.CLAIM_XP);
      }
    }
    if (!burst) {
      this.bumpCombo();
      const [la, ln] = h3.cellToLatLng(cell);
      this.emit('fx', { type: wasEnemy ? 'steal' : 'claim', lng: ln, lat: la,
        combo: this.stats.combo });
    }
  }

  claimAt(lat, lng) {
    const cell = h3.latLngToCell(lat, lng, CONFIG.H3_RES);
    if (!cell) return;
    if (cell !== this._lastClaimCell) {
      this.claimCell(cell);
      this._lastClaimCell = cell;
      if (this.hasBuff('BLAST')) {
        h3.gridDisk(cell, 1).forEach(c => c !== cell && this.claimCell(c, { burst: true }));
      }
      this.bumpRender('world');
    }
    this.checkEmberPickup(lat, lng);
    this.pushHud();
  }

  // ---------- Movement plumbing ----------
  moveTo(lat, lng, { speed = 0, accuracy = null, record = true, smooth = true } = {}) {
    // Kalman smoothing is for noisy real GPS; clean sim data is used raw.
    const fLat = smooth ? this.kalmanLat.filter(lat) : lat;
    const fLng = smooth ? this.kalmanLng.filter(lng) : lng;
    const last = this.trail[this.trail.length - 1];
    if (last) {
      const dx = (fLng - last.lng) * 111320 * Math.cos(fLat * Math.PI / 180);
      const dy = (fLat - last.lat) * 110540;
      this.stats.distance += Math.sqrt(dx * dx + dy * dy);
    }
    this.player = { lat: fLat, lng: fLng };
    this.stats.speed = speed;
    this.stats.accuracy = accuracy;
    if (record) this.trail.push({ lat: fLat, lng: fLng });
    this.bumpRender('player');
    this.bumpRender('trail');
    this.claimAt(fLat, fLng);
    this.maybeCloseLoop();
  }

  maybeCloseLoop() {
    if (this.trail.length < 20) return;
    const res = validateClosedLoop(
      this.trail, CONFIG.LOOP_CLOSURE_MAX_DIST, CONFIG.MIN_TERRITORY_AREA);
    if (res.isClosed) {
      let cells = [];
      try {
        const latlng = res.polygon.geometry.coordinates[0].map(([ln, la]) => [la, ln]);
        cells = h3.polygonToCells(latlng, CONFIG.H3_RES);
      } catch { cells = []; }
      cells.forEach(c => this.claimCell(c, { burst: true }));
      this.stats.loops++;
      this.addXp(CONFIG.LOOP_BONUS_XP);
      this.emit('fx', { type: 'loop', area: res.area, cells: cells.length,
        lng: this.player.lng, lat: this.player.lat });
      this.trail = [{ ...this.player }];
      this.bumpRender('world');
      this.bumpRender('trail');
      this.pushHud();
    }
  }

  // ---------- Power-up embers ----------
  spawnEmber() {
    if (this.embers.length >= 5) return;
    const keys = Object.keys(EMBERS);
    const type = keys[Math.floor(Math.random() * keys.length)];
    this.embers.push({
      id: uid(), type,
      lat: jitter(this.center.lat, 0.012),
      lng: jitter(this.center.lng, 0.016),
    });
    this.bumpRender('embers');
  }
  checkEmberPickup(lat, lng) {
    const hit = this.embers.find(e => {
      const dx = (e.lng - lng) * 111320 * Math.cos(lat * Math.PI / 180);
      const dy = (e.lat - lat) * 110540;
      return Math.sqrt(dx * dx + dy * dy) < 40;
    });
    if (!hit) return;
    this.embers = this.embers.filter(e => e.id !== hit.id);
    const def = EMBERS[hit.type];
    if (hit.type === 'SURGE')  this.stats.buffs.push({ id: 'SURGE', expires: now() + 20000, ...def });
    if (hit.type === 'SHIELD') this.stats.buffs.push({ id: 'SHIELD', expires: now() + 30000, ...def });
    if (hit.type === 'BLAST')  this.stats.buffs.push({ id: 'BLAST', expires: now() + 8000, ...def });
    this.emit('fx', { type: 'ember', ember: hit.type, lng: hit.lng, lat: hit.lat });
    this.bumpRender('embers');
    this.pushHud();
  }

  // ---------- Rival AI + decay ----------
  aiTick() {
    RIVALS.forEach(rv => {
      const owned = [...this.world.entries()].filter(([, d]) => d.faction === rv.id);
      if (!owned.length) return;
      const [cell] = owned[Math.floor(Math.random() * owned.length)];
      const neigh = h3.gridDisk(cell, 1).filter(c => c !== cell);
      const target = neigh[Math.floor(Math.random() * neigh.length)];
      const cur = this.world.get(target);
      if (!cur) {                                   // grab neutral ground
        this.world.set(target, { faction: rv.id, energy: 60, claimedAt: now(), fresh: now() });
      } else if (cur.faction === 'EMBER' && !this.hasBuff('SHIELD')) {
        const p = calculateContestWinProbability({
          challengerPace: 5.5, incumbentPace: 5.0,
          territoryAgeDays: (now() - cur.claimedAt) / 8.64e7, defenseCount: 1,
        });
        if (Math.random() < p * 0.5) {              // occasional contested steal-back
          this.world.set(target, { faction: rv.id, energy: 55, claimedAt: now(), fresh: now() });
          this.stats.hexes = Math.max(0, this.stats.hexes - 1);
          this.stats.areaM2 = Math.max(0, this.stats.areaM2 - hexArea(target));
          this.emit('fx', { type: 'lost', lng: this.player.lng, lat: this.player.lat });
        }
      }
    });
    this.bumpRender('world');
    this.pushHud();
  }

  decayTick() {
    if (this.hasBuff('SHIELD')) return;
    let changed = false;
    for (const [cell, d] of this.world.entries()) {
      if (d.faction === 'EMBER') {
        d.energy -= CONFIG.DECAY_RATE;
        if (d.energy <= 0) {
          this.world.delete(cell);
          this.stats.hexes = Math.max(0, this.stats.hexes - 1);
          this.stats.areaM2 = Math.max(0, this.stats.areaM2 - hexArea(cell));
        }
        changed = true;
      }
    }
    // expire combo
    if (now() > this.stats.comboExpires) this.stats.combo = 0;
    this.stats.buffs = this.stats.buffs.filter(b => now() < b.expires);
    if (changed) this.bumpRender('world');
    this.pushHud();
  }

  startBackground() {
    if (this._aiTimer) return;
    this._aiTimer = setInterval(() => this.aiTick(), 2600);
    this._decayTimer = setInterval(() => this.decayTick(), CONFIG.DECAY_TICK_MS);
    this._emberTimer = setInterval(() => this.spawnEmber(), 5000);
    this.spawnEmber();
  }

  // ---------- Ghost-run (desk demo) ----------
  buildSimPath(center = this.center) {
    // Wide, smooth wander that paints many hexes (visual timelapse).
    // Step is large for coverage; the HUD shows a believable pace instead.
    const pts = [];
    let lat = center.lat, lng = center.lng, heading = Math.random() * Math.PI * 2;
    const step = 0.000045; // big stride → crosses new H3 cells quickly
    for (let i = 0; i < 1600; i++) {
      heading += (Math.random() - 0.5) * 0.42 + Math.sin(i / 55) * 0.05;
      lat += Math.cos(heading) * step;
      lng += Math.sin(heading) * step * 1.35;
      // weak spring keeps the run roughly on-screen (~450m roam radius)
      lat += (center.lat - lat) * 0.004;
      lng += (center.lng - lng) * 0.004;
      pts.push({ lat, lng });
    }
    return pts;
  }
  // Shared runner: steps an avatar along a prepared list of {lat,lng} points.
  _runPath(points, { loop = true } = {}) {
    clearInterval(this._simTimer);
    this._simPath = points;
    this._simIdx = 0;
    this.player = { ...points[0] };
    this._lastClaimCell = null;
    this.startBackground();
    this._simTimer = setInterval(() => {
      if (this._simIdx >= this._simPath.length) {
        if (loop) { this._simIdx = 0; } else { this.stop(); return; }
      }
      const p = this._simPath[this._simIdx++];
      // Show a believable running pace on the HUD, not the timelapse speed.
      const speed = 3.6 + Math.sin(this._simIdx / 12) * 0.9 + Math.random() * 0.6;
      this.moveTo(p.lat, p.lng, { speed, accuracy: 3 + Math.random() * 3, record: true, smooth: false });
    }, CONFIG.SIM_TICK_MS);
    this.pushHud();
  }

  startGhost() {
    this.stop();
    this.mode = 'GHOST'; this.stats.mode = 'GHOST';
    this.reset(false);
    this._runPath(this.buildSimPath(), { loop: true });
  }

  // ---------- Real city routes (street-snapped via OSRM) ----------
  async startCityRoute(city) {
    this.stop();
    this.mode = 'GHOST'; this.stats.mode = 'GHOST';
    this.center = { lat: city.lat, lng: city.lng, zoom: city.zoom || 15.4 };
    this.player = { lat: city.lat, lng: city.lng };
    this.reset(false);
    this.seedWorld(this.center);
    this.bumpRender('player');

    const def = CITY_ROUTES[city.id];
    const waypoints = def?.waypoints || [
      { lat: city.lat, lng: city.lng },
      { lat: city.lat + 0.004, lng: city.lng + 0.004 },
      { lat: city.lat + 0.004, lng: city.lng - 0.004 },
      { lat: city.lat, lng: city.lng },
    ];
    this.emit('fx', { type: 'routing', name: def?.name || city.name });

    const routeReqId = ++this._routeReqId;
    const { points, snapped, distanceM } = await fetchStreetRoute(waypoints);
    // ignore if another run started meanwhile
    if (this.mode !== 'GHOST' || this._routeReqId !== routeReqId) return;
    this.emit('fx', {
      type: 'routed', name: def?.name || city.name, snapped,
      distanceM: distanceM || 0,
    });
    this._runPath(points, { loop: true });
  }

  // ---------- Live GPS ----------
  startLive() {
    if (!('geolocation' in navigator)) {
      this.stats.geoStatus = 'unavailable';
      this.emit('fx', { type: 'geo', status: 'unavailable' });
      this.pushHud();
      return false;
    }
    this.stop();
    this.mode = 'LIVE'; this.stats.mode = 'LIVE';
    this.stats.geoStatus = 'locating';
    this.reset(false);
    this.startBackground();
    this.emit('fx', { type: 'geo', status: 'locating' });
    this._geoWatch = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, speed, accuracy } = pos.coords;
        const v = this.antiCheat.validatePoint(latitude, longitude, pos.timestamp);
        if (!v.valid) {
          this.stats.warnings++;
          this.emit('fx', { type: 'cheat', message: v.reason });
          this.pushHud();
          return;
        }
        if (this.trail.length === 0) {              // first fix: recenter world on YOU
          this.center = { lat: latitude, lng: longitude, zoom: 16.5 };
          this.seedWorld(this.center);
          this.stats.geoStatus = 'live';
          this.emit('fx', { type: 'geo', status: 'live', lat: latitude, lng: longitude, accuracy });
          this.emit('fx', { type: 'flyto', lat: latitude, lng: longitude, zoom: 16.5 });
        }
        this.moveTo(latitude, longitude, {
          speed: speed && speed > 0 ? speed : (v.speed || 0), accuracy, record: true,
        });
      },
      (err) => {
        // 1=denied, 2=position unavailable, 3=timeout
        const status = err.code === 1 ? 'denied' : err.code === 2 ? 'unavailable' : 'timeout';
        this.stats.geoStatus = status;
        this.emit('fx', { type: 'geo', status, message: err.message });
        this.pushHud();
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
    );
    this.pushHud();
    return true;
  }

  reset(reseed = true) {
    this.trail = [];
    this.kalmanLat.reset(); this.kalmanLng.reset(); this.antiCheat.reset();
    this._lastClaimCell = null;
    this.stats = { ...this.stats,
      xp: this.stats.xp, // keep progression across runs within a session
      combo: 0, comboExpires: 0, speed: 0, distance: 0,
    };
    if (reseed) this.seedWorld();
    this.bumpRender('trail');
  }

  stop() {
    this.mode = 'IDLE'; this.stats.mode = 'IDLE';
    if (this.stats.geoStatus === 'locating' || this.stats.geoStatus === 'live') this.stats.geoStatus = 'idle';
    if (this._geoWatch != null) { navigator.geolocation.clearWatch(this._geoWatch); this._geoWatch = null; }
    clearInterval(this._simTimer); this._simTimer = null;
    clearInterval(this._aiTimer); this._aiTimer = null;
    clearInterval(this._decayTimer); this._decayTimer = null;
    clearInterval(this._emberTimer); this._emberTimer = null;
    this.pushHud();
  }
}

/** React hook: owns one engine instance + mirrors HUD snapshots into state. */
export function useGameEngine() {
  const engineRef = useRef(null);
  if (!engineRef.current) engineRef.current = new GameEngine();
  const [hud, setHud] = useState(() => engineRef.current.snapshot());

  useEffect(() => {
    const eng = engineRef.current;
    eng.seedWorld();
    const off = eng.on('hud', setHud);
    const hb = setInterval(() => eng.pushHud(), 500); // keep timers/combos fresh
    return () => { off(); clearInterval(hb); eng.stop(); };
  }, []);

  return { engine: engineRef.current, hud };
}
