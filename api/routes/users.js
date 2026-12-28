import express from 'express';
import createError from 'http-errors';

import { authenticate } from '../middlewares/auth.js';
import { loadFromParams } from '../middlewares/validation.js';
import Enemy from '../models/enemy.js';
import User from '../models/user.js';
import { toEnemyOfUser } from '../serializers.js';

const router = express.Router();

// Fails with a 403 unless the user loaded from the URL is the authenticated one.
function requireSelf(req, res, next) {
  if (req.loaded.id !== req.currentUser.id) {
    throw createError(403, 'You can only do this with your own account', {
      code: 'USER_MISMATCH',
    });
  }
  next();
}

// Registers a new user. Public: there is no token before registering.
router.post('/', async function (req, res) {
  const { username, password } = req.body ?? {};
  const user = await User.create({
    username,
    password,
  });

  res.status(201).set('Location', `/api/v1/users/${user.id}`).send(user);
});

// Returns the authenticated user.
router.get('/self', authenticate, function (req, res) {
  res.send(req.currentUser);
});

// Returns the public fields of a user.
router.get('/:id', authenticate, loadFromParams(User), function (req, res) {
  res.send(req.loaded);
});

// Changes the username and/or the password of the authenticated user.
router.put(
  '/:id',
  authenticate,
  loadFromParams(User),
  requireSelf,
  async function (req, res) {
    const { username, password } = req.body ?? {};
    const user = req.loaded;
    if (username !== undefined) {
      user.username = username;
    }
    if (password !== undefined) {
      user.password = password;
    }
    await user.save();

    res.send(user);
  },
);

// Lists the enemies of the authenticated user.
router.get(
  '/:id/enemies',
  authenticate,
  loadFromParams(User),
  requireSelf,
  async function (req, res) {
    const user = req.loaded;
    const enemies = await Enemy.find({
      $or: [{ user1: user.id }, { user2: user.id }],
    })
      .sort('createdAt')
      .populate(['user1', 'user2']);

    res.send(enemies.map((enemy) => toEnemyOfUser(enemy, user)));
  },
);

export default router;
