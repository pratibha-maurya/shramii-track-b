export type Role = 'ADMIN' | 'AGENT' | 'CUSTOMER';
export type OrderStatus = 'CREATED' | 'PAID' | 'ASSIGNED' | 'DELIVERED';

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
