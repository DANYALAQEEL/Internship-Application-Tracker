export function formatMongooseValidationError(err) {
  const errors = {};
  if (err && err.errors) {
    for (const [field, detail] of Object.entries(err.errors)) {
      errors[field] = detail.message || 'Invalid value.';
    }
  }
  return errors;
}

export function notFoundHandler(_req, res) {
  return res.status(404).json({ error: 'API endpoint not found.' });
}

export function errorHandler(err, _req, res, _next) {
  if (err.name === 'ValidationError') {
    const errors = formatMongooseValidationError(err);
    return res.status(422).json({
      error: 'Validation failed. Please check the highlighted fields.',
      errors,
    });
  }

  if (err.code === 11000) {
    const key = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field';
    const label = key === 'email' ? 'Email address' : key === 'username' ? 'Username' : key;
    return res.status(409).json({
      error: `${label} is already registered.`,
      errors: { [key]: `${label} is already registered.` },
    });
  }

  if (err.name === 'CastError') {
    return res.status(404).json({ error: 'Requested record was not found.' });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON request body.' });
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('[InternTrack API Error]', err);
  }

  return res.status(err.status || 500).json({
    error: err.status && err.status < 500 ? err.message : 'An unexpected server error occurred.',
  });
}
