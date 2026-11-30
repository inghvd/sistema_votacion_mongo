const { Sequelize } = require('sequelize');
const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: './movimiento.sqlite',
  logging: false 
});
module.exports = sequelize;
