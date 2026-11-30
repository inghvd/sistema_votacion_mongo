const express = require('express');
const router = express.Router();
const Usuario = require('../models/Usuario');
const Encargado = require('../models/Encargado');
const Adherente = require('../models/Adherente');
const Movimiento = require('../models/Movimiento');
const generarPDF = require('../util/generadorPdf');
const generarPdfResumen = require('../util/generadorPdfResumen');

const isAuthenticated = (req, res, next) => {
    if (req.session.userId) return next();
    res.redirect('/');
};

router.get('/', (req, res) => res.render('index'));

router.get('/register', async (req, res) => {
    const hayUsuarios = (await Usuario.countDocuments()) > 0;
    if (hayUsuarios && !(req.session.userId && req.session.userRole === 'admin')) return res.redirect('/');
    res.render('register');
});

router.post('/register', async (req, res) => {
    const hayUsuarios = (await Usuario.countDocuments()) > 0;
    if (hayUsuarios && !(req.session.userId && req.session.userRole === 'admin')) return res.redirect('/');
    const { username, password, nombreMovimiento, candidato, subtitulo } = req.body;

    if (!username || !password || !nombreMovimiento) {
        return res.render('register', { error: 'Completa los campos obligatorios (*).' });
    }

    const existeMov = await Movimiento.findOne({ nombre: nombreMovimiento });
    if (existeMov) return res.render('register', { error: 'Ya existe un movimiento con ese nombre.' });

    const existeUser = await Usuario.findOne({ username });
    if (existeUser) return res.render('register', { error: 'El nombre de usuario ya existe.' });

    const movimiento = await Movimiento.create({
        nombre: nombreMovimiento,
        candidato: candidato || '',
        subtitulo: subtitulo || 'ELECCIONES NACIONALES Y DEPARTAMENTALES'
    });

    await Usuario.create({
        username, password, role: 'admin', movimientoId: movimiento._id
    });

    console.log('✓ REGISTRO EXITOSO: movimiento "' + nombreMovimiento + '" + usuario "' + username + '"');
    res.redirect('/');
});

router.post('/login', async (req, res) => {
    try {
        const u = await Usuario.findOne({ username: req.body.username }).populate('movimientoId');
        if (u && (await u.validarPassword(req.body.password))) {
            req.session.userId = u.id;
            req.session.userRole = u.role;
            req.session.username = u.username;
            req.session.movimientoId = String(u.movimientoId ? u.movimientoId._id : '');
            req.session.movimientoNombre = u.movimientoId ? u.movimientoId.nombre : 'Sin movimiento';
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
        totalEncargados = await Encargado.countDocuments({ movimientoId });
        totalAdherentes = await Adherente.countDocuments({ movimientoId });
        totalUsuarios = await Usuario.countDocuments({ movimientoId });
        encargados = await Encargado.find({ movimientoId })
            .populate('usuarioId', 'username')
            .sort({ nombreCompleto: 1 });
    } else {
        totalEncargados = await Encargado.countDocuments({ usuarioId: userId, movimientoId });
        totalAdherentes = await Adherente.countDocuments({ movimientoId, encargadoId: { $in: await Encargado.find({ usuarioId: userId, movimientoId }).distinct('_id') } });
        encargados = await Encargado.find({ usuarioId: userId, movimientoId }).sort({ nombreCompleto: 1 });
    }
    res.render('dashboard', { totalAdherentes, totalEncargados, totalUsuarios, encargados });
});

const verificarPertenenciaOAdmin = async (req, res, next) => {
    const { movimientoId, userRole, userId } = req.session;
    const encargado = await Encargado.findById(req.params.id);
    if (!encargado) return res.status(404).send("<h1>No encontrado</h1><a href='/dashboard'>Volver</a>");
    if (String(encargado.movimientoId) !== movimientoId) {
        return res.status(403).send("<h1>Acceso Denegado</h1><p>No tienes permiso para ver esta página.</p><a href='/dashboard'>Volver al Dashboard</a>");
    }
    if (userRole !== 'admin' && String(encargado.usuarioId) !== userId) {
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
    const encargadoConAdherentes = await Encargado.findById(req.params.id);
    const adherentes = await Adherente.find({ encargadoId: req.params.id }).sort({ nombreCompleto: 1 });
    const obj = encargadoConAdherentes.toObject();
    obj.adherentes = adherentes;
    res.render('encargado_detalle', { encargado: obj });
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
    const encargado = await Encargado.findById(req.params.id).populate('movimientoId');
    const adherentes = await Adherente.find({ encargadoId: req.params.id }).sort({ nombreCompleto: 1 });
    const obj = encargado.toObject();
    obj.adherentes = adherentes;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=lista_' + obj.ci + '.pdf');
    await generarPDF(obj, res);
});

router.get('/reportes', isAuthenticated, async (req, res) => {
    const { userId, userRole } = req.session;
    const movimientoId = req.session.movimientoId;
    const filtro = userRole === 'admin' ? { movimientoId } : { movimientoId, usuarioId: userId };
    const encargados = await Encargado.find(filtro).populate('usuarioId', 'username').sort({ nombreCompleto: 1 });
    const reportData = [];
    for (const e of encargados) {
        const totalAdherentes = await Adherente.countDocuments({ encargadoId: e._id });
        reportData.push({ ...e.toObject(), totalAdherentes });
    }
    res.render('reportes', { reportData, titulo: 'Reportes' });
});

router.get('/reportes/pdf', isAuthenticated, async (req, res) => {
    const { userId, userRole, username } = req.session;
    const movimientoId = req.session.movimientoId;
    const filtro = userRole === 'admin' ? { movimientoId } : { movimientoId, usuarioId: userId };
    const encargados = await Encargado.find(filtro).populate('usuarioId', 'username').sort({ nombreCompleto: 1 });
    const reportData = [];
    for (const e of encargados) {
        const totalAdherentes = await Adherente.countDocuments({ encargadoId: e._id });
        reportData.push({ ...e.toObject(), totalAdherentes });
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=resumen_general.pdf');
    await generarPdfResumen(reportData, { username, userRole, movimientoNombre: req.session.movimientoNombre }, res);
});

router.get('/encargados/:id/jornada', isAuthenticated, verificarPertenenciaOAdmin, async (req, res) => {
    const encargado = await Encargado.findById(req.params.id);
    const adherentes = await Adherente.find({ encargadoId: req.params.id }).sort({ nombreCompleto: 1 });
    const obj = encargado.toObject();
    obj.adherentes = adherentes;
    res.render('jornada_electoral', { encargado: obj, titulo: 'Control de Votos' });
});

router.post('/adherentes/:id/votar', isAuthenticated, async (req, res) => {
    try {
        const adherente = await Adherente.findById(req.params.id);
        if (!adherente || String(adherente.movimientoId) !== req.session.movimientoId) {
            return res.status(403).json({ success: false, message: 'Acceso denegado' });
        }
        if (req.session.userRole !== 'admin') {
            const encargado = await Encargado.findById(adherente.encargadoId);
            if (!encargado || String(encargado.usuarioId) !== req.session.userId) {
                return res.status(403).json({ success: false, message: 'Acceso denegado' });
            }
        }
        adherente.voto = req.body.haVotado;
        await adherente.save();
        res.json({ success: true, message: 'Voto registrado' });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Error en servidor' });
    }
});

module.exports = router;
