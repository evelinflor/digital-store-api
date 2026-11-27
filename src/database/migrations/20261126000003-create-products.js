'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('products', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      enabled: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      name: { type: Sequelize.STRING, allowNull: false },
      slug: { type: Sequelize.STRING, allowNull: false, unique: true },
      use_in_menu: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      stock: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      description: { type: Sequelize.STRING, allowNull: true },
      // FLOAT(10,2): mantém o tipo pedido e preserva os centavos no MySQL.
      price: { type: Sequelize.FLOAT(10, 2), allowNull: false },
      price_with_discount: { type: Sequelize.FLOAT(10, 2), allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    // Índice usado pelo filtro de faixa de preço.
    await queryInterface.addIndex('products', ['price']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('products');
  },
};
