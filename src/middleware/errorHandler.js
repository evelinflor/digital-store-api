const { UniqueConstraintError, ForeignKeyConstraintError } = require('sequelize');
const { AppError, notFound } = require('../utils/errors');

/** Rota que não existe. */
function unknownRoute(req, res, next) {
  next(notFound('Rota não encontrada.'));
}

/** Ponto único que transforma qualquer erro em uma resposta HTTP. */
function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error instanceof AppError) {
    return res.status(error.status).json({ error: error.message, details: error.details });
  }

  // Erros ao ler o corpo da requisição (gerados pelo express.json).
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'O corpo da requisição não é um JSON válido.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'O corpo da requisição é grande demais.' });
  }
  if (error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ error: 'Requisição inválida.' });
  }

  if (error instanceof UniqueConstraintError) {
    const fields = Object.keys(error.fields || {}).join(', ');
    return res.status(400).json({
      error: 'Já existe um registro com esse valor.',
      details: fields ? [fields] : undefined,
    });
  }
  if (error instanceof ForeignKeyConstraintError) {
    return res.status(400).json({ error: 'Referência a um registro que não existe.' });
  }

  // Erro inesperado: registra no servidor e não expõe detalhes ao cliente.
  console.error(error);
  return res.status(500).json({ error: 'Erro interno do servidor.' });
}

module.exports = { unknownRoute, errorHandler };
