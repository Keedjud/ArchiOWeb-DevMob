import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';

import { databaseUrl } from '../../config.js';
import Bomb from '../../models/bomb.js';
import Group from '../../models/group.js';
import { createUser } from '../factories.js';
import { cleanUpDatabase } from '../utils.js';

// [longitude, latitude] of a place in Yverdon-les-Bains, and of a place
// about 100 m further north.
const here = [6.6413, 46.7785];
const farther = [6.6413, 46.7794];

let owner;

before(async function () {
  await mongoose.connect(databaseUrl);
  // Builds the 2dsphere index before the geographic tests run.
  await Bomb.init();
});

beforeEach(async function () {
  await cleanUpDatabase();
  owner = await createUser();
});

describe('Bomb model', function () {
  it('should create a bomb that is not placed yet', async function () {
    const bomb = await Bomb.create({ message: 'Boom', owner: owner.id });

    assert.equal(bomb.message, 'Boom');
    assert.ok(bomb.createdAt instanceof Date);
    assert.equal(bomb.group, undefined);
    assert.equal(bomb.placement, undefined);
    assert.equal(bomb.explosion, undefined);
  });

  it('should require a message and an owner', async function () {
    await assert.rejects(Bomb.create({ owner: owner.id }), {
      name: 'ValidationError',
    });
    await assert.rejects(Bomb.create({ message: 'Boom' }), {
      name: 'ValidationError',
    });
  });

  it('may target a group', async function () {
    const members = await Promise.all([owner, createUser(), createUser()]);
    const group = await Group.create({
      name: 'Rivals',
      members,
    });
    const bomb = await Bomb.create({
      message: 'Boom',
      owner: owner.id,
      group: group.id,
    });

    assert.ok(bomb.group.equals(group.id));
  });

  describe('placement', function () {
    it('should store the location, not armed by default', async function () {
      const bomb = await Bomb.create({
        message: 'Boom',
        owner: owner.id,
        placement: { location: { coordinates: here } },
      });

      assert.ok(bomb.placement.at instanceof Date);
      assert.equal(bomb.placement.location.type, 'Point');
      assert.deepEqual([...bomb.placement.location.coordinates], here);
      assert.equal(bomb.placement.armed, false);
    });

    it('should require a location', async function () {
      await assert.rejects(
        Bomb.create({
          message: 'Boom',
          owner: owner.id,
          placement: { armed: false },
        }),
        { name: 'ValidationError' },
      );
    });

    it('should refuse invalid coordinates', async function () {
      for (const coordinates of [[6.6], [200, 46], [6.6, 95], [1, 2, 3]]) {
        await assert.rejects(
          Bomb.create({
            message: 'Boom',
            owner: owner.id,
            placement: { location: { coordinates } },
          }),
          { name: 'ValidationError' },
          `accepted ${coordinates}`,
        );
      }
    });

    it('should find the placed bombs near a position', async function () {
      const near = await Bomb.create({
        message: 'Near',
        owner: owner.id,
        placement: { location: { coordinates: here } },
      });
      await Bomb.create({
        message: 'Far',
        owner: owner.id,
        placement: { location: { coordinates: farther } },
      });
      await Bomb.create({ message: 'Not placed', owner: owner.id });

      const found = await Bomb.find({
        'placement.location': {
          $near: {
            $geometry: { type: 'Point', coordinates: here },
            $maxDistance: 20,
          },
        },
      });

      assert.deepEqual(
        found.map((bomb) => bomb.id),
        [near.id],
      );
    });
  });

  describe('explosion', function () {
    it('should store the victim, not notified by default', async function () {
      const victim = await createUser();
      const bomb = await Bomb.create({
        message: 'Boom',
        owner: owner.id,
        explosion: { victim: victim.id },
      });

      assert.ok(bomb.explosion.at instanceof Date);
      assert.ok(bomb.explosion.victim.equals(victim.id));
      assert.equal(bomb.explosion.ownerNotified, false);
      assert.equal(bomb.explosion.victimNotified, false);
    });

    it('should require a victim', async function () {
      await assert.rejects(
        Bomb.create({
          message: 'Boom',
          owner: owner.id,
          explosion: { ownerNotified: false },
        }),
        { name: 'ValidationError' },
      );
    });
  });

  it('should have an id and no __v nor targets in the JSON', async function () {
    const json = (
      await Bomb.create({ message: 'Boom', owner: owner.id })
    ).toJSON();

    assert.equal(typeof json.id, 'string');
    assert.equal(json._id, undefined);
    assert.equal(json.__v, undefined);
    assert.equal(json.targets, undefined);
  });
});

after(() => mongoose.disconnect());
