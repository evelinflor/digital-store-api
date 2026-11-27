// Monta os filtros da busca de produtos a partir dos parâmetros da URL.
const { Op } = require('sequelize');
const { ProductCategory, ProductOption } = require('../models');
const { badRequest } = require('../utils/errors');
const { single, toPositiveInt, splitList } = require('../utils/query');

function matchFilter(query) {
  const match = single(query, 'match');
  if (!match) return null;
  const like = { [Op.like]: `%${match}%` };
  return { [Op.or]: [{ name: like }, { description: like }] };
}

function priceFilter(query) {
  const range = single(query, 'price-range');
  if (range === undefined) return null;
  const parts = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/.exec(range);
  if (!parts || Number(parts[1]) > Number(parts[2])) {
    throw badRequest('O parâmetro "price-range" deve ter o formato mínimo-máximo, ex.: 100-200.');
  }
  // A folga de meio centavo compensa a imprecisão do tipo FLOAT nas bordas.
  return { price: { [Op.between]: [Number(parts[1]) - 0.005, Number(parts[2]) + 0.005] } };
}

/** Produtos que estão em pelo menos uma das categorias informadas. */
async function categoryFilter(query) {
  const raw = single(query, 'category_ids');
  if (raw === undefined) return null;
  const ids = splitList(raw).map((id) => toPositiveInt(id, 'category_ids'));
  if (!ids.length) throw badRequest('O parâmetro "category_ids" está vazio.');

  const links = await ProductCategory.findAll({
    where: { categoryId: ids },
    attributes: ['productId'],
    raw: true,
  });
  return { id: [...new Set(links.map((link) => link.productId))] };
}

/**
 * option[45]=GG,PP -> produtos cuja opção de id 45 tem o valor GG ou PP.
 * Vários parâmetros "option" precisam ser atendidos ao mesmo tempo.
 */
async function optionFilters(query) {
  const wanted = new Map();
  for (const key of Object.keys(query)) {
    if (!key.startsWith('option[')) continue;
    const found = /^option\[(\d+)\]$/.exec(key);
    if (!found) throw badRequest('Use o formato option[id]=valor1,valor2.');
    const values = splitList(single(query, key));
    if (!values.length) throw badRequest(`O parâmetro "${key}" está vazio.`);
    wanted.set(toPositiveInt(found[1], key), values.map((v) => v.toLowerCase()));
  }
  if (!wanted.size) return [];

  // Uma única consulta pela chave primária traz todas as opções citadas.
  const options = await ProductOption.findAll({ where: { id: [...wanted.keys()] } });
  const byId = new Map(options.map((option) => [option.id, option]));

  return [...wanted].map(([id, values]) => {
    const option = byId.get(id);
    const matches =
      option && option.optionValues.split(',').some((v) => values.includes(v.toLowerCase()));
    return { id: matches ? option.productId : [] };
  });
}

/** Junta todos os filtros informados (condição "E" entre eles). */
async function buildWhere(query) {
  const conditions = [
    matchFilter(query),
    priceFilter(query),
    await categoryFilter(query),
    ...(await optionFilters(query)),
  ].filter(Boolean);

  return conditions.length ? { [Op.and]: conditions } : {};
}

module.exports = { buildWhere };
