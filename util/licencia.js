const os = require('os');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SECRETO = 'COLORADO_RENOVADOR_VENTA_2026';
const ARCHIVO = path.join(__dirname, '..', 'licencia.key');
// Código fijo opcional para validar en /activacion si se necesita
const CODIGO_FIJO = process.env.CODIGO_ACTIVACION_FIJO || '';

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
    if (!limpio) return false;
    if (CODIGO_FIJO && limpio === CODIGO_FIJO.replace(/[^A-F0-9]/gi, '').toUpperCase()) return true;
    return limpio === codigoPara(huella()).replace(/-/g, '');
}

let cache = false;
function activa() {
    if (cache) return true;
    // Desactivado explícitamente solo si SIN_LICENCIA === 'false'
    if (process.env.SIN_LICENCIA === 'false') return false;
    // Activo por defecto en Render o cuando SIN_LICENCIA es 'true' o no está desactivado
    if (process.env.SIN_LICENCIA === 'true' || process.env.RENDER === 'true' || process.env.SIN_LICENCIA === undefined) {
        cache = true;
        return true;
    }
    try {
        if (fs.existsSync(ARCHIVO) && verificar(fs.readFileSync(ARCHIVO, 'utf8'))) { cache = true; return true; }
    } catch (e) {}
    return false;
}

function guardar(codigo) {
    try { fs.writeFileSync(ARCHIVO, String(codigo).trim()); } catch (e) {}
    cache = true;
}

module.exports = { huella, codigoPara, verificar, activa, guardar };
