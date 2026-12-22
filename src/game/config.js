/**
 * INTVL TURF: NEON REIGN — Game Configuration
 * Central balance sheet: factions, spatial resolution, level curve,
 * scoring, decay, and mock world seed data.
 */

// ---- Spatial / engine constants (mirrors PLAN.pdf §7.1 Production Config) ----
export const CONFIG = {
  H3_RES: 10,                 // ~15m edge — INTVL/KYRO macro territory zone
  GPS_MAX_SPEED: 12.5,        // m/s human running gate (anti-cheat)
  LOOP_CLOSURE_MAX_DIST: 50,  // m
  MIN_TERRITORY_AREA: 2500,   // m^2
  CLAIM_XP: 12,               // base XP per hex captured
  STEAL_XP: 30,               // bonus XP for overrunning an enemy hex
  LOOP_BONUS_XP: 250,         // closing a valid loop
  COMBO_WINDOW_MS: 4500,      // keep the combo alive if you claim within this window
  COMBO_MAX: 8,               // max heat multiplier
  DECAY_TICK_MS: 6000,        // how often held cells lose energy
  DECAY_RATE: 0.6,            // energy lost per decay tick (of 100)
  SIM_TICK_MS: 90,            // ghost-run step interval
  HEX_MAX_HEIGHT: 300,        // metres of 3D extrusion at full energy — dramatic neon towers
};

// ---- The player + rival AI factions ----
export const FACTIONS = {
  EMBER: {
    id: 'EMBER',
    name: 'Ember Vanguard',
    tag: 'YOU',
    color: '#ff5a1f',
    hot: '#ffe066',        // white-hot core for fresh claims
    glow: '#ff8a3d',
    blurb: 'You. Spread like wildfire and torch the grid.',
  },
  VOLT: {
    id: 'VOLT',
    name: 'Volt Syndicate',
    tag: 'AI',
    color: '#00e5ff',
    hot: '#a6fbff',
    glow: '#22d3ee',
    blurb: 'Cold, calculating cyan. Holds the downtown core.',
  },
  HEX: {
    id: 'HEX',
    name: 'Hex Coven',
    tag: 'AI',
    color: '#c026ff',
    hot: '#f0abfc',
    glow: '#d946ef',
    blurb: 'Violet swarm. Claims in tight defensive clusters.',
  },
  ACID: {
    id: 'ACID',
    name: 'Acid Bloom',
    tag: 'AI',
    color: '#39ff14',
    hot: '#c6ff9e',
    glow: '#84ff5a',
    blurb: 'Toxic green sprawl on the outskirts.',
  },
};

export const RIVALS = [FACTIONS.VOLT, FACTIONS.HEX, FACTIONS.ACID];

// ---- Level curve: XP required to REACH level n (index = level-1) ----
export function xpForLevel(level) {
  // gentle exponential
  return Math.round(140 * Math.pow(level, 1.55));
}
export function levelFromXp(xp) {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  return level;
}

export const RANKS = [
  'Spark', 'Kindling', 'Blaze', 'Firestarter', 'Inferno',
  'Wildfire', 'Pyroclast', 'Sunforged', 'Solar Reign', 'Supernova',
];
export function rankForLevel(level) {
  return RANKS[Math.min(level - 1, RANKS.length - 1)];
}

// ---- Power-up ember types dropped on the map ----
export const EMBERS = {
  SURGE:   { id: 'SURGE',   label: 'Surge',   icon: '⚡', color: '#ffe066', desc: '2× XP for 20s' },
  BLAST:   { id: 'BLAST',   label: 'Blast',   icon: '💥', color: '#ff5a1f', desc: 'Claim a 7-hex radar burst' },
  SHIELD:  { id: 'SHIELD',  label: 'Bulwark', icon: '🛡️', color: '#22d3ee', desc: 'Freeze decay for 30s' },
};

// ---- Default spawn (Melbourne CBD — INTVL is an Aussie app) ----
export const DEFAULT_CENTER = { lat: -37.8136, lng: 144.9631, zoom: 15.2 };

// ---- Mock live leaderboard (blended with the player's real score at runtime) ----
export const MOCK_LEADERBOARD = [
  { name: 'ZERO_COOL',    faction: 'VOLT', km2: 4.82, hexes: 214 },
  { name: 'ashfall',      faction: 'HEX',  km2: 3.91, hexes: 173 },
  { name: 'Nyx.exe',      faction: 'ACID', km2: 3.44, hexes: 152 },
  { name: 'PACEMAKER',    faction: 'VOLT', km2: 2.98, hexes: 131 },
  { name: 'lil_glitch',   faction: 'HEX',  km2: 2.10, hexes: 92 },
  { name: 'Wraith_07',    faction: 'ACID', km2: 1.66, hexes: 73 },
  { name: 'kudzu',        faction: 'VOLT', km2: 1.12, hexes: 49 },
];
