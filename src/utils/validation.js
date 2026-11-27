const { badRequest } = require('./errors');

const MAX_INT = 2147483647; // maior valor de uma coluna INTEGER
const MAX_PRICE = 99999.99; // limite em que FLOAT ainda preserva os centavos

const isPlainObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const isPositiveInt = (value) => Number.isInteger(value) && value > 0 && value <= MAX_INT;

/** Garante que o corpo da requisição é um objeto JSON. */
function requireBody(body) {
  if (!isPlainObject(body)) {
    throw badRequest('Envie um objeto JSON no corpo, com o cabeçalho Content-Type: application/json.');
  }
  return body;
}

// Cada regra recebe o valor e devolve { value } (já tratado) ou { error }.
const rules = {
  text:
    ({ max = 255, min = 1 } = {}) =>
    (value) => {
      if (typeof value !== 'string') return { error: 'deve ser um texto' };
      const text = value.trim();
      if (text.length < min) return { error: 'não pode ficar vazio' };
      if (text.length > max) return { error: `deve ter no máximo ${max} caracteres` };
      return { value: text };
    },
  optionalText: () => (value) => {
    if (value === null) return { value: null };
    if (typeof value !== 'string') return { error: 'deve ser um texto' };
    if (value.length > 255) return { error: 'deve ter no máximo 255 caracteres' };
    return { value };
  },
  email: () => (value) => {
    const text = typeof value === 'string' ? value.trim().toLowerCase() : '';
    if (text.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
      return { error: 'deve ser um e-mail válido' };
    }
    return { value: text };
  },
  slug: () => (value) => {
    const text = typeof value === 'string' ? value.trim() : '';
    if (text.length > 255 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(text)) {
      return { error: 'use apenas letras minúsculas sem acento, números e hífens' };
    }
    return { value: text };
  },
  boolean: () => (value) =>
    typeof value === 'boolean' ? { value } : { error: 'deve ser true ou false' },
  integer: () => (value) =>
    Number.isInteger(value) && value >= 0 && value <= MAX_INT
      ? { value }
      : { error: 'deve ser um número inteiro maior ou igual a zero' },
  price: () => (value) =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= MAX_PRICE
      ? { value: Math.round(value * 100) / 100 }
      : { error: `deve ser um número entre 0 e ${MAX_PRICE}` },
};

/**
 * Valida os campos de um objeto.
 * @param {object} body      Dados recebidos.
 * @param {object} schema    { campo: regra }.
 * @param {object} options   required: campos obrigatórios; partial: aceita atualização parcial.
 * @returns {object}         Somente os campos conhecidos, já tratados.
 */
function validate(body, schema, { required = [], partial = false } = {}) {
  requireBody(body);
  const data = {};
  const errors = [];

  for (const [field, rule] of Object.entries(schema)) {
    if (body[field] === undefined) {
      if (!partial && required.includes(field)) errors.push(`${field}: é obrigatório`);
      continue;
    }
    const result = rule(body[field]);
    if (result.error) errors.push(`${field}: ${result.error}`);
    else data[field] = result.value;
  }

  if (errors.length) throw badRequest('Dados inválidos.', errors);
  return data;
}

module.exports = { MAX_INT, isPlainObject, isPositiveInt, requireBody, rules, validate };
