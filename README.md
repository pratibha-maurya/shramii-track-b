# Shramii: Track B (Frontend)

A small part of Shramii, a delivery app. Customers place and pay for orders, an admin assigns them to delivery agents, and the customer watches the agent move on a map in real time.

**Stack:** React 19 + TypeScript + Vite, React Router, React Query, React Hook Form + Zod, Tailwind CSS, Socket.IO, Leaflet.
**Mock backend (written for this assignment):** Express + TypeScript, SQLite (Node's built-in `node:sqlite`), bcrypt + JWT, Socket.IO, Stripe test mode (optional).

```
shramii/
├── client/   React app (the Track B deliverable)
├── server/   Mock API + WebSocket server the UI talks to
├── CONCEPTS.md
└── OPTIMIZATION.md
```

## Setup

Requirements: Node.js 20 or newer.

```bash
npm run setup                          # installs root, server and client packages
cp server/.env.example server/.env     # then set JWT_SECRET to a long random string
npm run dev                            # API on :4000, UI on http://localhost:5173
```

To generate a JWT secret: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

Vite proxies `/api` and `/socket.io` to the server, so the browser only talks to one origin and the httpOnly auth cookie works without extra CORS setup.

### Payments

By default `PAYMENT_MODE=mock`. This needs no keys and no internet: clicking **Pay** opens a test-card dialog that uses Stripe's own test card numbers (`4242…` succeeds, `4000 0000 0000 0002` is declined).

To use the real Stripe Checkout page in test mode, set in `server/.env`:

```
PAYMENT_MODE=stripe
STRIPE_SECRET_KEY=sk_test_...     # test key from the Stripe dashboard; the server rejects live keys
```

Pay with card `4242 4242 4242 4242`, any future expiry date and any CVC. In both modes the **server** confirms the payment before it marks the order PAID.

## Test logins

| Role     | Email                  | Password       |
|----------|------------------------|----------------|
| Admin    | admin@shramii.test     | Admin@123      |
| Agent    | agent@shramii.test     | Agent@123      |
| Agent 2  | agent2@shramii.test    | Agent@123      |
| Customer | customer@shramii.test  | Customer@123   |

These accounts are created when the server starts. Anyone can sign up as a Customer or Agent; Admin accounts cannot be created through signup.

## Deployment (Render)

The app deploys as **one Render web service**: the Express server runs the API and the live-tracking WebSocket, and also serves the built React app. Keeping the page, the API and the socket on one origin means the httpOnly login cookie stays first-party. On two domains (for example Vercel plus Render), browsers would block it as a third-party cookie. The settings are in [`render.yaml`](render.yaml).

1. Sign in at [render.com](https://render.com) with GitHub.
2. Click **New → Blueprint** and pick this repository. Render reads `render.yaml`, creates the `shramii-track` service and generates a random `JWT_SECRET`.
3. Click **Apply** and wait for the first deploy (a few minutes). The app is then live at the `https://….onrender.com` address Render shows.

To try the production setup on your own machine first:

```bash
npm run build
PORT=4100 NODE_ENV=production STATIC_DIR=../client/dist JWT_SECRET=any-long-string npm start   # then open http://localhost:4100
```

Limits of the free plan: the service sleeps after about 15 minutes without visits, and the first visit after that takes up to a minute. The JSON data file is reset on every restart or redeploy. The demo accounts above are created again automatically, but orders placed earlier are gone.

## Demo flow

1. Log in as **customer**. Place an order. Click **Pay**, then **Pay now**. The order becomes PAID.
2. In another browser or a private window, log in as **admin**. Choose an agent for the PAID order and click **Assign**.
3. Back in the customer window, click **Track live**. The agent marker moves every 3 seconds.
4. Stop the server (Ctrl+C) and the status changes to "Connection lost, reconnecting…". Start it again and the map goes back to Live.
5. Log in as **agent** and click **Mark delivered**. The customer's page changes to DELIVERED.
6. While logged in as the customer, open `/admin`. You are sent back to `/customer`.

## Tests

```bash
npm test                         # server (Vitest + Supertest) and client (Vitest + React Testing Library)
npm run lint                     # ESLint (no-explicit-any is an error) + TypeScript in both projects
cd client && npx playwright install chromium && npm run test:e2e    # bonus end-to-end test
```

On Windows you can skip `playwright install` and use the Edge browser that is already installed (Git Bash):

```bash
cd client && PW_EXECUTABLE_PATH="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" npm run test:e2e
```

| Required test | File |
|---|---|
| Form validation | `client/src/__tests__/LoginPage.test.tsx` (login + signup) |
| Protected route | `client/src/__tests__/ProtectedRoute.test.tsx` |
| Order list rendering | `client/src/__tests__/OrderList.test.tsx` |
| Extra: logout on 401 | `client/src/__tests__/http.test.ts` |
| Extra: optimization guards | `client/src/__tests__/renderCounts.test.tsx` |
| Extra: payment button (success, declined card, loading) | `client/src/__tests__/PayButton.test.tsx` |
| Extra: create-order form (validation, success, server error) | `client/src/__tests__/CreateOrderForm.test.tsx` |
| Extra: admin assign control, and agent-list error | `client/src/__tests__/AssignControl.test.tsx`, `AdminAgentsError.test.tsx` |
| Extra: live-tracking hook (locations, reconnect, logout on expired session, cleanup) | `client/src/__tests__/useOrderTracking.test.tsx` |
| Extra: backend (403 on wrong role, status flow, fake payment, data isolation) | `server/tests/api.test.ts` |
| Extra: backend live tracking (socket login check, room access, positions, simulator) | `server/tests/tracking.test.ts` |
| Extra: route starts in the city of the address | `server/tests/cityLocator.test.ts` |
| Extra: clear JSON errors (broken JSON 400, body too large 413, unknown path 404), and "who am I" when logged out | `server/tests/api.test.ts` |
| Extra: production serving of the built app (page routes, asset caching, security policy) | `server/tests/staticClient.test.ts` |
| Bonus: Playwright login → create order → pay | `client/e2e/order-flow.spec.ts` |

## What is done

**All Track B must-haves:**

- [x] **Auth screens:** login and signup with React Hook Form + Zod. The token is kept in an **httpOnly cookie** (JavaScript can't read it). Any 401, including the live-tracking socket being refused because the session expired, logs the user out and returns them to the login page.
- [x] **Role-based UI:** Admin, Agent and Customer dashboards. Opening another role's URL sends you back to your own dashboard. The server checks roles on every request too.
- [x] **Orders:** the customer creates orders and sees a paginated list with their status. The admin searches and filters all orders and assigns PAID orders to an agent. The agent marks orders delivered. The status order CREATED → PAID → ASSIGNED → DELIVERED is enforced on the server.
- [x] **Live tracking:** the server sends a moving location every 3 s over Socket.IO, and the Leaflet map shows it. The client reconnects on its own and joins the order's room again. The connection status is shown on screen.
- [x] **Payment UI:** a Stripe test-mode checkout (or the offline mock) with loading, success and failure states and a retry button.
- [x] **Quality:** the layout works on mobile, tablet and desktop (checked at 390, 820 and 1366 px wide). Every API call has a loading state and an error state. There are no `any` types (ESLint treats `any` as an error).
- [x] **Tests:** the 3 required tests, plus the extra tests listed above.

**Bonus:**

- [x] State management with React Query (caching, refetch after changes)
- [x] Playwright end-to-end test
- [x] Backend tests and a backend that checks access by role

## What is not done, and why

- **Real Stripe mode was not run end-to-end.** I had no Stripe test key, so only mock mode was tested. Stripe mode is written against the documented Checkout Session API and needs a `sk_test_` key to try.
- **No Stripe webhook.** The payment is confirmed when Stripe redirects the customer back to the app. In production a `checkout.session.completed` webhook should also be used, because a customer can close the tab before the redirect.
- **The agent's real GPS is not used.** Track B says the mock server should push the location, so the server simulates the agent driving in a straight line from pickup to drop-off.
- **Addresses are not geocoded.** A real geocoding service would need internet and would send customer addresses to a third party. Instead the server looks for a known city name in the address (Patna, Delhi, Bengaluru… see `server/src/orders/cityLocator.ts`), starts the route at that city's centre and picks a drop-off point about 3 km away. If no known city is found, it uses Mumbai. So the map shows the right city, but not the exact street.
- **The data is stored in SQLite, not PostgreSQL.** Track B allows SQLite for the mock backend. The schema is in `server/src/db/migrations.ts`. A restart restarts the simulated route from the pickup point.
- **No refresh token.** The session lasts 2 hours, and after that the user logs in again.

## AI usage

AI (Claude) was used to:

- **Scaffold the project and write the first version of most files** (server routes, React components, tests).
- **Draft the documentation** (README, CONCEPTS.md, OPTIMIZATION.md). The first draft of the CONCEPTS.md answers was written with AI help.
- **Audit the finished project against the assignment and fix what it found.** It compared every Track B requirement with the code, ran the app in a real browser (Playwright with Edge), and fixed four problems:
  - an order with a Patna address was tracked in Mumbai, because the pickup point was fixed (now `server/src/orders/cityLocator.ts`);
  - broken JSON and oversized request bodies returned 500 instead of 400 and 413;
  - the order and signup forms had no length limits, while the server did;
  - review notes were left in some code comments.
- **Redesign the UI and prepare deployment.** New look across every page: green brand colour, cream background, Figtree and Bricolage Grotesque fonts, a split login/signup layout, an order progress bar and a map legend. It also made the server serve the built app in production (`server/src/http/staticClient.ts`, `render.yaml`), and changed "who am I?" to answer `user: null` instead of 401, so logged-out visits don't log console errors. Features and behaviour are otherwise unchanged. The look took general ideas (colours, fonts, spacing) from a public food-delivery demo site, but none of its layout, text or code.
- **Run the app and git commands** (installing packages, running tests, committing and pushing).

<!-- TODO before submitting: after you rewrite CONCEPTS.md yourself, update the line above to say so (only once it is true). -->

<!-- TODO before submitting: once you have studied every file and can explain it, you may add a sentence here saying so (only once it is true). -->

Problems found and fixed during review and testing:

1. **Shutdown bug:** after the server was stopped, the map still said "Live". `httpServer.close()` waits for open WebSockets to close, so the sockets stayed open and nothing was sent on them. I changed it to `io.close()`, which closes the sockets. The client then shows "reconnecting" and recovers.
2. **Memo that did nothing:** the first `OrderRow` was wrapped in `React.memo` but received new JSX as a prop on every render, so it re-rendered anyway. I changed it to take a stable `renderActions` function.
3. **Bundle size:** socket.io-client was in the login page bundle only because the logout code imported it. I changed that to a dynamic import.
4. **Map view:** the drop-off point was outside the map on small screens, so I made the map fit both points.

Details and measurements are in [OPTIMIZATION.md](OPTIMIZATION.md).
