require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const { conectar, URI } = require('./database/database');
const routes = require('./routes/index');
const Usuario = require('./models/Usuario');

const app = express();
const PORT = process.env.PORT || 3019;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));

const configPath = path.join(__dirname, 'config.json');
let appConfig = { movimientoName: 'Sistema de Candidatos' };
if (fs.existsSync(configPath)) {
    try { appConfig = JSON.parse(fs.readFileSync(configPath, 'utf8')); } catch (e) { console.error('Error parseando config.json:', e); }
}
app.locals.movimientoNameDefault = appConfig.movimientoName || 'Sistema de Candidatos';

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(session({
    store: MongoStore.create({ mongoUrl: URI, collectionName: 'sessions', ttl: 8 * 60 * 60 }),
    secret: process.env.SESSION_SECRET || 'un_secreto_muy_seguro_y_largo_para_el_sistema',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 8 * 60 * 60 * 1000 }
}));

// ====== MIDDLEWARE: datos del movimiento en cada request ======
app.use(async (req, res, next) => {
    if (req.session.userId) {
        try {
            const user = await Usuario.findById(req.session.userId).populate('movimientoId');
            if (user && user.movimientoId) {
                res.locals.movimientoName = user.movimientoId.nombre;
                res.locals.movimientoCandidato = user.movimientoId.candidato;
                res.locals.movimientoSubtitulo = user.movimientoId.subtitulo;
                req.movimientoId = String(user.movimientoId._id);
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

async function startServer() {
    try {
        await conectar();
        console.log('✓ Conectado a MongoDB Atlas');
        app.listen(PORT, '0.0.0.0', () => {
            console.log('¡Servidor funcionando!');
            console.log('- Acceso Local: http://localhost:' + PORT);
        });
    } catch (error) {
        console.error('Error al iniciar el servidor:', error);
        process.exit(1);
    }
}

startServer();
