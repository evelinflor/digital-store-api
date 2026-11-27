// Ambiente dos testes: banco SQLite em memória e pasta de uploads temporária.
// Definido antes de qualquer módulo, tem prioridade sobre o arquivo .env.
const os = require('os');
const path = require('path');

process.env.NODE_ENV = 'test';
// Para rodar os testes em um MySQL real: TEST_DB_DIALECT=mysql e um banco
// EXCLUSIVO para testes em TEST_DB_NAME (as tabelas dele são apagadas).
process.env.DB_DIALECT = process.env.TEST_DB_DIALECT || 'sqlite';
process.env.DB_STORAGE = ':memory:';
if (process.env.DB_DIALECT === 'mysql') {
  process.env.DB_NAME = process.env.TEST_DB_NAME || 'digital_store_test';
}
process.env.APP_URL = 'http://localhost:3000';
process.env.JWT_SECRET = 'segredo-usado-apenas-nos-testes-automatizados';
process.env.JWT_EXPIRES_IN = '1h';
process.env.UPLOAD_DIR = path.join(os.tmpdir(), `digital-store-test-${process.pid}`);
