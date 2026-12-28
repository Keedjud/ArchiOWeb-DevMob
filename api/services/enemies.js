import createError from 'http-errors';

import { findOrFail } from '../middlewares/validation.js';
import Enemy from '../models/enemy.js';
import User from '../models/user.js';

// Makes two users enemies. Kept out of the route because the face-to-face bump
// (WebSocket) creates enemies with the same rules.
export async function createEnemy(user, otherId) {
  if (user._id.equals(otherId)) {
    throw createError(422, 'You cannot be your own enemy', {
      code: 'CANNOT_BE_OWN_ENEMY',
    });
  }
  const other = await findOrFail(User, otherId);

  // The model stores a pair in a fixed order: look for both orders.
  const existing = await Enemy.exists({
    user1: { $in: [user.id, other.id] },
    user2: { $in: [user.id, other.id] },
  });
  if (existing) {
    throw createError(409, 'These users are already enemies', {
      code: 'ENEMY_ALREADY_EXISTS',
    });
  }

  const enemy = await Enemy.create({
    user1: user.id,
    user2: other.id,
  });
  return enemy.populate(['user1', 'user2']);
}
