import type { LatLng } from './types.js';

/** Straight-line distance in km between two points on Earth (haversine formula). */
export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371; // Earth's radius in km
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** We deliver only in and around Patna for now: addresses must be within this circle. */
export const SERVICE_AREA = { name: 'Patna', centre: { lat: 25.5941, lng: 85.1376 }, radiusKm: 20 } as const;
