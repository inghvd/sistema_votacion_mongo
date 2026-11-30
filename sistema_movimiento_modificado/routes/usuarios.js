const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const Usuario = require('../models/Usuario');
const Encargado = require('../models/Encargado');

router.get('/usuarios', async (req, res) => {
    if (!req.session.userId || req.session.userRole !== 'admin') return res.redirect('/');
    const usuarios = await Usuario.findAll({ where: { movimientoId: req.session.movimientoId }, order: [['username', 'ASC']] });
    res.render('usuarios', { usuarios, msg: req.query.msg });
});

router.get('/usuarios/:id/editar', async (req, res) => {
    if (!req.session.userId || req.session.userRole !== 'admin') return res.redirect('/');
    const usuario = await Usuario.findByPk(req.params.id);
    if (!usuario || usuario.movimientoId !== req.session.movimientoId) return res.redirect('/usuarios');
    const encargado = await Encargado.findOne({ where: { usuarioId: usuario.id } });
    res.render('usuario_editar', { usuario, encargado, esYo: usuario.id === req.session.userId });
});

router.post('/usuarios/:id/editar', async (req, res) => {
    if (!req.session.userId || req.session.userRole !== 'admin') return res.redirect('/');
    try {
        const usuario = await Usuario.findByPk(req.params.id);
        if (!usuario || usuario.movimientoId !== req.session.movimientoId) return res.redirect('/usuarios');
        const { username, password, role, encargadoNombre } = req.body;

        const otro = await Usuario.findOne({ where: { username, movimientoId: req.session.movimientoId } });
        if (otro && otro.id !== usuario.id) return res.redirect('/usuarios?msg=ERROR: ese nombre de usuario ya existe');

        usuario.username = username;
        if (role && usuario.id !== req.session.userId) usuario.role = role;
        if (password && password.trim()) {
            usuario.password = await bcrypt.hash(password, 10);
            await usuario.save({ hooks: false });
        } else {
            await usuario.save();
        }

        if (encargadoNombre && encargadoNombre.trim()) {
            await Encargado.update({ nombreCompleto: encargadoNombre }, { where: { usuarioId: usuario.id } });
        }
        res.redirect('/usuarios?msg=Usuario actualizado correctamente');
    } catch (e) {
        res.redirect('/usuarios?msg=ERROR: ' + e.message);
    }
});

router.post('/usuarios/:id/eliminar', async (req, res) => {
    if (!req.session.userId || req.session.userRole !== 'admin') return res.redirect('/');
    const usuario = await Usuario.findByPk(req.params.id);
    if (!usuario || usuario.movimientoId !== req.session.movimientoId) return res.redirect('/usuarios');
    if (usuario.id === req.session.userId) return res.redirect('/usuarios?msg=ERROR: no podes eliminar tu propia cuenta');
    const admins = await Usuario.count({ where: { movimientoId: req.session.movimientoId, role: 'admin' } });
    if (usuario.role === 'admin' && admins <= 1) return res.redirect('/usuarios?msg=ERROR: debe quedar al menos un administrador');
    await usuario.destroy();
    res.redirect('/usuarios?msg=Usuario eliminado correctamente');
});

module.exports = router;
