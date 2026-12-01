import type { LatLng, LocationPing, Order } from '../types.js';

const STEPS = 40; // pickup -> dropoff in 40 ticks (about 2 minutes at 3 s per tick)

/** Point at `progress` (0..1) on the straight line from a to b, with a little jitter so it looks real. */
export function pointAlong(a: LatLng, b: LatLng, progress: number): LatLng {
  const jitter = progress > 0 && progress < 1 ? (Math.random() - 0.5) * 0.0004 : 0;
  return {
    lat: a.lat + (b.lat - a.lat) * progress + jitter,
    lng: a.lng + (b.lng - a.lng) * progress + jitter,
  };
}

/**
 * Pretends to be the agent's phone: every tick it produces the next position
 * of an assigned order. One timer per order; timers are cleared on stop.
 */
export class RouteSimulator {
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private readonly lastPing = new Map<string, LocationPing>();

  constructor(
    private readonly intervalMs: number,
    private readonly onPing: (ping: LocationPing) => void,
  ) {}

  start(order: Order): void {
    if (this.timers.has(order.id)) return;
    let step = 0;
    const tick = () => {
      const progress = Math.min(step / STEPS, 1);
      const ping: LocationPing = {
        orderId: order.id,
        ...pointAlong(order.pickup, order.dropoff, progress),
        progress,
        timestamp: new Date().toISOString(),
      };
      this.lastPing.set(order.id, ping);
      this.onPing(ping);
      if (step < STEPS) step += 1;
    };
    tick();
    this.timers.set(order.id, setInterval(tick, this.intervalMs));
  }

  stop(orderId: string): void {
    clearInterval(this.timers.get(orderId));
    this.timers.delete(orderId);
  }

  stopAll(): void {
    for (const id of this.timers.keys()) this.stop(id);
  }

  latest(orderId: string): LocationPing | undefined {
    return this.lastPing.get(orderId);
  }
}
