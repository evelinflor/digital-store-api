const { DataTypes } = require('sequelize');

/** Produto da loja. */
module.exports = (sequelize) =>
  sequelize.define(
    'Product',
    {
      enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      name: { type: DataTypes.STRING, allowNull: false },
      slug: { type: DataTypes.STRING, allowNull: false, unique: true },
      use_in_menu: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      stock: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      description: { type: DataTypes.STRING, allowNull: true },
      price: { type: DataTypes.FLOAT(10, 2), allowNull: false },
      price_with_discount: { type: DataTypes.FLOAT(10, 2), allowNull: false },
    },
    { tableName: 'products', timestamps: true },
  );
