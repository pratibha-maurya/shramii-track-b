import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export type PaymentMode = 'mock' | 'stripe';

const paymentMode: PaymentMode = process.env.PAYMENT_MODE === 'stripe' ? 'stripe' : 'mock';

export const config = {
  port: Number(process.env.PORT ?? 4000),
  isProduction: process.env.NODE_ENV === 'production',
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '2h',
  // On Render the public URL is provided as RENDER_EXTERNAL_URL, so CLIENT_URL can stay unset there.
  clientUrl: process.env.CLIENT_URL ?? process.env.RENDER_EXTERNAL_URL ?? 'http://localhost:5173',
  databaseFile: process.env.DATABASE_FILE ?? 'data/shramii.db',
  /** Restaurant opening hours are local times in this zone (the server itself runs in UTC on Render). */
  timeZone: process.env.TIME_ZONE ?? 'Asia/Kolkata',
  trackingIntervalMs: Number(process.env.TRACKING_INTERVAL_MS ?? 3000),
  /** Set in production to serve the built client from this server (e.g. ../client/dist). */
  staticDir: process.env.STATIC_DIR ?? '',
  paymentMode,
  stripeSecretKey: paymentMode === 'stripe' ? required('STRIPE_SECRET_KEY') : '',
} as const;

export const AUTH_COOKIE = 'shramii_token';
