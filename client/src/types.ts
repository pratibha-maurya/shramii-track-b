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
