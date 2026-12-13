import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';

import createError from 'http-errors';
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

describe('Error conversion', function () {
  it('should turn a Mongoose validation error into a 422', function () {
    const Thing = mongoose.model(
      'ErrorsTestThing',
      new mongoose.Schema({ name: { type: String, required: true } }),
    );
    const err = new Thing({}).validateSync();

    assert.deepEqual(toResponse(err), {
      status: 422,
      body: {
        code: 'VALIDATION_FAILED',
        message: 'The request contains invalid data',
        errors: { name: 'Path `name` is required.' },
      },
    });
  });

  it('should turn a cast error into a 400', function () {
    const err = new mongoose.Error.CastError('ObjectId', 'abc', '_id');

    assert.deepEqual(toResponse(err), {
      status: 400,
      body: { code: 'INVALID_VALUE', message: 'Invalid value for _id' },
    });
  });

  it('should turn a duplicate key error into a 409', function () {
    const err = Object.assign(new Error('E11000 duplicate key'), {
      code: 11000,
    });

    assert.deepEqual(toResponse(err), {
      status: 409,
      body: { code: 'ALREADY_EXISTS', message: 'This resource already exists' },
    });
  });

  it('should keep the status, message and code of an HTTP error', function () {
    const err = createError(403, 'Only the owner can do this', {
      code: 'NOT_OWNER',
    });

    assert.deepEqual(toResponse(err), {
      status: 403,
      body: { code: 'NOT_OWNER', message: 'Only the owner can do this' },
    });
  });

  it('should hide the details of an unexpected error', function () {
    assert.deepEqual(toResponse(new Error('secret details')), {
      status: 500,
      body: { message: 'Internal Server Error' },
    });
  });
});

after(() => mongoose.disconnect());
