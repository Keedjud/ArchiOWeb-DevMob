import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';
import supertest from 'supertest';

import app from '../app.js';
import Group from '../models/group.js';
import { createGroup, createUser } from './factories.js';
import { bearer, cleanUpDatabase } from './utils.js';

// Three members of the groups of these tests, and a user who is in no group.
let marie;
let bob;
let zoe;
let stranger;

// The members as they appear in a group.
function membersJson(...members) {
  return members.map(({ id, username }) => ({
    id,
    username,
  }));
}

// Builds the unique index before the uniqueness tests run.
before(() => Group.init());
beforeEach(async function () {
  await cleanUpDatabase();
  [marie, bob, zoe, stranger] = await Promise.all([
    createUser(),
    createUser(),
    createUser(),
    createUser(),
  ]);
});

describe('POST /api/v1/groups', function () {
  it('should create a group', async function () {
    const res = await supertest(app)
      .post('/api/v1/groups')
      .set('Authorization', bearer(marie))
      .send({
        name: 'Friends',
        userIds: [marie.id, bob.id, zoe.id],
      })
      .expect(201)
      .expect('Content-Type', /^application\/json/);

    const group = await Group.findOne({ name: 'Friends' });
    assert.deepEqual(res.body, {
      id: group.id,
      name: 'Friends',
      members: membersJson(marie, bob, zoe),
      exclusions: [],
    });
    assert.equal(res.get('Location'), `/api/v1/groups/${group.id}`);
  });

  it('should respond 401 without a token', async function () {
    await supertest(app).post('/api/v1/groups').expect(401);
  });

  it('should respond 404 if a member does not exist', async function () {
    const res = await supertest(app)
      .post('/api/v1/groups')
      .set('Authorization', bearer(marie))
      .send({
        name: 'Friends',
        userIds: [marie.id, bob.id, new mongoose.Types.ObjectId()],
      })
      .expect(404);

    assert.equal(res.body.code, 'NOT_FOUND');
  });

  it('should respond 409 if the name is taken', async function () {
    await createGroup([marie, bob, zoe], { name: 'Friends' });
    const res = await supertest(app)
      .post('/api/v1/groups')
      .set('Authorization', bearer(marie))
      .send({
        name: 'Friends',
        userIds: [marie.id, bob.id, zoe.id],
      })
      .expect(409);

    assert.equal(res.body.code, 'ALREADY_EXISTS');
  });

  it('should respond 422 with fewer than 3 different users', async function () {
    const res = await supertest(app)
      .post('/api/v1/groups')
      .set('Authorization', bearer(marie))
      .send({
        name: 'Friends',
        userIds: [marie.id, bob.id, bob.id],
      })
      .expect(422);

    assert.equal(res.body.code, 'NOT_ENOUGH_USERS');
  });

  it('should respond 422 if the creator is not a member', async function () {
    const res = await supertest(app)
      .post('/api/v1/groups')
      .set('Authorization', bearer(stranger))
      .send({
        name: 'Friends',
        userIds: [marie.id, bob.id, zoe.id],
      })
      .expect(422);

    assert.equal(res.body.code, 'CREATOR_NOT_IN_USERS');
  });

  it('should respond 422 without a name', async function () {
    const res = await supertest(app)
      .post('/api/v1/groups')
      .set('Authorization', bearer(marie))
      .send({ userIds: [marie.id, bob.id, zoe.id] })
      .expect(422);

    assert.deepEqual(Object.keys(res.body.errors), ['name']);
  });

  it('should respond 422 if userIds is not a list of ids', async function () {
    const res = await supertest(app)
      .post('/api/v1/groups')
      .set('Authorization', bearer(marie))
      .send({
        name: 'Friends',
        userIds: [marie.id, 'abc'],
      })
      .expect(422);

    assert.deepEqual(Object.keys(res.body.errors), ['userIds']);
  });
});

after(() => mongoose.disconnect());
