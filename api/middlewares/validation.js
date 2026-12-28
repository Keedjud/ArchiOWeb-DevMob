import createError from 'http-errors';

import { validationError } from './errors.js';

// A MongoDB id is written as 24 hexadecimal characters.
// (mongoose.isValidObjectId also accepts any 12-character string.)
export function isObjectId(value) {
  return typeof value === 'string' && /^[0-9a-f]{24}$/i.test(value);
}

// Responds 422 unless each of these fields of the body is a valid id.
//
//   router.post('/', authenticate, requireIds('userId'), handler);
export function requireIds(...fields) {
  return function (req, res, next) {
    const invalid = fields.filter((field) => !isObjectId(req.body?.[field]));
    if (invalid.length > 0) {
      throw validationError(
        Object.fromEntries(
          invalid.map((field) => [field, `${field} must be a valid id`]),
        ),
      );
    }
    next();
  };
}

// Finds a document by its id, or fails with a 404.
export async function findOrFail(Model, id) {
  const document = await Model.findById(id);
  if (!document) {
    throw createError(404, `${Model.modelName} not found`, {
      code: 'NOT_FOUND',
    });
  }
  return document;
}

// Loads the document whose id is in the URL parameter `param` and stores it in
// `req.loaded` for the next handlers. Responds 400 if the id is malformed and
// 404 if the document does not exist.
//
//   router.get('/:id', authenticate, loadFromParams(User), handler);
export function loadFromParams(Model, param = 'id') {
  return async function (req, res, next) {
    const id = req.params[param];
    if (!isObjectId(id)) {
      throw createError(400, `Invalid value for ${param}`, {
        code: 'INVALID_VALUE',
      });
    }

    req.loaded = await findOrFail(Model, id);
    next();
  };
}
