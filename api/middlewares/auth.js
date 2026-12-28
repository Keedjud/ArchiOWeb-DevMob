import createError from 'http-errors';
import jwt from 'jsonwebtoken';

import { jwtSecret } from '../config.js';
import RevokedToken from '../models/revoked-token.js';
import User from '../models/user.js';

// Lets a request through only with a valid Bearer token, and stores for the
// next handlers the user in `req.currentUser` and the content of the token in
// `req.tokenPayload`.
export async function authenticate(req, res, next) {
  const match = req.get('Authorization')?.match(/^Bearer (.+)$/i);
  if (!match) {
    throw unauthorized(res, 'A bearer token is required');
  }

  let payload;
  try {
    payload = jwt.verify(match[1], jwtSecret);
  } catch {
    throw unauthorized(res, 'Your token is invalid or has expired');
  }

  if (await RevokedToken.exists({ jti: payload.jti })) {
    throw unauthorized(res, 'Your token has been revoked');
  }

  // The account may have been deleted since the token was created.
  const user = await User.findById(payload.sub);
  if (!user) {
    throw unauthorized(res, 'Your account no longer exists');
  }

  req.currentUser = user;
  req.tokenPayload = payload;
  next();
}

function unauthorized(res, message) {
  // A 401 response must tell the client how to authenticate.
  res.set('WWW-Authenticate', 'Bearer');
  return createError(401, message, { code: 'UNAUTHORIZED' });
}
