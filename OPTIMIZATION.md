# Optimizations

Twelve optimizations: six from the Track B app and six added with the food-delivery features. Six have before/after numbers, and each one can be repeated with the command next to it. Where a gain turned out small, this file says so.

## Summary

| # | Optimization | Before | After | How it was measured |
|---|---|---|---|---|
| 1 | Lazy-load dashboards and the map page | 636.25 kB JS (194.33 kB gzip) | **420.04 kB JS (130.93 kB gzip)** | `npm run build` in `client/` |
| 2 | Move the map marker directly, without re-rendering the map | 11 map renders for 10 locations | **1 render** | `renderCounts.test.tsx` |
| 3 | Debounce search boxes | 7 requests to type "mumbai" | **2 requests** (1 for page load + 1 for the search) | `renderCounts.test.tsx` |
| 4 | Clean up WebSocket listeners and use one shared socket | — | no leftover listeners after leaving the page | code review, `useOrderTracking.ts` |
| 5 | Memoised order rows | every row re-renders on refetch | only changed rows re-render | code review, `OrderList.tsx` |
| 6 | Paginate every list (server caps it) | — | at most 50 rows per response | `server/src/schemas.ts` |
| 7 | Database indexes for the queries the app runs | 6.8 ms, full table scan | **0.09 ms**, index search (about 70× faster) | `npm --prefix server run bench` |
| 8 | No N+1 queries: names come from JOINs | 11 queries per page | **1 query** | `npm --prefix server run bench` |
| 9 | Food photos as small WebP files, loaded lazily | 3.30 MB (29 JPGs) | **0.83 MB** (−75%) | file sizes, see section 9 |
| 10 | GPS sent only when the agent moved, at most every 3 s | a send for every GPS event | sends at least 10 m and 3 s apart | `ShareLocation.test.tsx`, `tracking.test.ts` |
| 11 | Filtering, sorting and paging done in SQL | — | the browser gets 12 restaurants per page | `catalogRepository.ts`, `catalog.test.ts` |
| 12 | Server answers written straight into the cache; instant switches | a refetch after every cart change | **0 extra requests** | `useCart.ts`, `useVendor.ts`, `OptimisticSwitch.tsx` |

---

## 1. Lazy-loaded routes (before/after measurement)

**Problem.** All three dashboards and Leaflet (the map library, about 150 kB) were in one bundle. Someone opening the login page downloaded admin code and the map too.

**Change.** `client/src/App.tsx` loads each page with `React.lazy` + `Suspense`. Each one becomes its own file that downloads only when the route opens. socket.io-client was also in the first bundle, because the logout code imported it. It now loads with a dynamic `import()`, so it comes in only with the pages that use it.

**Measurement:** `npm run build`, the JS that loads on first visit (Track B app):

| | JS | JS (gzip) | CSS |
|---|---|---|---|
| Before (commit `feat(client): live tracking map…`) | 636.25 kB | 194.33 kB | 28.63 kB |
| After (commit `perf(client): lazy-load…`) | **420.04 kB** | **130.93 kB** | **13.60 kB** |
| Change | **−34%** | **−33%** | **−52%** |

**On the food-delivery branch** the split carries on: every new page is its own file.
- The first visit loads 443.24 kB JS (138.21 kB gzip).
- The homepage adds 11.2 kB, a restaurant page 10.9 kB and the cart 8.6 kB.
- The admin dashboard (16.7 kB) and the owner dashboard (22.0 kB) are downloaded only by admins and owners.
- Leaflet (152 kB) is downloaded only on pages that show a map.

So adding all the food-delivery features added just 18 kB (+4%) to what a first-time visitor downloads.

## 2. The map is not re-rendered when a location arrives (before/after measurement)

**Problem.** A new location arrives every 3 seconds. Keeping the position in React state and passing it to the map would re-render the whole map, with its tiles and markers, every time.

**Change.** `components/TrackingMap.tsx`
- The agent marker is created once with Leaflet. Each new location calls `marker.setLatLng()` through a ref (`useImperativeHandle`), which moves a single DOM element.
- `TrackingMap` is wrapped in `React.memo`. The page still re-renders to update the progress text, but the map does not.
- `useOrderTracking` keeps the `onLocation` callback in a ref, so the socket listeners are not removed and added again on each render.

