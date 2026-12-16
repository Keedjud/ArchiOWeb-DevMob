import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';

import { databaseUrl } from '../../config.js';
import Exclusion from '../../models/exclusion.js';
import Group from '../../models/group.js';
import { createUser } from '../factories.js';
import { cleanUpDatabase } from '../utils.js';

let users;
let group;

before(async function () {
  await mongoose.connect(databaseUrl);
  // Builds the unique index before the uniqueness tests run.
  await Exclusion.init();
});

beforeEach(async function () {
  await cleanUpDatabase();
  users = await Promise.all([createUser(), createUser(), createUser()]);
  group = await Group.create({
    name: 'Rivals',
    members: users,
  });
});

describe('Exclusion model', function () {
  it('should create an exclusion with votes', async function () {
    const [excluded, voter] = users;
    const exclusion = await Exclusion.create({
      group: group.id,
      excluded: excluded.id,
      votes: [voter.id],
    });

    assert.equal(exclusion.votes.length, 1);
    assert.ok(exclusion.createdAt instanceof Date);
  });

  it('should start with no votes', async function () {
    const exclusion = await Exclusion.create({
      group: group.id,
      excluded: users[0].id,
    });

    assert.deepEqual([...exclusion.votes], []);
  });

  it('should require the group and the excluded member', async function () {
    await assert.rejects(Exclusion.create({ excluded: users[0].id }), {
      name: 'ValidationError',
    });
    await assert.rejects(Exclusion.create({ group: group.id }), {
      name: 'ValidationError',
    });
  });

  it('should refuse a vote for your own exclusion', async function () {
    const [excluded] = users;
    await assert.rejects(
      Exclusion.create({
        group: group.id,
        excluded: excluded.id,
        votes: [excluded.id],
      }),
      { name: 'ValidationError' },
    );
  });

  it('should refuse the same vote twice', async function () {
    const [excluded, voter] = users;
    await assert.rejects(
      Exclusion.create({
        group: group.id,
        excluded: excluded.id,
        votes: [voter.id, voter.id],
      }),
      { name: 'ValidationError' },
    );
  });

  it('should allow only one open exclusion per member of a group', async function () {
    await Exclusion.create({ group: group.id, excluded: users[0].id });

    await assert.rejects(
      Exclusion.create({ group: group.id, excluded: users[0].id }),
      { code: 11000 },
    );
  });

  it('should allow exclusions of other members or in other groups', async function () {
    const otherGroup = await Group.create({
      name: 'Others',
      members: users,
    });

    await Exclusion.create({ group: group.id, excluded: users[0].id });
    await Exclusion.create({ group: group.id, excluded: users[1].id });
    await Exclusion.create({ group: otherGroup.id, excluded: users[0].id });
  });

  it('should have an id and no __v in the JSON', async function () {
    const exclusion = await Exclusion.create({
      group: group.id,
      excluded: users[0].id,
    });
    const json = exclusion.toJSON();

    assert.equal(typeof json.id, 'string');
    assert.equal(json._id, undefined);
    assert.equal(json.__v, undefined);
  });
});

after(() => mongoose.disconnect());
