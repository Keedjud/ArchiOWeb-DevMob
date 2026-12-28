import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';

import { databaseUrl } from '../../config.js';
import Enemy from '../../models/enemy.js';
import { createUser } from '../factories.js';
import { cleanUpDatabase } from '../utils.js';

before(async function () {
  await mongoose.connect(databaseUrl);
  // Builds the unique index before the uniqueness tests run.
  await Enemy.init();
});
beforeEach(cleanUpDatabase);

describe('Enemy model', function () {
  it('should link two users', async function () {
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    const enemy = await Enemy.create({ user1: alice.id, user2: bob.id });

    const ids = [enemy.user1.toString(), enemy.user2.toString()];
    assert.deepEqual(ids.sort(), [alice.id, bob.id].sort());
  });

  it('should require both users', async function () {
    const user = await createUser();
    await assert.rejects(Enemy.create({ user1: user.id }), {
      name: 'ValidationError',
    });
    await assert.rejects(Enemy.create({ user2: user.id }), {
      name: 'ValidationError',
    });
  });

  it('should refuse a user as their own enemy', async function () {
    const user = await createUser();
    await assert.rejects(Enemy.create({ user1: user.id, user2: user.id }), {
      name: 'ValidationError',
    });
  });

  it('should refuse the same pair twice', async function () {
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    await Enemy.create({ user1: alice.id, user2: bob.id });

    await assert.rejects(Enemy.create({ user1: alice.id, user2: bob.id }), {
      code: 11000,
    });
  });

  it('should refuse the same pair in the other order', async function () {
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    await Enemy.create({ user1: alice.id, user2: bob.id });

    await assert.rejects(Enemy.create({ user1: bob.id, user2: alice.id }), {
      code: 11000,
    });
  });

  it('should have an id and no __v in the JSON', async function () {
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    const json = (
      await Enemy.create({ user1: alice.id, user2: bob.id })
    ).toJSON();

    assert.equal(typeof json.id, 'string');
    assert.equal(json._id, undefined);
    assert.equal(json.__v, undefined);
  });
});

after(() => mongoose.disconnect());
