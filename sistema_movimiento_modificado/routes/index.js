const express = require('express');
const router = express.Router();
const { Sequelize } = require('sequelize');
const sequelize = require('../database/database');
const Usuario = require('../models/Usuario');
const Encargado = require('../models/Encargado');
const Adherente = require('../models/Adherente');
const Movimiento = require('../models/Movimiento');
const generarPDF = require('../util/generadorPdf');
const generarPdfResumen = require('../util/generadorPdfResumen');

const isAuthenticated = (req, res, next) => {
    if (req.session.userId) {
        return next();
    }
    res.redirect('/');
};

router.get('/', (req, res) => res.render('index'));
router.get('/register', async (req, res) => {
    const hayUsuarios = (await Usuario.count()) > 0;
    if (hayUsuarios && !(req.session.userId && req.session.userRole === 'admin')) return res.redirect('/');
    res.render('register');
});

router.post('/register', async (req, res) => {
    const hayUsuarios = (await Usuario.count()) > 0;
    if (hayUsuarios && !(req.session.userId && req.session.userRole === 'admin')) return res.redirect('/'); // SOLO_ADMIN
    let transaction;
    try {
        transaction = await sequelize.transaction();
        const { username, password, nombreMovimiento, candidato, subtitulo } = req.body;

        if (!username || !password || !nombreMovimiento) {
            await transaction.rollback();
            return res.render('register', { error: 'Completa los campos obligatorios (*).' });
        }

        const existeMov = await Movimiento.findOne({ where: { nombre: nombreMovimiento }, transaction });
        if (existeMov) {
            await transaction.rollback();
            return res.render('register', { error: 'Ya existe un movimiento con ese nombre.' });
        }

        const existeUser = await Usuario.findOne({ where: { username }, transaction });
        if (existeUser) {
            await transaction.rollback();
            return res.render('register', { error: 'El nombre de usuario ya existe.' });
        }

        const movimiento = await Movimiento.create({
            nombre: nombreMovimiento,
            candidato: candidato || '',
            subtitulo: subtitulo || 'ELECCIONES NACIONALES Y DEPARTAMENTALES'
        }, { transaction });

        await Usuario.create({
            username,
            password,
            role: 'admin',
            movimientoId: movimiento.id
        }, { transaction });

        await transaction.commit();
        console.log('✓ REGISTRO EXITOSO: movimiento "' + nombreMovimiento + '" + usuario "' + username + '"');
        res.redirect('/');
    } catch (e) {
        if (transaction) { try { await transaction.rollback(); } catch (e2) {} }
        console.error('✗ ERROR EN REGISTRO:', e.message);
        console.error(e);
        res.render('register', { error: 'Error al registrar: ' + e.message });
    }
});

router.post('/login', async (req, res) => {
    try {
        const u = await Usuario.findOne({
            where: { username: req.body.username },
            include: Movimiento
        });
        if (u && (await u.validarPassword(req.body.password))) {
            req.session.userId = u.id;
            req.session.userRole = u.role;
            req.session.username = u.username;
            req.session.movimientoId = u.movimientoId;
            req.session.movimientoNombre = u.Movimiento ? u.Movimiento.nombre : 'Sin movimiento';
            console.log('✓ LOGIN OK: ' + u.username);
            res.redirect('/dashboard');
        } else {
            console.log('✗ LOGIN FALLIDO: ' + req.body.username);
            res.render('index', { error: 'Credenciales incorrectas.' });
        }
    } catch (e) {
        console.error('✗ ERROR EN LOGIN:', e.message);
        res.render('index', { error: 'Error interno al iniciar sesión.' });
    }
});

router.post('/logout', (req, res) => { req.session.destroy(() => { res.redirect('/'); }); });

router.get('/dashboard', isAuthenticated, async (req, res) => {
    const { userId, userRole, movimientoId } = req.session;
    let totalEncargados, totalAdherentes, encargados, totalUsuarios;

    if (userRole === 'admin') {
        totalEncargados = await Encargado.count({ where: { movimientoId } });
        totalAdherentes = await Adherente.count({ where: { movimientoId } });
        totalUsuarios = await Usuario.count({ where: { movimientoId } });
        encargados = await Encargado.findAll({
            where: { movimientoId },
            include: { model: Usuario, attributes: ['username'] },
            order: [['nombreCompleto', 'ASC']]
        });
    } else {
        totalEncargados = await Encargado.count({ where: { usuarioId: userId, movimientoId } });
        totalAdherentes = await Adherente.count({
            where: { movimientoId },
            include: [{ model: Encargado, as: 'encargado', where: { usuarioId: userId }, attributes: [] }]
        });
        encargados = await Encargado.findAll({
            where: { usuarioId: userId, movimientoId },
            order: [['nombreCompleto', 'ASC']]
        });
    }
    res.render('dashboard', { totalAdherentes, totalEncargados, totalUsuarios, encargados });
});

