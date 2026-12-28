import createError from 'http-errors';

import Exclusion from '../models/exclusion.js';
import Group from '../models/group.js';

// Tells whether a user is in a group whose members are not populated.
export function isMember(group, userId) {
  return group.members.some((member) => member.equals(userId));
}

// Fails with a 403 unless the user is a member of the group.
export function requireMember(group, user) {
  if (!isMember(group, user._id)) {
    throw createError(403, 'Only a member of the group can do this', {
      code: 'NOT_A_MEMBER',
    });
  }
}

// Removes a member from a group, with everything that depends on it.
// Returns the updated group, or null if the group was deleted because it had
// fewer than 3 members left.
export async function removeMember(group, userId) {
  const updated = await Group.findByIdAndUpdate(
    group._id,
    { $pull: { members: userId } },
    { returnDocument: 'after' },
  );

  if (updated.members.length < 3) {
    await Exclusion.deleteMany({ group: group._id });
    await updated.deleteOne();
    return null;
  }

  // The exclusion of the removed member is over, and their votes for the other
  // exclusions no longer count. An exclusion without votes does not exist (C05).
  await Exclusion.deleteMany({
    group: group._id,
    excluded: userId,
  });
  await Exclusion.updateMany(
    { group: group._id },
    { $pull: { votes: userId } },
  );
  await Exclusion.deleteMany({
    group: group._id,
    votes: { $size: 0 },
  });

  return updated;
}

// Tells whether more than half of the members voted to exclude this one.
export async function isExclusionApproved(group, userId) {
  const exclusion = await Exclusion.findOne({
    group: group._id,
    excluded: userId,
  });
  return (
    Boolean(exclusion) && exclusion.votes.length > group.members.length / 2
  );
}
