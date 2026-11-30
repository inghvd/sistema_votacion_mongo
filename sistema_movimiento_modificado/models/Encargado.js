const { DataTypes } = require('sequelize');
const sequelize = require('../database/database');

const Encargado = sequelize.define('Encargado', {
    nombreCompleto: { type: DataTypes.STRING, allowNull: false },
    ci: { type: DataTypes.STRING, allowNull: false },
    telefono: { type: DataTypes.STRING },
    departamento: { type: DataTypes.STRING },
    distrito: { type: DataTypes.STRING },
    localVotacionEncargado: { type: DataTypes.STRING },
    mesaEncargado: { type: DataTypes.INTEGER },
    usuarioId: { type: DataTypes.INTEGER },
    movimientoId: { type: DataTypes.INTEGER, allowNull: true }
});

module.exports = Encargado;
