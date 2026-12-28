// Builds the JSON of the resources that refer to other ones, with the shapes of
// the schemas of the API documentation. The references must be populated.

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
