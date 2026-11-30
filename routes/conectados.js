const express = require('express');
const router = express.Router();
const { mongoose } = require('../database/database');

// Modelo temporal para consultar la colección 'sessions' en MongoDB
const SessionSchema = new mongoose.Schema({}, { strict: false, versionKey: false });
let SessionModel;
try {
    SessionModel = mongoose.model('Session');
} catch (e) {
    SessionModel = mongoose.model('Session', SessionSchema, 'sessions');
}

router.get('/conectados', async (req, res) => {
    if (!req.session.userId || req.session.userRole !== 'admin') return res.redirect('/');
    try {
        const sesiones = await SessionModel.find({});
        const vistos = {};
        for (const s of sesiones) {
            try {
                const data = typeof s.session === 'string' ? JSON.parse(s.session) : s.session;
                if (data.userId && data.movimientoId === req.session.movimientoId) {
                    vistos[data.userId] = { username: data.username, role: data.userRole };
                }
            } catch (e) {}
        }
        const conectados = Object.values(vistos);
        const encargadosOnline = conectados.filter(c => c.role !== 'admin');
        res.render('conectados', { conectados, encargadosOnline });
    } catch (e) {
        res.render('conectados', { conectados: [], encargadosOnline: [] });
    }
});

module.exports = router;
