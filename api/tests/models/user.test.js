import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';

import { databaseUrl } from '../../config.js';
import User from '../../models/user.js';
import { createUser } from '../factories.js';
import { cleanUpDatabase } from '../utils.js';

before(async function () {
  await mongoose.connect(databaseUrl);
  // Builds the unique index before the uniqueness test runs.
  await User.init();
});
beforeEach(cleanUpDatabase);

describe('User model', function () {
  describe('username', function () {
    it('should be required', async function () {
      await assert.rejects(createUser({ username: undefined }), {
        name: 'ValidationError',
      });
    });

    it('should be between 3 and 30 characters', async function () {
      await assert.rejects(createUser({ username: 'ab' }), {
        name: 'ValidationError',
      });
      await assert.rejects(createUser({ username: 'a'.repeat(31) }), {
        name: 'ValidationError',
      });
      await createUser({ username: 'abc' });
      await createUser({ username: 'a'.repeat(30) });
    });

    it('should be unique', async function () {
      await createUser({ username: 'bomber' });
      await assert.rejects(createUser({ username: 'bomber' }), {
        code: 11000,
      });
    });
  });

  describe('password', function () {
    it('should be required', async function () {
      await assert.rejects(createUser({ password: undefined }), {
        name: 'ValidationError',
      });
    });

    it('should be hashed before saving', async function () {
      const user = await createUser({ password: 'secret-password' });
      const stored = await User.findById(user.id);

      assert.notEqual(stored.password, 'secret-password');
      assert.match(stored.password, /^\$2b\$/);
      assert.equal(await stored.checkPassword('secret-password'), true);
      assert.equal(await stored.checkPassword('wrong-password'), false);
    });

    it('should be hashed again when changed, but not on other changes', async function () {
      const user = await createUser({ password: 'first-password' });
      const firstHash = user.password;

      user.username = 'renamed';
      await user.save();
      assert.equal(user.password, firstHash);

      user.password = 'second-password';
      await user.save();
      assert.notEqual(user.password, firstHash);
      assert.equal(await user.checkPassword('second-password'), true);
    });

    it('should never appear in the JSON', async function () {
      const user = await createUser({ username: 'visible' });
      const json = user.toJSON();

      assert.equal(json.password, undefined);
      assert.deepEqual(Object.keys(json).sort(), [
        'createdAt',
        'id',
        'username',
      ]);
      assert.equal(json.id, user._id.toString());
    });
  });

  it('should set createdAt automatically', async function () {
    const before = new Date();
    const user = await createUser();

    assert.ok(user.createdAt instanceof Date);
    assert.ok(user.createdAt >= before);
  });
});

after(() => mongoose.disconnect());
