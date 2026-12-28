import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';
import supertest from 'supertest';

import app from '../app.js';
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

after(() => mongoose.disconnect());
