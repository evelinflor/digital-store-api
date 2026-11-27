const express = require('express');
const controller = require('../controllers/productController');
const auth = require('../middleware/auth');

const router = express.Router();
// Limite maior por causa das imagens em base64. O token é conferido antes,
// para que um corpo grande só seja lido de usuários autenticados.
const json = express.json({ limit: '15mb' });

router.get('/search', controller.search); // precisa vir antes de "/:id"
router.get('/:id', controller.getById);
router.post('/', auth, json, controller.create);
router.put('/:id', auth, json, controller.update);
router.delete('/:id', auth, controller.remove);

module.exports = router;
