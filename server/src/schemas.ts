import { z } from 'zod';
import { CATEGORY_SLUGS } from './catalog/categories.js';
import { RESTAURANT_SORTS } from './catalog/catalogRepository.js';
import { MAX_QUANTITY } from './cart/cartService.js';
import { PHOTO_PATHS } from './catalog/photoLibrary.js';
import { ORDER_STATUSES, USER_STATUSES } from './types.js';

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
  // ADMIN is never allowed here. VENDOR (restaurant owner) accounts start as PENDING until an admin approves them.
  role: z.enum(['CUSTOMER', 'AGENT', 'VENDOR']).default('CUSTOMER'),
});

export const placeOrderSchema = z.object({
  addressId: z.string().uuid('Choose a delivery address'),
});

export const rejectOrderSchema = z.object({
  reason: z.string().trim().min(3, 'Tell the customer why, e.g. "Out of stock"').max(140),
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

// ---- Restaurant owner: restaurant details and menu ------------------------

const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour time, e.g. 09:30');

// Field rules shared by "create" and "edit". Defaults are added only on create: a partial edit
// must never reset fields the owner didn't send (zod's .partial() would keep .default() values).
const restaurantFields = {
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().min(10, 'Describe the restaurant in a sentence').max(300),
  cuisines: z.array(z.string().trim().min(2).max(30)).min(1, 'Add at least one cuisine').max(4),
  image: z.enum(PHOTO_PATHS, 'Pick a photo from the library'),
  area: z.string().trim().min(2).max(40),
  address: z.string().trim().min(5).max(150),
  location: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
  costForTwoRupees: z.number().int().min(50).max(5000),
  deliveryMinutes: z.number().int().min(10).max(90),
  pureVeg: z.boolean(),
  opensAt: clockTime,
  closesAt: clockTime,
  acceptingOrders: z.boolean(),
};
export const restaurantSchema = z.object({ ...restaurantFields, acceptingOrders: z.boolean().default(true) });
export const restaurantUpdateSchema = z.object(restaurantFields).partial();

const dishFields = {
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(200),
  section: z.string().trim().min(2, 'e.g. Starters').max(30),
  category: z.enum(CATEGORY_SLUGS),
  priceRupees: z.number().positive().max(5000).multipleOf(0.01, 'At most 2 decimal places'),
  isVeg: z.boolean(),
  isBestseller: z.boolean(),
  isAvailable: z.boolean(),
  image: z.enum(PHOTO_PATHS).nullable(),
};
export const dishSchema = z.object({
  ...dishFields,
  description: dishFields.description.default(''),
  isBestseller: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
  image: dishFields.image.default(null),
});
export const dishUpdateSchema = z.object(dishFields).partial();

export const userStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'REJECTED', 'BLOCKED']),
});

/** One GPS reading from the agent's phone, sent over the WebSocket. */
export const agentLocationSchema = z.object({
  orderId: z.string().uuid(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

// ---- Admin -----------------------------------------------------------------

export const adminUsersQuery = z.object({
  role: z.enum(['CUSTOMER', 'AGENT', 'VENDOR']),
  status: z.enum(USER_STATUSES).optional(),
  q: z.string().trim().max(50).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const adminRestaurantsQuery = z.object({
  q: z.string().trim().max(50).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const adminRestaurantUpdate = z
  .object({ listed: z.boolean().optional(), acceptingOrders: z.boolean().optional() })
  .refine((v) => v.listed !== undefined || v.acceptingOrders !== undefined, 'Nothing to change');
