import express, { type Express } from 'express';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Production only: serve the built React app (client/dist) from this same server.
 * One origin for the page, the API and the WebSocket means the httpOnly auth cookie
 * is first-party, so no cross-site cookie or CORS setup is needed.
 */
export function serveClient(app: Express, staticDir: string): void {
  const dir = path.resolve(staticDir);
  const indexHtml = path.join(dir, 'index.html');
  if (!fs.existsSync(indexHtml)) {
    throw new Error(`STATIC_DIR is set but ${indexHtml} does not exist. Run the client build first.`);
  }

  // Vite puts a content hash in every file name under /assets, so they can be cached for a year.
  app.use('/assets', express.static(path.join(dir, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use(express.static(dir, { index: false }));

  // Any other GET is a React Router page (/customer, /admin/orders/123 …): send the app shell.
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) {
      next();
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexHtml);
  });
}
