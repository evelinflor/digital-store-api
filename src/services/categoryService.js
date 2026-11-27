const { Category } = require('../models');
const { badRequest, notFound } = require('../utils/errors');
const { single, parsePagination, parseFields, pick, parseId } = require('../utils/query');
const { rules, validate } = require('../utils/validation');

const FIELDS = ['id', 'name', 'slug', 'use_in_menu'];

const schema = {
  name: rules.text(),
  slug: rules.slug(),
  use_in_menu: rules.boolean(),
};

async function findCategoryOrFail(rawId) {
  const id = parseId(rawId);
  const category = id && (await Category.findByPk(id));
  if (!category) throw notFound('Categoria não encontrada.');
  return category;
}

async function ensureSlugIsFree(slug, ignoreId) {
  const owner = await Category.findOne({ where: { slug }, attributes: ['id'] });
  if (owner && owner.id !== ignoreId) throw badRequest('Já existe uma categoria com esse slug.');
}

async function search(query) {
  const { limit, page, options } = parsePagination(query);
  const fields = parseFields(query, FIELDS, FIELDS);

  const where = {};
  const useInMenu = single(query, 'use_in_menu');
  if (useInMenu !== undefined) {
    if (!['true', 'false'].includes(useInMenu)) {
      throw badRequest('O parâmetro "use_in_menu" deve ser true ou false.');
    }
    where.use_in_menu = useInMenu === 'true';
  }

  const { rows, count } = await Category.findAndCountAll({
    where,
    attributes: fields, // busca no banco somente as colunas pedidas
    order: [['id', 'ASC']],
    ...options,
  });

  const data = rows.map((row) => pick(row.get({ plain: true }), fields));
  return { data, total: count, limit, page };
}

async function getById(rawId) {
  const category = await findCategoryOrFail(rawId);
  return pick(category.get({ plain: true }), FIELDS);
}

async function create(body) {
  const data = validate(body, schema, { required: ['name', 'slug'] });
  await ensureSlugIsFree(data.slug);
  const category = await Category.create(data);
  return pick(category.get({ plain: true }), FIELDS);
}

async function update(rawId, body) {
  const category = await findCategoryOrFail(rawId);
  const data = validate(body, schema, { partial: true });
  if (!Object.keys(data).length) {
    throw badRequest('Informe ao menos um destes campos: name, slug, use_in_menu.');
  }
  if (data.slug) await ensureSlugIsFree(data.slug, category.id);
  await category.update(data);
}

async function remove(rawId) {
  const category = await findCategoryOrFail(rawId);
  await category.destroy();
}

module.exports = { search, getById, create, update, remove };
