import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';
import supertest from 'supertest';

import app from '../app.js';
import Exclusion from '../models/exclusion.js';
import { createGroup, createUser } from './factories.js';
import { bearer, cleanUpDatabase } from './utils.js';

// Three members of the group, and a user who is not in it.
let marie;
let bob;
let zoe;
let stranger;
let group;

beforeEach(async function () {
  await cleanUpDatabase();
  [marie, bob, zoe, stranger] = await Promise.all([
    createUser(),
    createUser(),
    createUser(),
    createUser(),
  ]);
  group = await createGroup([marie, bob, zoe]);
});

describe('POST /api/v1/exclusions', function () {
  it('should create an exclusion with the vote of the user', async function () {
    const res = await supertest(app)
      .post('/api/v1/exclusions')
      .set('Authorization', bearer(marie))
      .send({
        groupId: group.id,
        userId: bob.id,
      })
      .expect(201)
      .expect('Content-Type', /^application\/json/);

    const exclusion = await Exclusion.findOne();
    assert.deepEqual(res.body, {
      id: exclusion.id,
      groupId: group.id,
      userId: bob.id,
      username: bob.username,
      votes: [
        {
          userId: marie.id,
          username: marie.username,
        },
      ],
      createdAt: exclusion.createdAt.toISOString(),
    });
  });

  it('should respond 401 without a token', async function () {
    await supertest(app).post('/api/v1/exclusions').expect(401);
  });

  it('should respond 403 if the authenticated user is not a member', async function () {
    const res = await supertest(app)
      .post('/api/v1/exclusions')
      .set('Authorization', bearer(stranger))
      .send({
        groupId: group.id,
        userId: bob.id,
      })
      .expect(403);

    assert.equal(res.body.code, 'NOT_A_MEMBER');
  });

  it('should respond 404 if the group does not exist', async function () {
    await supertest(app)
      .post('/api/v1/exclusions')
      .set('Authorization', bearer(marie))
      .send({
        groupId: new mongoose.Types.ObjectId(),
        userId: bob.id,
      })
      .expect(404);
  });

  it('should respond 409 if an exclusion is already open', async function () {
    await Exclusion.create({
      group: group.id,
      excluded: bob.id,
      votes: [zoe.id],
    });
    const res = await supertest(app)
      .post('/api/v1/exclusions')
      .set('Authorization', bearer(marie))
      .send({
        groupId: group.id,
        userId: bob.id,
      })
      .expect(409);

    assert.equal(res.body.code, 'EXCLUSION_ALREADY_EXISTS');
  });

  it('should respond 422 for your own exclusion', async function () {
    const res = await supertest(app)
      .post('/api/v1/exclusions')
      .set('Authorization', bearer(marie))
      .send({
        groupId: group.id,
        userId: marie.id,
      })
      .expect(422);

    assert.equal(res.body.code, 'OWN_EXCLUSION');
  });

  it('should respond 422 if the targeted user is not a member', async function () {
    const res = await supertest(app)
      .post('/api/v1/exclusions')
      .set('Authorization', bearer(marie))
      .send({
        groupId: group.id,
        userId: stranger.id,
      })
      .expect(422);

    assert.equal(res.body.code, 'TARGET_NOT_A_MEMBER');
  });

  it('should respond 422 if the ids are missing', async function () {
    const res = await supertest(app)
      .post('/api/v1/exclusions')
      .set('Authorization', bearer(marie))
      .send({})
      .expect(422);

    assert.deepEqual(Object.keys(res.body.errors), ['groupId', 'userId']);
  });
});

describe('POST /api/v1/exclusions/:id/votes', function () {
  let exclusion;
  beforeEach(async function () {
    exclusion = await Exclusion.create({
      group: group.id,
      excluded: bob.id,
      votes: [marie.id],
    });
  });

  it('should add the vote of the user', async function () {
    const res = await supertest(app)
      .post(`/api/v1/exclusions/${exclusion.id}/votes`)
      .set('Authorization', bearer(zoe))
      .expect(201)
      .expect('Content-Type', /^application\/json/);

    assert.deepEqual(
      res.body.votes,
      [marie, zoe].map(({ id, username }) => ({
        userId: id,
        username,
      })),
    );
    const stored = await Exclusion.findById(exclusion.id);
    assert.equal(stored.votes.length, 2);
  });

  it('should respond 401 without a token', async function () {
    await supertest(app)
      .post(`/api/v1/exclusions/${exclusion.id}/votes`)
      .expect(401);
  });

  it('should respond 403 if the user is not a member', async function () {
    const res = await supertest(app)
      .post(`/api/v1/exclusions/${exclusion.id}/votes`)
      .set('Authorization', bearer(stranger))
      .expect(403);

    assert.equal(res.body.code, 'NOT_A_MEMBER');
  });

  it('should respond 404 if the exclusion does not exist', async function () {
    await supertest(app)
      .post(`/api/v1/exclusions/${new mongoose.Types.ObjectId()}/votes`)
      .set('Authorization', bearer(zoe))
      .expect(404);
  });

  it('should respond 409 if the user has already voted', async function () {
    const res = await supertest(app)
      .post(`/api/v1/exclusions/${exclusion.id}/votes`)
      .set('Authorization', bearer(marie))
      .expect(409);

    assert.equal(res.body.code, 'ALREADY_VOTED');
  });

  it('should respond 422 for your own exclusion', async function () {
    const res = await supertest(app)
      .post(`/api/v1/exclusions/${exclusion.id}/votes`)
      .set('Authorization', bearer(bob))
      .expect(422);

    assert.equal(res.body.code, 'OWN_EXCLUSION');
  });
});

after(() => mongoose.disconnect());
