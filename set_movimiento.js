const fs = require('fs');
const path = require('path');
const newName = process.argv.slice(2).join(' ');
if (!newName) {
  console.log('Uso: node set_movimiento.js "Nombre del Movimiento"');
  process.exit(1);
}
const configPath = path.join(__dirname, 'config.json');
let config = {};
if (fs.existsSync(configPath)) {
  try { config = JSON.parse(fs.readFileSync(configPath, 'utf8')); } catch(e) { console.error('Error leyendo config.json:', e); }
}
config.movimientoName = newName;
fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
console.log('config.json actualizado con:', newName);