**Measurement:** `client/src/__tests__/renderCounts.test.tsx` sends 10 location updates to the parent component and counts how many times the map renders.

| | Map renders for 10 updates |
|---|---|
| Before (no `memo`) | 11 |
| After | **1** |

## 3. Debounced search (before/after measurement)

**Problem.** A search box that asks the server on every key press sends one request per letter.

**Change.** `hooks/useDebouncedValue.ts` updates the value only after typing has paused for 300 ms. Each new key press cancels the previous timer. All searches use it: the homepage, and the admin's orders, people and restaurants.

**Measurement:** the same test file types `mumbai` into the admin order search and counts requests to `/api/orders`.

| | Requests |
|---|---|
| Before (no debounce) | 7 (1 for page load + 6 key presses) |
| After | **2** (1 for page load + 1 search) |

`HomePage.test.tsx` checks the same for the homepage: typing "dosa" sends one search, not four.

## 4. No WebSocket leaks

- **One shared connection** for the whole app (`lib/socket.ts`), instead of a new connection for each component.
- `useOrderTracking` and `useRestaurantLive` remove **exactly the listeners they added** (`socket.off(event, handler)`) and leave their rooms when the page unmounts. Leaving a page and coming back does not add duplicate handlers.
- On logout the socket is disconnected, so the next user starts a fresh, authenticated connection.
- Server side: the route simulator keeps one timer per order and clears it when the order is delivered or cancelled, or when the server shuts down.

## 5. Memoised rows and cards

`OrderRow`, `RestaurantCard` and `MenuItemCard` are wrapped in `React.memo`. When data changes, React Query refetches but keeps unchanged items as the **same objects** ("structural sharing"). Callers pass stable callbacks (`useCallback`), so only what changed re-renders. For example, "Show more" restaurants doesn't re-render the cards already on screen.

## 6. Pagination everywhere

Every list endpoint returns one page plus `total`. Zod caps the page size:
- orders: 10 by default, at most 50;
- restaurants: 12 by default, at most 24;
- people and restaurants in the admin: 20 by default, at most 50.

No list endpoint returns every row.

## 7. Database indexes (before/after measurement)

**Problem.** Every list is "the newest orders of one customer / agent / restaurant". Without an index, SQLite reads every row of `orders` and then sorts them.

**Change.** `server/src/db/migrations.ts` creates an index for each query the app actually runs. Examples: `orders (customer_id, created_at)`, `orders (agent_id, created_at)`, `orders (restaurant_id, created_at)`, `menu_items (restaurant_id, sort_order)`, `users (role, status)`, and a unique index on `users.email` for login.

**Measurement:** `npm --prefix server run bench` fills a throwaway database with 50 000 orders from 500 customers, then times one customer's order page, as `GET /api/orders` runs it (median of 300 runs):

| | Time | SQLite's query plan |
|---|---|---|
| Without `idx_orders_customer` | 6.8 ms | `SCAN o / USE TEMP B-TREE FOR ORDER BY` (reads every row, then sorts) |
| With it | **0.09 ms** | `SEARCH o USING INDEX idx_orders_customer` (goes straight to that customer, already in order) |

The gap grows with the table. Without the index the time grows with the number of orders; with it, it hardly changes. Exact times vary from run to run and machine to machine (another run on the same laptop: 0.17 ms vs 11 ms), but the 60–80× ratio and the two query plans stay the same.

## 8. No N+1 queries (before/after measurement)

**Problem.** Order lists show the restaurant's name, the admin's people list shows how many orders each person has, and the cart shows dish and restaurant details. The simple way is one query for the list, then one more query per row (the "N+1" problem).

**Change.** Each of these is one query with a JOIN:
- `ORDER_SELECT` in `db.ts` joins the restaurant into every order query;
- `CartService.get` joins cart lines, dishes and the restaurant;
- `AdminService.listUsers` counts orders with a `LEFT JOIN … GROUP BY`;
- the restaurant page loads its whole menu in one more query, not one per dish.

**Measurement** (same benchmark, one page of 10 orders with restaurant names):

| | Queries | Time (in-process SQLite) |
|---|---|---|
| N+1 | 11 | 0.038 ms |
| JOIN | **1** | 0.039 ms |

