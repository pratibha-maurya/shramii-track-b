import { z } from 'zod';

const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Pick a time');

/** Splits "Biryani, Mughlai" into ["Biryani", "Mughlai"]. */
export const splitCuisines = (text: string) =>
  text
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);

/** Same limits as the server's restaurantSchema. Cuisines are typed as one comma-separated line. */
export const restaurantFormSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter the restaurant name').max(60),
    description: z.string().trim().min(10, 'Describe the restaurant in a sentence').max(300),
    cuisines: z
      .string()
      .refine((t) => splitCuisines(t).length >= 1, 'Add at least one cuisine')
      .refine((t) => splitCuisines(t).length <= 4, 'At most 4 cuisines')
      .refine((t) => splitCuisines(t).every((c) => c.length >= 2 && c.length <= 30), 'Each cuisine needs 2–30 characters'),
    image: z.string().min(1, 'Pick a photo'),
    area: z.string().trim().min(2, 'e.g. Boring Road').max(40),
    address: z.string().trim().min(5, 'Enter the full address').max(150),
    costForTwoRupees: z.number({ error: 'Enter an amount' }).int('Whole rupees').min(50).max(5000),
    deliveryMinutes: z.number({ error: 'Enter minutes' }).int().min(10).max(90),
    pureVeg: z.boolean(),
    opensAt: clockTime,
    closesAt: clockTime,
    acceptingOrders: z.boolean(),
  })
  .refine((v) => v.opensAt !== v.closesAt, { message: 'Closing time must differ from opening time', path: ['closesAt'] });

export type RestaurantFormValues = z.infer<typeof restaurantFormSchema>;

export const dishFormSchema = z.object({
  name: z.string().trim().min(2, 'Enter the dish name').max(60),
  description: z.string().trim().max(200),
  section: z.string().trim().min(2, 'e.g. Starters').max(30),
  category: z.string().min(1, 'Pick a category'),
  priceRupees: z.number({ error: 'Enter a price' }).positive('Price must be more than 0').max(5000).multipleOf(0.01, 'At most 2 decimals'),
  isVeg: z.boolean(),
  isBestseller: z.boolean(),
  isAvailable: z.boolean(),
  image: z.string(), // '' = no photo
});

export type DishFormValues = z.infer<typeof dishFormSchema>;
