import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const STATUS_COLOR = {
  Moving: '#2563eb',
  Stopped: '#059669',
  Delayed: '#dc2626',
};

function createVehicleMarkerIcon(status, isSelected) {
  const color = STATUS_COLOR[status] || '#2563eb';
  const ring = isSelected
    ? 'box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.28), 0 3px 8px rgba(15, 23, 42, 0.35); transform: scale(1.15);'
    : 'box-shadow: 0 2px 6px rgba(15, 23, 42, 0.35);';

  return L.divIcon({
    className: 'fleet-map-marker-wrapper',
    html: `<div style="
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: ${color};
      border: 2.5px solid #ffffff;
      ${ring}
    "></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    popupAnchor: [0, -10],
  });
}

export function TrackingMap({
  vehicles,
  selectedVehicleId,
  selectedHistory = [],
  onSelectVehicle,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const markersByIdRef = useRef(new Map());

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [22.5, 79.0],
      zoom: 5,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;

    group.clearLayers();
    markersByIdRef.current.clear();

    if (selectedHistory.length > 1) {
      const routeCoords = [...selectedHistory]
        .reverse()
        .map((pt) => [pt.latitude, pt.longitude]);
      L.polyline(routeCoords, {
        color: '#2563eb',
        weight: 3.5,
        opacity: 0.85,
      }).addTo(group);
    }

    vehicles.forEach((item) => {
      const isSelected = item.vehicle_id === selectedVehicleId;
      const position = [item.latitude, item.longitude];

      const marker = L.marker(position, {
        icon: createVehicleMarkerIcon(item.trackingStatus, isSelected),
      });

      const recordedLabel = item.recorded_at
        ? new Date(item.recorded_at).toLocaleString()
        : '—';

      marker.bindPopup(`
        <div class="map-popup-card">
          <div class="map-popup-title">${item.registrationNumber} · ${item.vehicleModel}</div>
          <div class="map-popup-row"><strong>Status:</strong> ${item.trackingStatus}</div>
          <div class="map-popup-row"><strong>Speed:</strong> ${item.speed !== null && item.speed !== undefined ? `${item.speed} km/h` : '—'}</div>
          <div class="map-popup-row"><strong>Coords:</strong> ${Number(item.latitude).toFixed(4)}, ${Number(item.longitude).toFixed(4)}</div>
          <div class="map-popup-row"><strong>Recorded:</strong> ${recordedLabel}</div>
        </div>
      `);

      marker.on('click', () => {
        onSelectVehicle(item.vehicle_id);
      });

      marker.addTo(group);
      markersByIdRef.current.set(item.vehicle_id, marker);
    });
  }, [vehicles, selectedVehicleId, selectedHistory, onSelectVehicle]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedVehicleId) return;

    const selected = vehicles.find((v) => v.vehicle_id === selectedVehicleId);
    const marker = markersByIdRef.current.get(selectedVehicleId);
    if (selected) {
      map.flyTo([selected.latitude, selected.longitude], 6, { duration: 0.6 });
    }
    if (marker) {
      marker.openPopup();
    }
  }, [selectedVehicleId, vehicles]);

  return (
    <div
      ref={containerRef}
      className="tracking-map-canvas"
      aria-label="Stored fleet tracking map"
    />
  );
}
