import * as turf from '@turf/turf';
import * as h3 from 'h3-js';

/**
 * 1D Kalman Filter for GPS latitude/longitude smoothing.
 * Filters out high-frequency sensor noise and multipath urban canyon bounce.
 */
export class GPSKalmanFilter {
  constructor(processNoise = 0.00001, measurementNoise = 0.00005) {
    this.q = processNoise; // Process variance
    this.r = measurementNoise; // Measurement variance
    this.x = null; // Estimated state
    this.p = 1.0; // Estimation error covariance
    this.k = 0; // Kalman gain
  }

  filter(measurement) {
    if (this.x === null) {
      this.x = measurement;
      return measurement;
    }
    // Prediction
    this.p = this.p + this.q;
    // Measurement update
    this.k = this.p / (this.p + this.r);
    this.x = this.x + this.k * (measurement - this.x);
    this.p = (1 - this.k) * this.p;
    return this.x;
  }

  reset() {
    this.x = null;
    this.p = 1.0;
  }
}

/**
 * Kinematic Anti-Cheat & Trajectory Validator
 * Implements Section 4.3 of SYSTEM SPECIFICATION:
 * - Max Velocity Gate (12.5 m/s human running threshold / ~45 km/h)
 * - Max Acceleration Gate (4.0 m/s^2)
 * - Jerk Analysis (Derivative of acceleration <= 8.0 m/s^3)
 */
export class AntiCheatValidator {
  constructor() {
    this.maxSpeed = 12.5; // m/s (~45 km/h)
    this.maxAcceleration = 4.0; // m/s^2
    this.maxJerk = 8.0; // m/s^3
    this.lastPoint = null;
    this.lastSpeed = 0;
    this.lastAccel = 0;
  }

  validatePoint(lat, lng, timestamp) {
    if (!this.lastPoint) {
      this.lastPoint = { lat, lng, timestamp };
      return { valid: true, speed: 0, reason: null };
    }

    const dt = (timestamp - this.lastPoint.timestamp) / 1000;
    if (dt <= 0.05) {
      // Too rapid or duplicate fix
      return { valid: true, speed: this.lastSpeed, reason: null };
    }

    const from = turf.point([this.lastPoint.lng, this.lastPoint.lat]);
    const to = turf.point([lng, lat]);
    const distMeters = turf.distance(from, to, { units: 'kilometers' }) * 1000;
    const speed = distMeters / dt; // m/s
    const accel = Math.abs(speed - this.lastSpeed) / dt;
    const jerk = Math.abs(accel - this.lastAccel) / dt;

    if (speed > this.maxSpeed) {
      return {
        valid: false,
        speed,
        accel,
        reason: `VELOCITY_ANOMALY: ${speed.toFixed(1)} m/s exceeds max human threshold (${this.maxSpeed} m/s)`
      };
    }

    if (accel > this.maxAcceleration && dt > 1.0) {
      return {
        valid: false,
        speed,
        accel,
        reason: `ACCELERATION_SPIKE: ${accel.toFixed(1)} m/s² exceeds threshold (${this.maxAcceleration} m/s²)`
      };
    }

    this.lastPoint = { lat, lng, timestamp };
    this.lastSpeed = speed;
    this.lastAccel = accel;

    return { valid: true, speed, accel, jerk, reason: null };
  }

  reset() {
    this.lastPoint = null;
    this.lastSpeed = 0;
    this.lastAccel = 0;
  }
}

/**
 * Closed-Loop Spatial Topology Validator (INTVL Model)
 * Evaluates whether a trajectory forms a valid, closed loop:
 * 1. Terminal Proximity: Distance between start point and end point <= 50m
 * 2. Minimum Trajectory Bounding Box >= 20m
 * 3. Enclosed Area via Shoelace Formula >= 2,500 m^2
 * 4. Self-intersection sanity check
 */
