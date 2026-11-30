const express = require('express');
const router = express.Router();
const Encargado = require('../models/Encargado');
const Adherente = require('../models/Adherente');
const Movimiento = require('../models/Movimiento');

const esc = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const TD = 'style="mso-number-format:\'@\'"';
const H = 'style="background:#E11D48;color:#FFFFFF;font-weight:bold;"';

router.get('/reportes/excel', async (req, res) => {
    if (!req.session.userId || req.session.userRole !== 'admin') return res.redirect('/');
    const { movimientoId } = req.session;

    const mov = await Movimiento.findById(movimientoId);
    const encargados = await Encargado.find({ movimientoId }).sort({ nombreCompleto: 1 });
    const encConAdh = [];
    for (const e of encargados) {
        const adh = await Adherente.find({ encargadoId: e._id });
        encConAdh.push({ ...e.toObject(), adherentes: adh });
    }

    let t = '<table border="1">';
    t += '<tr><td colspan="7" ' + H + '>' + esc(mov ? mov.nombre : 'SISTEMA') + '</td></tr>';
    if (mov && mov.candidato) t += '<tr><td colspan="7"><b>Candidato: ' + esc(mov.candidato) + '</b></td></tr>';
    t += '<tr><td colspan="7"><b>REPORTE GENERAL DE ENCARGADOS - LISTO PARA ELECCIONES</b></td></tr>';
    t += '<tr><td ' + H + '>C.I.</td><td ' + H + '>ENCARGADO</td><td ' + H + '>DISTRITO</td><td ' + H + '>LOCAL</td><td ' + H + '>TELEFONO</td><td ' + H + '>ADHERENTES</td><td ' + H + '>VOTARON</td></tr>';
    encConAdh.forEach(e => {
        const adh = e.adherentes || [];
        const vot = adh.filter(a => a.voto).length;
        t += '<tr><td ' + TD + '>' + esc(e.ci) + '</td><td>' + esc(e.nombreCompleto) + '</td><td>' + esc(e.distrito) + '</td><td>' + esc(e.localVotacionEncargado) + '</td><td ' + TD + '>' + esc(e.telefono) + '</td><td>' + adh.length + '</td><td>' + vot + '</td></tr>';
    });
    t += '</table><br/>';

    encConAdh.forEach(e => {
        const adh = (e.adherentes || []).slice().sort((a, b) => String(a.nombreCompleto || '').localeCompare(String(b.nombreCompleto || '')));
        t += '<table border="1">';
        t += '<tr><td colspan="7" ' + H + '>LISTA: ' + esc(e.nombreCompleto) + ' (C.I. ' + esc(e.ci) + ') - TOTAL ADHERENTES: ' + adh.length + '</td></tr>';
        t += '<tr><td ' + H + '>C.I. N°</td><td ' + H + '>APELLIDOS Y NOMBRES</td><td ' + H + '>DISTRITO</td><td ' + H + '>LOCAL DE VOTACION</td><td ' + H + '>TELEFONO</td><td ' + H + '>MESA</td><td ' + H + '>VOTO</td></tr>';
        adh.forEach(a => {
            t += '<tr><td ' + TD + '>' + esc(a.ci) + '</td><td>' + esc(a.nombreCompleto) + '</td><td>' + esc(a.distrito) + '</td><td>' + esc(a.localVotacion) + '</td><td ' + TD + '>' + esc(a.telefono) + '</td><td ' + TD + '>' + esc(a.mesa) + '</td><td>' + (a.voto ? 'SI' : 'NO') + '</td></tr>';
        });
        t += '</table><br/>';
    });

    const html = '<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"></head><body>' + t + '</body></html>';
    res.setHeader('Content-Type', 'application/vnd.ms-excel');
    res.setHeader('Content-Disposition', 'attachment; filename=padron_elecciones.xls');
    res.send(html);
});

module.exports = router;
