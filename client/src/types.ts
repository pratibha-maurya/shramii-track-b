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
