import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';
import supertest from 'supertest';

import app from '../app.js';
import Exclusion from '../models/exclusion.js';
import Group from '../models/group.js';
import { createGroup, createUser } from './factories.js';
import { bearer, cleanUpDatabase } from './utils.js';

// Three members of the groups of these tests, and a user who is in no group.
let marie;
let bob;
let zoe;
let stranger;

// The members as they appear in a group.
function membersJson(...members) {
  return members.map(({ id, username }) => ({
    id,
    username,
  }));
}

// Builds the unique index before the uniqueness tests run.
before(() => Group.init());
beforeEach(async function () {
  await cleanUpDatabase();
  [marie, bob, zoe, stranger] = await Promise.all([
    createUser(),
    createUser(),
    createUser(),
    createUser(),
  ]);
});

describe('POST /api/v1/groups', function () {
  it('should create a group', async function () {
    const res = await supertest(app)
      .post('/api/v1/groups')
      .set('Authorization', bearer(marie))
      .send({
        name: 'Friends',
        userIds: [marie.id, bob.id, zoe.id],
      })
      .expect(201)
      .expect('Content-Type', /^application\/json/);

    const group = await Group.findOne({ name: 'Friends' });
    assert.deepEqual(res.body, {
      id: group.id,
      name: 'Friends',
      members: membersJson(marie, bob, zoe),
      exclusions: [],
    });
    assert.equal(res.get('Location'), `/api/v1/groups/${group.id}`);
  });

  it('should respond 401 without a token', async function () {
    await supertest(app).post('/api/v1/groups').expect(401);
  });

  it('should respond 404 if a member does not exist', async function () {
    const res = await supertest(app)
      .post('/api/v1/groups')
      .set('Authorization', bearer(marie))
      .send({
        name: 'Friends',
        userIds: [marie.id, bob.id, new mongoose.Types.ObjectId()],
      })
      .expect(404);

    assert.equal(res.body.code, 'NOT_FOUND');
  });

  it('should respond 409 if the name is taken', async function () {
    await createGroup([marie, bob, zoe], { name: 'Friends' });
    const res = await supertest(app)
      .post('/api/v1/groups')
      .set('Authorization', bearer(marie))
      .send({
        name: 'Friends',
        userIds: [marie.id, bob.id, zoe.id],
      })
      .expect(409);

    assert.equal(res.body.code, 'ALREADY_EXISTS');
  });

  it('should respond 422 with fewer than 3 different users', async function () {
    const res = await supertest(app)
      .post('/api/v1/groups')
      .set('Authorization', bearer(marie))
      .send({
        name: 'Friends',
        userIds: [marie.id, bob.id, bob.id],
      })
      .expect(422);

    assert.equal(res.body.code, 'NOT_ENOUGH_USERS');
  });

  it('should respond 422 if the creator is not a member', async function () {
    const res = await supertest(app)
      .post('/api/v1/groups')
      .set('Authorization', bearer(stranger))
      .send({
        name: 'Friends',
        userIds: [marie.id, bob.id, zoe.id],
      })
      .expect(422);

    assert.equal(res.body.code, 'CREATOR_NOT_IN_USERS');
  });

  it('should respond 422 without a name', async function () {
    const res = await supertest(app)
      .post('/api/v1/groups')
      .set('Authorization', bearer(marie))
      .send({ userIds: [marie.id, bob.id, zoe.id] })
      .expect(422);

    assert.deepEqual(Object.keys(res.body.errors), ['name']);
  });

  it('should respond 422 if userIds is not a list of ids', async function () {
    const res = await supertest(app)
      .post('/api/v1/groups')
      .set('Authorization', bearer(marie))
      .send({
        name: 'Friends',
        userIds: [marie.id, 'abc'],
      })
      .expect(422);

    assert.deepEqual(Object.keys(res.body.errors), ['userIds']);
  });
});

describe('GET /api/v1/groups', function () {
  let friends;
  let rivals;
  beforeEach(async function () {
    friends = await createGroup([marie, bob, zoe], { name: 'Friends' });
    rivals = await createGroup([marie, bob, zoe, stranger], { name: 'Rivals' });
  });

  it('should list the groups with their number of members', async function () {
    const res = await supertest(app)
      .get('/api/v1/groups')
      .set('Authorization', bearer(marie))
      .expect(200)
      .expect('Content-Type', /^application\/json/);

    assert.deepEqual(res.body, [
      {
        id: friends.id,
        name: 'Friends',
        memberCount: 3,
      },
      {
        id: rivals.id,
        name: 'Rivals',
        memberCount: 4,
      },
    ]);
  });

  it('should list only the groups of a user', async function () {
    const res = await supertest(app)
      .get(`/api/v1/groups?user=${stranger.id}`)
      .set('Authorization', bearer(marie))
      .expect(200);

    assert.deepEqual(
      res.body.map((group) => group.name),
      ['Rivals'],
    );
  });

  it('should respond 400 if the user id is malformed', async function () {
    const res = await supertest(app)
      .get('/api/v1/groups?user=abc')
      .set('Authorization', bearer(marie))
      .expect(400);

    assert.equal(res.body.code, 'INVALID_VALUE');
  });

  it('should respond 401 without a token', async function () {
    await supertest(app).get('/api/v1/groups').expect(401);
  });

  it('should respond 404 if the user does not exist', async function () {
    await supertest(app)
      .get(`/api/v1/groups?user=${new mongoose.Types.ObjectId()}`)
      .set('Authorization', bearer(marie))
      .expect(404);
  });
});

