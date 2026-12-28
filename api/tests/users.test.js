import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';
import supertest from 'supertest';

import app from '../app.js';
import Enemy from '../models/enemy.js';
import RevokedToken from '../models/revoked-token.js';
import User from '../models/user.js';
import { createUser } from './factories.js';
import { bearer, cleanUpDatabase } from './utils.js';

// Builds the unique index before the uniqueness tests run.
before(() => User.init());
beforeEach(cleanUpDatabase);

describe('POST /api/v1/users', function () {
  it('should create a user', async function () {
    const res = await supertest(app)
      .post('/api/v1/users')
      .send({
        username: 'marie',
        password: 'password123',
      })
      .expect(201)
      .expect('Content-Type', /^application\/json/);

    const user = await User.findOne({ username: 'marie' });
    assert.deepEqual(res.body, {
      id: user.id,
      username: 'marie',
      createdAt: user.createdAt.toISOString(),
    });
    assert.equal(res.get('Location'), `/api/v1/users/${user.id}`);
    assert.equal(await user.checkPassword('password123'), true);
  });

  it('should respond 422 with an error for each invalid field', async function () {
    const res = await supertest(app)
      .post('/api/v1/users')
      .send({ username: '' })
      .expect(422);

    assert.equal(res.body.code, 'VALIDATION_FAILED');
    assert.deepEqual(Object.keys(res.body.errors).sort(), [
      'password',
      'username',
    ]);
    assert.equal(await User.countDocuments(), 0);
  });

  it('should respond 422 without a body', async function () {
    const res = await supertest(app).post('/api/v1/users').expect(422);
    assert.equal(res.body.code, 'VALIDATION_FAILED');
  });

  it('should respond 409 if the username is taken', async function () {
    await createUser({ username: 'marie' });
    const res = await supertest(app)
      .post('/api/v1/users')
      .send({
        username: 'marie',
        password: 'password123',
      })
      .expect(409);

    assert.equal(res.body.code, 'ALREADY_EXISTS');
  });
});

