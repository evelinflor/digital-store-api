const { badRequest } = require('./errors');
const { MAX_INT } = require('./validation');

const DEFAULT_LIMIT = 12;

/** Lê um parâmetro da URL e recusa valores repetidos (?limit=1&limit=2). */
function single(query, name) {
  const value = query[name];
  if (value === undefined) return undefined;
  if (typeof value !== 'string') throw badRequest(`O parâmetro "${name}" foi informado mais de uma vez.`);
  return value.trim();
}

function toPositiveInt(text, name) {
  const number = Number(text);
  if (!/^\d+$/.test(text) || number < 1 || number > MAX_INT) {
    throw badRequest(`O parâmetro "${name}" deve ser um número inteiro maior que zero.`);
  }
  return number;
}

/** Interpreta "limit" e "page". limit=-1 devolve todos os itens. */
function parsePagination(query) {
  const rawLimit = single(query, 'limit');
  const rawPage = single(query, 'page');

  let limit = DEFAULT_LIMIT;
  if (rawLimit !== undefined) limit = rawLimit === '-1' ? -1 : toPositiveInt(rawLimit, 'limit');

  // Com limit=-1 a página não tem efeito.
  if (limit === -1) return { limit, page: 1, options: {} };

  const page = rawPage === undefined ? 1 : toPositiveInt(rawPage, 'page');
  const offset = (page - 1) * limit;
  if (!Number.isSafeInteger(offset)) throw badRequest('Paginação fora do limite.');
  return { limit, page, options: { limit, offset } };
}

/** Separa uma lista escrita com vírgulas: "a, b" -> ["a", "b"]. */
const splitList = (text) =>
  text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

/** Interpreta "fields" e recusa nomes de campos que não existem. */
function parseFields(query, allowed, defaults) {
  const raw = single(query, 'fields');
  if (raw === undefined || raw === '') return defaults;
  const fields = [...new Set(splitList(raw))];
  const unknown = fields.filter((field) => !allowed.includes(field));
  if (!fields.length || unknown.length) {
    throw badRequest(`Parâmetro "fields" inválido. Campos aceitos: ${allowed.join(', ')}.`);
  }
  return fields;
}

/** Copia de um objeto somente os campos pedidos. */
const pick = (source, fields) => Object.fromEntries(fields.map((field) => [field, source[field]]));

/** Converte o ":id" da rota. Um id inválido não corresponde a nenhum recurso. */
function parseId(text) {
  const id = Number(text);
  return /^\d+$/.test(text) && id > 0 && id <= MAX_INT ? id : null;
}

module.exports = { single, toPositiveInt, parsePagination, splitList, parseFields, pick, parseId };
