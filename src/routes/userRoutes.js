const express = require('express');
const controller = require('../controllers/userController');
const auth = require('../middleware/auth');

const router = express.Router();
const json = express.json();

// Públicas: sem elas ninguém conseguiria criar a conta nem obter o token.
router.post('/token', json, controller.createToken);
router.post('/', json, controller.create);
router.get('/:id', controller.getById);

// Protegidas: exigem token.
router.put('/:id', auth, json, controller.update);
router.delete('/:id', auth, controller.remove);

module.exports = router;