describe('GET /api/v1/groups/:id', function () {
  let group;
  beforeEach(async function () {
    group = await createGroup([marie, bob, zoe]);
  });

  it('should return the id and the name of a group', async function () {
    const res = await supertest(app)
      .get(`/api/v1/groups/${group.id}`)
      .set('Authorization', bearer(marie))
      .expect(200)
      .expect('Content-Type', /^application\/json/);

    assert.deepEqual(res.body, {
      id: group.id,
      name: group.name,
    });
  });

  it('should include the members and the exclusions', async function () {
    const exclusion = await Exclusion.create({
      group: group.id,
      excluded: bob.id,
      votes: [marie.id],
    });
    const res = await supertest(app)
      .get(`/api/v1/groups/${group.id}?include=members,exclusions`)
      .set('Authorization', bearer(marie))
      .expect(200);

    assert.deepEqual(res.body, {
      id: group.id,
      name: group.name,
      members: membersJson(marie, bob, zoe),
      exclusions: [
        {
          id: exclusion.id,
          groupId: group.id,
          userId: bob.id,
          username: bob.username,
          votes: [
            {
              userId: marie.id,
              username: marie.username,
            },
          ],
          createdAt: exclusion.createdAt.toISOString(),
        },
      ],
    });
  });

  it('should respond 400 if include is unknown', async function () {
    const res = await supertest(app)
      .get(`/api/v1/groups/${group.id}?include=bombs`)
      .set('Authorization', bearer(marie))
      .expect(400);

    assert.equal(res.body.code, 'INVALID_VALUE');
  });

  it('should respond 401 without a token', async function () {
    await supertest(app).get(`/api/v1/groups/${group.id}`).expect(401);
  });

  it('should respond 404 if the group does not exist', async function () {
    await supertest(app)
      .get(`/api/v1/groups/${new mongoose.Types.ObjectId()}`)
      .set('Authorization', bearer(marie))
      .expect(404);
  });
});

describe('PUT /api/v1/groups/:id', function () {
  let group;
  beforeEach(async function () {
    group = await createGroup([marie, bob, zoe]);
  });

  it('should rename the group', async function () {
    const res = await supertest(app)
      .put(`/api/v1/groups/${group.id}`)
      .set('Authorization', bearer(bob))
      .send({ name: 'Best friends' })
      .expect(200)
      .expect('Content-Type', /^application\/json/);

    assert.deepEqual(res.body, {
      id: group.id,
      name: 'Best friends',
      members: membersJson(marie, bob, zoe),
      exclusions: [],
    });
    const stored = await Group.findById(group.id);
    assert.equal(stored.name, 'Best friends');
  });

  it('should respond 401 without a token', async function () {
    await supertest(app).put(`/api/v1/groups/${group.id}`).expect(401);
  });

  it('should respond 403 if the user is not a member', async function () {
    const res = await supertest(app)
      .put(`/api/v1/groups/${group.id}`)
      .set('Authorization', bearer(stranger))
      .send({ name: 'Hacked' })
      .expect(403);

    assert.equal(res.body.code, 'NOT_A_MEMBER');
  });

  it('should respond 404 if the group does not exist', async function () {
    await supertest(app)
      .put(`/api/v1/groups/${new mongoose.Types.ObjectId()}`)
      .set('Authorization', bearer(marie))
      .send({ name: 'Best friends' })
      .expect(404);
  });

  it('should respond 409 if the name is taken', async function () {
    const other = await createGroup([marie, bob, zoe]);
    const res = await supertest(app)
      .put(`/api/v1/groups/${group.id}`)
      .set('Authorization', bearer(marie))
      .send({ name: other.name })
      .expect(409);

    assert.equal(res.body.code, 'ALREADY_EXISTS');
  });

  it('should respond 422 without a name', async function () {
    const res = await supertest(app)
      .put(`/api/v1/groups/${group.id}`)
      .set('Authorization', bearer(marie))
      .send({})
      .expect(422);

    assert.deepEqual(Object.keys(res.body.errors), ['name']);
  });
});

