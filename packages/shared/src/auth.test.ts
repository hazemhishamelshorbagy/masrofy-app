import { describe, expect, it } from 'vitest';

import { loginSchema, registerSchema } from './auth';

describe('registerSchema', () => {
  it('accepts a valid user and lower-cases the email', () => {
    const parsed = registerSchema.parse({ name: 'Ahmed', email: ' Ahmed@Example.COM ', password: 'secret123' });
    expect(parsed.email).toBe('ahmed@example.com');
  });

  it('rejects weak passwords', () => {
    expect(registerSchema.safeParse({ name: 'A', email: 'a@b.co', password: 'short1' }).success).toBe(false);
    expect(registerSchema.safeParse({ name: 'A', email: 'a@b.co', password: 'onlyletters' }).success).toBe(false);
    expect(registerSchema.safeParse({ name: 'A', email: 'a@b.co', password: '12345678' }).success).toBe(false);
  });

  it('rejects a bad email', () => {
    expect(loginSchema.safeParse({ email: 'not-an-email', password: 'x' }).success).toBe(false);
  });
});
