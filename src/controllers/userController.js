// Controllers: recebem a requisição, chamam o serviço e definem a resposta.
const userService = require('../services/userService');

async function getById(req, res) {
  res.status(200).json(await userService.getById(req.params.id));
}

async function create(req, res) {
  res.status(201).json(await userService.create(req.body));
}

async function update(req, res) {
  await userService.update(req.params.id, req.body);
  res.status(204).end();
}

async function remove(req, res) {
  await userService.remove(req.params.id);
  res.status(204).end();
}

async function createToken(req, res) {
  res.status(200).json(await userService.createToken(req.body));
}

module.exports = { getById, create, update, remove, createToken };
