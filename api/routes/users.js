import express from 'express';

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

export default router;
