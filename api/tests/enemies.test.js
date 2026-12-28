import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';
import supertest from 'supertest';

import app from '../app.js';
import Enemy from '../models/enemy.js';
import { createUser } from './factories.js';
import { bearer, cleanUpDatabase } from './utils.js';

let user;
let other;

beforeEach(async function () {
  await cleanUpDatabase();
  [user, other] = await Promise.all([createUser(), createUser()]);
});

describe('POST /api/v1/enemies', function () {
  it('should make two users enemies', async function () {
    const res = await supertest(app)
      .post('/api/v1/enemies')
      .set('Authorization', bearer(user))
      .send({ userId: other.id })
      .expect(201)
      .expect('Content-Type', /^application\/json/);

    const enemy = await Enemy.findOne();
    assert.equal(res.get('Location'), `/api/v1/enemies/${enemy.id}`);
    assert.equal(res.body.id, enemy.id);
    // The order of the two users depends on their ids.
    const byUsername = (a, b) => a.username.localeCompare(b.username);
    assert.deepEqual(
      [res.body.user1, res.body.user2].sort(byUsername),
      [user, other]
        .map(({ id, username }) => ({
          userId: id,
          username,
        }))
        .sort(byUsername),
    );
  });

  it('should respond 401 without a token', async function () {
    await supertest(app)
      .post('/api/v1/enemies')
      .send({ userId: other.id })
      .expect(401);
  });

  it('should respond 404 if the user does not exist', async function () {
    const res = await supertest(app)
      .post('/api/v1/enemies')
      .set('Authorization', bearer(user))
      .send({ userId: new mongoose.Types.ObjectId() })
      .expect(404);

    assert.equal(res.body.code, 'NOT_FOUND');
  });

  it('should respond 409 if the link exists in the other direction', async function () {
    await Enemy.create({
      user1: other.id,
      user2: user.id,
    });
    const res = await supertest(app)
      .post('/api/v1/enemies')
      .set('Authorization', bearer(user))
      .send({ userId: other.id })
      .expect(409);

    assert.equal(res.body.code, 'ENEMY_ALREADY_EXISTS');
  });

  it('should respond 422 for yourself', async function () {
    const res = await supertest(app)
      .post('/api/v1/enemies')
      .set('Authorization', bearer(user))
      .send({ userId: user.id })
      .expect(422);

    assert.equal(res.body.code, 'CANNOT_BE_OWN_ENEMY');
  });

  it('should respond 422 if userId is not a valid id', async function () {
    const res = await supertest(app)
      .post('/api/v1/enemies')
      .set('Authorization', bearer(user))
      .send({ userId: 'abc' })
      .expect(422);

    assert.deepEqual(Object.keys(res.body.errors), ['userId']);
  });
});

after(() => mongoose.disconnect());
