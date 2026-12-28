import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';
import supertest from 'supertest';

import app from '../app.js';
import packageInfo from '../package.json' with { type: 'json' };
import { cleanUpDatabase } from './utils.js';

beforeEach(cleanUpDatabase);

describe('GET /api/v1', function () {
  it('should describe the API', async function () {
    const res = await supertest(app)
      .get('/api/v1')
      .expect(200)
      .expect('Content-Type', /^application\/json/);

    assert.deepEqual(res.body, {
      name: 'BOMB API',
      version: packageInfo.version,
    });
  });
});

after(() => mongoose.disconnect());
