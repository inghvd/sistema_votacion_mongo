const express = require('express');
const router = express.Router();
const sequelize = require('../database/database');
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
        totalEncargados = await Encargado.count({ where: { movimientoId } });
        totalAdherentes = await Adherente.count({ where: { movimientoId } });
        totalUsuarios = await Usuario.count({ where: { movimientoId } });
        totalVotos = await Adherente.count({ where: { movimientoId, voto: true } });
        const listas = await Encargado.findAll({
            where: { movimientoId },
            include: [
                { model: Adherente, as: 'adherentes', attributes: ['id', 'voto'] },
                { model: Usuario, attributes: ['username'] }
            ],
            order: [['nombreCompleto', 'ASC']]
        });
        encargados = listas.map(e => {
            const adh = e.adherentes || [];
            const votaron = adh.filter(a => a.voto).length;
            return {
                id: e.id, ci: e.ci, nombreCompleto: e.nombreCompleto, distrito: e.distrito,
                propietario: e.Usuario ? e.Usuario.username : 'Sin cuenta',
                totalAdherentes: adh.length, votaron,
                noVotaron: adh.length - votaron,
                porcentaje: adh.length ? Math.round((votaron / adh.length) * 100) : 0
            };
        });
    } else {
        totalEncargados = await Encargado.count({ where: { usuarioId: userId, movimientoId } });
        totalAdherentes = await Adherente.count({
            where: { movimientoId },
            include: [{ model: Encargado, as: 'encargado', where: { usuarioId: userId }, attributes: [] }]
        });
        totalVotos = await Adherente.count({
            where: { movimientoId, voto: true },
            include: [{ model: Encargado, as: 'encargado', where: { usuarioId: userId }, attributes: [] }]
        });
        const listas = await Encargado.findAll({
            where: { usuarioId: userId, movimientoId },
            include: { model: Adherente, as: 'adherentes', attributes: ['id', 'voto'] },
            order: [['nombreCompleto', 'ASC']]
        });
        encargados = listas.map(e => {
            const adh = e.adherentes || [];
            const votaron = adh.filter(a => a.voto).length;
            return {
                id: e.id, ci: e.ci, nombreCompleto: e.nombreCompleto, distrito: e.distrito,
                propietario: req.session.username,
                totalAdherentes: adh.length, votaron,
                noVotaron: adh.length - votaron,
                porcentaje: adh.length ? Math.round((votaron / adh.length) * 100) : 0
            };
        });
    }
    res.render('dashboard', { totalAdherentes, totalEncargados, totalUsuarios, totalVotos, encargados });
});

router.get('/encargados/nuevo', isAuthenticated, (req, res) => { if (req.session.userRole !== 'admin') return res.redirect('/dashboard'); res.render('encargado_nuevo'); });

router.post('/encargados/nuevo', isAuthenticated, async (req, res) => {
    if (req.session.userRole !== 'admin') return res.redirect('/dashboard'); // SOLO_ADMIN_ENCARGADOS
    let transaction;
    try {
        transaction = await sequelize.transaction();
        const { username, password } = req.body;
        let usuarioId = req.session.userId;

        if (req.session.userRole === 'admin' && username && password) {
            const existe = await Usuario.findOne({ where: { username }, transaction });
            if (existe) {
                await transaction.rollback();
                return res.status(400).send("<h1>Error</h1><p>El usuario '" + username + "' ya existe. Elegí otro nombre.</p><a href='/encargados/nuevo'>Volver</a>");
            }
            const nuevoUsuario = await Usuario.create({ username, password, role: 'user', movimientoId: req.session.movimientoId }, { transaction });
            usuarioId = nuevoUsuario.id;
        }

        const datos = { ...req.body };
        delete datos.username;
        delete datos.password;
        const encargado = await Encargado.create({ ...datos, usuarioId, movimientoId: req.session.movimientoId }, { transaction });

        await transaction.commit();
        res.redirect('/encargados/' + encargado.id);
    } catch (e) {
        if (transaction) { try { await transaction.rollback(); } catch (e2) {} }
        res.status(400).send("<h1>Error</h1><p>" + e.message + "</p><a href='/encargados/nuevo'>Volver</a>");
    }
});

module.exports = router;
