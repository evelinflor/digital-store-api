const jwt = require('jsonwebtoken');
const { User } = require('../src/models');
const {
  app,
  request,
  resetDatabase,
  closeDatabase,
  userPayload,
  authenticate,
} = require('./helpers');

let headers;

beforeAll(async () => {
  await resetDatabase();
  headers = await authenticate();
});
afterAll(closeDatabase);

const createUser = async (changes) => {
  const response = await request(app).post('/v1/user').send(userPayload(changes)).expect(201);
  return response.body;
};

describe('POST /v1/user', () => {
  it('cria o usuário sem devolver a senha e salva apenas o hash', async () => {
    const created = await createUser({ email: 'novo@mail.com' });
    expect(created).toEqual({
      id: expect.any(Number),
      firstname: 'Maria',
      surname: 'Silva',
      email: 'novo@mail.com',
    });
    const saved = await User.scope('withPassword').findByPk(created.id);
    expect(saved.password).not.toBe('123@123');
    expect(saved.password).toMatch(/^\$2[aby]\$/);
  });

  it.each([
    ['sem nome', { firstname: undefined }],
    ['e-mail inválido', { email: 'errado' }],
    ['senhas diferentes', { confirmPassword: 'outra-senha' }],
    ['senha curta', { password: '123', confirmPassword: '123' }],
  ])('responde 400: %s', async (_, changes) => {
    await request(app)
      .post('/v1/user')
      .send(userPayload({ email: 'x@mail.com', ...changes }))
      .expect(400);
  });

  it('responde 400 para e-mail repetido, mesmo com maiúsculas', async () => {
    await createUser({ email: 'repetido@mail.com' });
    await request(app)
      .post('/v1/user')
      .send(userPayload({ email: 'REPETIDO@mail.com' }))
      .expect(400);
  });

  it('responde 400 para JSON malformado ou corpo ausente', async () => {
    await request(app)
      .post('/v1/user')
      .set('Content-Type', 'application/json')
      .send('{"firstname":')
      .expect(400);
    await request(app).post('/v1/user').expect(400);
  });
});

describe('POST /v1/user/token', () => {
  beforeAll(() => createUser({ email: 'login@mail.com' }));

  it('devolve um token válido', async () => {
    const response = await request(app)
      .post('/v1/user/token')
      .send({ email: 'login@mail.com', password: '123@123' })
      .expect(200);
    const payload = jwt.verify(response.body.token, process.env.JWT_SECRET);
    expect(payload.sub).toBeDefined();
    expect(payload.password).toBeUndefined();
  });

  it.each([
    ['senha errada', { email: 'login@mail.com', password: 'errada' }],
    ['e-mail inexistente', { email: 'ninguem@mail.com', password: '123@123' }],
    ['sem senha', { email: 'login@mail.com' }],
  ])('responde 400: %s', async (_, payload) => {
    await request(app).post('/v1/user/token').send(payload).expect(400);
  });
});

describe('GET, PUT e DELETE /v1/user/:id', () => {
  it('consulta um usuário e responde 404 quando não existe', async () => {
    const created = await createUser({ email: 'consulta@mail.com' });
    const response = await request(app).get(`/v1/user/${created.id}`).expect(200);
    expect(response.body).toEqual(created);
    await request(app).get('/v1/user/999999').expect(404);
    await request(app).get('/v1/user/abc').expect(404);
  });

  it('atualiza o usuário (204, sem corpo)', async () => {
    const { id } = await createUser({ email: 'atualiza@mail.com' });
    const response = await request(app)
      .put(`/v1/user/${id}`)
      .set(headers)
      .send({ firstname: 'Joana', surname: 'Souza', email: 'joana@mail.com' })
      .expect(204);
    expect(response.text).toBe('');
    const after = await request(app).get(`/v1/user/${id}`).expect(200);
    expect(after.body.firstname).toBe('Joana');
  });

  it('responde 400, 401 e 404 na atualização', async () => {
    const { id } = await createUser({ email: 'falhas@mail.com' });
    await request(app).put(`/v1/user/${id}`).set(headers).send({}).expect(400);
    await request(app).put(`/v1/user/${id}`).send({ firstname: 'A' }).expect(401);
    await request(app).put('/v1/user/999999').set(headers).send({ firstname: 'A' }).expect(404);
  });

  it('recusa token falso, expirado ou de usuário excluído', async () => {
    const { id } = await createUser({ email: 'token@mail.com' });
    const fake = jwt.sign({ sub: String(id) }, 'outro-segredo');
    const expired = jwt.sign({ sub: String(id), exp: 1 }, process.env.JWT_SECRET);
    for (const token of [fake, expired, 'abc']) {
      await request(app)
        .delete(`/v1/user/${id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    }

    const valid = jwt.sign({ sub: String(id) }, process.env.JWT_SECRET);
    const own = { Authorization: `Bearer ${valid}` };
    await request(app).delete(`/v1/user/${id}`).set(own).expect(204);
    await request(app).delete(`/v1/user/${id}`).set(own).expect(401);
    await request(app).delete(`/v1/user/${id}`).set(headers).expect(404);
  });
});

describe('rotas desconhecidas', () => {
  it('responde 404 em JSON', async () => {
    const response = await request(app).get('/v1/nada').expect(404);
    expect(response.body.error).toBeDefined();
  });

  it('publica a documentação', async () => {
    const response = await request(app).get('/docs.json').expect(200);
    expect(Object.keys(response.body.paths)).toHaveLength(9);
    await request(app).get('/docs/').expect(200);
  });
});
