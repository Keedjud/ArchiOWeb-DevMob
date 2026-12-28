import express from 'express';
import createError from 'http-errors';

import { authenticate } from '../middlewares/auth.js';
import { loadFromParams, requireIds } from '../middlewares/validation.js';
import Enemy from '../models/enemy.js';
import { toEnemy } from '../serializers.js';
import { createEnemy } from '../services/enemies.js';

const router = express.Router();

// Every route about enemies requires a token.
router.use(authenticate);

// Creates an enmity link between the authenticated user and another one.
router.post('/', requireIds('userId'), async function (req, res) {
  const enemy = await createEnemy(req.currentUser, req.body.userId);

  res
    .status(201)
    .set('Location', `/api/v1/enemies/${enemy.id}`)
    .send(toEnemy(enemy));
});

// Deletes an enmity link. Each of its two users can do it.
router.delete('/:id', loadFromParams(Enemy), async function (req, res) {
  const enemy = req.loaded;
  const userId = req.currentUser._id;
  if (!enemy.user1.equals(userId) && !enemy.user2.equals(userId)) {
    throw createError(403, 'You are not part of this enmity link', {
      code: 'NOT_PART_OF_LINK',
    });
  }
  await enemy.deleteOne();

  res.sendStatus(204);
});

export default router;
