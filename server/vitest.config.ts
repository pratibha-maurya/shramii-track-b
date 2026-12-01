import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: { JWT_SECRET: 'test-secret-only-for-tests', PAYMENT_MODE: 'mock', DATA_FILE: ':memory:' },
  },
});
