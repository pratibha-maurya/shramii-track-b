export const ROLES = ['ADMIN', 'AGENT', 'CUSTOMER'] as const;
export type Role = (typeof ROLES)[number];

export const ORDER_STATUSES = ['CREATED', 'PAID', 'ASSIGNED', 'DELIVERED'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: string;
}

/** What we send to the browser: never the password hash. */
export type PublicUser = Omit<User, 'passwordHash' | 'createdAt'>;

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Order {
  id: string;
  customerId: string;
  agentId: string | null;
  item: string;
  address: string;
  /** Amount in the smallest currency unit (paise), so we never do float maths on money. */
  amount: number;
  status: OrderStatus;
  pickup: LatLng;
  dropoff: LatLng;
  createdAt: string;
  updatedAt: string;
}

export type PaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED';

export interface Payment {
  id: string;
  orderId: string;
  provider: 'mock' | 'stripe';
  /** Checkout session id from the provider (or our mock session id). */
  sessionId: string;
  amount: number;
  status: PaymentStatus;
  createdAt: string;
}

export interface LocationPing extends LatLng {
  orderId: string;
  /** 0..1 along the route, handy for showing progress. */
  progress: number;
  timestamp: string;
}
