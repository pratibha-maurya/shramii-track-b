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
