// Builds the JSON of the resources that refer to other ones, with the shapes of
// the schemas of the API documentation. The references must be populated.

// `UserRef` schema.
export function toUserRef(user) {
  return {
    userId: user.id,
    username: user.username,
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
