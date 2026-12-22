import type { ErrorRequestHandler, RequestHandler } from 'express';

import type { ApiError } from '@masrofy/shared';

import { AppError } from '../lib/errors';

export const notFound: RequestHandler = (req, res) => {
  const body: ApiError = { error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${req.path}` } };
  res.status(404).json(body);
};

/** Turns any thrown error into one JSON shape. Unknown errors never leak details to the client. */
export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  if (err instanceof AppError) {
    const body: ApiError = { error: { code: err.code, message: err.message, details: err.details } };
    res.status(err.status).json(body);
    return;
  }
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON' } });
    return;
  }
  // Body-parser errors carry their own status: too big (413), unsupported encoding (415)…
  const type = typeof err === 'object' && err !== null && 'type' in err ? (err as { type: unknown }).type : null;
  if (type === 'entity.too.large') {
    res.status(413).json({ error: { code: 'TOO_LARGE', message: 'Request body is too large' } });
    return;
  }
  // Database answers that mean "that thing isn't there (any more)": e.g. a row deleted meanwhile,
  // or a request with a still-valid sign-in after the account was deleted.
  const prismaCode = typeof err === 'object' && err !== null && 'code' in err ? (err as { code: unknown }).code : null;
  if (prismaCode === 'P2025') {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } });
    return;
  }
  if (prismaCode === 'P2003') {
    res.status(409).json({ error: { code: 'MISSING_REFERENCE', message: 'Something this points to no longer exists' } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
};
