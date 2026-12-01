# Shramii: food delivery with live tracking

Customers browse restaurants in Patna, fill a cart and pay in test mode. The restaurant accepts and cooks the order, an admin assigns a delivery agent, and the customer follows the agent on a live map. The agent's position comes from their phone's GPS, or from a simulated route when GPS isn't available.

> **Branches.** `master` is the Track B (frontend) assignment submission: a smaller order-tracking app. This `food-delivery` branch grows it into a full food-delivery app. Everything Track B asks for still works here.

**Stack**
- **Front end:** React 19 + TypeScript + Vite, React Router, React Query, React Hook Form + Zod, Tailwind CSS, Socket.IO client, Leaflet.
- **Back end:** Express + TypeScript, SQLite (Node's built-in `node:sqlite`), bcrypt + JWT in an httpOnly cookie, Socket.IO, Stripe test mode (optional).

```
shramii/
├── client/          React app
│   └── public/images/food/   bundled free-licence food photos (credits in CREDITS.md)
├── server/          API, WebSocket server and SQLite database
│   ├── src/db/migrations.ts  the database schema, as numbered migrations
│   └── scripts/benchmark.ts  repeatable measurements for OPTIMIZATION.md
├── render.yaml      one-click deployment on Render
├── CONCEPTS.md
└── OPTIMIZATION.md
```

## Who can do what

| Role | Can do |
|---|---|
| **Visitor** (not logged in) | Browse restaurants, search dishes, filter and sort, see menus. Pressing **Add** asks them to log in, then returns them to the same restaurant. |
| **Customer** | Cart (one restaurant at a time), saved addresses pinned on a map, checkout, test payment, order history, live tracking. |
| **Restaurant owner** | Signs up and waits for admin approval. Then sets up the restaurant, manages the menu (photos, prices, availability), pauses orders, and works a live order board: accept or reject → cooking → ready. |
| **Delivery agent** | Sees assigned deliveries, shares live GPS, marks **Picked up** at the restaurant and **Delivered** at the door. |
| **Admin** | Overview figures; every order (assign agents, cancel with refund); people (approve, block, unblock); restaurants (hide from the site, pause orders). |

**Order flow** (the server refuses any step out of order):

`CREATED → PAID → ACCEPTED → PREPARING → READY → ASSIGNED → PICKED_UP → DELIVERED`

Any unfinished order can become `CANCELLED`: by the restaurant while it is new, or by an admin at any step. A paid order is refunded. The Track B core flow (CREATED → PAID → ASSIGNED → DELIVERED) is still there, in the same order.

## Setup

Requirements: Node.js 22.13 or newer (the built-in SQLite works without a flag from that version).

```bash
npm run setup                          # installs root, server and client packages
cp server/.env.example server/.env     # then set JWT_SECRET to a long random string
npm run dev                            # API on :4000, website on http://localhost:5173
```

To make a JWT secret: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

On first start the server creates `server/data/shramii.db` with the demo accounts, 9 demo restaurants and their menus. Vite forwards `/api` and `/socket.io` to the server, so the browser talks to one origin and the httpOnly login cookie works without extra CORS setup.

**Opening hours are real.** They use India time (`TIME_ZONE`, default `Asia/Kolkata`), so most restaurants are closed late at night. "Night Owl Kitchen" is open from 7 pm to 3 am, and nothing is open from 3 to 7 am. For a demo at another time, set `TIME_ZONE` in `server/.env` to a zone where it is daytime, for example `Etc/GMT+6`.

### Payments

By default `PAYMENT_MODE=mock`. It needs no keys and no internet. **Pay** opens a test-card dialog using Stripe's own test numbers (`4242…` succeeds, `4000 0000 0000 0002` is declined). For the real Stripe Checkout page in test mode, set `PAYMENT_MODE=stripe` and `STRIPE_SECRET_KEY=sk_test_...` (the server refuses live keys). In both modes the **server** confirms the payment, and works out the amount from the menu, before an order becomes PAID.

## Demo logins

| Role | Email | Password |
|---|---|---|
| Admin | admin@shramii.test | Admin@123 |
| Customer | customer@shramii.test | Customer@123 |
| Restaurant owner (Dum Darbar) | vendor@shramii.test | Vendor@123 |
| Restaurant owner, waiting for approval | newvendor@shramii.test | Vendor@123 |
| Delivery agent | agent@shramii.test | Agent@123 |
| Delivery agent 2 | agent2@shramii.test | Agent@123 |

These accounts are created when the server starts. Anyone can sign up as a customer, delivery agent or restaurant owner; owners wait for an admin. Admin accounts can't be created through signup.

## Demo walkthrough

Use a separate browser window (or a private window) for each person.

1. **Customer:** open Dum Darbar, **Add** two dishes, then **View cart**. The saved "Home" address is chosen and the server shows the bill. Click **Place order**, then **Pay** → **Pay now**.
2. **Restaurant owner** (`vendor@…`): the order appears on the live board without a refresh. Click **Accept** → **Start cooking** → **Mark ready**. The customer's page follows each step.
3. **Admin:** the Overview tab lists it under "Ready for an agent". Choose **Ravi Agent** → **Assign**.
4. **Agent:** open the order, switch on **Share my live location** (on a phone, or any browser that allows location). The customer's map shows **Live GPS**. Without GPS it shows **Simulated route**.
5. **Agent:** **Picked up**, then **Mark delivered**. The customer sees "Delivered".
6. **Admin:** on the People tab, approve the waiting restaurant owner or block someone. A blocked user is logged out on their next request.

## Tests

```bash
npm test                         # server (Vitest + Supertest) and client (Vitest + React Testing Library)
npm run lint                     # ESLint (no `any`) + TypeScript in both projects
npm --prefix server run bench    # the measurements in OPTIMIZATION.md
cd client && npx playwright install chromium && npm run test:e2e    # end-to-end, in a real browser
```

On Windows you can skip `playwright install` and use Edge (Git Bash):
`cd client && PW_EXECUTABLE_PATH="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" npm run test:e2e`

The end-to-end test builds the production version and starts it on its own port with a fresh database, in a time zone where it is lunchtime, so it passes at any hour.

**Current totals:** 83 server tests, 51 client tests and 2 end-to-end tests.

| Area | Files |
|---|---|
| **Track B required:** form validation, protected route, order list | `client/src/__tests__/LoginPage.test.tsx`, `ProtectedRoute.test.tsx`, `OrderList.test.tsx` |
| Login, 403 on wrong role, the full order flow, payments, data isolation, clear JSON errors | `server/tests/api.test.ts` |
| Catalogue: filters, search, sorting, paging, opening hours (past midnight too), bundled photos exist | `server/tests/catalog.test.ts` |
| Cart rules, server-side prices, addresses inside Patna, checkout checks | `server/tests/cart.test.ts` |
| Restaurant owners: approval, menu, ownership, kitchen steps, reject + refund, live restaurant updates | `server/tests/vendor.test.ts` |
| Admin: figures, people, immediate blocking, hidden restaurants, cancel + refund | `server/tests/admin.test.ts` |
| Live tracking: socket login, rooms, both legs, real GPS, fallback, flood protection, blocked accounts | `server/tests/tracking.test.ts` |
| Database upgrade on a database that already has data | `server/tests/migrations.test.ts` |
| Production serving (page routes, caching, security policy) | `server/tests/staticClient.test.ts` |
| Pages and components: homepage, restaurant, Add to cart, cart, owner dashboard, admin dashboard, payment, GPS sharing, live tracking hook, logout on 401, render counts | `client/src/__tests__/*` |
| End-to-end: log in → restaurant → Add → cart → place order → pay; role redirect | `client/e2e/order-flow.spec.ts` |

## Deployment (Render)

One Render web service runs the API and the WebSocket, and serves the built website from the same origin, so the login cookie stays first-party. Settings are in [`render.yaml`](render.yaml): on Render, choose **New → Blueprint** and pick the repository.

- `render.yaml` deploys the **`master`** branch (the Track B app, which is already live). To deploy this branch, change the blueprint's branch to `food-delivery`.
- **Free plan limits:** the service sleeps after about 15 minutes without visits, and the first visit after that takes up to a minute. The SQLite file is reset on every restart or redeploy. Demo accounts and restaurants are created again automatically, but new orders are lost.
- Real phone GPS needs HTTPS, which Render provides, and the agent's permission.

To try the production setup locally: `npm run build`, then `PORT=4100 NODE_ENV=production STATIC_DIR=../client/dist JWT_SECRET=any-long-string npm start`, and open http://localhost:4100.

## What is done

- **All Track B must-haves:** validated login and signup with the token in an httpOnly cookie, logout on 401, role-based dashboards and redirects, orders with statuses, live tracking over WebSocket with reconnect, payment UI with loading, success and failure states, a responsive layout, loading and error states everywhere, no `any`, and the required tests. Bonus: React Query and a Playwright test.
- **Food delivery:**
  - restaurants with photos, menus, prices, ratings and opening hours;
  - categories, search, filters and sorting;
  - dish details and Add to cart;
  - a one-restaurant cart saved on the server;
  - addresses pinned on a map;
  - checkout with server-side prices and a distance-based delivery fee;
  - restaurant owner dashboard with a live order board;
  - admin dashboard (overview, orders, people, restaurants);
  - agent GPS sharing with a simulated fallback;
  - the full kitchen and delivery status flow;
  - cancel and refund.
- **Security:**
  - server-side checks on every route;
  - ownership checks (a customer's orders, cart and addresses; an owner's restaurant; an agent's delivery);
  - Zod validation on every input;
  - blocked accounts lose access immediately;
  - only bundled photos are allowed (no uploads);
  - GPS accepted only from the assigned agent, inside the delivery area.

## What is not done, and why

- **Real Stripe mode was not run end-to-end.** I had no Stripe test key, so only mock mode was tested. There is also no Stripe webhook: payment is confirmed when Stripe redirects back, and a webhook would also cover a customer who closes the tab.
- **One city.** All restaurants and addresses are in Patna (within 20 km of the centre), and restaurants deliver up to 12 km.
- **No address search.** Customers pin the exact spot on a map. A geocoding service would need an API key and would send addresses to a third party.
- **Ratings are demo data.** Customers can't rate an order yet; new restaurants show "New".
- **GPS only while the page is open.** A website can't track in the background on a phone. When the agent's page is hidden, sharing pauses and the simulated route covers the gap.
- **The admin assigns agents by hand.** There is no automatic matching.
- **No email verification, password reset or refresh token.** Sessions last 2 hours.
- **Owners can only choose photos from the bundled library.** Uploads would be lost on every restart of a free host.
- **Data resets on the free Render plan** (see Deployment).

## AI usage

AI (Claude) was used to:

- **Scaffold the Track B project and write the first version of most files** (server routes, React components, tests).
- **Draft the documentation** (README, CONCEPTS.md, OPTIMIZATION.md). The first draft of the CONCEPTS.md answers was written with AI help.
- **Audit the Track B app against the assignment and fix what it found:**
  - a Patna order was tracked in Mumbai;
  - broken JSON returned 500;
  - the forms were missing length limits.
- **Redesign the UI and prepare deployment.** The general look (colours, fonts, spacing) took ideas from a public food-delivery demo site, but none of its layout, text or code.
- **Build the food-delivery version on this branch, in six phases:**
  1. SQLite and the restaurant catalogue
  2. Cart and checkout
  3. Restaurant owners
  4. Agent GPS
  5. Admin dashboard
  6. Docs and final checks

  Each phase had server and client tests and a browser check in Edge. Bugs found and fixed along the way:
  - a database upgrade that would have failed on existing data;
  - a login redirect that lost the return page;
  - GPS positions that could be skipped;
  - a broken admin search query;
  - switches that lagged.
- **Photos:** it found free-licence (Unsplash) food photos, resized them, and removed two that showed other businesses' branding.
- **Run the app, browser checks and git commands** (installing packages, tests, commits, pushes).

<!-- TODO before submitting: after you rewrite CONCEPTS.md yourself, update the line above to say so (only once it is true). -->

<!-- TODO before submitting: once you have studied every file and can explain it, you may add a sentence here saying so (only once it is true). -->

Problems found and fixed during review and testing (Track B):

1. **Shutdown bug:** after the server stopped, the map still said "Live". `httpServer.close()` waits for open WebSockets, so the sockets stayed open with nothing sent on them. It was changed to `io.close()`, which closes them; the client then shows "reconnecting" and recovers.
2. **Memo that did nothing:** `OrderRow` was wrapped in `React.memo` but received new JSX as a prop on every render. It now takes a stable `renderActions` function.
3. **Bundle size:** socket.io-client was in the login page bundle only because the logout code imported it. That became a dynamic import.
4. **Map view:** the drop-off point was off-screen on small screens. The map now fits both points.

Details and measurements are in [OPTIMIZATION.md](OPTIMIZATION.md).
