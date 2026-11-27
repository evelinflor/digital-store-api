const jwt = require('jsonwebtoken');
const { jwt: jwtConfig } = require('../config/env');
const { User } = require('../models');
const { unauthorized } = require('../utils/errors');

/**
 * Exige o cabeçalho "Authorization: Bearer <token>" com um token válido.
 * Se estiver tudo certo, guarda o id do usuário em req.userId.
 */
async function auth(req, res, next) {
  const [scheme, token, extra] = (req.headers.authorization || '').split(' ');

  if (!/^bearer$/i.test(scheme) || !token || extra) {
    throw unauthorized('Envie o cabeçalho Authorization: Bearer <token>.');
  }

  let payload;
  try {
    payload = jwt.verify(token, jwtConfig.secret, { algorithms: ['HS256'] });
  } catch {
    throw unauthorized('Token inválido ou expirado.');
  }

  // O token de um usuário que já foi excluído deixa de valer.
  const user = await User.findByPk(payload.sub, { attributes: ['id'] });
  if (!user) throw unauthorized('Token inválido ou expirado.');

  req.userId = user.id;
  next();
}

module.exports = auth;
