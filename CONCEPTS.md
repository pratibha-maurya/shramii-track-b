# Concept answers

> On the `food-delivery` branch, answers marked *(updated)* were changed because the app changed (SQLite, restaurant owners, the longer order flow). They still need rewriting in your own words before submitting.

### 1. Authentication vs authorization *(updated)*

Authentication checks **who you are**. Authorization checks **what you are allowed to do**. Here, authentication happens in `POST /api/auth/login`: bcrypt compares the password with the stored hash, and the server issues a JWT. After that, `requireAuth` checks the JWT on every request and returns **401** if it is missing or invalid; `rejectBlockedAccounts` also returns 401 at once for an account an admin has blocked, because a token can't know about a block made after it was issued. Authorization is done by `requireRole(...)` (returns **403**) and by ownership checks: `canView()` lets a customer see only their own orders, an agent only their deliveries and a restaurant owner only their restaurant's orders, and the cart and addresses are always scoped to the logged-in customer. The React `ProtectedRoute` only hides pages the user can't use. The server is what actually blocks access.

### 2. How a JWT works, and where to store it

A JWT has three parts: a header, a payload (`{ sub: userId, role, exp }`) and a signature made with a secret that only the server has. The server doesn't need to look anything up. It recomputes the signature, and if the payload was changed or the token has expired, the check fails. **localStorage** is easy to use, but any script on the page can read it, so one XSS bug can steal the token. **Memory only** (a JS variable) is lost on every page refresh. An **httpOnly cookie**, which is what I used, can't be read by JavaScript, so XSS can't steal it. The risk is CSRF (another site making the browser send the cookie), which I handle with `SameSite=Lax`, JSON-only APIs and a CORS setting that allows only our client.

### 3. Why WebSocket instead of polling

Polling means the browser asks "any new location?" every few seconds. Most answers are "no", and each request carries HTTP headers and cookies. Updates also arrive late, by up to one polling interval. With a WebSocket, one connection stays open and the server **pushes** each location as soon as it has it. That means fewer requests, less load on the server and smoother movement on the map. Socket.IO also reconnects on its own and has rooms (`order:{id}`), so each location goes only to the people watching that order.

### 4. SQL vs MongoDB vs SQLite *(updated)*

Users, restaurants, menus, orders and payments are linked to each other (an order belongs to a customer and a restaurant, a payment belongs to an order). They need constraints and **transactions**: checkout saves the order, its dishes and empties the cart together or not at all. Relational SQL is good at this, and this app uses SQLite with foreign keys, indexes and numbered migrations. Location pings are different: there are a lot of them, they are written once and never updated, and they are only useful for a short time. A document store like MongoDB handles that kind of fast write load well, and a TTL index can delete old pings automatically. SQLite is a database in a single file with no server. It is good for tests, local development, mock backends like this one, or apps on a device. Here location pings are not stored at all: only the latest position of each delivery is kept in memory and pushed to the customer.

### 5. Making sure a payment is real *(updated)*

The browser never says "I paid", and it never says how much: at checkout the server works out the total from the menu prices and the delivery distance, and ignores any price the browser sends. It only says "please check session X for order Y". The server then asks the payment provider directly (`stripe.checkout.sessions.retrieve`) and checks three things: the session's `metadata.orderId` matches the order, `amount_total` matches the order amount stored on the server, and `payment_status` is `paid`. Only then does it mark the order PAID. The amount always comes from the database, never from the browser. A payment that is already SUCCEEDED is not processed again (idempotent), a refund is made only once, and the server refuses to start with a live Stripe key. In mock mode, the session id is created and remembered by the server, so a session id made up in the browser is rejected (there is a test for this).

### 6. Three security risks and how I prevented them *(updated)*

- **Broken access control:** every route checks the role on the server (`requireRole`). Customers, agents and restaurant owners get only their own orders, cart, addresses, menu and restaurant, and something that isn't yours returns 404, so you can't even tell it exists. Signup can't create an ADMIN, and restaurant owners wait for an admin's approval. The WebSocket checks the JWT and the account status when it connects, checks `canView` before letting you join an order's room, and accepts GPS only from the agent assigned to that order.
- **XSS / token theft:** React escapes everything it displays, and I never use `dangerouslySetInnerHTML`. The JWT is in an httpOnly cookie, so even an XSS bug couldn't read it. `helmet` sets secure HTTP headers.
- **Bad input / injection:** every request body and query string is validated with Zod on the server (and with React Hook Form + Zod in the browser). The JSON body is limited to 10 kB. Every SQL query uses parameters (`?` or `:name`), search text is escaped for `LIKE`, and column names in dynamic updates come from fixed lists in the code, never from the request, so user input can't change a query. Passwords are hashed with bcrypt, the login error doesn't reveal whether an email exists, and secrets live only in `.env`, which is git-ignored.

### 7. Microservices

A microservice is a small, separately deployed service that owns one business area and its own data, for example an Auth service and an Order/Tracking service that talk over HTTP or a message queue. **Advantage:** each one can be scaled and deployed on its own. Tracking gets heavy WebSocket traffic, so it could run on 10 instances while Auth runs on 2. **Disadvantage:** much more complexity. A function call becomes a network call that can fail, data is split across databases, and you need service discovery, distributed tracing and more deployment work. A monolith is simpler, and for a small team it is usually the right place to start.

### 8. Three AWS services for Shramii

- **Amazon S3 + CloudFront:** hosts the built React files (`client/dist`) and serves them from a CDN close to users.
- **Amazon ECS (Fargate) or EC2 behind an Application Load Balancer:** runs the API and WebSocket server in containers. The ALB supports WebSockets.
- **Amazon RDS (PostgreSQL):** a managed database for users, orders and payments, with backups. I would also use **Secrets Manager** for `JWT_SECRET` and the Stripe key instead of `.env` files.

### 9. Unit test vs integration test *(updated)*

A **unit test** checks one small piece on its own, with its dependencies faked. Example: `OrderList.test.tsx` renders the list from plain data and checks the rows, statuses and ₹ formatting, without a server or router. An **integration test** checks several real pieces working together. Example: `server/tests/api.test.ts` sends real HTTP requests through Express, the auth middleware, the role checks, the order service and the in-memory database, and checks that an order moves CREATED → PAID → ACCEPTED → PREPARING → READY → ASSIGNED → PICKED_UP → DELIVERED, refusing skipped steps, and that a customer gets 403 on an admin API. The Playwright test is end-to-end: a real browser against the production build.

### 10. An unnecessary React re-render and how I avoided it

A location arrives every 3 s. The simple approach is `setPosition(ping)` and then `<Map position={position} />`, which re-renders the whole map and all its layers each time. In `TrackingMap.tsx` the marker is created once with Leaflet, and each new location calls `marker.setLatLng()` through a ref, so React doesn't re-render. The map component is wrapped in `React.memo`, so when the page re-renders to update the "% of the way" text, the map is skipped. I measured this: 10 updates cause **1** map render instead of **11** (`renderCounts.test.tsx`).

### 11. AI-generated code that I changed

The AI-generated server shutdown called `httpServer.close()`. When I stopped the server during testing, the map kept showing "Live" forever. `httpServer.close()` stops new connections but **waits** for open WebSockets to close, so the old process kept the sockets open without sending any locations, and the client never noticed. I changed it to `io.close()`, which disconnects every socket. I also shortened the heartbeat (`pingInterval` 10 s, `pingTimeout` 5 s) so a dead connection is noticed in about 15 s instead of 45 s. Now the UI shows "Connection lost, reconnecting…" right away and goes back to Live when the server returns.
