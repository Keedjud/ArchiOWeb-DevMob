import Group from '../models/group.js';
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

let groupCount = 0;

// `members` are the users of the group, at least 3.
export function createGroup(members, overrides = {}) {
  groupCount += 1;
  return Group.create({
    name: `Group ${groupCount}`,
    members: members.map((member) => member.id),
    ...overrides,
  });
}
