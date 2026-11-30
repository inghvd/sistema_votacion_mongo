const { mongoose } = require('../database/database');
const bcrypt = require('bcryptjs');

const UsuarioSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true, trim: true },
    password: { type: String, required: true },
    role: { type: String, default: 'user' },
    movimientoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Movimiento', default: null }
}, { timestamps: true, versionKey: false });

UsuarioSchema.pre('save', async function (next) {
    if (!this.isModified('password')) return next();
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

UsuarioSchema.methods.validarPassword = function (p) {
    return bcrypt.compare(p, this.password);
};

module.exports = mongoose.model('Usuario', UsuarioSchema);
