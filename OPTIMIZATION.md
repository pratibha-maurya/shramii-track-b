# Optimizations

Six optimizations. Three of them have before/after numbers. Each measurement can be repeated with the command next to it.

## Summary

| # | Optimization | Before | After | How it was measured |
|---|---|---|---|---|
| 1 | Lazy-load dashboards and the map page | 636.25 kB JS (194.33 kB gzip) | **420.04 kB JS (130.93 kB gzip)** | `npm run build` in `client/` |
| 2 | Move the map marker directly, without re-rendering the map | 11 map renders for 10 locations | **1 render** | `renderCounts.test.tsx` |
| 3 | Debounce the admin search box | 7 requests to type "mumbai" | **2 requests** (1 for page load + 1 for the search) | `renderCounts.test.tsx` |
| 4 | Clean up WebSocket listeners and use one shared socket | — | no leftover listeners after leaving the page | code review, `useOrderTracking.ts` |
| 5 | Memoised order rows | every row re-renders on refetch | only changed rows re-render | code review, `OrderList.tsx` |
| 6 | Paginate every list (server caps it at 50) | — | max 50 rows per response | `server/src/schemas.ts` |

---

## 1. Lazy-loaded routes (before/after measurement)

**Problem.** All three dashboards and Leaflet (the map library, about 150 kB) were in one bundle. Someone opening the login page downloaded admin code and the map too.

**Change.** `client/src/App.tsx` loads each dashboard and the tracking page with `React.lazy` + `Suspense`. Each one becomes its own file that downloads only when the route opens. socket.io-client was also in the first bundle, because the logout code imported it. It now loads with a dynamic `import()`, so it comes in only with the tracking page.

**Measurement:** `npm run build`, the JS that loads on first visit:

| | JS | JS (gzip) | CSS |
|---|---|---|---|
| Before (commit `feat(client): live tracking map…`) | 636.25 kB | 194.33 kB | 28.63 kB |
| After (commit `perf(client): lazy-load…`) | **420.04 kB** | **130.93 kB** | **13.60 kB** |
| Change | **−34%** | **−33%** | **−52%** |

The map page (`TrackOrderPage-*.js`, about 157 kB) and each dashboard (1–4 kB) now load only when they are needed.

After the later visual redesign the first-visit numbers are 425.39 kB JS (132.86 kB gzip) and 25.34 kB CSS (5.73 kB gzip). The JS barely moved; the CSS grew because the new design uses more Tailwind classes. The split itself is unchanged.

## 2. The map is not re-rendered when a location arrives (before/after measurement)

**Problem.** A new location arrives every 3 seconds. Keeping the position in React state and passing it to the map would re-render the whole map, with its tiles and markers, every time.

**Change.** `components/TrackingMap.tsx`
- The agent marker is created once with Leaflet. Each new location calls `marker.setLatLng()` through a ref (`useImperativeHandle`), which moves a single DOM element.
- `TrackingMap` is wrapped in `React.memo`. The page still re-renders to update the "% of the way" text, but the map does not.
- `useOrderTracking` keeps the `onLocation` callback in a ref, so the socket listeners are not removed and added again on each render.

**Measurement:** `client/src/__tests__/renderCounts.test.tsx` sends 10 location updates to the parent component and counts how many times the map renders.

| | Map renders for 10 updates |
|---|---|
| Before (no `memo`) | 11 |
| After | **1** |

## 3. Debounced search (before/after measurement)

**Problem.** The admin's search box sent one API request per key press.

**Change.** `hooks/useDebouncedValue.ts` updates the value only after typing has paused for 300 ms. Each new key press cancels the previous timer.

**Measurement:** the same test file types `mumbai` and counts requests to `/api/orders`.

| | Requests |
|---|---|
| Before (no debounce) | 7 (1 for page load + 6 key presses) |
| After | **2** (1 for page load + 1 search) |

## 4. No WebSocket leaks

- **One shared connection** for the whole app (`lib/socket.ts`), instead of a new connection for each component.
- `useOrderTracking` removes **exactly the listeners it added** (`socket.off(event, handler)`) and leaves the order's room when the page unmounts. Leaving a page and coming back does not add duplicate handlers.
- On logout the socket is disconnected, so the next user starts a fresh, authenticated connection.
- Server side: the route simulator keeps one timer per order and clears it when the order is delivered or the server shuts down.

## 5. Memoised order rows

`OrderRow` is wrapped in `React.memo`. When an order changes, React Query refetches the list but keeps unchanged orders as the **same objects** ("structural sharing"). Because each dashboard passes a stable `renderActions` (wrapped in `useCallback`), only the row that changed re-renders.

## 6. Pagination everywhere

`GET /api/orders` always returns one page: `limit` defaults to 10, and Zod rejects anything over 50. It also returns `total`, so the UI can show "Page 1 of N". No list endpoint returns every row.

## General clean-up

- ESLint fails on `any` and on `console.log`. Only `console.error` is allowed, in the server error handler.
- Shared pieces live in one place: `OrderListSection` handles loading, error and pagination for all three dashboards, and `useOrderMutation` refreshes the order lists after any change.
- Functions are kept small. The order status rules are in one table (`NEXT_STATUS`), not spread across `if` statements.
