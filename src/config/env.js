const path = require('path');
require('dotenv').config({ quiet: true });

const rootDir = path.resolve(__dirname, '..', '..');
const port = Number(process.env.PORT) || 3000;

/** Configurações da aplicação, lidas das variáveis de ambiente. */
module.exports = {
  port,
  appUrl: (process.env.APP_URL || `http://localhost:${port}`).replace(/\/+$/, ''),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  },
  uploadDir: path.resolve(rootDir, process.env.UPLOAD_DIR || 'uploads'),
  rootDir,
};
