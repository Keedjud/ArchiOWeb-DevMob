import { randomUUID } from 'node:crypto';

import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

import { jwtSecret } from '../config.js';

// Creates the Authorization header of a user. `options` overrides the options
// of the token (e.g. its expiry).
export function bearer(user, options = {}) {
  const token = jwt.sign({ sub: user.id }, jwtSecret, {
    expiresIn: '7d',
    jwtid: randomUUID(),
    ...options,
  });
  return `Bearer ${token}`;
}

// Wipes every collection so that each test starts from an empty database.
export async function cleanUpDatabase() {
  // Refuse to wipe a database that is not meant for tests.
  if (!mongoose.connection.name.endsWith('-test')) {
    throw new Error(
      `Refusing to clean up database ${mongoose.connection.name}`,
    );
  }

  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) =>
      collection.deleteMany({}),
    ),
  );
}
