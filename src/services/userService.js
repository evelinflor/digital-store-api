const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { jwt: jwtConfig } = require('../config/env');
const { User } = require('../models');
const { badRequest, notFound } = require('../utils/errors');
const { parseId } = require('../utils/query');
const { rules, validate, requireBody } = require('../utils/validation');

const SALT_ROUNDS = 10;

// Hash usado quando o e-mail não existe, para o login demorar o mesmo tempo
// nos dois casos e não revelar quais e-mails estão cadastrados.
const DUMMY_HASH = bcrypt.hashSync('senha-inexistente', SALT_ROUNDS);

const profileSchema = {
  firstname: rules.text(),
  surname: rules.text(),
  email: rules.email(),
};

const toResponse = ({ id, firstname, surname, email }) => ({ id, firstname, surname, email });

async function findUserOrFail(rawId) {
  const id = parseId(rawId);
  const user = id && (await User.findByPk(id));
  if (!user) throw notFound('Usuário não encontrado.');
  return user;
}

async function ensureEmailIsFree(email, ignoreId) {
  const owner = await User.findOne({ where: { email }, attributes: ['id'] });
  if (owner && owner.id !== ignoreId) throw badRequest('Este e-mail já está cadastrado.');
}

/** O bcrypt considera apenas os primeiros 72 bytes da senha. */
function checkPassword(password, confirmPassword) {
  const errors = [];
  if (typeof password !== 'string' || password.length < 6) {
    errors.push('password: deve ter pelo menos 6 caracteres');
  } else if (Buffer.byteLength(password) > 72) {
    errors.push('password: deve ter no máximo 72 bytes');
  }
  if (password !== confirmPassword) errors.push('confirmPassword: deve ser igual a password');
  if (errors.length) throw badRequest('Dados inválidos.', errors);
}

async function getById(rawId) {
  return toResponse(await findUserOrFail(rawId));
}

async function create(body) {
  const data = validate(body, profileSchema, { required: ['firstname', 'surname', 'email'] });
  checkPassword(body.password, body.confirmPassword);
  await ensureEmailIsFree(data.email);

  const password = await bcrypt.hash(body.password, SALT_ROUNDS);
  return toResponse(await User.create({ ...data, password }));
}

async function update(rawId, body) {
  const user = await findUserOrFail(rawId);
  const data = validate(body, profileSchema, { partial: true });
  if (!Object.keys(data).length) {
    throw badRequest('Informe ao menos um destes campos: firstname, surname, email.');
  }
  if (data.email) await ensureEmailIsFree(data.email, user.id);
  await user.update(data);
}

async function remove(rawId) {
  const user = await findUserOrFail(rawId);
  await user.destroy();
}

async function createToken(body) {
  const { email, password } = requireBody(body);
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    throw badRequest('Informe email e password.');
  }

  const user = await User.scope('withPassword').findOne({
    where: { email: email.trim().toLowerCase() },
  });
  const matches = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
  if (!user || !matches) throw badRequest('E-mail ou senha incorretos.');

  const token = jwt.sign({}, jwtConfig.secret, {
    subject: String(user.id),
    expiresIn: jwtConfig.expiresIn,
    algorithm: 'HS256',
  });
  return { token };
}

module.exports = { getById, create, update, remove, createToken };
