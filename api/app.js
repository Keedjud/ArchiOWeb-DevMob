import express from 'express';
import createError from 'http-errors';
import logger from 'morgan';

import apiRouter from './routes/index.js';

import mongoose from 'mongoose';

await mongoose.connect(process.env.DATABASE_URL ?? 'mongodb://127.0.0.1/bomb');

const app = express();

app.use(logger('dev'));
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
