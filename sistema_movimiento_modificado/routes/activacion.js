const express = require('express');
const router = express.Router();
const L = require('../util/licencia');

router.get('/activacion', (req, res) => res.render('activacion', { huella: L.huella(), error: null, ok: L.activa() }));

router.post('/activacion', (req, res) => {
    if (L.verificar(req.body.codigo)) {
        L.guardar(req.body.codigo);
        return res.redirect('/');
    }
    res.render('activacion', { huella: L.huella(), error: 'Codigo invalido para este equipo.', ok: false });
});

module.exports = router;
