const fs = require('fs/promises');
const path = require('path');
const request = require('supertest');
const { DataTypes } = require('sequelize');
const app = require('../src/app');
const { uploadDir } = require('../src/config/env');
const { sequelize } = require('../src/models');

const migrationsDir = path.join(__dirname, '..', 'src', 'database', 'migrations');

/** Recria o banco executando as mesmas migrations usadas fora dos testes. */
async function resetDatabase() {
  const queryInterface = sequelize.getQueryInterface();
  const migrations = (await fs.readdir(migrationsDir)).sort().map((file) =>
    require(path.join(migrationsDir, file)),
  );
  for (const migration of [...migrations].reverse()) await migration.down(queryInterface);
  for (const migration of migrations) await migration.up(queryInterface, DataTypes);
}

async function closeDatabase() {
  await sequelize.close();
  await fs.rm(uploadDir, { recursive: true, force: true });
}

const userPayload = (changes = {}) => ({
  firstname: 'Maria',
  surname: 'Silva',
  email: 'maria@mail.com',
  password: '123@123',
  confirmPassword: '123@123',
  ...changes,
});

/** Cria um usuário e devolve o cabeçalho de autorização dele. */
async function authenticate() {
  const user = userPayload({ email: `teste${Date.now()}${Math.random()}@mail.com` });
  await request(app).post('/v1/user').send(user).expect(201);
  const response = await request(app)
    .post('/v1/user/token')
    .send({ email: user.email, password: user.password })
    .expect(200);
  return { Authorization: `Bearer ${response.body.token}` };
}

const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

module.exports = { app, request, resetDatabase, closeDatabase, userPayload, authenticate, PNG };
