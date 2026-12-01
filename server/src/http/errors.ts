import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';

/** Throw this from a route to send a clean JSON error with a status code. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    /** Optional machine-readable reason the UI can react to, e.g. 'CART_HAS_OTHER_RESTAURANT'. */
    public readonly code?: string,
  ) {
    super(message);
  }
}

function isBodyParserError(err: unknown): err is { status: 400 | 413 } {
  if (typeof err !== 'object' || err === null || !('type' in err) || !('status' in err)) return false;
  return (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') && (err.status === 400 || err.status === 413);
}

/** Unknown /api/... paths get JSON like every other error, not Express's HTML page. */
export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ message: 'Not found' });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      message: 'Validation failed',
      errors: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ message: err.message, code: err.code });
    return;
  }
  // express.json() marks its own errors with a 4xx status: broken JSON (400) or a body over the limit (413).
  if (isBodyParserError(err)) {
    res.status(err.status).json({ message: err.status === 413 ? 'Request body is too large' : 'Invalid JSON in request body' });
    return;
  }
  console.error(err);
  // Never leak stack traces or internal messages to the client.
  res.status(500).json({ message: 'Something went wrong' });
};
