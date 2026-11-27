// Especificação OpenAPI exibida pelo Swagger em /docs.
const { appUrl } = require('../config/env');

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema, example) => ({
  'application/json': { schema, ...(example && { example }) },
});
const body = (schema, example) => ({ required: true, content: json(schema, example) });

const MESSAGES = {
  200: 'Requisição bem sucedida',
  201: 'Registro criado',
  204: 'Requisição bem sucedida, sem corpo de resposta',
  400: 'Dados da requisição incorretos',
  401: 'Token não enviado, inválido ou expirado',
  404: 'Recurso não encontrado',
};

/** Monta a lista de respostas; "success" é o corpo da resposta de sucesso. */
function responses(codes, success) {
  return Object.fromEntries(
    codes.map((code) => {
      const response = { description: MESSAGES[code] };
      if (code < 300 && success) response.content = json(success);
      if (code >= 400) response.content = json(ref('Error'));
      return [code, response];
    }),
  );
}

const idParam = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'integer', minimum: 1 },
};

const query = (name, description, example, schema = { type: 'string' }) => ({
  name,
  in: 'query',
  description,
  required: false,
  schema,
  ...(example !== undefined && { example }),
});

const pagination = [
  query('limit', 'Itens por página. Use -1 para todos. Padrão: 12', undefined, {
    type: 'integer',
  }),
  query('page', 'Página (ignorada quando limit=-1). Padrão: 1', undefined, { type: 'integer' }),
];

const secured = [{ bearerAuth: [] }];

const list = (item) => ({
  type: 'object',
  properties: {
    data: { type: 'array', items: ref(item) },
    total: { type: 'integer' },
    limit: { type: 'integer' },
    page: { type: 'integer' },
  },
});

const object = (properties, required) => ({
  type: 'object',
  properties,
  ...(required && { required }),
});
const string = { type: 'string' };
const integer = { type: 'integer' };
const number = { type: 'number' };
const boolean = { type: 'boolean' };
const arrayOf = (items) => ({ type: 'array', items });

