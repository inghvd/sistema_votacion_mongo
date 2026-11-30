const { DataTypes } = require('sequelize');
const sequelize = require('../database/database');

const Adherente = sequelize.define('Adherente', {
    nombreCompleto: { type: DataTypes.STRING, allowNull: false },
    ci: { type: DataTypes.STRING, allowNull: false },
    distrito: { type: DataTypes.STRING },
    localVotacion: { type: DataTypes.STRING },
    telefono: { type: DataTypes.STRING },
    mesa: { type: DataTypes.INTEGER },
    voto: { type: DataTypes.BOOLEAN, defaultValue: false },
    movimientoId: { type: DataTypes.INTEGER, allowNull: true }
});

module.exports = Adherente;
