const {
  sequelize,
  Category,
  Product,
  ProductImage,
  ProductOption,
  ProductCategory,
} = require('../models');
const { badRequest, notFound } = require('../utils/errors');
const { parsePagination, parseFields, pick, parseId } = require('../utils/query');
const { rules, validate } = require('../utils/validation');
const imageStorage = require('./imageStorage');
const { MAX_ITEMS, parseCategoryIds, parseImages, parseOptions } = require('./productInput');
const { buildWhere } = require('./productSearch');

const COLUMNS = [
  'id',
  'enabled',
  'name',
  'slug',
  'use_in_menu',
  'stock',
  'description',
  'price',
  'price_with_discount',
];
const RELATIONS = ['category_ids', 'images', 'options'];
const ALL_FIELDS = [...COLUMNS, ...RELATIONS];
// Campos devolvidos quando "fields" não é informado (os do exemplo da especificação).
const DEFAULT_FIELDS = ALL_FIELDS.filter((field) => field !== 'use_in_menu');

const schema = {
  enabled: rules.boolean(),
  name: rules.text(),
  slug: rules.slug(),
  use_in_menu: rules.boolean(),
  stock: rules.integer(),
  description: rules.optionalText(),
  price: rules.price(),
  price_with_discount: rules.price(),
};
const REQUIRED = ['name', 'slug', 'price', 'price_with_discount'];

/**
 * Carrega somente as relações que serão exibidas. "separate: true" faz uma
 * consulta por relação (e não por produto), evitando linhas duplicadas e N+1.
 */
function includesFor(fields) {
  const include = [];
  if (fields.includes('category_ids')) {
    include.push({
      model: ProductCategory,
      as: 'categoryLinks',
      attributes: ['productId', 'categoryId'],
      separate: true,
      order: [['categoryId', 'ASC']],
    });
  }
  if (fields.includes('images')) {
    include.push({ model: ProductImage, as: 'images', separate: true, order: [['id', 'ASC']] });
  }
  if (fields.includes('options')) {
    include.push({ model: ProductOption, as: 'options', separate: true, order: [['id', 'ASC']] });
  }
  return include;
}

/** Colunas buscadas no banco (o id é sempre necessário para as relações). */
const attributesFor = (fields) => [...new Set(['id', ...fields.filter((f) => COLUMNS.includes(f))])];

/** Converte o registro do banco para o formato de resposta da API. */
function toResponse(product, fields) {
  const plain = product.get({ plain: true });
  if (fields.includes('category_ids')) {
    plain.category_ids = plain.categoryLinks.map((link) => link.categoryId);
  }
  if (fields.includes('images')) {
    plain.images = plain.images.map((image) => ({
      id: image.id,
      content: imageStorage.toPublicUrl(image.path),
    }));
  }
  if (fields.includes('options')) {
    plain.options = plain.options.map((option) => ({
      id: option.id,
      title: option.title,
      shape: option.shape,
      radius: option.radius,
      type: option.type,
      values: option.optionValues.split(','),
    }));
  }
  return pick(plain, fields);
}

async function search(query) {
  const { limit, page, options } = parsePagination(query);
  const fields = parseFields(query, ALL_FIELDS, DEFAULT_FIELDS);
  const where = await buildWhere(query);

  const [total, products] = await Promise.all([
    Product.count({ where }),
    Product.findAll({
      where,
      attributes: attributesFor(fields),
      include: includesFor(fields),
      order: [['id', 'ASC']],
      ...options,
    }),
  ]);

  return { data: products.map((p) => toResponse(p, fields)), total, limit, page };
}

async function getById(rawId) {
  const id = parseId(rawId);
  const product =
    id && (await Product.findByPk(id, { include: includesFor(DEFAULT_FIELDS) }));
  if (!product) throw notFound('Produto não encontrado.');
  return toResponse(product, DEFAULT_FIELDS);
}

async function ensureSlugIsFree(slug, ignoreId) {
  const owner = await Product.findOne({ where: { slug }, attributes: ['id'] });
  if (owner && owner.id !== ignoreId) throw badRequest('Já existe um produto com esse slug.');
}

async function ensureCategoriesExist(ids, transaction) {
  const found = await Category.count({ where: { id: ids }, transaction });
  if (found !== ids.length) throw badRequest('category_ids contém uma categoria que não existe.');
}

async function setCategories(productId, ids, transaction) {
  await ensureCategoriesExist(ids, transaction);
  await ProductCategory.destroy({ where: { productId }, transaction });
  await ProductCategory.bulkCreate(
    ids.map((categoryId) => ({ productId, categoryId })),
    { transaction },
  );
}

/** Busca os itens (imagens ou opções) citados e confere se são deste produto. */
async function findOwned(Model, productId, changes, label, transaction) {
  const ids = [...changes.update.map((item) => item.id), ...changes.remove];
  const found = await Model.findAll({ where: { id: ids, productId }, transaction });
  if (found.length !== ids.length) {
    throw badRequest(`${label}: há um id que não pertence a este produto.`);
  }
  return new Map(found.map((item) => [item.id, item]));
}

