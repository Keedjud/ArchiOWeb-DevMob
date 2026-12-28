import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';
import supertest from 'supertest';

import app from '../app.js';
import User from '../models/user.js';
import { createUser } from './factories.js';
import { cleanUpDatabase } from './utils.js';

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

after(() => mongoose.disconnect());
