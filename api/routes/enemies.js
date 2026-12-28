import express from 'express';

import { authenticate } from '../middlewares/auth.js';
import { requireIds } from '../middlewares/validation.js';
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

export default router;
