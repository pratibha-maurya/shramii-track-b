import type { Bill } from '../types.js';

/** Delivery pricing rules, in paise and km. One place to change them. */
export const DELIVERY_RULES = {
  baseFee: 2000, // ₹20
  includedKm: 2, // the base fee covers the first 2 km
  perExtraKm: 500, // then ₹5 for each started km
  maxFee: 6000, // never more than ₹60
  freeAbove: 60000, // free delivery when the dishes cost ₹600 or more
  maxDistanceKm: 12, // restaurants deliver up to 12 km away
} as const;

export function deliveryFee(subtotal: number, distanceKm: number): number {
  if (subtotal >= DELIVERY_RULES.freeAbove) return 0;
  const extraKm = Math.max(0, Math.ceil(distanceKm - DELIVERY_RULES.includedKm));
  return Math.min(DELIVERY_RULES.baseFee + extraKm * DELIVERY_RULES.perExtraKm, DELIVERY_RULES.maxFee);
}

/** The bill for a cart delivered over `distanceKm`. */
export function priceOrder(subtotal: number, distanceKm: number): Bill {
  const fee = deliveryFee(subtotal, distanceKm);
  return {
    subtotal,
    deliveryFee: fee,
    total: subtotal + fee,
    distanceKm: Math.round(distanceKm * 10) / 10,
    deliverable: distanceKm <= DELIVERY_RULES.maxDistanceKm,
  };
}
