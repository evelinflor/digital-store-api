const { Sequelize } = require('sequelize');
const config = require('../config/database').current;

const sequelize = new Sequelize(config.database, config.username, config.password, config);

const User = require('./User')(sequelize);
const Category = require('./Category')(sequelize);
const Product = require('./Product')(sequelize);
const ProductImage = require('./ProductImage')(sequelize);
const ProductOption = require('./ProductOption')(sequelize);
const ProductCategory = require('./ProductCategory')(sequelize);

// Um produto tem várias imagens e várias opções.
Product.hasMany(ProductImage, { as: 'images', foreignKey: 'productId', onDelete: 'CASCADE' });
ProductImage.belongsTo(Product, { foreignKey: 'productId' });
Product.hasMany(ProductOption, { as: 'options', foreignKey: 'productId', onDelete: 'CASCADE' });
ProductOption.belongsTo(Product, { foreignKey: 'productId' });

// Produtos e categorias: relação muitos para muitos.
Product.belongsToMany(Category, {
  through: ProductCategory,
  as: 'categories',
  foreignKey: 'productId',
  otherKey: 'categoryId',
});
Category.belongsToMany(Product, {
  through: ProductCategory,
  as: 'products',
  foreignKey: 'categoryId',
  otherKey: 'productId',
});
Product.hasMany(ProductCategory, { as: 'categoryLinks', foreignKey: 'productId' });

module.exports = {
  sequelize,
  User,
  Category,
  Product,
  ProductImage,
  ProductOption,
  ProductCategory,
};
