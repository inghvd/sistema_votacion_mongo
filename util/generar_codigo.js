const L = require('./licencia');
const h = (process.argv[2] || '').toUpperCase();
if (!h) { console.log('Uso: node util/generar_codigo.js HUELLA'); process.exit(1); }
console.log('Codigo de activacion para el equipo ' + h + ':');
console.log(L.codigoPara(h));
