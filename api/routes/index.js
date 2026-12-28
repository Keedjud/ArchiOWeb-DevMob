import express from 'express';

import packageInfo from '../package.json' with { type: 'json' };

const router = express.Router();

// Entry point of the API: tells clients which API and version they reach.
router.get('/', function (req, res) {
  res.send({ name: 'BOMB API', version: packageInfo.version });
});

export default router;