describe('POST /api/v1/groups/:id/members', function () {
  let group;
  beforeEach(async function () {
    group = await createGroup([marie, bob, zoe]);
  });

  it('should add a member', async function () {
    const res = await supertest(app)
      .post(`/api/v1/groups/${group.id}/members`)
      .set('Authorization', bearer(marie))
      .send({ userId: stranger.id })
      .expect(201)
      .expect('Content-Type', /^application\/json/);

    assert.deepEqual(res.body.members, membersJson(marie, bob, zoe, stranger));
    const stored = await Group.findById(group.id);
    assert.equal(stored.members.length, 4);
  });

  it('should respond 401 without a token', async function () {
    await supertest(app).post(`/api/v1/groups/${group.id}/members`).expect(401);
  });

  it('should respond 403 if the authenticated user is not a member', async function () {
    const res = await supertest(app)
      .post(`/api/v1/groups/${group.id}/members`)
      .set('Authorization', bearer(stranger))
      .send({ userId: stranger.id })
      .expect(403);

    assert.equal(res.body.code, 'NOT_A_MEMBER');
  });

  it('should respond 404 if the group does not exist', async function () {
    await supertest(app)
      .post(`/api/v1/groups/${new mongoose.Types.ObjectId()}/members`)
      .set('Authorization', bearer(marie))
      .send({ userId: stranger.id })
      .expect(404);
  });

  it('should respond 404 if the user does not exist', async function () {
    await supertest(app)
      .post(`/api/v1/groups/${group.id}/members`)
      .set('Authorization', bearer(marie))
      .send({ userId: new mongoose.Types.ObjectId() })
      .expect(404);
  });

  it('should respond 409 if the user is already a member', async function () {
    const res = await supertest(app)
      .post(`/api/v1/groups/${group.id}/members`)
      .set('Authorization', bearer(marie))
      .send({ userId: bob.id })
      .expect(409);

    assert.equal(res.body.code, 'ALREADY_A_MEMBER');
  });

  it('should respond 422 without a user id', async function () {
    const res = await supertest(app)
      .post(`/api/v1/groups/${group.id}/members`)
      .set('Authorization', bearer(marie))
      .send({})
      .expect(422);

    assert.deepEqual(Object.keys(res.body.errors), ['userId']);
  });
});

describe('DELETE /api/v1/groups/:id/members/:userId', function () {
  let group;
  beforeEach(async function () {
    group = await createGroup([marie, bob, zoe, stranger]);
  });

  it('should let a member leave the group', async function () {
    const res = await supertest(app)
      .delete(`/api/v1/groups/${group.id}/members/${bob.id}`)
      .set('Authorization', bearer(bob))
      .expect(200)
      .expect('Content-Type', /^application\/json/);

    assert.deepEqual(res.body, {
      id: group.id,
      name: group.name,
      members: membersJson(marie, zoe, stranger),
      exclusions: [],
    });
  });

  it('should respond 204 if the group is deleted', async function () {
    const small = await createGroup([marie, bob, zoe]);
    await supertest(app)
      .delete(`/api/v1/groups/${small.id}/members/${bob.id}`)
      .set('Authorization', bearer(bob))
      .expect(204);

    assert.equal(await Group.findById(small.id), null);
  });

  it('should exclude a member with more than half of the votes', async function () {
    await Exclusion.create({
      group: group.id,
      excluded: bob.id,
      votes: [marie.id, zoe.id, stranger.id],
    });
    const res = await supertest(app)
      .delete(`/api/v1/groups/${group.id}/members/${bob.id}`)
      .set('Authorization', bearer(marie))
      .expect(200);

    assert.deepEqual(res.body.members, membersJson(marie, zoe, stranger));
    assert.equal(await Exclusion.countDocuments(), 0);
  });

  it('should respond 403 with exactly half of the votes', async function () {
    await Exclusion.create({
      group: group.id,
      excluded: bob.id,
      votes: [marie.id, zoe.id],
    });
    const res = await supertest(app)
      .delete(`/api/v1/groups/${group.id}/members/${bob.id}`)
      .set('Authorization', bearer(marie))
      .expect(403);

    assert.equal(res.body.code, 'EXCLUSION_NOT_ALLOWED');
    assert.equal((await Group.findById(group.id)).members.length, 4);
  });

  it('should respond 400 if the user id is malformed', async function () {
    const res = await supertest(app)
      .delete(`/api/v1/groups/${group.id}/members/abc`)
      .set('Authorization', bearer(bob))
      .expect(400);

    assert.equal(res.body.code, 'INVALID_VALUE');
  });

  it('should respond 401 without a token', async function () {
    await supertest(app)
      .delete(`/api/v1/groups/${group.id}/members/${bob.id}`)
      .expect(401);
  });

  it('should respond 403 for another member without an exclusion', async function () {
    const res = await supertest(app)
      .delete(`/api/v1/groups/${group.id}/members/${bob.id}`)
      .set('Authorization', bearer(marie))
      .expect(403);

    assert.equal(res.body.code, 'EXCLUSION_NOT_ALLOWED');
    assert.equal((await Group.findById(group.id)).members.length, 4);
  });

  it('should respond 404 if the user is not a member', async function () {
    const outsider = await createUser();
    await supertest(app)
      .delete(`/api/v1/groups/${group.id}/members/${outsider.id}`)
      .set('Authorization', bearer(outsider))
      .expect(404);
  });
});

after(() => mongoose.disconnect());
