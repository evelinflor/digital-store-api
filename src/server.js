const app = require('./app');
const { port, appUrl, jwt } = require('./config/env');
const { sequelize } = require('./models');

/** Confere a configuração e a conexão com o banco antes de abrir o servidor. */
async function start() {
  if (!jwt.secret || jwt.secret.length < 32) {
    throw new Error('Defina JWT_SECRET no arquivo .env com pelo menos 32 caracteres.');
  }
  await sequelize.authenticate();

  app.listen(port, (error) => {
    if (error) throw error;
    console.log(`API disponível em ${appUrl}`);
    console.log(`Documentação em ${appUrl}/docs`);
  });
}

start().catch((error) => {
  console.error('Não foi possível iniciar a API:', error.message);
  process.exit(1);
});
