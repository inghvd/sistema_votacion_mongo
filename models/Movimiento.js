const { mongoose } = require('../database/database');

const MovimientoSchema = new mongoose.Schema({
    nombre: { type: String, required: true, unique: true },
    candidato: { type: String, default: '' },
    subtitulo: { type: String, default: 'ELECCIONES NACIONALES Y DEPARTAMENTALES' }
}, { timestamps: true, versionKey: false });

module.exports = mongoose.model('Movimiento', MovimientoSchema);