The time is the same here, and that is worth saying honestly: SQLite runs inside the Node process, so an extra query costs microseconds. The saving is in the **number of queries**. With a database server such as PostgreSQL on RDS, each query is a network round trip (often 0.5–1 ms), so 11 queries would cost about 10 times as much as 1.

## 9. Small, lazily loaded photos (before/after measurement)

**Problem.** The food photos were downloaded from Unsplash as 800-px JPGs: 3.30 MB for the 29 the app uses.

**Change.**
- Each photo was resized and centre-cropped to 640×480 and saved as WebP (quality 0.72): 834 KB in total, about 29 KB each, **−75%**.
- Every `<img>` has `loading="lazy"`, `decoding="async"`, and a `width`/`height` so the page doesn't jump while photos load.

**Lazy loading, measured honestly** (homepage with 9 restaurants, Edge):
- **Phone (390×844):** the first screen fetches 12 photos (322 KB); scrolling to the end fetches 2 more (388 KB in total).
- **Desktop:** all 15 load at once.

Browsers start fetching "lazy" images well before they scroll into view, so with only 9 restaurants the saving is small. It matters on long menus and lists, where most photos are far below the fold.

## 10. GPS sends only what is new

**Problem.** A phone reports GPS positions as often as several times a second, even when the agent is standing still. Sending each one costs the agent battery and data, and costs the server work.

**Change.**
- **Phone** (`hooks/useShareLocation.ts`):
  - a position is sent only if the agent moved at least **10 m**, and at most once every **3 s**;
  - a move that comes too soon is not lost: it is sent when the 3 s are up;
  - GPS stops completely while the page is hidden, and when sharing is switched off.
- **Server** (`realtime/routeSimulator.ts`):
  - positions less than 1 s apart are dropped, which protects against floods;
  - a position less than 10 m from the last one is not re-sent to the customer;
  - while real GPS arrives, the simulated route pauses instead of sending positions too.

**Proof:** `ShareLocation.test.tsx`
- a 3 m move after 10 s → **not sent**; a 110 m move → sent;
- a 220 m move only 1 s later → held, then sent at 3 s;
- tab hidden → GPS watch cleared.

`tracking.test.ts` covers the server side: a flood 0.2 s later is dropped, a 3 m move is not re-sent, and while GPS is live, 3 simulated ticks send nothing.

## 11. Filtering, sorting and paging in SQL

Restaurant search, category, "pure veg", rating, delivery time, "open now" (including hours past midnight) and the five sort orders are all part of one SQL query with `LIMIT`/`OFFSET` (`catalogRepository.ts`). The browser receives 12 restaurants at a time (**Show more** fetches the next 12) and never filters a full list itself. The same goes for orders, people and restaurants in the dashboards.

## 12. Fewer requests and instant feedback

- **Server answers go straight into the cache.**
  - A cart change answers with the new cart, which `useSetCartQuantity` writes into the React Query cache. The header count, the Add buttons and the cart page update with **no extra request**.
  - Menu and restaurant edits in the owner's dashboard work the same way (`useRestaurantMutation`).
- **Instant switches.** `components/OptimisticSwitch.tsx` flips at once and flips back if the server refuses, so on/off controls never feel slow. Admin changes wait for the refreshed list before handing control back, so a switch never flickers to its old value.
- **Cached reference data.** Food categories and the photo library never change while the app runs (`staleTime: Infinity`), and the agent list is cached for 5 minutes.
- **Filters in the URL.** The homepage keeps its filters in the URL, so the Back button and shared links restore a view without extra state.

## General clean-up

- ESLint fails on `any` and on `console.log`. Only `console.error` is allowed, in the server error handler.
- Shared pieces live in one place:
  - `OrderListSection` handles loading, error and pagination for every order list;
  - `Modal`, `OptimisticSwitch`, `SearchInput` and the button classes are shared by all dashboards;
  - the order status rules are one table (`NEXT_STATUS`).
- Opening hours are one SQL expression (`IS_OPEN_SQL`), used by every query that needs "open now", rather than the same rule written twice, in SQL and in TypeScript.
- Functions are kept small. Code that the food-delivery version replaced was deleted rather than left unused: the free-text order form and the city-name lookup.
