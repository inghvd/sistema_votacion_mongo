const { mongoose } = require('../database/database');

const EncargadoSchema = new mongoose.Schema({
    nombreCompleto: { type: String, required: true },
    ci: { type: String, required: true },
    telefono: { type: String, default: '' },
    departamento: { type: String, default: '' },
    distrito: { type: String, default: '' },
    localVotacionEncargado: { type: String, default: '' },
    mesaEncargado: { type: Number, default: null },
    usuarioId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', default: null },
    movimientoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Movimiento', default: null }
}, { timestamps: true, versionKey: false, toJSON: { virtuals: true }, toObject: { virtuals: true } });

EncargadoSchema.index({ ci: 1, movimientoId: 1 }, { unique: true });

EncargadoSchema.virtual('adherentes', {
    ref: 'Adherente',
    localField: '_id',
    foreignField: 'encargadoId'
});

module.exports = mongoose.model('Encargado', EncargadoSchema);
