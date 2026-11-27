// Controllers: recebem a requisição, chamam o serviço e definem a resposta.
const categoryService = require('../services/categoryService');

async function search(req, res) {
  res.status(200).json(await categoryService.search(req.query));
}

async function getById(req, res) {
  res.status(200).json(await categoryService.getById(req.params.id));
}

async function create(req, res) {
  res.status(201).json(await categoryService.create(req.body));
}

async function update(req, res) {
  await categoryService.update(req.params.id, req.body);
  res.status(204).end();
}

async function remove(req, res) {
  await categoryService.remove(req.params.id);
  res.status(204).end();
}

module.exports = { search, getById, create, update, remove };
