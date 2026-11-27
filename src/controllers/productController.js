// Controllers: recebem a requisição, chamam o serviço e definem a resposta.
const productService = require('../services/productService');

async function search(req, res) {
  res.status(200).json(await productService.search(req.query));
}

async function getById(req, res) {
  res.status(200).json(await productService.getById(req.params.id));
}

async function create(req, res) {
  res.status(201).json(await productService.create(req.body));
}

async function update(req, res) {
  await productService.update(req.params.id, req.body);
  res.status(204).end();
}

async function remove(req, res) {
  await productService.remove(req.params.id);
  res.status(204).end();
}

module.exports = { search, getById, create, update, remove };
