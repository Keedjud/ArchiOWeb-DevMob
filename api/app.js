import express from 'express';
import logger from 'morgan';

import mongoose from 'mongoose';

import { databaseUrl } from './config.js';
import { errorHandler, notFound } from './middlewares/errors.js';
import apiRouter from './routes/index.js';

await mongoose.connect(databaseUrl);

const app = express();

// Log requests (except in test mode, to keep test results readable).
if (process.env.NODE_ENV !== 'test') {
  app.use(logger('dev'));
}
app.use(express.json());

// Every route of the API lives under /api/v1.
app.use('/api/v1', apiRouter);

// Unknown routes, then every error, are answered in JSON.
app.use(notFound);
app.use(errorHandler);

export default app;
