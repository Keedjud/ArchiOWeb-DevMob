import express from 'express';
import createError from 'http-errors';

import { authenticate } from '../middlewares/auth.js';
import {
  findOrFail,
  loadFromParams,
  requireIds,
} from '../middlewares/validation.js';
import Exclusion from '../models/exclusion.js';
import Group from '../models/group.js';
import User from '../models/user.js';
import { toExclusion } from '../serializers.js';
import { isMember, requireMember } from '../services/groups.js';

const router = express.Router();

// Every route about exclusions requires a token.
router.use(authenticate);

// Fails with a 422 if the user is the one to exclude (C05).
function refuseOwnExclusion(user, excludedId) {
  if (user._id.equals(excludedId)) {
    throw createError(422, 'You cannot vote for your own exclusion', {
      code: 'OWN_EXCLUSION',
    });
  }
}

// Requests the exclusion of a group member. The authenticated user votes for it.
router.post('/', requireIds('groupId', 'userId'), async function (req, res) {
  const { groupId, userId } = req.body;
  const group = await findOrFail(Group, groupId);
  requireMember(group, req.currentUser);
  refuseOwnExclusion(req.currentUser, userId);

  const excluded = await findOrFail(User, userId);
  if (!isMember(group, excluded._id)) {
    throw createError(422, 'The targeted user must be a member of the group', {
      code: 'TARGET_NOT_A_MEMBER',
    });
  }
  const existing = await Exclusion.exists({
    group: group.id,
    excluded: excluded.id,
  });
  if (existing) {
    throw createError(
      409,
      'This user is already targeted by an exclusion in this group',
      { code: 'EXCLUSION_ALREADY_EXISTS' },
    );
  }

  const exclusion = await Exclusion.create({
    group: group.id,
    excluded: excluded.id,
    votes: [req.currentUser.id],
  });
  await exclusion.populate(['excluded', 'votes']);

  res.status(201).send(toExclusion(exclusion));
});

// Adds the vote of the authenticated user to an exclusion.
router.post('/:id/votes', loadFromParams(Exclusion), async function (req, res) {
  const exclusion = req.loaded;
  const user = req.currentUser;
  requireMember(await findOrFail(Group, exclusion.group), user);
  refuseOwnExclusion(user, exclusion.excluded);
  if (exclusion.votes.some((vote) => vote.equals(user._id))) {
    throw createError(409, 'You have already voted in this exclusion', {
      code: 'ALREADY_VOTED',
    });
  }

  exclusion.votes.push(user._id);
  await exclusion.save();
  await exclusion.populate(['excluded', 'votes']);

  res.status(201).send(toExclusion(exclusion));
});

export default router;
