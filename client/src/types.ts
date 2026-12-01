export type Role = 'ADMIN' | 'AGENT' | 'CUSTOMER' | 'VENDOR';
/** In order of the flow; a restaurant can reject a PAID order (→ CANCELLED). Mirrors server/src/types.ts. */
export const ORDER_STATUSES = ['CREATED', 'PAID', 'ACCEPTED', 'PREPARING', 'READY', 'ASSIGNED', 'PICKED_UP', 'DELIVERED', 'CANCELLED'] as const;

/** Out for delivery: the agent is riding to the restaurant (ASSIGNED) or to the customer (PICKED_UP). */
export const isOutForDelivery = (status: OrderStatus) => status === 'ASSIGNED' || status === 'PICKED_UP';
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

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
  /** In paise. */
  amount: number;
  status: OrderStatus;
  pickup: LatLng;
  dropoff: LatLng;
  createdAt: string;
  updatedAt: string;
  /** Food orders: restaurant and bill (null on old free-text orders). */
  restaurantId: string | null;
  restaurantName: string | null;
  subtotal: number | null;
  deliveryFee: number | null;
  /** Why the restaurant rejected it (CANCELLED only). */
  cancelReason: string | null;
}

export interface OrderItem {
  menuItemId: string | null;
  name: string;
  price: number;
  quantity: number;
  isVeg: boolean;
}

export interface OrderDetail extends Order {
  items: OrderItem[];
}

export interface OrderPage {
  items: Order[];
  page: number;
  limit: number;
  total: number;
}

export interface Agent {
  id: string;
  name: string;
  email: string;
}

export interface LocationPing extends LatLng {
  orderId: string;
  leg: 'to_restaurant' | 'to_customer';
  /** 'gps' = the agent's phone, 'simulated' = the server's fallback route. */
  source: 'gps' | 'simulated';
  /** 0..1 along the current leg. */
  progress: number;
  timestamp: string;
}

// ---- Catalogue (mirrors server/src/types.ts) ----------------------------

export interface FoodCategory {
  slug: string;
  name: string;
  image: string;
}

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
  /** In paise. */
  costForTwo: number;
  deliveryMinutes: number;
  pureVeg: boolean;
  opensAt: string;
  closesAt: string;
  isOpen: boolean;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  name: string;
  description: string;
  category: string;
  section: string;
  /** In paise. */
  price: number;
  isVeg: boolean;
  image: string | null;
  isAvailable: boolean;
  isBestseller: boolean;
}

export interface RestaurantDetail extends RestaurantSummary {
  description: string;
  /** false = hidden from the site by an admin. */
  listed: boolean;
  address: string;
  location: LatLng;
  acceptingOrders: boolean;
  menu: MenuItem[];
}

export interface DishResult extends MenuItem {
  restaurantSlug: string;
  restaurantName: string;
}

export interface RestaurantPage {
  items: RestaurantSummary[];
  page: number;
  limit: number;
  total: number;
}

// ---- Cart and addresses (mirrors server/src/types.ts) ---------------------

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

export interface Bill {
  subtotal: number;
  deliveryFee: number;
  total: number;
  distanceKm: number;
  deliverable: boolean;
}

export interface Cart {
  restaurant: Pick<RestaurantDetail, 'id' | 'slug' | 'name' | 'image' | 'area' | 'isOpen' | 'location'> | null;
  items: CartLine[];
  subtotal: number;
  bill: Bill | null;
}

// ---- Restaurant owner -------------------------------------------------------

export type UserStatus = 'ACTIVE' | 'PENDING' | 'REJECTED' | 'BLOCKED';

export interface VendorProfile {
  status: UserStatus;
  restaurant: RestaurantDetail | null;
}

export interface Photo {
  path: string;
  label: string;
}

// ---- Admin (mirrors server/src/admin/adminService.ts) --------------------------

export interface AdminStats {
  ordersLast24h: number;
  revenueLast24h: number;
  outForDelivery: number;
  waitingForAgent: number;
  pendingOwners: number;
  customers: number;
  restaurants: number;
  hiddenRestaurants: number;
}

export type ManagedRole = 'CUSTOMER' | 'AGENT' | 'VENDOR';

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: ManagedRole;
  status: UserStatus;
  createdAt: string;
  orders: number;
}

export interface AdminRestaurantRow {
  id: string;
  slug: string;
  name: string;
  area: string;
  ownerName: string | null;
  listed: boolean;
  acceptingOrders: boolean;
  dishes: number;
  orders: number;
}

export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
}
