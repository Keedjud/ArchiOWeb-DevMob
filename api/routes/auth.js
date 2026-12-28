import { randomUUID } from 'node:crypto';

import express from 'express';
import createError from 'http-errors';
import jwt from 'jsonwebtoken';

import { jwtLifetime, jwtSecret } from '../config.js';
import { authenticate } from '../middlewares/auth.js';
import { validationError } from '../middlewares/errors.js';
import RevokedToken from '../models/revoked-token.js';
import User from '../models/user.js';

const router = express.Router();

// Checks the credentials and returns a token to send as a Bearer token.
router.post('/login', async function (req, res) {
  const { username, password } = req.body ?? {};
  const errors = {};
  if (typeof username !== 'string' || !username) {
    errors.username = 'The username is required';
  }
  if (typeof password !== 'string' || !password) {
    errors.password = 'The password is required';
  }
  if (Object.keys(errors).length > 0) {
    throw validationError(errors);
  }

  // Same answer in both cases, so as not to reveal which usernames exist.
  const user = await User.findOne({ username });
  if (!user || !(await user.checkPassword(password))) {
    throw createError(401, 'Invalid username or password', {
      code: 'INVALID_CREDENTIALS',
    });
  }

  // The unique id of the token (`jti` claim) makes it possible to revoke it.
  const token = jwt.sign({ sub: user.id }, jwtSecret, {
    expiresIn: jwtLifetime,
    jwtid: randomUUID(),
  });
  res.send({ token });
});

// Revokes the token of the request: it is refused from now on.
router.get('/logout', authenticate, async function (req, res) {
  const { jti, exp } = req.tokenPayload;
  await RevokedToken.create({
    jti,
    // `exp` is in seconds, a Date is in milliseconds.
    expiresAt: new Date(exp * 1000),
  });

  res.sendStatus(204);
});

export default router;