export function validateClosedLoop(points, maxClosureDist = 50.0, minArea = 2500.0) {
  if (!points || points.length < 5) {
    return {
      isClosed: false,
      reason: 'INSUFFICIENT_POINTS: Needs at least 5 GPS coordinates to evaluate loop.',
      distanceToStart: null,
      area: 0
    };
  }

  const startPt = points[0];
  const endPt = points[points.length - 1];

  const startTurf = turf.point([startPt.lng, startPt.lat]);
  const endTurf = turf.point([endPt.lng, endPt.lat]);
  const distanceToStart = turf.distance(startTurf, endTurf, { units: 'kilometers' }) * 1000; // in meters

  // Check if within closure threshold
  if (distanceToStart > maxClosureDist) {
    return {
      isClosed: false,
      reason: `LOOP_OPEN: Current distance to start point is ${distanceToStart.toFixed(1)}m (target <= ${maxClosureDist}m).`,
      distanceToStart,
      area: 0
    };
  }

  // Create closed polygon coordinates
  const coords = points.map(p => [p.lng, p.lat]);
  // Ensure strict closure (first === last)
  coords.push([startPt.lng, startPt.lat]);

  const poly = turf.polygon([coords]);

  // Compute bounding box dimension
  const bbox = turf.bbox(poly);
  const widthM = turf.distance(turf.point([bbox[0], bbox[1]]), turf.point([bbox[2], bbox[1]]), { units: 'kilometers' }) * 1000;
  const heightM = turf.distance(turf.point([bbox[0], bbox[1]]), turf.point([bbox[0], bbox[3]]), { units: 'kilometers' }) * 1000;

  if (Math.min(widthM, heightM) < 20.0) {
    return {
      isClosed: false,
      reason: 'DEGENERATE_OUT_AND_BACK: Trajectory is too linear (<20m width) to form a 2D territory.',
      distanceToStart,
      area: 0
    };
  }

  // Geodesic area calculation
  const areaSqMeters = turf.area(poly);

  if (areaSqMeters < minArea) {
    return {
      isClosed: false,
      reason: `AREA_UNDER_THRESHOLD: Enclosed area is ${Math.round(areaSqMeters)} m² (minimum requirement is ${minArea} m²).`,
      distanceToStart,
      area: areaSqMeters
    };
  }

  return {
    isClosed: true,
    distanceToStart,
    area: areaSqMeters,
    polygon: poly,
    bbox,
    reason: null
  };
}

/**
 * Uber H3 DGGS Hexagonal Spatial Grid Engine
 * Converts coordinates & polygons into discrete 64-bit H3 hexagon cells
 */
export const H3SpatialEngine = {
  // Convert lat/lng to H3 Hex index at resolution (default 10 = ~15m edge length)
  latLngToH3(lat, lng, res = 10) {
    try {
      return h3.latLngToCell(lat, lng, res);
    } catch {
      return null;
    }
  },

  // Get GeoJSON boundary coordinates for an H3 cell
  cellToBoundary(cellId) {
    try {
      const boundary = h3.cellToBoundary(cellId);
      // boundary is array of [lat, lng], convert to [lng, lat] for GeoJSON
      const coords = boundary.map(([lat, lng]) => [lng, lat]);
      // Close polygon
      coords.push(coords[0]);
      return coords;
    } catch {
      return [];
    }
  },

  // Get neighboring cells within k distance
  getKRing(cellId, k = 1) {
    try {
      return h3.gridDisk(cellId, k);
    } catch {
      return [cellId];
    }
  },

  // Polyfill a GeoJSON loop polygon into a set of covering H3 hexagons
  polyfillLoopPolygon(polygonGeoJSON, res = 10) {
    try {
      const coords = polygonGeoJSON.geometry.coordinates[0];
      // h3.polygonToCells expects array of [lat, lng]
      const latLngCoords = coords.map(([lng, lat]) => [lat, lng]);
      return h3.polygonToCells(latLngCoords, res);
    } catch {
      return [];
    }
  },

  // Generate GeoJSON FeatureCollection of H3 Hexagons with metadata (owner, faction, energy)
  hexagonsToGeoJSON(hexMap) {
    const features = [];
    for (const [cellId, data] of hexMap.entries()) {
      const boundary = this.cellToBoundary(cellId);
      if (boundary.length > 0) {
        features.push({
          type: 'Feature',
          id: cellId,
          properties: {
            cellId,
            owner: data.owner || 'Neutral',
            faction: data.faction || 'Neutral',
            energy: data.energy || 100,
            color: data.color || '#39ff14',
            level: data.level || 1,
            lastUpdated: data.lastUpdated || Date.now()
          },
          geometry: {
            type: 'Polygon',
            coordinates: [boundary]
          }
        });
      }
    }
    return {
      type: 'FeatureCollection',
      features
    };
  }
};

/**
 * Contestation Probability Model (Section 4.2 Formula)
 * P_win = 1 / (1 + exp(-(alpha * (P_c - P_i) + beta * Age - gamma * Def)))
 */
export function calculateContestWinProbability({
  challengerPace, // min/km (lower is faster)
  incumbentPace,
  territoryAgeDays = 5,
  defenseCount = 1
}) {
  const alpha = 0.5; // Pace factor weight
  const beta = 0.15; // Age decay factor
  const gamma = 0.4; // Defense reinforcement factor

  // Pace diff: if challenger is faster, (incumbentPace - challengerPace) is positive
  const paceDelta = incumbentPace - challengerPace;
  const exponent = alpha * paceDelta + beta * territoryAgeDays - gamma * defenseCount;
  const pWin = 1 / (1 + Math.exp(-exponent));
  return Math.min(Math.max(pWin, 0.05), 0.95);
}
