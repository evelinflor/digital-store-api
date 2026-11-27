const express = require('express');
const controller = require('../controllers/categoryController');
const auth = require('../middleware/auth');

const router = express.Router();
const json = express.json();

router.get('/search', controller.search); // precisa vir antes de "/:id"
router.get('/:id', controller.getById);
router.post('/', auth, json, controller.create);
router.put('/:id', auth, json, controller.update);
router.delete('/:id', auth, controller.remove);

module.exports = router;
