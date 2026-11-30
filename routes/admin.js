const express = require('express');
const router = express.Router();
const Usuario = require('../models/Usuario');
const Encargado = require('../models/Encargado');
const Adherente = require('../models/Adherente');

const isAuthenticated = (req, res, next) => {
    if (req.session.userId) return next();
    res.redirect('/');
};

router.get('/dashboard', isAuthenticated, async (req, res) => {
    const { userId, userRole, movimientoId } = req.session;
    let totalEncargados, totalAdherentes, totalUsuarios = null, totalVotos, encargados;

    if (userRole === 'admin') {
        totalEncargados = await Encargado.countDocuments({ movimientoId });
        totalAdherentes = await Adherente.countDocuments({ movimientoId });
        totalUsuarios = await Usuario.countDocuments({ movimientoId });
        totalVotos = await Adherente.countDocuments({ movimientoId, voto: true });
        const listas = await Encargado.find({ movimientoId }).populate('usuarioId', 'username').sort({ nombreCompleto: 1 });
        encargados = [];
        for (const e of listas) {
            const adh = await Adherente.find({ encargadoId: e._id });
            const votaron = adh.filter(a => a.voto).length;
            encargados.push({
                id: e.id, ci: e.ci, nombreCompleto: e.nombreCompleto, distrito: e.distrito,
                propietario: e.usuarioId ? e.usuarioId.username : 'Sin cuenta',
                totalAdherentes: adh.length, votaron,
                noVotaron: adh.length - votaron,
                porcentaje: adh.length ? Math.round((votaron / adh.length) * 100) : 0
            });
        }
    } else {
        totalEncargados = await Encargado.countDocuments({ usuarioId: userId, movimientoId });
        const idsEncargados = await Encargado.find({ usuarioId: userId, movimientoId }).distinct('_id');
        totalAdherentes = await Adherente.countDocuments({ movimientoId, encargadoId: { $in: idsEncargados } });
        totalVotos = await Adherente.countDocuments({ movimientoId, voto: true, encargadoId: { $in: idsEncargados } });
        const listas = await Encargado.find({ usuarioId: userId, movimientoId }).sort({ nombreCompleto: 1 });
        encargados = [];
        for (const e of listas) {
            const adh = await Adherente.find({ encargadoId: e._id });
            const votaron = adh.filter(a => a.voto).length;
            encargados.push({
                id: e.id, ci: e.ci, nombreCompleto: e.nombreCompleto, distrito: e.distrito,
                propietario: req.session.username,
                totalAdherentes: adh.length, votaron,
                noVotaron: adh.length - votaron,
                porcentaje: adh.length ? Math.round((votaron / adh.length) * 100) : 0
            });
        }
    }
    res.render('dashboard', { totalAdherentes, totalEncargados, totalUsuarios, totalVotos, encargados });
});

router.get('/encargados/nuevo', isAuthenticated, (req, res) => {
    if (req.session.userRole !== 'admin') return res.redirect('/dashboard');
    res.render('encargado_nuevo');
});

router.post('/encargados/nuevo', isAuthenticated, async (req, res) => {
    if (req.session.userRole !== 'admin') return res.redirect('/dashboard');
    try {
        const { username, password } = req.body;
        let usuarioId = req.session.userId;

        if (username && password) {
            const existe = await Usuario.findOne({ username });
            if (existe) {
                return res.status(400).send("<h1>Error</h1><p>El usuario '" + username + "' ya existe. Elegí otro nombre.</p><a href='/encargados/nuevo'>Volver</a>");
            }
            const nuevoUsuario = await Usuario.create({ username, password, role: 'user', movimientoId: req.session.movimientoId });
            usuarioId = nuevoUsuario.id;
        }

        const datos = { ...req.body };
        delete datos.username;
        delete datos.password;
        const encargado = await Encargado.create({ ...datos, usuarioId, movimientoId: req.session.movimientoId });
        res.redirect('/encargados/' + encargado.id);
    } catch (e) {
        res.status(400).send("<h1>Error</h1><p>" + e.message + "</p><a href='/encargados/nuevo'>Volver</a>");
    }
});

module.exports = router;
