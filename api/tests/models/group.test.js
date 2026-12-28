import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';

import { databaseUrl } from '../../config.js';
import Group from '../../models/group.js';
import { createUser } from '../factories.js';
import { cleanUpDatabase } from '../utils.js';

function createUsers(count) {
  return Promise.all(Array.from({ length: count }, () => createUser()));
}

before(async function () {
  await mongoose.connect(databaseUrl);
  // Builds the unique index before the uniqueness test runs.
  await Group.init();
});
beforeEach(cleanUpDatabase);

describe('Group model', function () {
  it('should create a group with 3 members', async function () {
    const users = await createUsers(3);
    const group = await Group.create({ name: 'Rivals', members: users });

    assert.equal(group.name, 'Rivals');
    assert.equal(group.members.length, 3);
  });

  describe('name', function () {
    it('should be required', async function () {
      const users = await createUsers(3);
      await assert.rejects(Group.create({ members: users }), {
        name: 'ValidationError',
      });
    });

    it('should be unique', async function () {
      const users = await createUsers(3);
      await Group.create({ name: 'Rivals', members: users });

      await assert.rejects(Group.create({ name: 'Rivals', members: users }), {
        code: 11000,
      });
    });
  });

  describe('members', function () {
    it('should be at least 3 at creation', async function () {
      const users = await createUsers(2);
      await assert.rejects(
        Group.create({ name: 'Too small', members: users }),
        { name: 'ValidationError' },
      );
    });

    it('may drop below 3 after creation', async function () {
      const users = await createUsers(3);
      const group = await Group.create({ name: 'Rivals', members: users });

      group.members.pull(users[0].id);
      await group.save();
      assert.equal(group.members.length, 2);
    });

    it('should not contain the same user twice', async function () {
      const [alice, bob] = await createUsers(2);
      await assert.rejects(
        Group.create({ name: 'Twins', members: [alice, bob, alice] }),
        { name: 'ValidationError' },
      );
    });
  });

  it('should have an id and no __v in the JSON', async function () {
    const users = await createUsers(3);
    const json = (
      await Group.create({ name: 'Rivals', members: users })
    ).toJSON();

    assert.equal(typeof json.id, 'string');
    assert.equal(json._id, undefined);
    assert.equal(json.__v, undefined);
  });
});

after(() => mongoose.disconnect());
