import fs from 'node:fs';

import express from 'express';
import * as yaml from 'js-yaml';
import mongoose from 'mongoose';
import logger from 'morgan';
import swaggerUi from 'swagger-ui-express';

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

// Interactive documentation of the API, generated from docs/doc.yaml.
// The path is relative to this file, so that it works wherever the API is
// started from.
const openApiDocument = yaml.load(
  fs.readFileSync(new URL('../docs/doc.yaml', import.meta.url), 'utf8'),
);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));

// Unknown routes, then every error, are answered in JSON.
app.use(notFound);
app.use(errorHandler);

export default app;
