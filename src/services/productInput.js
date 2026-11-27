// Validação dos dados de imagens, opções e categorias de um produto.
const { badRequest } = require('../utils/errors');
const { isPlainObject, isPositiveInt, rules } = require('../utils/validation');
const imageStorage = require('./imageStorage');

const MAX_ITEMS = 20;

function requireList(value, name) {
  if (!Array.isArray(value)) throw badRequest(`${name} deve ser uma lista.`);
  if (value.length > MAX_ITEMS * 2) throw badRequest(`${name} tem itens demais.`);
  return value;
}

/** Confere o "id" de um item que já existe e impede repetições. */
function checkExistingId(item, label, seen) {
  if (!isPositiveInt(item.id)) throw badRequest(`${label}: id inválido.`);
  if (seen.has(item.id)) throw badRequest(`${label}: o id ${item.id} aparece mais de uma vez.`);
  seen.add(item.id);
}

function parseCategoryIds(value) {
  if (!Array.isArray(value) || value.length > 100 || !value.every(isPositiveInt)) {
    throw badRequest('category_ids deve ser uma lista de ids (números inteiros).');
  }
  return [...new Set(value)];
}

/**
 * Transforma a lista de imagens em operações:
 * { create: [...], update: [{ id, ... }], remove: [ids] }
 */
function parseImages(value, { allowExisting }) {
  const result = { create: [], update: [], remove: [] };
  const seen = new Set();

  requireList(value, 'images').forEach((item, index) => {
    const label = `images[${index}]`;
    if (!isPlainObject(item)) throw badRequest(`${label} deve ser um objeto.`);
    if (item.enabled !== undefined && typeof item.enabled !== 'boolean') {
      throw badRequest(`${label}.enabled deve ser true ou false.`);
    }

    const isExisting = item.id !== undefined;
    if (isExisting && !allowExisting) throw badRequest(`${label}: não informe id na criação.`);
    if (isExisting) checkExistingId(item, label, seen);

    if (item.deleted === true) {
      if (!isExisting) throw badRequest(`${label}: informe o id da imagem a excluir.`);
      result.remove.push(item.id);
      return;
    }

    const change = {};
    if (item.enabled !== undefined) change.enabled = item.enabled;

    // Na atualização é permitido informar uma URL no lugar do base64.
    if (allowExisting && isExisting && typeof item.content === 'string' && imageStorage.isUrl(item.content)) {
      if (item.content.length > 255) throw badRequest(`${label}: URL com mais de 255 caracteres.`);
      change.url = item.content;
    } else if (!isExisting || item.content !== undefined) {
      if (!isExisting && item.type === undefined) throw badRequest(`${label}: type é obrigatório.`);
      const decoded = imageStorage.decodeImage(item.content, item.type);
      if (decoded.error) throw badRequest(`${label}: ${decoded.error}.`);
      change.file = decoded;
    }

    if (isExisting) result.update.push({ id: item.id, ...change });
    else result.create.push(change);
  });

  return result;
}

/** Aceita lista (["P","M"]) ou texto ("P,M") e devolve o texto salvo no banco. */
function parseOptionValues(raw, label) {
  const list = typeof raw === 'string' ? raw.split(',') : raw;
  if (!Array.isArray(list) || !list.length || !list.every((v) => typeof v === 'string')) {
    throw badRequest(`${label}.values deve ser uma lista de textos.`);
  }
  const values = list.map((v) => v.trim());
  if (values.some((v) => !v || v.includes(','))) {
    throw badRequest(`${label}.values não aceita itens vazios nem com vírgula.`);
  }
  const text = values.join(',');
  if (text.length > 255) throw badRequest(`${label}.values passa de 255 caracteres.`);
  return text;
}

/** Aceita 4 ou "4px". */
function parseRadius(raw, label) {
  const number = typeof raw === 'string' && /^\d+(px)?$/.test(raw) ? parseInt(raw, 10) : raw;
  if (!Number.isInteger(number) || number < 0 || number > 1000) {
    throw badRequest(`${label}.radius deve ser um número entre 0 e 1000 (ex.: 4 ou "4px").`);
  }
  return number;
}

function parseOptionFields(item, label) {
  const data = {};
  if (item.title !== undefined) {
    const result = rules.text()(item.title);
    if (result.error) throw badRequest(`${label}.title ${result.error}.`);
    data.title = result.value;
  }
  for (const [field, allowed] of [
    ['shape', ['square', 'circle']],
    ['type', ['text', 'color']],
  ]) {
    if (item[field] === undefined) continue;
    if (!allowed.includes(item[field])) {
      throw badRequest(`${label}.${field} deve ser ${allowed.join(' ou ')}.`);
    }
    data[field] = item[field];
  }
  if (item.radius !== undefined) data.radius = parseRadius(item.radius, label);

  // A especificação usa "values" e também "value": os dois são aceitos.
  const values = item.values !== undefined ? item.values : item.value;
  if (values !== undefined) data.optionValues = parseOptionValues(values, label);
  return data;
}

function parseOptions(value, { allowExisting }) {
  const result = { create: [], update: [], remove: [] };
  const seen = new Set();

  requireList(value, 'options').forEach((item, index) => {
    const label = `options[${index}]`;
    if (!isPlainObject(item)) throw badRequest(`${label} deve ser um objeto.`);

    const isExisting = item.id !== undefined;
    if (isExisting && !allowExisting) throw badRequest(`${label}: não informe id na criação.`);
    if (isExisting) checkExistingId(item, label, seen);

    if (item.deleted === true) {
      if (!isExisting) throw badRequest(`${label}: informe o id da opção a excluir.`);
      result.remove.push(item.id);
      return;
    }

    const data = parseOptionFields(item, label);
    if (isExisting) {
      result.update.push({ id: item.id, ...data });
    } else {
      if (!data.title || !data.optionValues) {
        throw badRequest(`${label}: title e values são obrigatórios.`);
      }
      result.create.push(data);
    }
  });

  return result;
}

module.exports = { MAX_ITEMS, parseCategoryIds, parseImages, parseOptions };
