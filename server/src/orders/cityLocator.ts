import type { LatLng } from '../types.js';

/**
 * A small offline list of city centres. The mock server has no geocoding service
 * (that would need internet and would send customer addresses to a third party),
 * so we only work out the city from the address and simulate the route inside it.
 */
const CITIES: { names: string[]; centre: LatLng }[] = [
  { names: ['mumbai', 'bombay'], centre: { lat: 19.076, lng: 72.8777 } },
  { names: ['delhi', 'new delhi'], centre: { lat: 28.6139, lng: 77.209 } },
  { names: ['bengaluru', 'bangalore'], centre: { lat: 12.9716, lng: 77.5946 } },
  { names: ['kolkata', 'calcutta'], centre: { lat: 22.5726, lng: 88.3639 } },
  { names: ['chennai', 'madras'], centre: { lat: 13.0827, lng: 80.2707 } },
  { names: ['hyderabad'], centre: { lat: 17.385, lng: 78.4867 } },
  { names: ['pune'], centre: { lat: 18.5204, lng: 73.8567 } },
  { names: ['ahmedabad'], centre: { lat: 23.0225, lng: 72.5714 } },
  { names: ['jaipur'], centre: { lat: 26.9124, lng: 75.7873 } },
  { names: ['lucknow'], centre: { lat: 26.8467, lng: 80.9462 } },
  { names: ['kanpur'], centre: { lat: 26.4499, lng: 80.3319 } },
  { names: ['varanasi', 'banaras'], centre: { lat: 25.3176, lng: 82.9739 } },
  { names: ['patna'], centre: { lat: 25.5941, lng: 85.1376 } },
  { names: ['gaya'], centre: { lat: 24.7914, lng: 85.0002 } },
  { names: ['muzaffarpur'], centre: { lat: 26.1209, lng: 85.3647 } },
  { names: ['bhagalpur'], centre: { lat: 25.2425, lng: 86.9842 } },
  { names: ['ranchi'], centre: { lat: 23.3441, lng: 85.3096 } },
  { names: ['bhopal'], centre: { lat: 23.2599, lng: 77.4126 } },
  { names: ['indore'], centre: { lat: 22.7196, lng: 75.8577 } },
  { names: ['chandigarh'], centre: { lat: 30.7333, lng: 76.7794 } },
  { names: ['noida'], centre: { lat: 28.5355, lng: 77.391 } },
  { names: ['gurugram', 'gurgaon'], centre: { lat: 28.4595, lng: 77.0266 } },
];

/** Used when no known city is found in the address. */
export const DEFAULT_CITY_CENTRE: LatLng = CITIES[0].centre;

const containsWord = (text: string, word: string) => new RegExp(`\\b${word}\\b`).test(text);

/** Centre of the first known city named in the address, or the default hub. */
export function cityCentreFor(address: string): LatLng {
  const text = address.toLowerCase();
  const city = CITIES.find((c) => c.names.some((name) => containsWord(text, name)));
  return city?.centre ?? DEFAULT_CITY_CENTRE;
}
