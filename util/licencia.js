const os = require('os');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SECRETO = 'COLORADO_RENOVADOR_VENTA_2026';
const ARCHIVO = path.join(__dirname, '..', 'licencia.key');

function huella() {
    const ifaces = os.networkInterfaces();
    let mac = '';
    for (const n of Object.keys(ifaces)) {
        for (const i of ifaces[n]) {
            if (!i.internal && i.mac && i.mac !== '00:00:00:00:00:00') { mac = i.mac; break; }
        }
        if (mac) break;
    }
    return crypto.createHash('sha256').update((os.hostname() + '|' + mac).toUpperCase()).digest('hex').slice(0, 8).toUpperCase();
}

function codigoPara(h) {
    return crypto.createHmac('sha256', SECRETO).update(h).digest('hex').slice(0, 16).toUpperCase().match(/.{4}/g).join('-');
}

function verificar(codigo) {
    const limpio = String(codigo || '').replace(/[^A-F0-9]/gi, '').toUpperCase();
    return limpio === codigoPara(huella()).replace(/-/g, '');
}

let cache = false;
function activa() {
    if (cache) return true;
    if (process.env.SIN_LICENCIA === 'true') { cache = true; return true; }
    try {
        if (fs.existsSync(ARCHIVO) && verificar(fs.readFileSync(ARCHIVO, 'utf8'))) { cache = true; return true; }
    } catch (e) {}
    return false;
}

function guardar(codigo) { fs.writeFileSync(ARCHIVO, String(codigo).trim()); cache = true; }

module.exports = { huella, codigoPara, verificar, activa, guardar };
