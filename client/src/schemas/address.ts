import { z } from 'zod';

/** Same limits as the server's addressSchema, so mistakes are caught before sending. */
export const addressFormSchema = z.object({
  label: z.string().trim().min(1, 'Give the address a name, e.g. Home').max(30, 'Use 30 characters or fewer'),
  line1: z.string().trim().min(5, 'Enter flat / house and street').max(120, 'Use 120 characters or fewer'),
  landmark: z.string().trim().max(80, 'Use 80 characters or fewer'),
});

export type AddressFormValues = z.infer<typeof addressFormSchema>;
