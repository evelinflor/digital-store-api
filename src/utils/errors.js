/** Erro previsto pela API: carrega o status HTTP que deve ser devolvido. */
class AppError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.details = details;
  }
}

const badRequest = (message, details) => new AppError(400, message, details);
const unauthorized = (message) => new AppError(401, message);
const notFound = (message) => new AppError(404, message);

module.exports = { AppError, badRequest, unauthorized, notFound };
