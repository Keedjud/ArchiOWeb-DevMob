import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';
import supertest from 'supertest';

import app from '../app.js';
import { toResponse } from '../middlewares/errors.js';
import { cleanUpDatabase } from './utils.js';

beforeEach(cleanUpDatabase);

describe('Unknown route', function () {
  it('should respond 404 in JSON', async function () {
    const res = await supertest(app)
      .get('/api/v1/does-not-exist')
      .expect(404)
      .expect('Content-Type', /^application\/json/);

    assert.deepEqual(res.body, { code: 'NOT_FOUND', message: 'Not Found' });
  });
});

describe('Malformed JSON body', function () {
  it('should respond 400 in JSON', async function () {
    const res = await supertest(app)
      .post('/api/v1')
      .set('Content-Type', 'application/json')
      .send('{ not json')
      .expect(400)
      .expect('Content-Type', /^application\/json/);

    assert.equal(typeof res.body.message, 'string');
  });
});

// A 500 only happens when there is a bug, so no route can trigger it on
// purpose: toResponse is tested directly. The 400, 403, 409 and 422 cases
// are tested through the routes that produce them (POST /users, GET /users/{id}, PUT /users/{id}).
describe('Unexpected error', function () {
  it('should hide the details of an unexpected error', function () {
    assert.deepEqual(toResponse(new Error('secret details')), {
      status: 500,
      body: { message: 'Internal Server Error' },
    });
  });
});

after(() => mongoose.disconnect());
