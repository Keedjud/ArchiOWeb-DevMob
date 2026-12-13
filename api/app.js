import express from 'express';
import createError from 'http-errors';
import logger from 'morgan';

import mongoose from 'mongoose';

import { databaseUrl } from './config.js';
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

// Catch 404 and forward to the error handler
app.use(function (req, res, next) {
  next(createError(404));
});

// Error handler
app.use(function (err, req, res, next) {
  res.status(err.status ?? 500);
  res.send({ message: err.message });
});

export default app;
