const express = require('express');
const router = express.Router();
const { Sequelize } = require('sequelize');

const sessSeq = new Sequelize({ dialect: 'sqlite', storage: './database/sessions.sqlite', logging: false });

router.get('/conectados', async (req, res) => {
    if (!req.session.userId || req.session.userRole !== 'admin') return res.redirect('/');
    let filas = [];
    try { filas = await sessSeq.query("SELECT sess FROM sessions WHERE expired > " + Date.now(), { type: Sequelize.QueryTypes.SELECT }); } catch (e) { filas = []; }
    const vistos = {};
    filas.forEach(f => {
        try {
            const s = JSON.parse(f.sess);
            if (s.userId && s.movimientoId === req.session.movimientoId) {
                vistos[s.userId] = { username: s.username, role: s.userRole };
            }
        } catch (e) {}
    });
    const conectados = Object.values(vistos);
    const encargadosOnline = conectados.filter(c => c.role !== 'admin');
    res.render('conectados', { conectados, encargadosOnline });
});

module.exports = router;
