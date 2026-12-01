import { z } from 'zod';
import { CATEGORY_SLUGS } from './catalog/categories.js';
import { RESTAURANT_SORTS } from './catalog/catalogRepository.js';
import { MAX_QUANTITY } from './cart/cartService.js';
import { ORDER_STATUSES } from './types.js';

const email = z.string().trim().toLowerCase().email('Enter a valid email');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

export const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Add an uppercase letter')
    .regex(/[0-9]/, 'Add a number'),
  // ADMIN is deliberately not allowed here: admins are created by the system, not by signup.
  role: z.enum(['CUSTOMER', 'AGENT']).default('CUSTOMER'),
});

export const placeOrderSchema = z.object({
  addressId: z.string().uuid('Choose a delivery address'),
});

export const cartItemSchema = z.object({
  menuItemId: z.string().uuid(),
  quantity: z.number().int().min(0).max(MAX_QUANTITY, `At most ${MAX_QUANTITY} of one dish`),
  /** true = empty a cart from another restaurant first. */
  replace: z.boolean().optional(),
});

export const cartQuery = z.object({
  addressId: z.string().uuid().optional(),
});

export const addressSchema = z.object({
  label: z.string().trim().min(1, 'Give the address a name, e.g. Home').max(30),
  line1: z.string().trim().min(5, 'Enter flat / house and street').max(120),
  landmark: z.string().trim().max(80).optional(),
  location: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
});

export const listOrdersQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.enum(ORDER_STATUSES).optional(),
  q: z.string().trim().max(50).optional(),
});

export const assignSchema = z.object({
  agentId: z.string().uuid('Pick an agent'),
});

export const checkoutSchema = z.object({
  orderId: z.string().uuid(),
});

export const confirmSchema = z.object({
  orderId: z.string().uuid(),
  sessionId: z.string().min(1),
  /** Only used in mock mode, to mimic Stripe's test cards (success vs decline). */
  testCard: z.string().regex(/^\d{16}$/).optional(),
});

/** "true"/"1" from a query string → true; anything else (or missing) → undefined. */
const queryFlag = z
  .enum(['true', 'false', '1', '0'])
  .optional()
  .transform((v) => (v === 'true' || v === '1' ? true : undefined));

export const restaurantListQuery = z.object({
  q: z.string().trim().max(50).optional(),
  category: z.enum(CATEGORY_SLUGS).optional(),
  veg: queryFlag,
  openNow: queryFlag,
  minRating: z.coerce.number().min(0).max(5).optional(),
  maxDeliveryMinutes: z.coerce.number().int().min(5).max(120).optional(),
  sort: z.enum(RESTAURANT_SORTS).default('relevance'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(24).default(12),
});

export const dishSearchQuery = z.object({
  q: z.string().trim().min(2, 'Type at least 2 characters').max(50),
});
