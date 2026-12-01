import { distanceKm } from '../geo.js';
import type { LatLng, LocationPing, Order, OrderStatus } from '../types.js';

const STEPS = 40; // one leg in 40 ticks (about 2 minutes at 3 s per tick)
/** If the agent's phone stops sending GPS for this long, the simulation takes over again. */
export const GPS_TIMEOUT_MS = 15_000;
/** GPS pings that moved less than this are not re-broadcast (saves the customer's data and battery). */
export const MIN_MOVE_METRES = 10;
/** Pings from the same order closer together than this are dropped (protects the server from floods). */
export const MIN_GPS_INTERVAL_MS = 1_000;

/** ASSIGNED: the agent is riding to the restaurant. PICKED_UP: from the restaurant to the customer. */
export type Leg = 'to_restaurant' | 'to_customer';

export function legFor(status: OrderStatus): Leg | null {
  if (status === 'ASSIGNED') return 'to_restaurant';
  if (status === 'PICKED_UP') return 'to_customer';
  return null;
}

/** Where the simulated agent is when an order is assigned: about 1.5 km from the restaurant. */
export function agentStartNear(pickup: LatLng): LatLng {
  return { lat: pickup.lat + 0.009, lng: pickup.lng - 0.01 };
}

/** Point at `progress` (0..1) on the straight line from a to b, with a little jitter so it looks real. */
export function pointAlong(a: LatLng, b: LatLng, progress: number): LatLng {
  const jitter = progress > 0 && progress < 1 ? (Math.random() - 0.5) * 0.0004 : 0;
  return {
    lat: a.lat + (b.lat - a.lat) * progress + jitter,
    lng: a.lng + (b.lng - a.lng) * progress + jitter,
  };
}

/** Share of the leg done, from how far the agent still is from the leg's end (works for real GPS too). */
function progressToward(from: LatLng, to: LatLng, here: LatLng): number {
  const total = distanceKm(from, to);
  if (total === 0) return 1;
  return Math.min(1, Math.max(0, 1 - distanceKm(here, to) / total));
}

interface Track {
  orderId: string;
  leg: Leg;
  /** Where this leg began (for the progress %). */
  legStart: LatLng;
  /** Where the simulation draws its line from: the leg start, or the last real GPS spot after GPS stopped. */
  from: LatLng;
  to: LatLng;
  step: number;
  timer: NodeJS.Timeout;
  lastGpsAt: number; // 0 = never
}

/**
 * Live location of every order that is out for delivery.
 * - The simulation sends a position every tick (the Track B "server pushes every 3 s" rule).
 * - When the agent's phone shares real GPS, those positions are sent instead and the simulation
 *   pauses; if GPS goes quiet for GPS_TIMEOUT_MS, the simulation continues from the last real spot.
 */
export class RouteSimulator {
  private readonly tracks = new Map<string, Track>();
  private readonly lastPing = new Map<string, LocationPing>();

  constructor(
    private readonly intervalMs: number,
    private readonly onPing: (ping: LocationPing) => void,
    private readonly now: () => number = Date.now,
  ) {}

  /** Starts (or switches to) the leg that matches the order's status. Does nothing for other statuses. */
  start(order: Order): void {
    const leg = legFor(order.status);
    if (!leg) return;
    if (this.tracks.get(order.id)?.leg === leg) return; // already running this leg
    this.stop(order.id);

    const last = this.lastPing.get(order.id);
    const from = leg === 'to_restaurant' ? (last ? { lat: last.lat, lng: last.lng } : agentStartNear(order.pickup)) : order.pickup;
    const to = leg === 'to_restaurant' ? order.pickup : order.dropoff;
    const track: Track = { orderId: order.id, leg, legStart: from, from, to, step: 0, lastGpsAt: 0, timer: setInterval(() => this.tick(track), this.intervalMs) };
    this.tracks.set(order.id, track);
    this.tick(track); // first position right away
  }

  /**
   * A real GPS position from the agent's phone. Returns false when it was ignored
   * (no active leg, too soon after the previous one).
   */
  reportGps(orderId: string, here: LatLng): boolean {
    const track = this.tracks.get(orderId);
    if (!track) return false;
    const now = this.now();
    if (now - track.lastGpsAt < MIN_GPS_INTERVAL_MS) return false;
    track.lastGpsAt = now;

    const previous = this.lastPing.get(orderId);
    const moved = previous ? distanceKm(previous, here) * 1000 : Infinity;
    if (previous?.source === 'gps' && moved < MIN_MOVE_METRES) return true; // still fresh, nothing new to show
    this.emit(track, here, 'gps');
    return true;
  }

  stop(orderId: string): void {
    clearInterval(this.tracks.get(orderId)?.timer);
    this.tracks.delete(orderId);
  }

  stopAll(): void {
    for (const id of this.tracks.keys()) this.stop(id);
  }

  latest(orderId: string): LocationPing | undefined {
    return this.lastPing.get(orderId);
  }

  private tick(track: Track): void {
    const gpsIsLive = track.lastGpsAt > 0 && this.now() - track.lastGpsAt < GPS_TIMEOUT_MS;
    if (gpsIsLive) return; // real GPS is being sent; the simulation waits
    if (track.lastGpsAt > 0) {
      // GPS went quiet: carry on simulating from where the agent really was.
      const last = this.lastPing.get(track.orderId);
      if (last) track.from = { lat: last.lat, lng: last.lng };
      track.lastGpsAt = 0;
      track.step = 0;
    }
    this.emit(track, pointAlong(track.from, track.to, Math.min(track.step / STEPS, 1)), 'simulated');
    if (track.step < STEPS) track.step += 1;
  }

  private emit(track: Track, here: LatLng, source: LocationPing['source']): void {
    const ping: LocationPing = {
      orderId: track.orderId,
      lat: here.lat,
      lng: here.lng,
      leg: track.leg,
      source,
      progress: progressToward(track.legStart, track.to, here),
      timestamp: new Date(this.now()).toISOString(),
    };
    this.lastPing.set(track.orderId, ping);
    this.onPing(ping);
  }
}
