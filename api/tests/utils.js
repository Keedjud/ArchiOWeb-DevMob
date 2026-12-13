import mongoose from 'mongoose';

// Wipes every collection so that each test starts from an empty database.
export async function cleanUpDatabase() {
  // Refuse to wipe a database that is not meant for tests.
  if (!mongoose.connection.name.endsWith('-test')) {
    throw new Error(
      `Refusing to clean up database ${mongoose.connection.name}`,
    );
  }

  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) =>
      collection.deleteMany({}),
    ),
  );
}
