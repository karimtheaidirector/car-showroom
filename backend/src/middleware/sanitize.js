// XSS protection (extra layer): removes < and > from every text the client sends.
// (React also escapes text when showing it.)
function clean(value) {
  if (typeof value === 'string') return value.replace(/[<>]/g, '');
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) {
      if (key !== 'password') value[key] = clean(value[key]);
    }
  }
  return value;
}

module.exports = (req, res, next) => {
  if (req.body) req.body = clean(req.body);
  next();
};
