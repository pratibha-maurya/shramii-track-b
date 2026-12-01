import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useState } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { secondaryButtonClass } from './FormField';
import type { LatLng } from '../types';

/** Where a new pin starts: the middle of Patna, where we deliver. */
export const PATNA_CENTRE: LatLng = { lat: 25.6093, lng: 85.1376 };

const pinIcon = L.divIcon({
  className: '',
  html: '<div style="width:22px;height:22px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#ea580c;border:3px solid white;box-shadow:0 3px 8px rgba(0,0,0,.35)"></div>',
  iconSize: [22, 22],
  iconAnchor: [11, 22],
});

/** Clicking anywhere on the map moves the pin there. */
function ClickToMove({ onChange }: { onChange: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onChange({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

/** "Use my current location": asks the browser for GPS, then moves the pin and the map there. */
function LocateButton({ onChange }: { onChange: (p: LatLng) => void }) {
  const map = useMap();
  const [status, setStatus] = useState<'idle' | 'locating' | 'denied'>('idle');

  const locate = () => {
    if (!('geolocation' in navigator)) return setStatus('denied');
    setStatus('locating');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const here = { lat: coords.latitude, lng: coords.longitude };
        onChange(here);
        map.setView([here.lat, here.lng], 17);
        setStatus('idle');
      },
      () => setStatus('denied'),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  return (
    <div className="leaflet-bottom leaflet-left">
      <div className="leaflet-control flex flex-col items-start gap-1">
        <button type="button" className={`${secondaryButtonClass} shadow`} onClick={locate} disabled={status === 'locating'}>
          {status === 'locating' ? 'Finding you…' : 'Use my current location'}
        </button>
        {status === 'denied' && (
          <span role="alert" className="rounded bg-white px-2 py-1 text-xs text-red-700 shadow">
            Location not available. Move the pin by hand.
          </span>
        )}
      </div>
    </div>
  );
}

/** Map for choosing an exact point (a delivery address, a restaurant). Click, drag the pin, or use GPS. */
export function LocationPicker({ label, value, onChange }: { label: string; value: LatLng; onChange: (p: LatLng) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-ink">{label}</span>
      <MapContainer center={[value.lat, value.lng]} zoom={14} scrollWheelZoom={false} className="isolate h-64 w-full rounded-xl">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker
          position={[value.lat, value.lng]}
          icon={pinIcon}
          draggable
          title={label}
          eventHandlers={{
            dragend: (e) => {
              const p = (e.target as L.Marker).getLatLng();
              onChange({ lat: p.lat, lng: p.lng });
            },
          }}
        />
        <ClickToMove onChange={onChange} />
        <LocateButton onChange={onChange} />
      </MapContainer>
      <span className="text-xs text-stone-500">Tap the map or drag the orange pin to the exact spot.</span>
    </div>
  );
}
