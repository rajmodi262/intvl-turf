<h1 align="center">INTVL TURF: Neon Reign</h1>
<p align="center"><b>Run through your city and claim it, one hexagon at a time.</b></p>
<p align="center">
<img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black">
<img alt="MapLibre" src="https://img.shields.io/badge/MapLibre-3D%20map-396CB2">
<img alt="H3" src="https://img.shields.io/badge/Uber-H3%20hexagons-000000">
<img alt="Vite" src="https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white">
</p>

![Territory on the map](docs/images/03-territory.jpg)

Your GPS position paints H3 hexagons on a real map. Three AI factions claim ground too, held cells lose energy over time, and closing a loop captures everything inside it.

No phone or run needed: press **Ghost Run** and a simulated runner plays the game for you.

| Choose your start | A ghost run in progress |
|---|---|
| ![Start screen](docs/images/01.jpg) | ![Ghost run](docs/images/02-ghost-run.jpg) |

## Rules of the game

| Rule | Value |
|---|---|
| Claim a free hexagon | 12 XP |
| Steal one from a rival | 30 XP |
| Close a loop | 250 XP bonus, and every hexagon whose middle is inside becomes yours |
| Loop is valid when | the ends are within 50 m and the area is at least 2,500 m² |
| Heat | levels 1 to 8 if you keep claiming within 4.5 seconds. Level 8 gives 2.75× XP |
| Decay | held cells lose 0.6 energy (of 100) every 6 seconds |
| Power-ups | **Surge** 2× XP for 20 s, **Blast** claims 7 cells at a time for 8 s, **Bulwark** stops decay for 30 s |

**Factions:** Ember Vanguard (you), Volt Syndicate, Hex Coven and Acid Bloom.

## How it works

```mermaid
flowchart LR
  A["GPS or Ghost Run"] --> B["Kalman filter<br/>smooths the position"]
  B --> C{"Anti-cheat<br/>under 12.5 m/s?"}
  C -- no --> X["Ignored"]
  C -- yes --> D["H3 cell, resolution 10"]
  D --> E["Game engine<br/>claim, steal, decay, loops"]
  F["Rival AI factions"] --> E
  E --> G["MapLibre 3D hexagons"]
  E --> H["Score, leaderboard, sound"]
```

## Game state

```mermaid
erDiagram
  FACTION ||--o{ HEX_CELL : owns
  PLAYER }o--|| FACTION : "plays for"
  PLAYER ||--o{ GPS_POINT : leaves
  HEX_CELL { string h3_index PK
    string faction FK
    float energy "0 to 100" }
  PLAYER { int xp
    int level
    int combo "1 to 8" }
  GPS_POINT { float lat
    float lng
    int time }
```

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
```

## Where things are

| Path | Purpose |
|---|---|
| `src/game/config.js` | Every rule and number of the game |
| `src/game/useGameEngine.js` | Game loop: claims, rivals, decay, levels |
| `src/services/spatialEngine.js` | Kalman filter, anti-cheat, loop checks |
| `src/components/MapView.jsx` | The 3D map |

## Known limits

- **The coloured hexagons are not drawn in this version**, because the map library cannot find its worker file. Fix, below the imports of `src/components/MapView.jsx`:

  ```js
  import mapWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
  maplibregl.setWorkerUrl(mapWorker);
  ```

  To keep them after a change of map type, call `map.setStyle(spec, { diff: false })`. The pictures above were made with the first fix.
- Hexagons (H3 size 10) have sides of about 76 m. At running speed one takes about 38 seconds, so heat builds up only in Ghost Run, and a small loop wins the bonus but no hexagon.
- **Reset map** clears the towers but keeps your hexagon and area numbers.
- City routes come from the public OSRM server, which returns car routes.
- Map pictures are for the demo only. A real product needs a licensed map.

This is a browser prototype. The leaderboard names and rival players are made up, there is no server or login, and progress is lost on refresh.
