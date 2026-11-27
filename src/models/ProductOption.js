const { DataTypes } = require('sequelize');

/** Opção de um produto (cor, tamanho etc.). */
module.exports = (sequelize) =>
  sequelize.define(
    'ProductOption',
    {
      productId: { type: DataTypes.INTEGER, allowNull: false },
      title: { type: DataTypes.STRING, allowNull: false },
      shape: { type: DataTypes.ENUM('square', 'circle'), allowNull: false, defaultValue: 'square' },
      radius: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      type: { type: DataTypes.ENUM('text', 'color'), allowNull: false, defaultValue: 'text' },
      // No código o campo se chama "optionValues" para não confundir com
      // propriedades internas do Sequelize. No banco a coluna é "values".
      optionValues: { type: DataTypes.STRING, allowNull: false, field: 'values' },
    },
    { tableName: 'product_options', timestamps: false },
  );
