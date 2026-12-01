import type { Agent, Order, OrderPage, OrderStatus, User } from '../types';
import { api, patchJson, postJson } from './http';
import type { LoginInput, SignupInput } from '../schemas/auth';
import type { CreateOrderInput } from '../schemas/order';

export const authApi = {
  me: () => api<{ user: User | null }>('/auth/me'),
  login: (input: LoginInput) => postJson<{ user: User }>('/auth/login', input),
  signup: (input: SignupInput) => postJson<{ user: User }>('/auth/signup', input),
  logout: () => postJson<void>('/auth/logout', {}),
};

export interface OrderFilters {
  page: number;
  status?: OrderStatus;
  q?: string;
}

export const ordersApi = {
  list: ({ page, status, q }: OrderFilters) => {
    const params = new URLSearchParams({ page: String(page), limit: '10' });
    if (status) params.set('status', status);
    if (q) params.set('q', q);
    return api<OrderPage>(`/orders?${params.toString()}`);
  },
  get: (id: string) => api<Order>(`/orders/${id}`),
  create: (input: CreateOrderInput) => postJson<Order>('/orders', input),
  assign: (orderId: string, agentId: string) => patchJson<Order>(`/orders/${orderId}/assign`, { agentId }),
  deliver: (orderId: string) => patchJson<Order>(`/orders/${orderId}/deliver`),
  agents: () => api<Agent[]>('/users/agents'),
};

export interface CheckoutResponse {
  mode: 'mock' | 'stripe';
  sessionId: string;
  redirectUrl: string | null;
}

export const paymentsApi = {
  checkout: (orderId: string) => postJson<CheckoutResponse>('/payments/checkout', { orderId }),
  confirm: (orderId: string, sessionId: string, testCard?: string) =>
    postJson<{ status: 'SUCCEEDED'; order: Order }>('/payments/confirm', { orderId, sessionId, testCard }),
};
