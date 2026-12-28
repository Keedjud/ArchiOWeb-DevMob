import createError from 'http-errors';
import mongoose from 'mongoose';

import { env } from '../config.js';

// Sends a 404 for every request that no route has handled.
export function notFound(req, res, next) {
  next(createError(404, 'Not Found', { code: 'NOT_FOUND' }));
}

// Creates the 422 error of a body that is checked by hand, with the same shape
// as a failed Mongoose validation. `errors` maps each field to its message.
export function validationError(errors) {
  return createError(422, 'The request contains invalid data', {
    code: 'VALIDATION_FAILED',
    errors,
  });
}

// Turns any error into a JSON response with the shape of the `Error` schema
// of the API documentation: `{ code?, message }`.
// Express recognises an error handler by its 4 arguments, so `next` stays.
export function errorHandler(err, req, res, next) {
  const { status, body } = toResponse(err);

  if (status >= 500 && env !== 'test') {
    console.error(err);
  }

  res.status(status).send(body);
}

export function toResponse(err) {
  // A Mongoose validation failed (missing field, value too long…).
  if (err instanceof mongoose.Error.ValidationError) {
    return {
      status: 422,
      body: {
        code: 'VALIDATION_FAILED',
        message: 'The request contains invalid data',
        errors: Object.fromEntries(
          Object.entries(err.errors).map(([path, error]) => [
            path,
            error.message,
          ]),
        ),
      },
    };
  }

  // A value could not be converted, usually a malformed id in the URL.
  if (err instanceof mongoose.Error.CastError) {
    return {
      status: 400,
      body: {
        code: 'INVALID_VALUE',
        message: `Invalid value for ${err.path}`,
      },
    };
  }

  // A unique index refused a duplicate (e.g. a username already taken).
  if (err.code === 11000) {
    return {
      status: 409,
      body: { code: 'ALREADY_EXISTS', message: 'This resource already exists' },
    };
  }

  // An error with an HTTP status, created with http-errors or by Express
  // (e.g. a malformed JSON body).
  const status = err.status ?? err.statusCode;
  if (status >= 400 && status < 500) {
    const body = {
      message: err.expose === false ? 'Bad Request' : err.message,
    };
    if (typeof err.code === 'string') {
      body.code = err.code;
    }
    if (err.errors) {
      body.errors = err.errors;
    }
    return { status, body };
  }

  // Anything else is a bug: hide the details from the client.
  return { status: 500, body: { message: 'Internal Server Error' } };
}
