import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';

import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import supertest from 'supertest';

import app from '../app.js';
import { jwtSecret } from '../config.js';
import { createUser } from './factories.js';
import { cleanUpDatabase } from './utils.js';

beforeEach(cleanUpDatabase);

describe('POST /api/v1/login', function () {
  let user;
  beforeEach(async function () {
    user = await createUser({
      username: 'marie',
      password: 'password123',
    });
  });

  it('should return a token valid for 30 days', async function () {
    const res = await supertest(app)
      .post('/api/v1/login')
      .send({
        username: 'marie',
        password: 'password123',
      })
      .expect(200)
      .expect('Content-Type', /^application\/json/);

    const payload = jwt.verify(res.body.token, jwtSecret);
    assert.equal(payload.sub, user.id);
    assert.equal(typeof payload.jti, 'string');
    assert.equal(payload.exp - payload.iat, 30 * 24 * 60 * 60);
  });

  it('should respond 401 if the password is wrong', async function () {
    const res = await supertest(app)
      .post('/api/v1/login')
      .send({
        username: 'marie',
        password: 'wrong-password',
      })
      .expect(401);

    assert.equal(res.body.code, 'INVALID_CREDENTIALS');
  });

  it('should respond 401 if the user does not exist', async function () {
    const res = await supertest(app)
      .post('/api/v1/login')
      .send({
        username: 'nobody',
        password: 'password123',
      })
      .expect(401);

    assert.equal(res.body.code, 'INVALID_CREDENTIALS');
  });

  it('should respond 422 if a field is missing', async function () {
    const res = await supertest(app).post('/api/v1/login').send({}).expect(422);

    assert.deepEqual(res.body, {
      code: 'VALIDATION_FAILED',
      message: 'The request contains invalid data',
      errors: {
        username: 'The username is required',
        password: 'The password is required',
      },
    });
  });
});

after(() => mongoose.disconnect());
