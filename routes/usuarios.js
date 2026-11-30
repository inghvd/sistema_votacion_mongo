const express = require('express');
const router = express.Router();
const Usuario = require('../models/Usuario');
const Encargado = require('../models/Encargado');

router.get('/usuarios', async (req, res) => {
    if (!req.session.userId || req.session.userRole !== 'admin') return res.redirect('/');
    const usuarios = await Usuario.find({ movimientoId: req.session.movimientoId }).sort({ username: 1 });
    res.render('usuarios', { usuarios, msg: req.query.msg });
});

router.get('/usuarios/:id/editar', async (req, res) => {
    if (!req.session.userId || req.session.userRole !== 'admin') return res.redirect('/');
    try {
        const usuario = await Usuario.findById(req.params.id);
        if (!usuario || String(usuario.movimientoId) !== String(req.session.movimientoId)) {
            return res.redirect('/usuarios');
        }
        const encargado = await Encargado.findOne({ usuarioId: usuario._id });
        res.render('usuario_editar', {
            usuario,
            encargado,
            esYo: String(usuario._id) === String(req.session.userId)
        });
    } catch (e) {
        res.redirect('/usuarios?msg=' + encodeURIComponent('ERROR: ' + e.message));
    }
});

router.post('/usuarios/:id/editar', async (req, res) => {
    if (!req.session.userId || req.session.userRole !== 'admin') return res.redirect('/');
    try {
        const usuario = await Usuario.findById(req.params.id);
        if (!usuario || String(usuario.movimientoId) !== String(req.session.movimientoId)) {
            return res.redirect('/usuarios');
        }

        const { username, password, role, encargadoNombre } = req.body;
        const limpioUsername = String(username || '').trim();
        if (!limpioUsername) {
            return res.redirect('/usuarios?msg=' + encodeURIComponent('ERROR: el nombre de usuario es obligatorio'));
        }

        const otro = await Usuario.findOne({ username: limpioUsername });
        if (otro && String(otro._id) !== String(usuario._id)) {
            return res.redirect('/usuarios?msg=' + encodeURIComponent('ERROR: ese nombre de usuario ya existe'));
        }

        const esYo = String(usuario._id) === String(req.session.userId);
        if (role && !esYo && ['admin', 'user'].includes(role)) {
            usuario.role = role;
        }

        usuario.username = limpioUsername;

        if (password && password.trim()) {
            usuario.password = password.trim();
        }

        await usuario.save();

        if (encargadoNombre !== undefined) {
            await Encargado.updateMany(
                { usuarioId: usuario._id },
                { $set: { nombreCompleto: String(encargadoNombre).trim() } }
            );
        }

        if (esYo) {
            req.session.username = usuario.username;
        }

        res.redirect('/usuarios?msg=' + encodeURIComponent('Usuario actualizado correctamente'));
    } catch (e) {
        res.redirect('/usuarios?msg=' + encodeURIComponent('ERROR: ' + e.message));
    }
});

router.post('/usuarios/:id/eliminar', async (req, res) => {
    if (!req.session.userId || req.session.userRole !== 'admin') return res.redirect('/');
    try {
        const usuario = await Usuario.findById(req.params.id);
        if (!usuario || String(usuario.movimientoId) !== String(req.session.movimientoId)) {
            return res.redirect('/usuarios');
        }
        if (String(usuario._id) === String(req.session.userId)) {
            return res.redirect('/usuarios?msg=' + encodeURIComponent('ERROR: no podés eliminar tu propia cuenta'));
        }

        const admins = await Usuario.countDocuments({
            movimientoId: req.session.movimientoId,
            role: 'admin'
        });
        if (usuario.role === 'admin' && admins <= 1) {
            return res.redirect('/usuarios?msg=' + encodeURIComponent('ERROR: debe quedar al menos un administrador'));
        }

        await Encargado.updateMany({ usuarioId: usuario._id }, { $set: { usuarioId: null } });
        await Usuario.deleteOne({ _id: usuario._id });

        res.redirect('/usuarios?msg=' + encodeURIComponent('Usuario eliminado correctamente'));
    } catch (e) {
        res.redirect('/usuarios?msg=' + encodeURIComponent('ERROR: ' + e.message));
    }
});

module.exports = router;
