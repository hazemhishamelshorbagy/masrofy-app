// Tests use their own database so they never touch your development data.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://masrofy:masrofy_dev_password@localhost:5432/masrofy_test';
process.env.JWT_ACCESS_SECRET = 'test-secret-that-is-at-least-32-characters-long';
process.env.GOOGLE_CLIENT_IDS = '';
