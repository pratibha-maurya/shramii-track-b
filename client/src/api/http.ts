/** Error thrown for any non-2xx response, carrying the status and the server's message. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly fieldErrors: { field: string; message: string }[] = [],
    /** Machine-readable reason from the server, e.g. 'CART_HAS_OTHER_RESTAURANT'. */
    public readonly code?: string,
  ) {
    super(message);
  }
}

type UnauthorizedHandler = () => void;
let onUnauthorized: UnauthorizedHandler = () => {};

/** AuthProvider registers a handler here so any 401 anywhere logs the user out. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler): void {
  onUnauthorized = handler;
}

/**
 * For code that is not a fetch call (the live-tracking socket) to report "session expired".
 * Runs the same logout handler as a 401 from the API.
 */
export function reportUnauthorized(): void {
  onUnauthorized();
}

interface ErrorBody {
  message?: string;
  code?: string;
  errors?: { field: string; message: string }[];
}

/**
 * Thin fetch wrapper. The JWT lives in an httpOnly cookie, so we never touch it here:
 * `credentials: 'include'` makes the browser attach it automatically.
 */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...init.headers },
  });

  if (res.status === 401 && path !== '/auth/login') {
    onUnauthorized();
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as ErrorBody;
    throw new ApiError(res.status, body.message ?? 'Request failed', body.errors, body.code);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

export const postJson = <T>(path: string, body: unknown) =>
  api<T>(path, { method: 'POST', body: JSON.stringify(body) });

export const patchJson = <T>(path: string, body?: unknown) =>
  api<T>(path, { method: 'PATCH', body: body === undefined ? undefined : JSON.stringify(body) });
