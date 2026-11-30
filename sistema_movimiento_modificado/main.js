const express = require('express');
const path = require('path');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const sequelize = require('./database/database');
const routes = require('./routes/index');

const Usuario = require('./models/Usuario');
const Encargado = require('./models/Encargado');
const Adherente = require('./models/Adherente');
const Movimiento = require('./models/Movimiento');

const app = express();
const PORT = 3019;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));

const fs = require('fs');
const configPath = path.join(__dirname, 'config.json');
let appConfig = { movimientoName: 'Sistema de Candidatos' };
if (fs.existsSync(configPath)) {
    try { appConfig = JSON.parse(fs.readFileSync(configPath, 'utf8')); } catch (e) { console.error('Error parseando config.json:', e); }
}

app.locals.movimientoNameDefault = appConfig.movimientoName || 'Sistema de Candidatos';

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(session({
    store: new SQLiteStore({ db: 'sessions.sqlite', dir: './database' }),
    secret: 'un_secreto_muy_seguro_y_largo_para_el_sistema',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 8 * 60 * 60 * 1000 }
}));

// ====== RELACIONES ======
Movimiento.hasMany(Usuario, { foreignKey: 'movimientoId' });
Usuario.belongsTo(Movimiento, { foreignKey: 'movimientoId' });

Movimiento.hasMany(Encargado, { foreignKey: 'movimientoId' });
Encargado.belongsTo(Movimiento, { foreignKey: 'movimientoId' });

Movimiento.hasMany(Adherente, { foreignKey: 'movimientoId' });
Adherente.belongsTo(Movimiento, { foreignKey: 'movimientoId' });

Usuario.hasMany(Encargado, { foreignKey: 'usuarioId' });
Encargado.belongsTo(Usuario, { foreignKey: 'usuarioId' });
Encargado.hasMany(Adherente, { as: 'adherentes', foreignKey: 'encargadoId' });
Adherente.belongsTo(Encargado, { as: 'encargado', foreignKey: 'encargadoId' });

// ====== MIDDLEWARE: datos del movimiento en cada request ======
app.use(async (req, res, next) => {
    if (req.session.userId) {
        try {
            const user = await Usuario.findByPk(req.session.userId, { include: Movimiento });
            if (user && user.Movimiento) {
                res.locals.movimientoName = user.Movimiento.nombre;
                res.locals.movimientoCandidato = user.Movimiento.candidato;
                res.locals.movimientoSubtitulo = user.Movimiento.subtitulo;
                req.movimientoId = user.Movimiento.id;
            } else {
                res.locals.movimientoName = app.locals.movimientoNameDefault;
            }
        } catch (e) {
            res.locals.movimientoName = app.locals.movimientoNameDefault;
        }
    } else {
        res.locals.movimientoName = app.locals.movimientoNameDefault;
    }
    res.locals.userRole = req.session.userRole;
    res.locals.username = req.session.username;
    next();
});

app.use('/', require('./routes/admin'));
app.use('/', require('./routes/conectados'));
app.use('/', require('./routes/respaldo'));
app.use('/', require('./routes/excel'));
app.use('/', require('./routes/activacion'));
app.use((req, res, next) => { const L = require('./util/licencia'); if (L.activa() || req.path === '/activacion') return next(); res.redirect('/activacion'); });
app.use('/', require('./routes/usuarios'));
app.use('/', routes);

async function migrarTablas() {
    const colsUsuarios = await sequelize.query("PRAGMA table_info(Usuarios)", { type: sequelize.QueryTypes.SELECT });
    if (!colsUsuarios.some(c => c.name === 'movimientoId')) {
        await sequelize.query("ALTER TABLE Usuarios ADD COLUMN movimientoId INTEGER");
        console.log('✓ Columna movimientoId agregada a Usuarios');
    }

    const colsEncargados = await sequelize.query("PRAGMA table_info(Encargados)", { type: sequelize.QueryTypes.SELECT });
    if (!colsEncargados.some(c => c.name === 'movimientoId')) {
        await sequelize.query("ALTER TABLE Encargados ADD COLUMN movimientoId INTEGER");
        console.log('✓ Columna movimientoId agregada a Encargados');
    }

    const colsAdherentes = await sequelize.query("PRAGMA table_info(Adherentes)", { type: sequelize.QueryTypes.SELECT });
    if (!colsAdherentes.some(c => c.name === 'movimientoId')) {
        await sequelize.query("ALTER TABLE Adherentes ADD COLUMN movimientoId INTEGER");
        console.log('✓ Columna movimientoId agregada a Adherentes');
    }

    const existentes = await sequelize.query("SELECT id FROM Movimientos WHERE nombre = 'Movimiento Colorado Renovador' LIMIT 1", { type: sequelize.QueryTypes.SELECT });

    let movimientoIdDefault;
    if (existentes.length === 0) {
        await sequelize.query("INSERT INTO Movimientos (nombre, candidato, subtitulo, createdAt, updatedAt) VALUES ('Movimiento Colorado Renovador', 'Datos de prueba', 'ELECCIONES NACIONALES Y DEPARTAMENTALES', datetime('now'), datetime('now'))");
        const mov = await sequelize.query("SELECT id FROM Movimientos WHERE nombre = 'Movimiento Colorado Renovador' LIMIT 1", { type: sequelize.QueryTypes.SELECT });
        movimientoIdDefault = mov[0].id;
        console.log('✓ Creado movimiento por defecto para migrar datos existentes');
    } else {
        movimientoIdDefault = existentes[0].id;
    }

    await sequelize.query("UPDATE Usuarios SET movimientoId = " + movimientoIdDefault + " WHERE movimientoId IS NULL");
    await sequelize.query("UPDATE Encargados SET movimientoId = " + movimientoIdDefault + " WHERE movimientoId IS NULL");
    await sequelize.query("UPDATE Adherentes SET movimientoId = " + movimientoIdDefault + " WHERE movimientoId IS NULL");
    console.log('✓ Datos existentes asignados al movimiento por defecto');

    try {
        await sequelize.query("CREATE UNIQUE INDEX IF NOT EXISTS idx_encargados_ci_movimiento ON Encargados(ci, movimientoId)");
        console.log('✓ Índice único creado en Encargados (ci + movimientoId)');
    } catch (e) {
        console.log('⚠ Índice Encargados: ' + e.message);
    }

    try {
        await sequelize.query("CREATE UNIQUE INDEX IF NOT EXISTS idx_adherentes_ci_movimiento ON Adherentes(ci, movimientoId)");
        console.log('✓ Índice único creado en Adherentes (ci + movimientoId)');
    } catch (e) {
        console.log('⚠ Índice Adherentes: ' + e.message);
    }
}

async function startServer() {
    try {
        await sequelize.sync({ force: false });
        await migrarTablas();
        console.log('Base de datos sincronizada y migrada correctamente.');
        app.listen(PORT, '0.0.0.0', () => {
            console.log('¡Servidor funcionando!');
            console.log('- Acceso Local: http://localhost:' + PORT);
        });
    } catch (error) {
        console.error('Error al iniciar el servidor:', error);
    }
}

startServer();
