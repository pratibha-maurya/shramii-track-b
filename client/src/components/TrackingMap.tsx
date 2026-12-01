import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { memo, useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from 'react-leaflet';
import type { LatLng } from '../types';

export interface TrackingMapHandle {
  moveAgent: (position: LatLng) => void;
}

interface Props {
  pickup: LatLng;
  dropoff: LatLng;
  ref?: Ref<TrackingMapHandle>;
  onRender?: () => void; // only used by the render-count test
}

const agentIcon = L.divIcon({
  className: '',
  html: '<div style="width:18px;height:18px;border-radius:50%;background:#4f46e5;border:3px solid white;box-shadow:0 0 0 2px #4f46e5"></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

/**
 * Creates the agent marker once and moves it with setLatLng().
 * A new location never re-renders React components; Leaflet just moves one DOM element.
 */
function AgentMarker({ start, ref }: { start: LatLng; ref?: Ref<TrackingMapHandle> }) {
  const map = useMap();
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    const marker = L.marker([start.lat, start.lng], { icon: agentIcon, title: 'Delivery agent' }).addTo(map);
    markerRef.current = marker;
    return () => {
      marker.remove();
      markerRef.current = null;
    };
  }, [map, start.lat, start.lng]);

  useImperativeHandle(ref, () => ({
    moveAgent: ({ lat, lng }) => markerRef.current?.setLatLng([lat, lng]),
  }), []);

  return null;
}

function TrackingMapInner({ pickup, dropoff, ref, onRender }: Props) {
  onRender?.();
  return (
    <MapContainer
      bounds={L.latLngBounds([pickup.lat, pickup.lng], [dropoff.lat, dropoff.lng])}
      boundsOptions={{ padding: [40, 40] }}
      scrollWheelZoom={false}
      className="h-72 w-full rounded-lg sm:h-96">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <CircleMarker center={[pickup.lat, pickup.lng]} radius={7} pathOptions={{ color: '#0f766e' }}>
        <Tooltip>Pickup</Tooltip>
      </CircleMarker>
      <CircleMarker center={[dropoff.lat, dropoff.lng]} radius={7} pathOptions={{ color: '#dc2626' }}>
        <Tooltip>Drop-off</Tooltip>
      </CircleMarker>
      <AgentMarker start={pickup} ref={ref} />
    </MapContainer>
  );
}

/** memo: the parent re-renders (status text, progress) but the map itself does not. */
export const TrackingMap = memo(TrackingMapInner);
