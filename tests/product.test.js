const fs = require('fs');
const path = require('path');
const { uploadDir } = require('../src/config/env');
const { Product, ProductImage, ProductOption, ProductCategory } = require('../src/models');
const { app, request, resetDatabase, closeDatabase, authenticate, PNG } = require('./helpers');

let headers;
let shoes;
let offers;

const payload = (changes = {}) => ({
  enabled: true,
  name: 'Tênis Corrida',
  slug: 'tenis-corrida',
  stock: 10,
  description: 'Leve e confortável',
  price: 119.9,
  price_with_discount: 99.9,
  category_ids: [shoes],
  images: [{ type: 'image/png', content: PNG }],
  options: [
    { title: 'Tamanho', shape: 'square', radius: '4px', type: 'text', value: ['P', 'GG', 'M'] },
    { title: 'Cor', shape: 'circle', type: 'color', values: ['#000', '#333'] },
  ],
  ...changes,
});

const post = (body) => request(app).post('/v1/product').set(headers).send(body);
const put = (id, body) => request(app).put(`/v1/product/${id}`).set(headers).send(body);
const get = async (id) => (await request(app).get(`/v1/product/${id}`).expect(200)).body;
const search = (queryString = '') => request(app).get(`/v1/product/search${queryString}`);

/** Caminho no disco do arquivo correspondente à URL de uma imagem. */
const fileOf = (url) => path.join(uploadDir, new URL(url).pathname.replace('/media/', ''));
const countFiles = () =>
  fs.existsSync(uploadDir)
    ? fs.readdirSync(uploadDir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
        .length
    : 0;

beforeEach(async () => {
  await resetDatabase();
  fs.rmSync(uploadDir, { recursive: true, force: true });
  headers = await authenticate();
  const ids = [];
  for (const slug of ['calcados', 'ofertas']) {
    const response = await request(app)
      .post('/v1/category')
      .set(headers)
      .send({ name: slug, slug })
      .expect(201);
    ids.push(response.body.id);
  }
  [shoes, offers] = ids;
});
afterAll(closeDatabase);

describe('POST e GET /v1/product', () => {
  it('cria o produto com categorias, imagens e opções', async () => {
    const created = await post(payload()).expect(201);
    const product = await get(created.body.id);

    expect(product).toMatchObject({
      name: 'Tênis Corrida',
      price: 119.9,
      price_with_discount: 99.9,
      category_ids: [shoes],
    });
    expect(product.options[0]).toMatchObject({ radius: 4, values: ['P', 'GG', 'M'] });
    expect(product.options[1]).toMatchObject({ shape: 'circle', type: 'color', radius: 0 });
    expect(product.images[0].content).toMatch(/^http:\/\/localhost:3000\/media\/products\//);

    const { pathname } = new URL(product.images[0].content);
    const image = await request(app).get(pathname).expect(200);
    expect(image.headers['content-type']).toBe('image/png');
  });

  it.each([
    ['sem preço', { price: undefined }],
    ['preço negativo', { price: -1 }],
    ['categoria inexistente', { category_ids: [999] }],
    ['arquivo que não é imagem', { images: [{ type: 'image/png', content: 'aGVsbG8=' }] }],
    ['tipo diferente do conteúdo', { images: [{ type: 'image/jpg', content: PNG }] }],
    ['formato de opção inválido', { options: [{ title: 'A', shape: 'x', values: ['1'] }] }],
    ['opção sem valores', { options: [{ title: 'A' }] }],
    ['id na criação', { images: [{ id: 1, content: PNG }] }],
  ])('responde 400: %s', async (_, changes) => {
    await post(payload(changes)).expect(400);
    expect(await Product.count()).toBe(0);
    expect(countFiles()).toBe(0);
  });

  it('desfaz tudo (banco e arquivos) quando uma etapa falha', async () => {
    // A categoria é conferida dentro da transação, depois de o produto ser inserido.
    await post(payload({ category_ids: [shoes, 999] })).expect(400);
    expect(await Product.count()).toBe(0);
    expect(await ProductImage.count()).toBe(0);
  });

  it('responde 400 para slug repetido, 401 sem token e 404 sem produto', async () => {
    await post(payload()).expect(201);
    await post(payload()).expect(400);
    await request(app).post('/v1/product').send(payload()).expect(401);
    await request(app).get('/v1/product/999').expect(404);
  });
});

describe('PUT /v1/product/:id', () => {
  let product;
  beforeEach(async () => {
    const images = [1, 2, 3].map(() => ({ type: 'image/png', content: PNG }));
    const created = await post(payload({ images })).expect(201);
    product = await get(created.body.id);
  });

  it('segue o formato do exemplo da especificação', async () => {
    const [first, second, third] = product.images;
    const [size, color] = product.options;

    await put(product.id, {
      name: 'Atualizado',
      slug: 'atualizado',
      stock: 20,
      price: 49.9,
      price_with_discount: 0,
      category_ids: [offers],
      images: [
        { type: 'image/png', content: PNG },
        { id: second.id, deleted: true },
        { id: third.id, content: PNG },
        { id: first.id, content: 'https://store.com/media/product-01/image-01.jpg' },
      ],
      options: [
        { id: size.id, deleted: true },
        { id: color.id, radius: '10px', value: ['42/43', '44/45'] },
        { title: 'Tipo', shape: 'square', type: 'text', values: ['100% algodão'] },
      ],
    }).expect(204);

    const after = await get(product.id);
    expect(after).toMatchObject({ name: 'Atualizado', price: 49.9, category_ids: [offers] });
    expect(after.images).toHaveLength(3);
    expect(after.images.map((i) => i.id)).not.toContain(second.id);
    expect(after.images[0].content).toBe('https://store.com/media/product-01/image-01.jpg');
    expect(after.options.map((o) => o.title)).toEqual(['Cor', 'Tipo']);
    expect(after.options[0]).toMatchObject({ radius: 10, values: ['42/43', '44/45'] });

    // Arquivos antigos apagados; ficam o substituído e o novo.
    for (const old of [first, second, third]) expect(fs.existsSync(fileOf(old.content))).toBe(false);
    expect(countFiles()).toBe(2);
  });

  it('mantém a imagem quando a URL enviada é a atual', async () => {
    const [first] = product.images;
    await put(product.id, { images: [{ id: first.id, content: first.content }] }).expect(204);
    expect(fs.existsSync(fileOf(first.content))).toBe(true);
  });

  it('não muda nada quando há um id que não é do produto', async () => {
    await put(product.id, { name: 'X', options: [{ id: 999, deleted: true }] }).expect(400);
    expect((await get(product.id)).name).toBe('Tênis Corrida');
  });

  it('preserva os arquivos quando a atualização falha', async () => {
    const [first] = product.images;
    await put(product.id, {
      images: [{ id: first.id, deleted: true }, { type: 'image/png', content: PNG }],
      options: [{ id: 999, deleted: true }],
    }).expect(400);
    expect(fs.existsSync(fileOf(first.content))).toBe(true);
    expect(countFiles()).toBe(3);
  });

  it('responde 400, 401 e 404', async () => {
    await put(product.id, {}).expect(400);
    await put(product.id, { stock: 1.5 }).expect(400);
    await request(app).put(`/v1/product/${product.id}`).send({ stock: 1 }).expect(401);
    await put(999, { stock: 1 }).expect(404);
  });
});

describe('DELETE /v1/product/:id', () => {
  it('remove o produto, as relações e os arquivos', async () => {
    const { body } = await post(payload()).expect(201);
    await request(app).delete(`/v1/product/${body.id}`).expect(401);
    await request(app).delete(`/v1/product/${body.id}`).set(headers).expect(204);
    await request(app).delete(`/v1/product/${body.id}`).set(headers).expect(404);

    for (const Model of [ProductImage, ProductOption, ProductCategory]) {
      expect(await Model.count()).toBe(0);
    }
    expect(countFiles()).toBe(0);
  });
});

describe('GET /v1/product/search', () => {
  let ids;
  let sizeOption;
  beforeEach(async () => {
    const items = [
      { name: 'Tênis Azul', slug: 'a', price: 100, category_ids: [shoes], sizes: ['PP', 'M'] },
      { name: 'Camisa', slug: 'b', price: 119.9, category_ids: [offers], sizes: ['GG'] },
      { name: 'Meia', slug: 'c', price: 250, category_ids: [shoes, offers], sizes: ['P'] },
    ];
    ids = [];
    for (const { sizes, ...item } of items) {
      const response = await post(
        payload({ ...item, options: [{ title: 'Tamanho', values: sizes }] }),
      ).expect(201);
      ids.push(response.body.id);
      if (item.slug === 'a') sizeOption = response.body.options[0].id;
    }
  });

  const found = async (queryString) =>
    (await search(queryString).expect(200)).body.data.map((p) => p.id);

  it('devolve o formato da especificação', async () => {
    const { body } = await search().expect(200);
    expect(body).toMatchObject({ total: 3, limit: 12, page: 1 });
    expect(Object.keys(body.data[0]).sort()).toEqual(
      [
        'category_ids',
        'description',
        'enabled',
        'id',
        'images',
        'name',
        'options',
        'price',
        'price_with_discount',
        'slug',
        'stock',
      ].sort(),
    );
    expect(body.data[2].category_ids).toEqual([shoes, offers]);
  });

  it('pagina contando produtos, e não linhas das relações', async () => {
    const { body } = await search('?limit=2&page=2').expect(200);
    expect(body.total).toBe(3);
    expect(body.data.map((p) => p.id)).toEqual([ids[2]]);
    expect(await found('?limit=-1')).toEqual(ids);
  });

  it('limita os campos', async () => {
    const { body } = await search('?fields=name,images,price&limit=1').expect(200);
    expect(Object.keys(body.data[0]).sort()).toEqual(['images', 'name', 'price']);
  });

  it('filtra por termo, categoria, preço e opção', async () => {
    expect(await found(`?match=${encodeURIComponent('Tênis')}`)).toEqual([ids[0]]);
    expect(await found('?match=confort')).toEqual(ids);
    expect(await found(`?category_ids=${shoes}`)).toEqual([ids[0], ids[2]]);
    expect(await found(`?category_ids=${shoes},${offers}`)).toEqual(ids);
    expect(await found('?price-range=100-119.90')).toEqual([ids[0], ids[1]]);
    expect(await found('?price-range=119.90-300')).toEqual([ids[1], ids[2]]);
    expect(await found(`?option[${sizeOption}]=GG,PP`)).toEqual([ids[0]]);
    expect(await found(`?option%5B${sizeOption}%5D=PP`)).toEqual([ids[0]]);
    // "P" não pode combinar com "PP".
    expect(await found(`?option[${sizeOption}]=P`)).toEqual([]);
    expect(await found('?option[999]=M')).toEqual([]);
    expect(await found(`?category_ids=${offers}&price-range=200-300`)).toEqual([ids[2]]);
    expect(await found('?category_ids=999')).toEqual([]);
  });

  it.each([
    '?price-range=200-100',
    '?price-range=abc',
    '?category_ids=a',
    '?option[x]=1',
    '?option[1]=',
    '?fields=password',
    '?limit=-2',
  ])('responde 400 para %s', async (queryString) => {
    await search(queryString).expect(400);
  });

  it('trata o texto da busca apenas como texto', async () => {
    expect(await found(`?match=${encodeURIComponent("' OR 1=1 --")}`)).toEqual([]);
  });
});