const verificarPertenenciaOAdmin = async (req, res, next) => {
    const { movimientoId, userRole, userId } = req.session;
    const encargado = await Encargado.findByPk(req.params.id);
    if (!encargado) {
        return res.status(404).send("<h1>No encontrado</h1><a href='/dashboard'>Volver</a>");
    }
    if (encargado.movimientoId !== movimientoId) {
        return res.status(403).send("<h1>Acceso Denegado</h1><p>No tienes permiso para ver esta página.</p><a href='/dashboard'>Volver al Dashboard</a>");
    }
    if (userRole !== 'admin' && encargado.usuarioId !== userId) {
        return res.status(403).send("<h1>Acceso Denegado</h1><p>No tienes permiso para ver esta página.</p><a href='/dashboard'>Volver al Dashboard</a>");
    }
    req.encargado = encargado;
    next();
};

router.get('/encargados/nuevo', isAuthenticated, (req, res) => res.render('encargado_nuevo'));

router.post('/encargados/nuevo', isAuthenticated, async (req, res) => {
    const encargado = await Encargado.create({
        ...req.body,
        usuarioId: req.session.userId,
        movimientoId: req.session.movimientoId
    });
    res.redirect('/encargados/' + encargado.id);
});

router.get('/encargados/:id', isAuthenticated, verificarPertenenciaOAdmin, async (req, res) => {
    const encargadoConAdherentes = await Encargado.findByPk(req.params.id, {
        include: { model: Adherente, as: 'adherentes', order: [['nombreCompleto', 'ASC']] }
    });
    res.render('encargado_detalle', { encargado: encargadoConAdherentes });
});

router.post('/encargados/:id/adherentes', isAuthenticated, verificarPertenenciaOAdmin, async (req, res) => {
    try {
        await Adherente.create({
            ...req.body,
            encargadoId: req.params.id,
            movimientoId: req.session.movimientoId
        });
        res.redirect('/encargados/' + req.params.id);
    } catch (e) {
        res.status(400).send("<h1>Error</h1><p>C.I. duplicado en este movimiento.</p><a href='/encargados/" + req.params.id + "'>Volver</a>");
    }
});

router.get('/encargados/:id/pdf', isAuthenticated, verificarPertenenciaOAdmin, async (req, res) => {
    const encargadoConAdherentes = await Encargado.findByPk(req.params.id, { include: 'adherentes' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=lista_' + encargadoConAdherentes.ci + '.pdf');
    await generarPDF(encargadoConAdherentes, res);
});

router.get('/reportes', isAuthenticated, async (req, res) => {
    const { userId, userRole, movimientoId } = req.session;
    let queryOptions = {
        attributes: ['id', 'ci', 'nombreCompleto', [Sequelize.fn('COUNT', Sequelize.col('adherentes.id')), 'totalAdherentes']],
        include: [{ model: Adherente, as: 'adherentes', attributes: [] }],
        where: { movimientoId },
        group: ['Encargado.id'],
        order: [['nombreCompleto', 'ASC']]
    };
    if (userRole === 'admin') {
        queryOptions.include.push({ model: Usuario, attributes: ['username'] });
    } else {
        queryOptions.where.usuarioId = userId;
    }
    const reportData = await Encargado.findAll(queryOptions);
    res.render('reportes', { reportData, titulo: 'Reportes' });
});

router.get('/reportes/pdf', isAuthenticated, async (req, res) => {
    const { userId, userRole, username, movimientoId } = req.session;
    let queryOptions = {
        attributes: ['id', 'ci', 'nombreCompleto', [Sequelize.fn('COUNT', Sequelize.col('adherentes.id')), 'totalAdherentes']],
        include: [{ model: Adherente, as: 'adherentes', attributes: [] }],
        where: { movimientoId },
        group: ['Encargado.id'],
        order: [['nombreCompleto', 'ASC']]
    };
    if (userRole === 'admin') {
        queryOptions.include.push({ model: Usuario, attributes: ['username'] });
    } else {
        queryOptions.where.usuarioId = userId;
    }
    const reportData = await Encargado.findAll(queryOptions);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=resumen_general.pdf');
    await generarPdfResumen(reportData, { username, userRole, movimientoNombre: req.session.movimientoNombre }, res);
});

router.get('/encargados/:id/jornada', isAuthenticated, verificarPertenenciaOAdmin, async (req, res) => {
    const encargadoConAdherentes = await Encargado.findByPk(req.params.id, {
        include: { model: Adherente, as: 'adherentes', order: [['nombreCompleto', 'ASC']] }
    });
    res.render('jornada_electoral', { encargado: encargadoConAdherentes, titulo: 'Control de Votos' });
});

router.post('/adherentes/:id/votar', isAuthenticated, async (req, res) => {
    try {
        const adherente = await Adherente.findByPk(req.params.id, { include: 'encargado' });
        if (!adherente || adherente.movimientoId !== req.session.movimientoId) {
            return res.status(403).json({ success: false, message: 'Acceso denegado' });
        }
        if (req.session.userRole !== 'admin' && adherente.encargado.usuarioId !== req.session.userId) {
            return res.status(403).json({ success: false, message: 'Acceso denegado' });
        }
        adherente.voto = req.body.haVotado;
        await adherente.save();
        res.json({ success: true, message: 'Voto registrado' });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Error en servidor' });
    }
});

module.exports = router;
