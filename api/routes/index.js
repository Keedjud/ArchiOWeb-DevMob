import express from 'express';

import packageInfo from '../package.json' with { type: 'json' };
import authRouter from './auth.js';
import enemiesRouter from './enemies.js';
import exclusionsRouter from './exclusions.js';
import groupsRouter from './groups.js';
import usersRouter from './users.js';

const router = express.Router();

// Entry point of the API: tells clients which API and version they reach.
router.get('/', function (req, res) {
  res.send({ name: 'BOMB API', version: packageInfo.version });
});

router.use('/', authRouter);
router.use('/enemies', enemiesRouter);
router.use('/exclusions', exclusionsRouter);
router.use('/groups', groupsRouter);
router.use('/users', usersRouter);

export default router;
