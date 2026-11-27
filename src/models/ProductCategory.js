const { DataTypes } = require('sequelize');

/** Ligação entre produtos e categorias. */
module.exports = (sequelize) =>
  sequelize.define(
    'ProductCategory',
    {
      productId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true },
      categoryId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true },
    },
    { tableName: 'product_categories', timestamps: false },
  );
