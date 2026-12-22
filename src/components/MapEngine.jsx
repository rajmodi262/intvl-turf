import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { PRESET_CITIES } from '../services/presetRoutes';
import { soundEngine } from '../services/audioEngine';

// Ultra-sleek dark cyberpunk style
const MAP_STYLE = {
  version: 8,
  name: 'CyberpunkDark',
  sources: {
    'carto-dark': {
      type: 'raster',
      tiles: [
        'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://c.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png'
      ],
      tileSize: 256,
      attribution: '&copy; CartoDB &copy; OpenStreetMap contributors'
    }
  },
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: {
        'background-color': '#05070c'
      }
    },
    {
      id: 'carto-dark-layer',
      type: 'raster',
      source: 'carto-dark',
      minzoom: 0,
      maxzoom: 20,
      paint: {
        'raster-opacity': 0.88,
        'raster-contrast': 0.15,
        'raster-saturation': -0.2
      }
    }
  ]
};

export default function MapEngine({
  currentCoord,
  heading,
  trailPoints,
  claimedTerritories,
  h3HexFeatureCollection,
  loopValidation,
  selectedCity,
  cameraMode, // 'follow' | 'tactical'
  activeRivals
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const userMarkerRef = useRef(null);
  const rivalMarkersRef = useRef({});

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const cityConfig = PRESET_CITIES[selectedCity] || PRESET_CITIES.tokyo;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: MAP_STYLE,
      center: cityConfig.center,
      zoom: cityConfig.zoom,
      pitch: cityConfig.pitch,
      bearing: cityConfig.bearing,
      antialias: true
    });

    mapRef.current = map;

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');

    map.on('load', () => {
      // 1. H3 Hex Grid Layer Source
      map.addSource('h3-hex-source', {
        type: 'geojson',
        data: h3HexFeatureCollection || { type: 'FeatureCollection', features: [] }
      });

      map.addLayer({
        id: 'h3-hex-fill',
        type: 'fill',
        source: 'h3-hex-source',
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': 0.28
        }
      });

      map.addLayer({
        id: 'h3-hex-line',
        type: 'line',
        source: 'h3-hex-source',
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 1.6,
          'line-opacity': 0.8
        }
      });

      // 2. Claimed Closed-Loop Territories Source (INTVL Model)
      map.addSource('territories-source', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: claimedTerritories.map(t => ({
            type: 'Feature',
            id: t.id,
            properties: {
              name: t.name,
              color: t.color || '#00f0ff',
              owner: t.owner,
              area: t.areaSqM
            },
            geometry: {
              type: 'Polygon',
              coordinates: [t.polygon]
            }
          }))
        }
      });

      // Territory Ambient Fill
      map.addLayer({
        id: 'territory-fill',
        type: 'fill',
        source: 'territories-source',
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': 0.35
        }
      });

      // Territory Neon Outline
      map.addLayer({
        id: 'territory-outline',
        type: 'line',
        source: 'territories-source',
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 3.5,
          'line-blur': 1.0,
          'line-opacity': 0.95
        }
      });

      // 3. Live Active Runner Trail Source
      map.addSource('runner-trail-source', {
        type: 'geojson',
        data: {
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: trailPoints.map(p => [p.lng, p.lat])
          }
        }
      });

      map.addLayer({
        id: 'runner-trail-line',
        type: 'line',
        source: 'runner-trail-source',
        paint: {
          'line-color': '#00f0ff',
          'line-width': 4.5,
          'line-blur': 1.5,
          'line-opacity': 0.9
        }
      });

      // 4. Closed-Loop Closure Preview Connector
      map.addSource('loop-closure-source', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: []
        }
      });

      map.addLayer({
        id: 'loop-closure-line',
        type: 'line',
        source: 'loop-closure-source',
        paint: {
          'line-color': '#39ff14',
          'line-width': 3.5,
          'line-dasharray': [2, 2],
          'line-opacity': 0.95
        }
      });

      // Setup User Avatar Marker
      const el = document.createElement('div');
      el.className = 'user-cyber-avatar';
      el.innerHTML = `
        <div style="
          width: 32px; 
          height: 32px; 
          border-radius: 50%; 
          background: radial-gradient(circle, #00f0ff 20%, #0088ff 70%); 
          box-shadow: 0 0 18px #00f0ff, 0 0 35px #00f0ff; 
          border: 2px solid #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
        ">
          <div id="heading-arrow" style="
            width: 0; 
            height: 0; 
            border-left: 5px solid transparent;
            border-right: 5px solid transparent;
            border-bottom: 8px solid #ffffff;
            position: absolute;
            top: -6px;
            transform-origin: center 22px;
          "></div>
          <span style="font-size: 13px;">⚡</span>
        </div>
      `;
      userMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat(currentCoord)
        .addTo(map);
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [selectedCity]);

  // Update User Marker position & Camera follow
  useEffect(() => {
    if (!mapRef.current || !currentCoord) return;

    if (userMarkerRef.current) {
      userMarkerRef.current.setLngLat(currentCoord);
      const arrowEl = document.getElementById('heading-arrow');
      if (arrowEl && heading !== undefined) {
        arrowEl.style.transform = `rotate(${heading}deg)`;
      }
    }

    if (cameraMode === 'follow') {
      mapRef.current.easeTo({
        center: currentCoord,
        bearing: heading || 0,
        pitch: 55,
        duration: 400
      });
    }
  }, [currentCoord, heading, cameraMode]);

  // Update Live Trail
  useEffect(() => {
    if (!mapRef.current) return;
    const source = mapRef.current.getSource('runner-trail-source');
    if (source) {
      source.setData({
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: trailPoints.map(p => [p.lng, p.lat])
        }
      });
    }
  }, [trailPoints]);

  // Update Loop Closure Guide Line
  useEffect(() => {
    if (!mapRef.current) return;
    const source = mapRef.current.getSource('loop-closure-source');
    if (!source) return;

    if (trailPoints.length >= 4 && loopValidation && loopValidation.distanceToStart <= 150) {
      const startPt = trailPoints[0];
      const endPt = trailPoints[trailPoints.length - 1];
      source.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: [
                [endPt.lng, endPt.lat],
                [startPt.lng, startPt.lat]
              ]
            }
          }
        ]
      });
    } else {
      source.setData({ type: 'FeatureCollection', features: [] });
    }
  }, [trailPoints, loopValidation]);

  // Update Claimed Territories
  useEffect(() => {
    if (!mapRef.current) return;
    const source = mapRef.current.getSource('territories-source');
    if (source) {
      source.setData({
        type: 'FeatureCollection',
        features: claimedTerritories.map(t => ({
          type: 'Feature',
          id: t.id,
          properties: {
            name: t.name,
            color: t.color || '#00f0ff',
            owner: t.owner,
            area: t.areaSqM
          },
          geometry: {
            type: 'Polygon',
            coordinates: [t.polygon]
          }
        }))
      });
    }
  }, [claimedTerritories]);

  // Update H3 Hexagonal Grid
  useEffect(() => {
    if (!mapRef.current) return;
    const source = mapRef.current.getSource('h3-hex-source');
    if (source && h3HexFeatureCollection) {
      source.setData(h3HexFeatureCollection);
    }
  }, [h3HexFeatureCollection]);

  // Update Rival Markers
  useEffect(() => {
    if (!mapRef.current || !activeRivals) return;

    activeRivals.forEach(rival => {
      if (!rivalMarkersRef.current[rival.id]) {
        const el = document.createElement('div');
        el.innerHTML = `
          <div style="
            width: 26px; 
            height: 26px; 
            border-radius: 50%; 
            background: ${rival.color}; 
            box-shadow: 0 0 15px ${rival.color}; 
            border: 2px solid #ffffff;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 11px;
            font-weight: bold;
          ">
            👾
          </div>
        `;
        const marker = new maplibregl.Marker({ element: el })
          .setLngLat(rival.currentCoord)
          .addTo(mapRef.current);
        rivalMarkersRef.current[rival.id] = marker;
      } else {
        rivalMarkersRef.current[rival.id].setLngLat(rival.currentCoord);
      }
    });
  }, [activeRivals]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />
      {/* Visual cyber scanlines overlay */}
      <div className="cyber-scanlines" />
    </div>
  );
}
