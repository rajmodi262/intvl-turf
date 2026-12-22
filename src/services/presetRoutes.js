/**
 * High-Precision Preset Running Loops & Pre-Populated Rival Territories
 * Allows instant testing of territory conquest anywhere in the world without having to step outside.
 */

export const PRESET_CITIES = {
  tokyo: {
    id: 'tokyo',
    name: 'Tokyo — Shibuya Neon Circuit',
    country: 'Japan',
    center: [139.7016, 35.6585],
    zoom: 15.2,
    pitch: 55,
    bearing: -20,
    distanceKm: 2.8,
    elevationGainM: 35,
    // Realistic closed loop through Shibuya, Miyashita Park, Meiji-dori & Dogenzaka
    loopPath: [
      { lng: 139.7016, lat: 35.6585 },
      { lng: 139.7022, lat: 35.6601 },
      { lng: 139.7031, lat: 35.6620 },
      { lng: 139.7042, lat: 35.6635 },
      { lng: 139.7025, lat: 35.6645 },
      { lng: 139.6995, lat: 35.6640 },
      { lng: 139.6975, lat: 35.6625 },
      { lng: 139.6965, lat: 35.6605 },
      { lng: 139.6970, lat: 35.6588 },
      { lng: 139.6990, lat: 35.6578 },
      { lng: 139.7012, lat: 35.6582 },
      { lng: 139.7016, lat: 35.6585 } // Closed
    ],
    rivals: [
      {
        id: 'rival-tokyo-1',
        name: 'Kuro_Shibuya',
        faction: 'Cyber Vipers',
        color: '#ff007f',
        currentCoord: [139.705, 35.661],
        targetArea: 'Harajuku Border'
      },
      {
        id: 'rival-tokyo-2',
        name: 'Neo_Runner_X',
        faction: 'Volt Raiders',
        color: '#ffb800',
        currentCoord: [139.695, 35.661],
        targetArea: 'Yoyogi Outskirts'
      }
    ],
    rivalTerritories: [
      {
        id: 'turf-tokyo-rival-1',
        name: 'Dogenzaka High Roller Sector',
        owner: 'Kuro_Shibuya',
        faction: 'Cyber Vipers',
        color: '#ff007f',
        areaSqM: 45200,
        energy: 85,
        polygon: [
          [139.6955, 35.6580],
          [139.6975, 35.6600],
          [139.6950, 35.6620],
          [139.6930, 35.6595],
          [139.6955, 35.6580]
        ]
      }
    ]
  },

  nyc: {
    id: 'nyc',
    name: 'New York — Central Park South Domain',
    country: 'USA',
    center: [-73.9745, 40.7675],
    zoom: 15.0,
    pitch: 58,
    bearing: 25,
    distanceKm: 3.4,
    elevationGainM: 28,
    // Closed loop around The Pond, Sheep Meadow & Heckscher Ballfields
    loopPath: [
      [-73.9745, 40.7675],
      [-73.9720, 40.7660],
      [-73.9735, 40.7695],
      [-73.9750, 40.7725],
      [-73.9780, 40.7715],
      [-73.9800, 40.7690],
      [-73.9785, 40.7670],
      [-73.9760, 40.7665],
      [-73.9745, 40.7675]
    ].map(([lng, lat]) => ({ lng, lat })),
    rivals: [
      {
        id: 'rival-nyc-1',
        name: 'Manhattan_Blitz',
        faction: 'Cyber Vipers',
        color: '#ff007f',
        currentCoord: [-73.976, 40.774],
        targetArea: 'Ramble Forest'
      }
    ],
    rivalTerritories: [
      {
        id: 'turf-nyc-rival-1',
        name: 'Columbus Circle Citadel',
        owner: 'Manhattan_Blitz',
        faction: 'Cyber Vipers',
        color: '#ff007f',
        areaSqM: 62400,
        energy: 70,
        polygon: [
          [-73.9825, 40.7680],
          [-73.9800, 40.7705],
          [-73.9830, 40.7725],
          [-73.9855, 40.7700],
          [-73.9825, 40.7680]
        ]
      }
    ]
  },

  london: {
    id: 'london',
    name: 'London — Hyde Park & Serpentine Circuit',
    country: 'UK',
    center: [-0.1655, 51.5065],
    zoom: 14.8,
    pitch: 52,
    bearing: 45,
    distanceKm: 3.9,
    elevationGainM: 18,
    loopPath: [
      [-0.1655, 51.5065],
      [-0.1610, 51.5045],
      [-0.1565, 51.5030],
      [-0.1550, 51.5075],
      [-0.1600, 51.5110],
      [-0.1670, 51.5120],
      [-0.1730, 51.5090],
      [-0.1710, 51.5055],
      [-0.1655, 51.5065]
    ].map(([lng, lat]) => ({ lng, lat })),
    rivals: [
      {
        id: 'rival-ldn-1',
        name: 'Thames_Stryker',
        faction: 'Volt Raiders',
        color: '#ffb800',
        currentCoord: [-0.152, 51.504],
        targetArea: 'Buckingham Verge'
      }
    ],
    rivalTerritories: [
      {
        id: 'turf-ldn-rival-1',
        name: 'Kensington Palace Bastion',
        owner: 'Thames_Stryker',
        faction: 'Volt Raiders',
        color: '#ffb800',
        areaSqM: 78000,
        energy: 90,
        polygon: [
          [-0.1820, 51.5040],
          [-0.1750, 51.5050],
          [-0.1760, 51.5090],
          [-0.1830, 51.5080],
          [-0.1820, 51.5040]
        ]
      }
    ]
  },

  san_francisco: {
    id: 'san_francisco',
    name: 'San Francisco — Embarcadero Waterfront',
    country: 'USA',
    center: [-122.3965, 37.7955],
    zoom: 15.2,
    pitch: 60,
    bearing: -35,
    distanceKm: 3.1,
    elevationGainM: 42,
    loopPath: [
      [-122.3965, 37.7955],
      [-122.3930, 37.7940],
      [-122.3900, 37.7980],
      [-122.3940, 37.8020],
      [-122.3995, 37.8010],
      [-122.4020, 37.7975],
      [-122.3965, 37.7955]
    ].map(([lng, lat]) => ({ lng, lat })),
    rivals: [
      {
        id: 'rival-sf-1',
        name: 'Silicon_Phantom',
        faction: 'Cyber Vipers',
        color: '#ff007f',
        currentCoord: [-122.405, 37.793],
        targetArea: 'Financial High-Rise'
      }
    ],
    rivalTerritories: [
      {
        id: 'turf-sf-rival-1',
        name: 'Transamerica Spire Grid',
        owner: 'Silicon_Phantom',
        faction: 'Cyber Vipers',
        color: '#ff007f',
        areaSqM: 51200,
        energy: 65,
        polygon: [
          [-122.4040, 37.7940],
          [-122.4000, 37.7950],
          [-122.4015, 37.7985],
          [-122.4055, 37.7970],
          [-122.4040, 37.7940]
        ]
      }
    ]
  },

  mumbai: {
    id: 'mumbai',
    name: 'Mumbai — Marine Drive & Oval Maidan',
    country: 'India',
    center: [72.8255, 18.9325],
    zoom: 15.4,
    pitch: 55,
    bearing: 15,
    distanceKm: 3.6,
    elevationGainM: 10,
    loopPath: [
      [72.8255, 18.9325],
      [72.8230, 18.9355],
      [72.8210, 18.9395],
      [72.8250, 18.9410],
      [72.8290, 18.9380],
      [72.8305, 18.9335],
      [72.8275, 18.9315],
      [72.8255, 18.9325]
    ].map(([lng, lat]) => ({ lng, lat })),
    rivals: [
      {
        id: 'rival-mum-1',
        name: 'Arabian_Sea_Falcon',
        faction: 'Volt Raiders',
        color: '#ffb800',
        currentCoord: [72.821, 18.943],
        targetArea: 'Nariman Point Bastion'
      }
    ],
    rivalTerritories: [
      {
        id: 'turf-mum-rival-1',
        name: 'Colaba Heritage Fort',
        owner: 'Arabian_Sea_Falcon',
        faction: 'Volt Raiders',
        color: '#ffb800',
        areaSqM: 58900,
        energy: 95,
        polygon: [
          [72.8290, 18.9320],
          [72.8330, 18.9330],
          [72.8340, 18.9280],
          [72.8295, 18.9275],
          [72.8290, 18.9320]
        ]
      }
    ]
  }
};
