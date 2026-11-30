const { mongoose } = require('../database/database');

const AdherenteSchema = new mongoose.Schema({
    nombreCompleto: { type: String, required: true },
    ci: { type: String, required: true },
    distrito: { type: String, default: '' },
    localVotacion: { type: String, default: '' },
    telefono: { type: String, default: '' },
    mesa: { type: Number, default: null },
    voto: { type: Boolean, default: false },
    encargadoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Encargado', default: null },
    movimientoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Movimiento', default: null }
}, { timestamps: true, versionKey: false });

AdherenteSchema.index({ ci: 1, movimientoId: 1 }, { unique: true });

module.exports = mongoose.model('Adherente', AdherenteSchema);
