export const ROLES = ['ADMIN', 'AGENT', 'CUSTOMER', 'VENDOR'] as const;
export type Role = (typeof ROLES)[number];

/**
 * Every order moves along this line, one step at a time (see NEXT_STATUS in orderService.ts).
 * The Track B core flow CREATED → PAID → ASSIGNED → DELIVERED is still there, in the same order;
 * the restaurant's steps sit between PAID and ASSIGNED, and the agent collects the food (PICKED_UP) before delivering. A restaurant can reject a PAID order (→ CANCELLED).
 */
export const ORDER_STATUSES = ['CREATED', 'PAID', 'ACCEPTED', 'PREPARING', 'READY', 'ASSIGNED', 'PICKED_UP', 'DELIVERED', 'CANCELLED'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** ACTIVE: can use the app. PENDING: restaurant owner waiting for admin approval. REJECTED: not approved. BLOCKED: locked out. */
export const USER_STATUSES = ['ACTIVE', 'PENDING', 'REJECTED', 'BLOCKED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  status: UserStatus;
  createdAt: string;
}

/** What we send to the browser: never the password hash. */
export type PublicUser = Omit<User, 'passwordHash' | 'createdAt' | 'status'>;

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
  /** Food orders: the restaurant and the bill. Null on the old free-text orders. */
  restaurantId: string | null;
  restaurantName: string | null;
  subtotal: number | null;
  deliveryFee: number | null;
  /** Why the restaurant rejected the order (CANCELLED only). */
  cancelReason: string | null;
}

/** A dish line on an order, copied from the menu at checkout. */
export interface OrderItem {
  menuItemId: string | null;
  name: string;
  price: number;
  quantity: number;
  isVeg: boolean;
}

/** Order page: the order plus what was in it. */
export interface OrderDetail extends Order {
  items: OrderItem[];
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
  /** to_restaurant (ASSIGNED) or to_customer (PICKED_UP). */
  leg: 'to_restaurant' | 'to_customer';
  /** 'gps' = the agent's phone, 'simulated' = the server's fallback route. */
  source: 'gps' | 'simulated';
  /** 0..1 along the current leg. */
  progress: number;
  timestamp: string;
}

// ---- Catalogue (restaurants and menus) ---------------------------------

/** A restaurant as shown in lists and cards. */
export interface RestaurantSummary {
  id: string;
  slug: string;
  name: string;
  cuisines: string[];
  image: string;
  area: string;
  city: string;
  rating: number;
  ratingCount: number;
  /** Paise, like every other amount. */
  costForTwo: number;
  deliveryMinutes: number;
  pureVeg: boolean;
  /** 'HH:MM' in the restaurant's local time. */
  opensAt: string;
  closesAt: string;
  /** Accepting orders and inside its opening hours right now. */
  isOpen: boolean;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  name: string;
  description: string;
  /** Food category slug, e.g. "biryani". */
  category: string;
  /** Heading on the restaurant's own menu, e.g. "Starters". */
  section: string;
  price: number;
  isVeg: boolean;
  image: string | null;
  isAvailable: boolean;
  isBestseller: boolean;
}

/** Full restaurant page: summary + details + menu. */
export interface RestaurantDetail extends RestaurantSummary {
  description: string;
  /** false = hidden from the site by an admin. */
  listed: boolean;
  address: string;
  location: LatLng;
  acceptingOrders: boolean;
  menu: MenuItem[];
}

export interface FoodCategory {
  slug: string;
  name: string;
  image: string;
}

// ---- Cart and addresses -------------------------------------------------

export interface Address {
  id: string;
  label: string;
  line1: string;
  landmark: string | null;
  city: string;
  location: LatLng;
}

export interface CartLine {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  isVeg: boolean;
  image: string | null;
  isAvailable: boolean;
}

/** Money for one checkout, always worked out on the server. */
export interface Bill {
  subtotal: number;
  deliveryFee: number;
  total: number;
  distanceKm: number;
  /** False when the address is too far from the restaurant. */
  deliverable: boolean;
}

export interface Cart {
  restaurant: Pick<RestaurantDetail, 'id' | 'slug' | 'name' | 'image' | 'area' | 'isOpen' | 'location'> | null;
  items: CartLine[];
  subtotal: number;
  /** Present when an addressId was given and the cart is not empty. */
  bill: Bill | null;
}
