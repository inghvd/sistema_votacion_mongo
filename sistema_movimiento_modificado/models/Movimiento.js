const { DataTypes } = require('sequelize');
const sequelize = require('../database/database');

const Movimiento = sequelize.define('Movimiento', {
    nombre: { 
        type: DataTypes.STRING, 
        allowNull: false,
        unique: true
    },
    candidato: { 
        type: DataTypes.STRING,
        allowNull: true
    },
    subtitulo: { 
        type: DataTypes.STRING,
        defaultValue: 'ELECCIONES NACIONALES Y DEPARTAMENTALES'
    }
});

module.exports = Movimiento;
