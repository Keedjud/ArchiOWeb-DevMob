import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';
import supertest from 'supertest';

import app from '../app.js';
import { cleanUpDatabase } from './utils.js';

beforeEach(cleanUpDatabase);

describe('GET /api-docs', function () {
  it('should serve the Swagger UI page', async function () {
    const res = await supertest(app)
      .get('/api-docs/')
      .expect(200)
      .expect('Content-Type', /^text\/html/);

    assert.match(res.text, /swagger-ui/);
  });

  it('should show the document of docs/doc.yaml', async function () {
    const res = await supertest(app)
      .get('/api-docs/swagger-ui-init.js')
      .expect(200);

    assert.match(res.text, /"title": "Bombs API"/);
  });
});

after(() => mongoose.disconnect());
