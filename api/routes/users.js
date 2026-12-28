import express from 'express';

import { authenticate } from '../middlewares/auth.js';
import { loadFromParams } from '../middlewares/validation.js';
import User from '../models/user.js';

const router = express.Router();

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

export default router;
