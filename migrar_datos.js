require('dotenv').config();
const sqlite3 = require('sqlite3').verbose();
const { conectar } = require('./database/database');
const Movimiento = require('./models/Movimiento');
const Usuario = require('./models/Usuario');
const Encargado = require('./models/Encargado');
const Adherente = require('./models/Adherente');

const SQLITE_FILE = '../sistema_movimiento_modificado/movimiento.sqlite';

function querySql(db, sql) {
    return new Promise((resolve, reject) => {
        db.all(sql, (err, rows) => {
            if (err) reject(err); else resolve(rows || []);
        });
    });
}

async function migrar() {
    console.log('Conectando a MongoDB Atlas...');
    await conectar();
    console.log('✓ Conectado a MongoDB Atlas\n');

    console.log('Abriendo SQLite:', SQLITE_FILE);
    const db = new sqlite3.Database(SQLITE_FILE);

    // 1. Movimientos
    console.log('\n=== MIGRANDO MOVIMIENTOS ===');
    const movimientosSql = await querySql(db, 'SELECT * FROM Movimientos');
    const mapMov = {};
    for (const m of movimientosSql) {
        let nuevo = await Movimiento.findOne({ nombre: m.nombre });
        if (!nuevo) {
            nuevo = await Movimiento.create({
                nombre: m.nombre,
                candidato: m.candidato || '',
                subtitulo: m.subtitulo || 'ELECCIONES NACIONALES Y DEPARTAMENTALES'
            });
            console.log('  + Creado movimiento:', m.nombre);
        }
        mapMov[m.id] = nuevo._id;
    }
    console.log('  Movimientos migrados:', movimientosSql.length);

    // 2. Usuarios
    console.log('\n=== MIGRANDO USUARIOS ===');
    const usuariosSql = await querySql(db, 'SELECT * FROM Usuarios');
    const mapUsr = {};
    for (const u of usuariosSql) {
        let nuevo = await Usuario.findOne({ username: u.username });
        if (!nuevo) {
            // Insertamos directamente el hash, deshabilitando el hook
            nuevo = new Usuario({
                username: u.username,
                password: u.password,
                role: u.role || 'user',
                movimientoId: mapMov[u.movimientoId] || null
            });
            await nuevo.save({ validateBeforeSave: false });
            console.log('  + Creado usuario:', u.username, '(', u.role, ')');
        }
        mapUsr[u.id] = nuevo._id;
    }
    console.log('  Usuarios migrados:', usuariosSql.length);

    // 3. Encargados
    console.log('\n=== MIGRANDO ENCARGADOS ===');
    const encSql = await querySql(db, 'SELECT * FROM Encargados');
    const mapEnc = {};
    for (const e of encSql) {
        try {
            const nuevo = await Encargado.create({
                nombreCompleto: e.nombreCompleto,
                ci: e.ci,
                telefono: e.telefono || '',
                departamento: e.departamento || '',
                distrito: e.distrito || '',
                localVotacionEncargado: e.localVotacionEncargado || '',
                mesaEncargado: e.mesaEncargado,
                usuarioId: mapUsr[e.usuarioId] || null,
                movimientoId: mapMov[e.movimientoId] || null
            });
            mapEnc[e.id] = nuevo._id;
        } catch (err) {
            console.log('  ! Duplicado Encargado (ci + movimiento):', e.ci, '-', err.message);
            const existe = await Encargado.findOne({ ci: e.ci, movimientoId: mapMov[e.movimientoId] });
            if (existe) mapEnc[e.id] = existe._id;
        }
    }
    console.log('  Encargados migrados:', encSql.length);

    // 4. Adherentes
    console.log('\n=== MIGRANDO ADHERENTES ===');
    const adhSql = await querySql(db, 'SELECT * FROM Adherentes');
    let countAdh = 0;
    for (const a of adhSql) {
        try {
            await Adherente.create({
                nombreCompleto: a.nombreCompleto,
                ci: a.ci,
                distrito: a.distrito || '',
                localVotacion: a.localVotacion || '',
                telefono: a.telefono || '',
                mesa: a.mesa,
                voto: !!a.voto,
                encargadoId: mapEnc[a.encargadoId] || null,
                movimientoId: mapMov[a.movimientoId] || null
            });
            countAdh++;
        } catch (err) {
            console.log('  ! Duplicado Adherente (ci + movimiento):', a.ci);
        }
    }
    console.log('  Adherentes migrados:', countAdh);

    db.close();
    console.log('\n✅ MIGRACIÓN COMPLETADA');
    console.log('\nPuedes iniciar el servidor con:');
    console.log('   SIN_LICENCIA=true npm start');
    process.exit(0);
}

migrar().catch(err => {
    console.error('Error en migración:', err);
    process.exit(1);
});
