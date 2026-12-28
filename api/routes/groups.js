import express from 'express';
import createError from 'http-errors';

import { authenticate } from '../middlewares/auth.js';
import { validationError } from '../middlewares/errors.js';
import { isObjectId } from '../middlewares/validation.js';
import Group from '../models/group.js';
import User from '../models/user.js';
import { toGroup } from '../serializers.js';

const router = express.Router();

// Every route about groups requires a token.
router.use(authenticate);

// Creates a group with its first members, including the authenticated user.
router.post('/', async function (req, res) {
  const { name, userIds } = req.body ?? {};
  if (!Array.isArray(userIds) || !userIds.every(isObjectId)) {
    throw validationError({ userIds: 'userIds must be a list of valid ids' });
  }

  // The same id given twice counts only once.
  const memberIds = [...new Set(userIds.map((id) => id.toLowerCase()))];
  if (memberIds.length < 3) {
    throw createError(422, 'A group needs at least 3 users', {
      code: 'NOT_ENOUGH_USERS',
    });
  }
  if (!memberIds.includes(req.currentUser.id)) {
    throw createError(422, 'The creator must be part of the group', {
      code: 'CREATOR_NOT_IN_USERS',
    });
  }
  if ((await User.countDocuments({ _id: memberIds })) < memberIds.length) {
    throw createError(404, 'User not found', { code: 'NOT_FOUND' });
  }

  const group = await Group.create({
    name,
    members: memberIds,
  });

  res
    .status(201)
    .set('Location', `/api/v1/groups/${group.id}`)
    .send(await toGroup(group));
});

export default router;
