import { vi } from 'vitest';

/**
 * Test helper: a fake "server" for the browser's fetch().
 *
 * Instead of talking to the real backend, each test lists the answers it wants, e.g.
 *   mockFetch({ 'POST /api/orders': { status: 201, body: { id: 'o1' } } })
 * Any request that is not in the list fails the test with a clear message.
 *
 * The returned `fetchMock` records every call, so a test can check what was sent.
 */
export interface FakeResponse {
  status?: number;
  body?: unknown;
}

/** A route is a fixed answer, or a function of the full URL (to answer ?status=… differently, say). */
type Routes = Record<string, FakeResponse | ((url: string) => FakeResponse | Promise<FakeResponse>)>;

export function mockFetch(routes: Routes) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    // Turn "/api/orders?page=1" + method into the key "GET /api/orders".
    const key = `${init?.method ?? 'GET'} ${url.split('?')[0]}`;
    const route = routes[key];
    if (!route) throw new Error(`Test called an API that has no fake answer: ${key}`);
    const { status = 200, body = {} } = typeof route === 'function' ? await route(url) : route;
    return new Response(JSON.stringify(body), { status });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** The JSON body that was sent in the n-th call to fetch (0 = first call). */
export function sentBody(fetchMock: ReturnType<typeof mockFetch>, callIndex: number): unknown {
  const init = fetchMock.mock.calls[callIndex]?.[1];
  return init?.body ? JSON.parse(String(init.body)) : undefined;
}
