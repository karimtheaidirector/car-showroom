const { HttpError } = require('../utils/httpError');

// validate(schema) checks req.body against a zod schema and returns 400 if it is wrong
module.exports = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue.path.join('.');
    throw new HttpError(400, field ? `${field}: ${issue.message}` : issue.message);
  }
  req.body = result.data; // cleaned values (numbers converted, defaults added)
  next();
};
