/**
 * Real city running routes.
 * Iconic loop waypoints per city are snapped to ACTUAL streets at runtime via the
 * free OSRM foot-routing service, then densified for smooth hex claiming.
 * Keys match GOOGLE_MAP_CITIES ids in components/MapView.jsx.
 */

// Hand-picked iconic loops (waypoints only — OSRM fills in the real street geometry).
export const CITY_ROUTES = {
  melbourne: {
    name: 'Melbourne — CBD Hoddle Grid',
    waypoints: [
      { lat: -37.8183, lng: 144.9671 }, // Flinders St Station
      { lat: -37.8136, lng: 144.9631 }, // Swanston / Collins
      { lat: -37.8102, lng: 144.9628 }, // State Library
      { lat: -37.8098, lng: 144.9560 }, // Queen Victoria Market edge
      { lat: -37.8150, lng: 144.9560 }, // Spencer / Bourke
      { lat: -37.8183, lng: 144.9631 }, // Flinders / Elizabeth
      { lat: -37.8183, lng: 144.9671 }, // close loop
    ],
  },
  tokyo: {
    name: 'Tokyo — Shibuya Neon Circuit',
    waypoints: [
      { lat: 35.6585, lng: 139.7016 },
      { lat: 35.6620, lng: 139.7031 },
      { lat: 35.6635, lng: 139.7042 },
      { lat: 35.6640, lng: 139.6995 },
      { lat: 35.6605, lng: 139.6965 },
      { lat: 35.6582, lng: 139.7012 },
      { lat: 35.6585, lng: 139.7016 },
    ],
  },
  nyc: {
    name: 'New York — Central Park South',
    waypoints: [
      { lat: 40.7675, lng: -73.9745 },
      { lat: 40.7695, lng: -73.9735 },
      { lat: 40.7725, lng: -73.9750 },
      { lat: 40.7715, lng: -73.9780 },
      { lat: 40.7690, lng: -73.9800 },
      { lat: 40.7665, lng: -73.9760 },
      { lat: 40.7675, lng: -73.9745 },
    ],
  },
  london: {
    name: 'London — Hyde Park & Serpentine',
    waypoints: [
      { lat: 51.5065, lng: -0.1655 },
      { lat: 51.5030, lng: -0.1565 },
      { lat: 51.5075, lng: -0.1550 },
      { lat: 51.5110, lng: -0.1600 },
      { lat: 51.5120, lng: -0.1670 },
      { lat: 51.5090, lng: -0.1730 },
      { lat: 51.5065, lng: -0.1655 },
    ],
  },
  sf: {
    name: 'San Francisco — Embarcadero Waterfront',
    waypoints: [
      { lat: 37.7955, lng: -122.3965 },
      { lat: 37.7980, lng: -122.3900 },
      { lat: 37.8020, lng: -122.3940 },
      { lat: 37.8010, lng: -122.3995 },
      { lat: 37.7975, lng: -122.4020 },
      { lat: 37.7955, lng: -122.3965 },
    ],
  },
  mumbai: {
    name: 'Mumbai — Marine Drive & Oval Maidan',
    waypoints: [
      { lat: 18.9325, lng: 72.8255 },
      { lat: 18.9395, lng: 72.8210 },
      { lat: 18.9410, lng: 72.8250 },
      { lat: 18.9380, lng: 72.8290 },
      { lat: 18.9335, lng: 72.8305 },
      { lat: 18.9325, lng: 72.8255 },
    ],
  },
};

// Insert intermediate points every ~spacing metres for smooth motion + steady claims.
export function densify(pts, spacing = 10) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = (b.lng - a.lng) * 111320 * Math.cos(a.lat * Math.PI / 180);
    const dy = (b.lat - a.lat) * 110540;
    const dist = Math.hypot(dx, dy);
    const n = Math.max(1, Math.round(dist / spacing));
    for (let j = 0; j < n; j++) {
      out.push({ lat: a.lat + (b.lat - a.lat) * (j / n), lng: a.lng + (b.lng - a.lng) * (j / n) });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/**
 * Snap loop waypoints to real streets using OSRM. Falls back to straight-line
 * interpolation if the routing service is unreachable.
 */
export async function fetchStreetRoute(waypoints) {
  const coordStr = waypoints.map(w => `${w.lng},${w.lat}`).join(';');
  const url = `https://router.project-osrm.org/route/v1/foot/${coordStr}` +
    `?overview=full&geometries=geojson&continue_straight=false`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('route http ' + res.status);
    const data = await res.json();
    if (data.code !== 'Ok' || !data.routes?.length) throw new Error('no route');
    const coords = data.routes[0].geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
    return { points: densify(coords, 10), snapped: true, distanceM: data.routes[0].distance };
  } catch (err) {
    return { points: densify(waypoints, 10), snapped: false, error: err.message };
  }
}
