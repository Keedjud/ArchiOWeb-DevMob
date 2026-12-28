import express from 'express';
import createError from 'http-errors';

import { authenticate } from '../middlewares/auth.js';
import { validationError } from '../middlewares/errors.js';
import {
  findOrFail,
  isObjectId,
  loadFromParams,
  requireIds,
} from '../middlewares/validation.js';
import Group from '../models/group.js';
import User from '../models/user.js';
import { toGroup } from '../serializers.js';
import {
  isExclusionApproved,
  isMember,
  removeMember,
  requireMember,
} from '../services/groups.js';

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

// Lists the groups with their number of members. `?user=` keeps only the groups
// of this user.
router.get('/', async function (req, res) {
  const filter = {};
  if (req.query.user !== undefined) {
    if (!isObjectId(req.query.user)) {
      throw createError(400, 'Invalid value for user', {
        code: 'INVALID_VALUE',
      });
    }
    const user = await findOrFail(User, req.query.user);
    filter.members = user._id;
  }

  const groups = await Group.aggregate([
    { $match: filter },
    { $sort: { name: 1 } },
    {
      $project: {
        _id: 0,
        id: { $toString: '$_id' },
        name: 1,
        memberCount: { $size: '$members' },
      },
    },
  ]);
  res.send(groups);
});

// Returns a group. `?include=members,exclusions` adds the related data.
router.get('/:id', loadFromParams(Group), async function (req, res) {
  const include = req.query.include ? String(req.query.include).split(',') : [];
  if (!include.every((name) => ['members', 'exclusions'].includes(name))) {
    throw createError(400, 'Invalid value for include', {
      code: 'INVALID_VALUE',
    });
  }

  res.send(await toGroup(req.loaded, include));
});

// Renames a group.
router.put('/:id', loadFromParams(Group), async function (req, res) {
  const group = req.loaded;
  requireMember(group, req.currentUser);

  group.name = req.body?.name;
  await group.save();

  res.send(await toGroup(group));
});

// Adds a user to a group.
router.post(
  '/:id/members',
  loadFromParams(Group),
  requireIds('userId'),
  async function (req, res) {
    const group = req.loaded;
    requireMember(group, req.currentUser);

    const user = await findOrFail(User, req.body.userId);
    if (isMember(group, user._id)) {
      throw createError(409, 'This user is already a member of the group', {
        code: 'ALREADY_A_MEMBER',
      });
    }
    group.members.push(user._id);
    await group.save();

    res.status(201).send(await toGroup(group));
  },
);

// Removes a member from a group. Responds 200 with the group, or 204 if the
// group was deleted because it had fewer than 3 members left.
router.delete(
  '/:id/members/:userId',
  loadFromParams(User, 'userId'),
  loadFromParams(Group),
  async function (req, res) {
    const group = req.loaded;
    const { userId } = req.params;
    if (!isMember(group, userId)) {
      throw createError(404, 'This user is not a member of the group', {
        code: 'NOT_FOUND',
      });
    }
    // Members can always leave by themselves. Removing someone else requires an
    // exclusion approved by the majority.
    const leaving = req.currentUser._id.equals(userId);
    if (!leaving && !(await isExclusionApproved(group, userId))) {
      throw createError(403, 'Not enough votes to exclude this user', {
        code: 'EXCLUSION_NOT_ALLOWED',
      });
    }

    const updated = await removeMember(group, userId);
    if (!updated) {
      return res.sendStatus(204);
    }
    res.send(await toGroup(updated));
  },
);

export default router;
