const { DataTypes } = require('sequelize');
const sequelize = require('../database/database');
const bcrypt = require('bcryptjs');

const Usuario = sequelize.define('Usuario', {
    username: { type: DataTypes.STRING, allowNull: false, unique: true },
    password: { type: DataTypes.STRING, allowNull: false },
    role: {
        type: DataTypes.STRING,
        defaultValue: 'user'
    },
    movimientoId: {
        type: DataTypes.INTEGER,
        allowNull: true
    }
}, {
    hooks: { 
        beforeCreate: async (u) => { 
            const salt = await bcrypt.genSalt(10); 
            u.password = await bcrypt.hash(u.password, salt); 
        } 
    }
});

Usuario.prototype.validarPassword = function(p) { 
    return bcrypt.compare(p, this.password); 
};

module.exports = Usuario;