async function ensureWithinLimit(Model, productId, label, transaction) {
  if ((await Model.count({ where: { productId }, transaction })) > MAX_ITEMS) {
    throw badRequest(`Um produto aceita no máximo ${MAX_ITEMS} ${label}.`);
  }
}

/**
 * Aplica as mudanças nas imagens. Os arquivos novos e os que devem ser
 * apagados são anotados em "files" e tratados ao fim da transação.
 */
async function applyImages(productId, changes, transaction, files) {
  const owned = await findOwned(ProductImage, productId, changes, 'images', transaction);

  for (const id of changes.remove) {
    const image = owned.get(id);
    files.obsolete.push(image.path);
    await image.destroy({ transaction });
  }

  for (const { id, file, url, enabled } of changes.update) {
    const image = owned.get(id);
    const data = {};
    if (enabled !== undefined) data.enabled = enabled;

    if (file) {
      data.path = await imageStorage.save(productId, file);
      files.created.push(data.path);
      files.obsolete.push(image.path);
    } else if (url && url !== imageStorage.toPublicUrl(image.path)) {
      // Uma URL deste servidor só é aceita se for a da própria imagem.
      if (url.startsWith(imageStorage.MEDIA_PREFIX)) {
        throw badRequest(`images: a URL informada não é a da imagem ${id}.`);
      }
      data.path = url;
      files.obsolete.push(image.path);
    }
    await image.update(data, { transaction });
  }

  for (const { file, enabled = true } of changes.create) {
    const path = await imageStorage.save(productId, file);
    files.created.push(path);
    await ProductImage.create({ productId, path, enabled }, { transaction });
  }

  await ensureWithinLimit(ProductImage, productId, 'imagens', transaction);
}

async function applyOptions(productId, changes, transaction) {
  const owned = await findOwned(ProductOption, productId, changes, 'options', transaction);

  for (const id of changes.remove) await owned.get(id).destroy({ transaction });
  for (const { id, ...data } of changes.update) await owned.get(id).update(data, { transaction });
  for (const data of changes.create) {
    await ProductOption.create({ ...data, productId }, { transaction });
  }

  await ensureWithinLimit(ProductOption, productId, 'opções', transaction);
}

/**
 * Executa "work" em uma transação. Se algo falhar, o banco volta ao estado
 * anterior e os arquivos recém-criados são apagados.
 */
async function withTransaction(work) {
  const files = { created: [], obsolete: [] };
  let result;
  try {
    result = await sequelize.transaction((transaction) => work(transaction, files));
  } catch (error) {
    await imageStorage.removeFiles(files.created);
    throw error;
  }
  // Arquivos antigos só são apagados depois que o banco confirmou a mudança.
  await imageStorage.removeFiles(files.obsolete);
  return result;
}

/** Valida o corpo inteiro antes de tocar no banco. */
function parseBody(body, { isUpdate }) {
  const data = validate(body, schema, { required: REQUIRED, partial: isUpdate });
  const options = { allowExisting: isUpdate };
  return {
    data,
    categoryIds:
      body.category_ids === undefined ? undefined : parseCategoryIds(body.category_ids),
    images: body.images === undefined ? undefined : parseImages(body.images, options),
    options: body.options === undefined ? undefined : parseOptions(body.options, options),
  };
}

async function create(body) {
  const input = parseBody(body, { isUpdate: false });
  await ensureSlugIsFree(input.data.slug);

  const id = await withTransaction(async (transaction, files) => {
    const product = await Product.create(input.data, { transaction });
    if (input.categoryIds) await setCategories(product.id, input.categoryIds, transaction);
    if (input.images) await applyImages(product.id, input.images, transaction, files);
    if (input.options) await applyOptions(product.id, input.options, transaction);
    return product.id;
  });

  return getById(String(id));
}

async function update(rawId, body) {
  const id = parseId(rawId);
  const product = id && (await Product.findByPk(id));
  if (!product) throw notFound('Produto não encontrado.');

  const input = parseBody(body, { isUpdate: true });
  const hasChanges =
    Object.keys(input.data).length || input.categoryIds || input.images || input.options;
  if (!hasChanges) throw badRequest('Nenhum campo válido para atualizar.');
  if (input.data.slug) await ensureSlugIsFree(input.data.slug, id);

  await withTransaction(async (transaction, files) => {
    // "updated_at" também muda quando só as relações são alteradas.
    product.set(input.data);
    product.changed('updatedAt', true);
    await product.save({ transaction });
    if (input.categoryIds) await setCategories(id, input.categoryIds, transaction);
    if (input.images) await applyImages(id, input.images, transaction, files);
    if (input.options) await applyOptions(id, input.options, transaction);
  });
}

async function remove(rawId) {
  const id = parseId(rawId);
  const product = id && (await Product.findByPk(id));
  if (!product) throw notFound('Produto não encontrado.');

  await withTransaction(async (transaction, files) => {
    const images = await ProductImage.findAll({ where: { productId: id }, transaction });
    files.obsolete.push(...images.map((image) => image.path));

    for (const Model of [ProductImage, ProductOption, ProductCategory]) {
      await Model.destroy({ where: { productId: id }, transaction });
    }
    await product.destroy({ transaction });
  });
}

module.exports = { search, getById, create, update, remove };
