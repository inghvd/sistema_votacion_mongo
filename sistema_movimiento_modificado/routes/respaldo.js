const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const PARENT = path.join(ROOT, '..');

function listarBackups() {
    try {
        return fs.readdirSync(PARENT)
            .filter(n => n.startsWith('backup'))
            .map(n => {
                const p = path.join(PARENT, n);
                const st = fs.statSync(p);
                return {
                    nombre: n,
                    fecha: st.mtime,
                    esZip: n.endsWith('.zip') || n.endsWith('.tar.gz'),
                    tam: st.isFile() ? (st.size / 1048576).toFixed(1) + ' MB' : 'Carpeta'
                };
            })
            .sort((a, b) => b.fecha - a.fecha);
    } catch (e) { return []; }
}

router.get('/respaldo', (req, res) => {
    if (!req.session.userId || req.session.userRole !== 'admin') return res.redirect('/');
    res.render('respaldo', { backups: listarBackups(), msg: req.query.msg });
});

router.post('/respaldo/crear', (req, res) => {
    if (!req.session.userId || req.session.userRole !== 'admin') return res.redirect('/');
    const fecha = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
    const nombre = 'backup_web_' + fecha;
    const script = 'cp -a "' + ROOT + '" "' + PARENT + '/' + nombre + '" && cd "' + PARENT + '" && (zip -r -q "' + nombre + '.zip" "' + nombre + '" || tar -czf "' + nombre + '.tar.gz" "' + nombre + '")';
    const child = spawn('bash', ['-c', script], { detached: true, stdio: 'ignore' });
    child.unref();
    res.redirect('/respaldo?msg=Respaldo iniciado: ' + nombre + ' (espera 20-30 segundos y recarga la pagina)');
});

router.get('/respaldo/descargar', (req, res) => {
    if (!req.session.userId || req.session.userRole !== 'admin') return res.redirect('/');
    const nombre = path.basename(req.query.archivo || '');
    if (!nombre.startsWith('backup') || nombre.includes('..')) return res.status(400).send('Archivo invalido');
    const p = path.join(PARENT, nombre);
    if (!fs.existsSync(p) || !fs.statSync(p).isFile()) return res.status(404).send('No existe');
    res.download(p);
});

module.exports = router;
