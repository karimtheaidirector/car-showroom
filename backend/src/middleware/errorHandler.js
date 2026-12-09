// Central error handler: every error in the app ends up here
module.exports = (err, req, res, next) => {
  if (err.status) return res.status(err.status).json({ error: err.message }); // our own HttpError
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  if (err.code === '23505') return res.status(409).json({ error: 'Already exists' }); // unique violation
  if (err.code === '23503') return res.status(409).json({ error: 'Invalid reference, or item is linked to other records' }); // foreign key
  if (err.code === '22P02') return res.status(400).json({ error: 'Invalid input value' }); // bad number/id format
  console.error(err);
  res.status(500).json({ error: 'Server error' });
};
