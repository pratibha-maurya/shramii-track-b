import { defineConfig, devices } from '@playwright/test';
import os from 'node:os';
import path from 'node:path';

const PORT = 4300; // its own port, so it never reuses a dev server or the dev database

/**
 * The demo restaurants keep real opening hours (none is open 3–7 am in India). So the test server runs
 * in a time zone where it is lunchtime right now, and the test can order whenever it runs.
 */
function lunchtimeZone(now = new Date()): string {
  for (let offset = -12; offset <= 14; offset++) {
    const zone = offset === 0 ? 'Etc/GMT' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`; // POSIX sign is reversed
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }).format(now));
    if (hour >= 12 && hour <= 14) return zone;
  }
  return 'Asia/Kolkata';
}

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    // Optional: point at an installed Chrome/Edge instead of `npx playwright install chromium`.
    launchOptions: process.env.PW_EXECUTABLE_PATH ? { executablePath: process.env.PW_EXECUTABLE_PATH } : {},
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // The production build, served by the API server exactly as on Render, with a fresh database each run.
  webServer: {
    command: 'npm run build && npm start',
    cwd: '..',
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      PORT: String(PORT),
      NODE_ENV: 'production',
      STATIC_DIR: '../client/dist',
      CLIENT_URL: `http://localhost:${PORT}`,
      JWT_SECRET: 'e2e-only-secret',
      PAYMENT_MODE: 'mock',
      DATABASE_FILE: path.join(os.tmpdir(), `shramii-e2e-${Date.now()}.db`), // throwaway, outside the project
      TIME_ZONE: lunchtimeZone(),
    },
  },
});
