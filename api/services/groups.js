import createError from 'http-errors';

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
