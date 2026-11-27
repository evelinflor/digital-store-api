const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const { corsOrigin, uploadDir } = require('./config/env');
const openapi = require('./docs/openapi');
const routes = require('./routes');
const { unknownRoute, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.disable('x-powered-by');
app.use(cors({ origin: corsOrigin }));

// Documentação interativa (Swagger).
app.get('/docs.json', (req, res) => res.json(openapi));
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));

// Imagens enviadas. "nosniff" impede o navegador de adivinhar outro formato.
app.use(
  '/media',
  express.static(uploadDir, {
    index: false,
    setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff'),
  }),
);

app.use('/v1', routes);

app.use(unknownRoute);
app.use(errorHandler);

module.exports = app;