// PNG de 1x1 pixel, para testar o envio de imagens direto pelo Swagger.
const TINY_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const productProperties = {
  enabled: boolean,
  name: string,
  slug: string,
  use_in_menu: boolean,
  stock: integer,
  description: string,
  price: number,
  price_with_discount: number,
  category_ids: arrayOf(integer),
};

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Digital Store API',
    version: '1.0.0',
    description:
      'API REST da Digital Store. Para as rotas com cadeado: crie um usuário, ' +
      'gere o token em POST /v1/user/token, clique em "Authorize" e cole o token.',
  },
  servers: [{ url: appUrl }],
  tags: [{ name: 'Usuários' }, { name: 'Categorias' }, { name: 'Produtos' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Error: object({ error: string, details: arrayOf(string) }, ['error']),
      User: object({ id: integer, firstname: string, surname: string, email: string }),
      UserInput: object(
        {
          firstname: string,
          surname: string,
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 6 },
          confirmPassword: string,
        },
        ['firstname', 'surname', 'email', 'password', 'confirmPassword'],
      ),
      UserUpdate: object({ firstname: string, surname: string, email: string }),
      Credentials: object({ email: string, password: string }, ['email', 'password']),
      Token: object({ token: string }),
      Category: object({ id: integer, name: string, slug: string, use_in_menu: boolean }),
      CategoryInput: object({ name: string, slug: string, use_in_menu: boolean }, [
        'name',
        'slug',
      ]),
      CategoryUpdate: object({ name: string, slug: string, use_in_menu: boolean }),
      Image: object({ id: integer, content: { type: 'string', description: 'URL da imagem' } }),
      ImageInput: object({
        id: { type: 'integer', description: 'Somente na atualização' },
        deleted: { type: 'boolean', description: 'Somente na atualização' },
        enabled: boolean,
        type: { type: 'string', enum: ['image/png', 'image/jpg', 'image/jpeg', 'image/webp'] },
        content: { type: 'string', description: 'Imagem em base64 (até 5 MB)' },
      }),
      Option: object({
        id: integer,
        title: string,
        shape: { type: 'string', enum: ['square', 'circle'] },
        radius: integer,
        type: { type: 'string', enum: ['text', 'color'] },
        values: arrayOf(string),
      }),
      OptionInput: object({
        id: { type: 'integer', description: 'Somente na atualização' },
        deleted: { type: 'boolean', description: 'Somente na atualização' },
        title: string,
        shape: { type: 'string', enum: ['square', 'circle'] },
        radius: { type: 'string', example: '4px' },
        type: { type: 'string', enum: ['text', 'color'] },
        values: arrayOf(string),
      }),
      Product: object({
        id: integer,
        ...productProperties,
        images: arrayOf(ref('Image')),
        options: arrayOf(ref('Option')),
      }),
      ProductInput: object(
        {
          ...productProperties,
          images: arrayOf(ref('ImageInput')),
          options: arrayOf(ref('OptionInput')),
        },
        ['name', 'slug', 'price', 'price_with_discount'],
      ),
      ProductUpdate: object({
        ...productProperties,
        images: arrayOf(ref('ImageInput')),
        options: arrayOf(ref('OptionInput')),
      }),
    },
  },
  paths: {
    '/v1/user': {
      post: {
        tags: ['Usuários'],
        summary: 'Cadastrar usuário',
        requestBody: body(ref('UserInput'), {
          firstname: 'Maria',
          surname: 'Silva',
          email: 'maria@mail.com',
          password: '123@123',
          confirmPassword: '123@123',
        }),
        responses: responses([201, 400], ref('User')),
      },
    },
    '/v1/user/token': {
      post: {
        tags: ['Usuários'],
        summary: 'Gerar token JWT',
        requestBody: body(ref('Credentials'), { email: 'maria@mail.com', password: '123@123' }),
        responses: responses([200, 400], ref('Token')),
      },
    },
    '/v1/user/{id}': {
      parameters: [idParam],
      get: {
        tags: ['Usuários'],
        summary: 'Consultar usuário',
        responses: responses([200, 404], ref('User')),
      },
      put: {
        tags: ['Usuários'],
        summary: 'Atualizar usuário',
        security: secured,
        requestBody: body(ref('UserUpdate'), {
          firstname: 'Maria',
          surname: 'Souza',
          email: 'maria@mail.com',
        }),
        responses: responses([204, 400, 401, 404]),
      },
      delete: {
        tags: ['Usuários'],
        summary: 'Excluir usuário',
        security: secured,
        responses: responses([204, 401, 404]),
      },
    },
    '/v1/category/search': {
      get: {
        tags: ['Categorias'],
        summary: 'Listar categorias',
        parameters: [
          ...pagination,
          query('fields', 'Campos retornados, separados por vírgula', undefined),
          query('use_in_menu', 'Filtra pelas categorias do menu', undefined, { type: 'boolean' }),
        ],
        responses: responses([200, 400], list('Category')),
      },
    },
    '/v1/category': {
      post: {
        tags: ['Categorias'],
        summary: 'Cadastrar categoria',
        security: secured,
        requestBody: body(ref('CategoryInput'), {
          name: 'Tênis',
          slug: 'tenis',
          use_in_menu: true,
        }),
        responses: responses([201, 400, 401], ref('Category')),
      },
    },
    '/v1/category/{id}': {
      parameters: [idParam],
      get: {
        tags: ['Categorias'],
        summary: 'Consultar categoria',
        responses: responses([200, 404], ref('Category')),
      },
      put: {
        tags: ['Categorias'],
        summary: 'Atualizar categoria',
        security: secured,
        requestBody: body(ref('CategoryUpdate'), {
          name: 'Calçados',
          slug: 'calcados',
          use_in_menu: true,
        }),
        responses: responses([204, 400, 401, 404]),
      },
      delete: {
        tags: ['Categorias'],
        summary: 'Excluir categoria',
        security: secured,
        responses: responses([204, 401, 404]),
      },
    },
    '/v1/product/search': {
      get: {
        tags: ['Produtos'],
        summary: 'Listar e filtrar produtos',
        parameters: [
          ...pagination,
          query('fields', 'Campos retornados, ex.: name,images,price'),
          query('match', 'Termo procurado no nome ou na descrição'),
          query('category_ids', 'Ids de categorias, ex.: 1,2'),
          query('price-range', 'Faixa de preço, ex.: 100-200'),
          query(
            'option[1]',
            'Filtro por opção: o número é o id da opção. Ex.: option[1]=P,M. ' +
              'No Swagger o número é fixo; troque-o direto na URL.',
          ),
        ],
        responses: responses([200, 400], list('Product')),
      },
    },
    '/v1/product': {
      post: {
        tags: ['Produtos'],
        summary: 'Cadastrar produto',
        security: secured,
        requestBody: body(ref('ProductInput'), {
          enabled: true,
          name: 'Tênis Corrida',
          slug: 'tenis-corrida',
          stock: 10,
          description: 'Tênis leve para o dia a dia',
          price: 199.9,
          price_with_discount: 149.9,
          category_ids: [],
          images: [{ type: 'image/png', content: TINY_PNG }],
          options: [
            { title: 'Tamanho', shape: 'square', radius: '4px', type: 'text', values: ['40', '41'] },
          ],
        }),
        responses: responses([201, 400, 401], ref('Product')),
      },
    },
    '/v1/product/{id}': {
      parameters: [idParam],
      get: {
        tags: ['Produtos'],
        summary: 'Consultar produto',
        responses: responses([200, 404], ref('Product')),
      },
      put: {
        tags: ['Produtos'],
        summary: 'Atualizar produto',
        description:
          'Envie só o que deseja mudar. Em images e options: item sem id é criado; ' +
          'com id é alterado; com id e deleted=true é excluído.',
        security: secured,
        requestBody: body(ref('ProductUpdate'), { stock: 20, price_with_discount: 129.9 }),
        responses: responses([204, 400, 401, 404]),
      },
      delete: {
        tags: ['Produtos'],
        summary: 'Excluir produto',
        security: secured,
        responses: responses([204, 401, 404]),
      },
    },
  },
};
