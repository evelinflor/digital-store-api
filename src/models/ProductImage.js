const { DataTypes } = require('sequelize');

/** Imagem de um produto. "path" é o caminho relativo à pasta de uploads. */
module.exports = (sequelize) =>
  sequelize.define(
    'ProductImage',
    {
      productId: { type: DataTypes.INTEGER, allowNull: false },
      enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      path: { type: DataTypes.STRING, allowNull: false },
    },
    { tableName: 'product_images', timestamps: false },
  );
