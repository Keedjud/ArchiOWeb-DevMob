// All the configuration of the API, read from environment variables.
// Every other file imports its settings from here instead of reading
// process.env directly.

export const env = process.env.NODE_ENV ?? 'development';

export const port = parseInt(process.env.PORT ?? '3000', 10);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error(`PORT must be a port number, got "${process.env.PORT}"`);
}

// Cost of the bcrypt password hashes. Kept low in tests so that they stay fast.
export const bcryptCost = env === 'test' ? 4 : 10;

export const databaseUrl =
  process.env.DATABASE_URL ?? 'mongodb://127.0.0.1/bomb';

// How long a user stays logged in.
export const jwtLifetime = '30d';

// Secret used to sign authentication tokens. It is mandatory in production:
// a default secret there would let anyone forge tokens.
export const jwtSecret =
  process.env.JWT_SECRET ??
  (env === 'production'
    ? undefined
    : 'dev-only-secret-never-use-in-production');
if (!jwtSecret) {
  throw new Error('JWT_SECRET must be set in production');
}
