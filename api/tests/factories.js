import User from '../models/user.js';

// Helpers that create valid documents for the tests. Each one accepts
// overrides for the fields a test cares about.

let userCount = 0;

export function createUser(overrides = {}) {
  userCount += 1;
  return User.create({
    username: `user${userCount}`,
    password: 'password123',
    ...overrides,
  });
}
