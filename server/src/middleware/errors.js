import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export function notFound(req, res) {
  res.status(404).json({ message: 'Not found.' });
}

// Express needs the four arguments to treat this as an error handler.
// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  if (error instanceof ZodError) {
    const fields = {};
    for (const issue of error.issues) fields[issue.path.join('.') || 'form'] ??= issue.message;
    return res.status(400).json({ message: Object.values(fields)[0], fields });
  }
  if (error instanceof HttpError) {
    return res.status(error.status).json({ message: error.message, fields: error.fields });
  }
  // Errors Express raises for a malformed address or request carry their own 4xx status.
  if (error.status >= 400 && error.status < 500) return res.status(error.status).json({ message: 'The request could not be read.' });
  console.error(error);
  res.status(500).json({ message: 'Something went wrong on our side. Please try again.' });
}
