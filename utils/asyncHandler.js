/**
 * Wraps an async route handler so any thrown/rejected error is forwarded to
 * Express's error middleware — removes repetitive try/catch in controllers.
 */
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

module.exports = asyncHandler;
