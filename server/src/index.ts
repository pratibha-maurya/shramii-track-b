import { createServer } from 'node:http';
import { createApp } from './app.js';
import { config } from './config.js';
import { Database } from './db.js';
import { OrderService } from './orders/orderService.js';
import { createPaymentProvider } from './payments/paymentProvider.js';
import { attachTracking } from './realtime/trackingSocket.js';
import { seedDemoAddress, seedRestaurantOwner, seedUsers } from './seed.js';
import { seedCatalog } from './catalog/seedCatalog.js';

async function main(): Promise<void> {
  const db = new Database(config.databaseFile);
  await seedUsers(db);
  seedCatalog(db);
  seedDemoAddress(db);
  seedRestaurantOwner(db);

  const orders = new OrderService(db);
  const app = createApp({ db, orders, payments: createPaymentProvider() });
  const httpServer = createServer(app);
  const { io, simulator } = attachTracking(httpServer, orders, (id) => db.findUserById(id)?.status === 'BLOCKED');

  // After a restart, resume tracking for orders that are still out for delivery.
  [...db.listOrdersByStatus('ASSIGNED'), ...db.listOrdersByStatus('PICKED_UP')].forEach((o) => simulator.start(o));

  httpServer.listen(config.port, () => {
    console.log(`Shramii mock API on http://localhost:${config.port} (payments: ${config.paymentMode})`);
  });

  // io.close() also disconnects open WebSockets. httpServer.close() alone would wait for
  // them forever, leaving clients connected to a server that no longer sends anything.
  const shutdown = () => {
    simulator.stopAll();
    void io.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
