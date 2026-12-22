export class AppError extends Error {
  constructor(message, statusCode = 400, code = 400) {
    super(message)
    this.statusCode = statusCode
    this.code = code
  }
}

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next)
}

export function success(res, data = null, message = 'ok') {
  return res.json({ code: 0, message, data })
}

export function fail(res, message, statusCode = 400, code = 400) {
  return res.status(statusCode).json({ code, message, data: null })
}

