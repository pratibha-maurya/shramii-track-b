import { z } from 'zod';

export const createOrderSchema = z.object({
  item: z.string().trim().min(2, 'Describe the item').max(100, 'Use 100 characters or fewer'),
  address: z.string().trim().min(5, 'Enter the full address').max(200, 'Use 200 characters or fewer'),
  amountRupees: z
    .number({ error: 'Enter an amount' })
    .positive('Amount must be more than 0')
    .max(100000, 'Max ₹1,00,000'),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
