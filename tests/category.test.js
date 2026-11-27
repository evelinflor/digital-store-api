const { app, request, resetDatabase, closeDatabase, authenticate } = require('./helpers');

let headers;

beforeAll(async () => {
  await resetDatabase();
  headers = await authenticate();
  // 14 categorias: as de número par aparecem no menu.
  for (let i = 1; i <= 14; i += 1) {
    await request(app)
      .post('/v1/category')
      .set(headers)
      .send({ name: `Categoria ${i}`, slug: `categoria-${i}`, use_in_menu: i % 2 === 0 })
      .expect(201);
  }
});
afterAll(closeDatabase);

const search = (queryString = '') => request(app).get(`/v1/category/search${queryString}`);

describe('GET /v1/category/search', () => {
  it('usa 12 itens e a página 1 como padrão', async () => {
    const { body } = await search().expect(200);
    expect(body).toMatchObject({ total: 14, limit: 12, page: 1 });
    expect(body.data).toHaveLength(12);
    expect(body.data[0]).toEqual({
      id: 1,
      name: 'Categoria 1',
      slug: 'categoria-1',
      use_in_menu: false,
    });
  });

  it('pagina os resultados', async () => {
    const { body } = await search('?limit=5&page=3').expect(200);
    expect(body.data.map((c) => c.id)).toEqual([11, 12, 13, 14]);
  });

  it('devolve tudo com limit=-1', async () => {
    const { body } = await search('?limit=-1&page=7').expect(200);
    expect(body).toMatchObject({ limit: -1, page: 1 });
    expect(body.data).toHaveLength(14);
  });

  it('filtra pelo menu e limita os campos', async () => {
    const { body } = await search('?use_in_menu=true&fields=name,slug').expect(200);
    expect(body.total).toBe(7);
    expect(body.data[0]).toEqual({ name: 'Categoria 2', slug: 'categoria-2' });
  });

  it.each(['?limit=0', '?limit=abc', '?page=-1', '?fields=senha', '?use_in_menu=sim', '?limit=1&limit=2'])(
    'responde 400 para %s',
    async (queryString) => {
      await search(queryString).expect(400);
    },
  );
});

describe('CRUD de categoria', () => {
  it('consulta, atualiza e exclui', async () => {
    const created = await request(app)
      .post('/v1/category')
      .set(headers)
      .send({ name: 'Ofertas', slug: 'ofertas' })
      .expect(201);
    expect(created.body.use_in_menu).toBe(false);
    const url = `/v1/category/${created.body.id}`;

    await request(app).put(url).set(headers).send({ use_in_menu: true }).expect(204);
    const found = await request(app).get(url).expect(200);
    expect(found.body.use_in_menu).toBe(true);

    await request(app).delete(url).set(headers).expect(204);
    await request(app).get(url).expect(404);
    await request(app).delete(url).set(headers).expect(404);
    await request(app).put(url).set(headers).send({ name: 'X' }).expect(404);
  });

  it('exige token em POST, PUT e DELETE', async () => {
    await request(app).post('/v1/category').send({ name: 'A', slug: 'a' }).expect(401);
    await request(app).put('/v1/category/1').send({ name: 'A' }).expect(401);
    await request(app).delete('/v1/category/1').expect(401);
  });

  it.each([
    ['sem nome', { slug: 'sem-nome' }],
    ['slug inválido', { name: 'A', slug: 'Com Espaço' }],
    ['slug repetido', { name: 'A', slug: 'categoria-1' }],
    ['tipo errado', { name: 'A', slug: 'tipo', use_in_menu: 'sim' }],
  ])('responde 400: %s', async (_, payload) => {
    await request(app).post('/v1/category').set(headers).send(payload).expect(400);
  });
});
