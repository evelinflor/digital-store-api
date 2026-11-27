const { DataTypes } = require('sequelize');

/** Usuário da loja. O campo "password" guarda somente o hash da senha. */
module.exports = (sequelize) =>
  sequelize.define(
    'User',
    {
      firstname: { type: DataTypes.STRING, allowNull: false },
      surname: { type: DataTypes.STRING, allowNull: false },
      email: { type: DataTypes.STRING, allowNull: false, unique: true },
      password: { type: DataTypes.STRING, allowNull: false },
    },
    {
      tableName: 'users',
      timestamps: true,
      // A senha nunca é carregada, a menos que seja pedida explicitamente.
      defaultScope: { attributes: { exclude: ['password'] } },
      scopes: { withPassword: {} },
    },
  );