// This route is also the one that tests the authentication middleware.
describe('GET /api/v1/users/self', function () {
  let user;
  beforeEach(async function () {
    user = await createUser();
  });

  it('should return the authenticated user', async function () {
    const res = await supertest(app)
      .get('/api/v1/users/self')
      .set('Authorization', bearer(user))
      .expect(200)
      .expect('Content-Type', /^application\/json/);

    assert.deepEqual(res.body, {
      id: user.id,
      username: user.username,
      createdAt: user.createdAt.toISOString(),
    });
  });

  it('should respond 401 without a token', async function () {
    const res = await supertest(app).get('/api/v1/users/self').expect(401);

    assert.equal(res.body.code, 'UNAUTHORIZED');
    assert.equal(res.get('WWW-Authenticate'), 'Bearer');
  });

  it('should respond 401 if the token is invalid', async function () {
    const res = await supertest(app)
      .get('/api/v1/users/self')
      .set('Authorization', 'Bearer not-a-token')
      .expect(401);

    assert.equal(res.body.code, 'UNAUTHORIZED');
  });

  it('should respond 401 if the token has expired', async function () {
    const res = await supertest(app)
      .get('/api/v1/users/self')
      .set('Authorization', bearer(user, { expiresIn: -1 }))
      .expect(401);

    assert.equal(res.body.code, 'UNAUTHORIZED');
  });

  it('should respond 401 if the token is revoked', async function () {
    await RevokedToken.create({
      jti: 'revoked-id',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    const res = await supertest(app)
      .get('/api/v1/users/self')
      .set('Authorization', bearer(user, { jwtid: 'revoked-id' }))
      .expect(401);

    assert.equal(res.body.code, 'UNAUTHORIZED');
  });

  it('should respond 401 if the user no longer exists', async function () {
    await user.deleteOne();
    const res = await supertest(app)
      .get('/api/v1/users/self')
      .set('Authorization', bearer(user))
      .expect(401);

    assert.equal(res.body.code, 'UNAUTHORIZED');
  });
});

describe('GET /api/v1/users/:id', function () {
  let user;
  let other;
  beforeEach(async function () {
    [user, other] = await Promise.all([createUser(), createUser()]);
  });

  it('should return the public fields of a user', async function () {
    const res = await supertest(app)
      .get(`/api/v1/users/${other.id}`)
      .set('Authorization', bearer(user))
      .expect(200)
      .expect('Content-Type', /^application\/json/);

    assert.deepEqual(res.body, {
      id: other.id,
      username: other.username,
      createdAt: other.createdAt.toISOString(),
    });
  });

  it('should respond 400 if the id is malformed', async function () {
    const res = await supertest(app)
      .get('/api/v1/users/abc')
      .set('Authorization', bearer(user))
      .expect(400);

    assert.equal(res.body.code, 'INVALID_VALUE');
  });

  it('should respond 401 without a token', async function () {
    await supertest(app).get(`/api/v1/users/${other.id}`).expect(401);
  });

  it('should respond 404 if the user does not exist', async function () {
    const res = await supertest(app)
      .get(`/api/v1/users/${new mongoose.Types.ObjectId()}`)
      .set('Authorization', bearer(user))
      .expect(404);

    assert.deepEqual(res.body, {
      code: 'NOT_FOUND',
      message: 'User not found',
    });
  });
});

describe('PUT /api/v1/users/:id', function () {
  let user;
  let other;
  beforeEach(async function () {
    [user, other] = await Promise.all([createUser(), createUser()]);
  });

  it('should change the username and the password', async function () {
    const res = await supertest(app)
      .put(`/api/v1/users/${user.id}`)
      .set('Authorization', bearer(user))
      .send({
        username: 'renamed',
        password: 'new-password',
      })
      .expect(200)
      .expect('Content-Type', /^application\/json/);

    assert.deepEqual(res.body, {
      id: user.id,
      username: 'renamed',
      createdAt: user.createdAt.toISOString(),
    });
    const stored = await User.findById(user.id);
    assert.equal(stored.username, 'renamed');
    assert.equal(await stored.checkPassword('new-password'), true);
  });

  it('should keep the password if only the username changes', async function () {
    await supertest(app)
      .put(`/api/v1/users/${user.id}`)
      .set('Authorization', bearer(user))
      .send({ username: 'renamed' })
      .expect(200);

    const stored = await User.findById(user.id);
    assert.equal(stored.password, user.password);
  });

  it('should respond 401 without a token', async function () {
    await supertest(app).put(`/api/v1/users/${user.id}`).expect(401);
  });

  it('should respond 403 for the account of someone else', async function () {
    const res = await supertest(app)
      .put(`/api/v1/users/${other.id}`)
      .set('Authorization', bearer(user))
      .send({ username: 'hacked' })
      .expect(403);

    assert.equal(res.body.code, 'USER_MISMATCH');
    const stored = await User.findById(other.id);
    assert.equal(stored.username, other.username);
  });

  it('should respond 409 if the username is taken', async function () {
    const res = await supertest(app)
      .put(`/api/v1/users/${user.id}`)
      .set('Authorization', bearer(user))
      .send({ username: other.username })
      .expect(409);

    assert.equal(res.body.code, 'ALREADY_EXISTS');
  });

  it('should respond 422 if the username is too short', async function () {
    const res = await supertest(app)
      .put(`/api/v1/users/${user.id}`)
      .set('Authorization', bearer(user))
      .send({ username: 'ab' })
      .expect(422);

    assert.deepEqual(Object.keys(res.body.errors), ['username']);
  });
});

describe('GET /api/v1/users/:id/enemies', function () {
  let user;
  let bob;
  let zoe;
  beforeEach(async function () {
    [user, bob, zoe] = await Promise.all([
      createUser(),
      createUser(),
      createUser(),
    ]);
  });

  it('should list the enemies of the user, on either side of the link', async function () {
    const withBob = await Enemy.create({
      user1: user.id,
      user2: bob.id,
    });
    const withZoe = await Enemy.create({
      user1: zoe.id,
      user2: user.id,
    });
    // A link between two other users must not be listed.
    await Enemy.create({
      user1: bob.id,
      user2: zoe.id,
    });
    const res = await supertest(app)
      .get(`/api/v1/users/${user.id}/enemies`)
      .set('Authorization', bearer(user))
      .expect(200)
      .expect('Content-Type', /^application\/json/);

    const byUsername = (a, b) => a.username.localeCompare(b.username);
    assert.deepEqual(
      res.body.sort(byUsername),
      [
        {
          enemyId: withBob.id,
          userId: bob.id,
          username: bob.username,
        },
        {
          enemyId: withZoe.id,
          userId: zoe.id,
          username: zoe.username,
        },
      ].sort(byUsername),
    );
  });

  it('should return an empty list without enemies', async function () {
    const res = await supertest(app)
      .get(`/api/v1/users/${user.id}/enemies`)
      .set('Authorization', bearer(user))
      .expect(200);

    assert.deepEqual(res.body, []);
  });

  it('should respond 401 without a token', async function () {
    await supertest(app).get(`/api/v1/users/${user.id}/enemies`).expect(401);
  });

  it('should respond 403 for the enemies of someone else', async function () {
    const res = await supertest(app)
      .get(`/api/v1/users/${bob.id}/enemies`)
      .set('Authorization', bearer(user))
      .expect(403);

    assert.equal(res.body.code, 'USER_MISMATCH');
  });
});

after(() => mongoose.disconnect());
