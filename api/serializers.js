// Builds the JSON of the resources that refer to other ones, with the shapes of
// the schemas of the API documentation. The references must be populated.

import Exclusion from './models/exclusion.js';

// `UserRef` schema.
export function toUserRef(user) {
  return {
    userId: user.id,
    username: user.username,
  };
}

// `EnemyOfUser` schema: the link as seen by one of its two users.
export function toEnemyOfUser(enemy, user) {
  const other = enemy.user1._id.equals(user._id) ? enemy.user2 : enemy.user1;
  return {
    enemyId: enemy.id,
    ...toUserRef(other),
  };
}

// `Enemy` schema.
export function toEnemy(enemy) {
  return {
    id: enemy.id,
    user1: toUserRef(enemy.user1),
    user2: toUserRef(enemy.user2),
  };
}

// `ExclusionDetail` schema.
export function toExclusion(exclusion) {
  return {
    id: exclusion.id,
    groupId: exclusion.group.toString(),
    ...toUserRef(exclusion.excluded),
    votes: exclusion.votes.map(toUserRef),
    createdAt: exclusion.createdAt,
  };
}

// `GroupDetail` schema: a group with the related data listed in `include`.
// With both of them (the default), this is also the `GroupFull` schema.
export async function toGroup(group, include = ['members', 'exclusions']) {
  const json = {
    id: group.id,
    name: group.name,
  };

  if (include.includes('members')) {
    await group.populate('members');
    json.members = group.members.map((member) => ({
      id: member.id,
      username: member.username,
    }));
  }

  if (include.includes('exclusions')) {
    const exclusions = await Exclusion.find({ group: group.id })
      .sort('createdAt')
      .populate(['excluded', 'votes']);
    json.exclusions = exclusions.map(toExclusion);
  }

  return json;
}
