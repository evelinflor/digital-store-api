# Digital Store API

API REST da Digital Store, projeto final do curso de back-end da Digital College.
Segue a especificação [digitalcollegebr/projeto-backend](https://github.com/digitalcollegebr/projeto-backend):
CRUD de usuários, categorias e produtos, autenticação com JWT, migrations, testes e documentação Swagger.

## Equipe

- evelin thalita florencio leite
- Vicente Albuquerque Campos

## Tecnologias

Node.js, Express 5, Sequelize 6, MySQL 8, JWT, bcrypt, Swagger (swagger-ui-express), Jest e Supertest.

## Como rodar

### Requisitos

- [Node.js](https://nodejs.org) 20.17 ou superior
- [MySQL](https://dev.mysql.com/downloads/) 8 (ou use o modo SQLite, descrito abaixo)

### 1. Instalar as dependências

```bash
npm install
```

### 2. Criar o arquivo de configuração

Copie `.env.example` para `.env`:

```bash
cp .env.example .env        # Linux, macOS ou PowerShell
```

No `.env`, preencha `DB_PASSWORD` com a senha do seu MySQL e `JWT_SECRET` com um texto
aleatório de pelo menos 32 caracteres. Para gerar um:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Criar o banco e as tabelas

```bash
npm run db:create
npm run db:migrate
```

### 4. Iniciar a API

```bash
npm run dev     # desenvolvimento (reinicia ao salvar)
npm start       # execução normal
```

- API: `http://localhost:3000/v1`
- Documentação Swagger: `http://localhost:3000/docs`

### Modo SQLite (sem instalar o MySQL)

Para experimentar rapidamente, altere no `.env` para `DB_DIALECT=sqlite`, pule o
`npm run db:create` e execute `npm run db:migrate`. O banco fica no arquivo `database.sqlite`.

## Testes

```bash
npm test                # testes automatizados
npm run test:coverage   # testes com relatório de cobertura
npm run lint            # verificação do código
```

Os testes usam um banco SQLite em memória e **não** precisam de MySQL nem de `.env`.

Para rodá-los em um MySQL real, crie um banco exclusivo (`digital_store_test`), pois as
tabelas dele são apagadas, e defina `TEST_DB_DIALECT=mysql`:

```bash
TEST_DB_DIALECT=mysql npm test          # Linux e macOS
$env:TEST_DB_DIALECT="mysql"; npm test  # PowerShell
```

## Endpoints

| Método | Rota | Descrição | Token | Respostas |
|---|---|---|---|---|
| POST | `/v1/user` | Cadastrar usuário | não | 201, 400 |
| POST | `/v1/user/token` | Gerar token JWT | não | 200, 400 |
| GET | `/v1/user/:id` | Consultar usuário | não | 200, 404 |
| PUT | `/v1/user/:id` | Atualizar usuário | sim | 204, 400, 401, 404 |
| DELETE | `/v1/user/:id` | Excluir usuário | sim | 204, 401, 404 |
| GET | `/v1/category/search` | Listar categorias | não | 200, 400 |
| GET | `/v1/category/:id` | Consultar categoria | não | 200, 404 |
| POST | `/v1/category` | Cadastrar categoria | sim | 201, 400, 401 |
| PUT | `/v1/category/:id` | Atualizar categoria | sim | 204, 400, 401, 404 |
| DELETE | `/v1/category/:id` | Excluir categoria | sim | 204, 401, 404 |
| GET | `/v1/product/search` | Listar e filtrar produtos | não | 200, 400 |
| GET | `/v1/product/:id` | Consultar produto | não | 200, 404 |
| POST | `/v1/product` | Cadastrar produto | sim | 201, 400, 401 |
| PUT | `/v1/product/:id` | Atualizar produto | sim | 204, 400, 401, 404 |
| DELETE | `/v1/product/:id` | Excluir produto | sim | 204, 401, 404 |

### Autenticação

1. Cadastre um usuário em `POST /v1/user`.
2. Gere o token em `POST /v1/user/token`.
3. Envie o cabeçalho `Authorization: Bearer <token>` nas rotas protegidas.
   No Swagger, clique em **Authorize** e cole o token.

### Filtros

`GET /v1/category/search`: `limit` (padrão 12; `-1` traz tudo), `page`, `fields`, `use_in_menu`.

`GET /v1/product/search`: `limit`, `page`, `fields`, `match` (nome ou descrição),
`category_ids=1,2` (qualquer uma das categorias), `price-range=100-200` (campo `price`)
e `option[45]=GG,PP` (produtos cuja opção de id 45 tenha um dos valores).
Filtros diferentes são combinados com "E".

```
GET /v1/product/search?match=Tênis&price-range=100-200&fields=name,images,price
```

### Imagens e opções do produto

- As imagens são enviadas em base64 (PNG, JPEG ou WEBP; até 5 MB cada e 15 MB por requisição),
  salvas em `uploads/` e servidas em `/media/...`.
- Na atualização, em `images` e `options`: item **sem** `id` é criado; **com** `id` é alterado;
  com `id` e `"deleted": true` é excluído. Itens não citados permanecem iguais.

## Organização do código (padrão MVC)

```
src/
├── config/        # variáveis de ambiente e banco de dados
├── controllers/   # recebem a requisição e definem a resposta
├── database/      # migrations
├── docs/          # especificação OpenAPI (Swagger)
├── middleware/    # autenticação e tratamento de erros
├── models/        # modelos e relacionamentos do Sequelize
├── routes/        # rotas da API
├── services/      # regras de negócio e validações
├── utils/         # funções auxiliares
├── app.js         # configuração do Express
└── server.js      # inicialização do servidor
tests/             # testes com Jest e Supertest
```

Por ser uma API, a camada de visualização (View) é a própria resposta em JSON.
A camada de serviços separa as regras de negócio dos controllers.

## Banco de dados

```mermaid
erDiagram
    users {
        int id PK
        string firstname
        string surname
        string email UK
        string password "hash bcrypt"
    }
    categories {
        int id PK
        string name
        string slug UK
        boolean use_in_menu
    }
    products {
        int id PK
        boolean enabled
        string name
        string slug UK
        boolean use_in_menu
        int stock
        string description
        float price
        float price_with_discount
    }
    product_images {
        int id PK
        int product_id FK
        boolean enabled
        string path
    }
    product_options {
        int id PK
        int product_id FK
        string title
        enum shape
        int radius
        enum type
        string values
    }
    product_categories {
        int product_id PK, FK
        int category_id PK, FK
    }
    products ||--o{ product_images : possui
    products ||--o{ product_options : possui
    products ||--o{ product_categories : pertence
    categories ||--o{ product_categories : agrupa
```

`users`, `categories` e `products` também têm `created_at` e `updated_at`.

- Chaves estrangeiras com exclusão em cascata.
- Índices em `email`, `slug`, `price` e nas chaves estrangeiras.
- A busca de produtos usa uma consulta por relação (evita o problema N+1) e pede ao banco
  somente as colunas necessárias.
- Criação, atualização e exclusão de produtos usam transações.

## Decisões sobre a especificação

| Ponto | Decisão |
|---|---|
| Token ausente: a Seção 05 pede 400, mas cada endpoint pede 401 | **401**, o código HTTP próprio para falha de autenticação |
| "Todo POST exige token" | `POST /v1/user` e `POST /v1/user/token` são públicos; sem isso não haveria como obter o primeiro token |
| Opções usam `value` em um exemplo e `values` em outro | Os dois nomes são aceitos |
| `radius` é inteiro no banco, mas o exemplo envia `"4px"` | Aceita `4` ou `"4px"`; a resposta traz o número |
| Preços do tipo FLOAT | `FLOAT(10,2)`, com limite de 99999,99, para preservar os centavos (em sistema real, o ideal é `DECIMAL`) |
| URL no campo `content` na atualização | A URL atual mantém a imagem; uma URL externa passa a ser o endereço dela |
| `enabled` de imagens criadas pela API | `true`, quando não informado |
| `slug` e `email` | Únicos (repetição responde 400) |

## Limitações conhecidas

- **Não há perfis de acesso.** Como a especificação exige apenas um token válido, qualquer
  usuário autenticado pode alterar ou excluir qualquer registro, inclusive outros usuários.
  Antes de um uso real, seria preciso restringir cada usuário à própria conta e criar um
  perfil de administrador.
- Não há limite de tentativas de login (rate limiting) nem troca de senha.
- O filtro `match` interpreta `%` e `_` como curingas.
- Diferenças de maiúsculas e acentos na busca seguem o banco: o MySQL as ignora; o SQLite
  não ignora acentos.
- O `npm audit` aponta alertas moderados em dependências do `sequelize-cli`, usado apenas
  para executar comandos de banco no terminal.
