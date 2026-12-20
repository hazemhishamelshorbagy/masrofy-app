import type { z } from 'zod';

import { AppError } from '../lib/errors';

/** Parse a request body with a zod schema, or throw a 400 with the field problems. */
export function parseBody<T extends z.ZodType>(schema: T, body: unknown): z.infer<T> {
  const result = schema.safeParse(body);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    throw new AppError(400, 'VALIDATION_ERROR', 'Some fields are invalid', details);
  }
  return result.data;
}
