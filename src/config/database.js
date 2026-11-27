const path = require('path');
const { rootDir } = require('./env');

const dialect = process.env.DB_DIALECT || 'mysql';

// Opções comuns a todos os bancos.
const common = {
  dialect,
  logging: false,
  define: {
    underscored: true, // createdAt no código vira created_at no banco
    freezeTableName: true,
  },
};

const sqlite = {
  ...common,
  storage:
    process.env.DB_STORAGE === ':memory:'
      ? ':memory:'
      : path.resolve(rootDir, process.env.DB_STORAGE || 'database.sqlite'),
};

const mysql = {
  ...common,
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  database: process.env.DB_NAME || 'digital_store',
  username: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || null,
  define: { ...common.define, charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' },
  // Usado pelo comando "db:create".
  charset: 'utf8mb4',
  collate: 'utf8mb4_unicode_ci',
};

const config = dialect === 'sqlite' ? sqlite : mysql;

// O sequelize-cli procura a configuração pelo nome do ambiente (NODE_ENV).
module.exports = { development: config, test: config, production: config, current: config };
