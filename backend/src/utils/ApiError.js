export class ApiError extends Error {
  constructor(statusCode, message, details = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isApiError = true;
  }

  static badRequest(message, details) {
    return new ApiError(400, message, details);
  }

  static unauthorized(message = 'Silakan masuk terlebih dahulu.') {
    return new ApiError(401, message);
  }

  static forbidden(message = 'Anda tidak memiliki akses ke aksi ini.') {
    return new ApiError(403, message);
  }

  static notFound(message = 'Data tidak ditemukan.') {
    return new ApiError(404, message);
  }

  static conflict(message, details) {
    return new ApiError(409, message, details);
  }
}
