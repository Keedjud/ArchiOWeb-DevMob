import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';

import { databaseUrl } from '../../config.js';
import RevokedToken from '../../models/revoked-token.js';
import { cleanUpDatabase } from '../utils.js';

const inOneHour = () => new Date(Date.now() + 60 * 60 * 1000);

before(async function () {
  await mongoose.connect(databaseUrl);
  await RevokedToken.init();
});
beforeEach(cleanUpDatabase);

describe('RevokedToken model', function () {
  it('should store the id and the expiry of a token', async function () {
    const expiresAt = inOneHour();
    await RevokedToken.create({ jti: 'token-id', expiresAt });

    const stored = await RevokedToken.findOne({ jti: 'token-id' });
    assert.equal(stored.expiresAt.getTime(), expiresAt.getTime());
  });

  it('should require the id and the expiry', async function () {
    await assert.rejects(RevokedToken.create({ expiresAt: inOneHour() }), {
      name: 'ValidationError',
    });
    await assert.rejects(RevokedToken.create({ jti: 'token-id' }), {
      name: 'ValidationError',
    });
  });

  it('should store a token only once', async function () {
    await RevokedToken.create({ jti: 'token-id', expiresAt: inOneHour() });
    await assert.rejects(
      RevokedToken.create({ jti: 'token-id', expiresAt: inOneHour() }),
      { code: 11000 },
    );
  });

  // MongoDB deletes expired documents only about once a minute, so the test
  // checks that the TTL index exists instead of waiting for the deletion.
  it('should have a TTL index on the expiry', async function () {
    const indexes = await RevokedToken.collection.indexes();
    const ttl = indexes.find((index) => index.key.expiresAt === 1);

    assert.ok(ttl, 'no index on expiresAt');
    assert.equal(ttl.expireAfterSeconds, 0);
  });
});

after(() => mongoose.disconnect());
