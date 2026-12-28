import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';

import { databaseUrl } from '../../config.js';
import Exclusion from '../../models/exclusion.js';
import Group from '../../models/group.js';
import { removeMember } from '../../services/groups.js';
import { createGroup, createUser } from '../factories.js';
import { cleanUpDatabase } from '../utils.js';

let marie;
let bob;
let zoe;
let leo;

before(() => mongoose.connect(databaseUrl));
beforeEach(async function () {
  await cleanUpDatabase();
  [marie, bob, zoe, leo] = await Promise.all([
    createUser(),
    createUser(),
    createUser(),
    createUser(),
  ]);
});

function createExclusion(group, excluded, votes) {
  return Exclusion.create({
    group: group.id,
    excluded: excluded.id,
    votes: votes.map((voter) => voter.id),
  });
}

describe('removeMember', function () {
  it('should remove the member', async function () {
    const group = await createGroup([marie, bob, zoe, leo]);
    const updated = await removeMember(group, bob._id);

    const ids = updated.members.map((member) => member.toString());
    assert.deepEqual(ids, [marie.id, zoe.id, leo.id]);
    assert.equal((await Group.findById(group.id)).members.length, 3);
  });

  it('should delete the exclusion of the member', async function () {
    const group = await createGroup([marie, bob, zoe, leo]);
    await createExclusion(group, bob, [marie]);
    await removeMember(group, bob._id);

    assert.equal(await Exclusion.countDocuments(), 0);
  });

  it('should remove the votes of the member', async function () {
    const group = await createGroup([marie, bob, zoe, leo]);
    const exclusion = await createExclusion(group, zoe, [marie, bob]);
    await removeMember(group, bob._id);

    const { votes } = await Exclusion.findById(exclusion.id);
    assert.deepEqual(
      votes.map((vote) => vote.toString()),
      [marie.id],
    );
  });

  it('should delete an exclusion that has no votes left', async function () {
    const group = await createGroup([marie, bob, zoe, leo]);
    await createExclusion(group, zoe, [bob]);
    await removeMember(group, bob._id);

    assert.equal(await Exclusion.countDocuments(), 0);
  });

  it('should delete a group with fewer than 3 members left, and its exclusions', async function () {
    const group = await createGroup([marie, bob, zoe]);
    await createExclusion(group, zoe, [marie]);
    const updated = await removeMember(group, bob._id);

    assert.equal(updated, null);
    assert.equal(await Group.countDocuments(), 0);
    assert.equal(await Exclusion.countDocuments(), 0);
  });

  it('should not touch the other groups', async function () {
    const group = await createGroup([marie, bob, zoe]);
    const other = await createGroup([marie, bob, zoe]);
    await createExclusion(other, bob, [marie]);
    await createExclusion(other, zoe, [bob]);
    await removeMember(group, bob._id);

    assert.equal((await Group.findById(other.id)).members.length, 3);
    assert.equal(await Exclusion.countDocuments({ group: other.id }), 2);
  });
});

after(() => mongoose.disconnect());
