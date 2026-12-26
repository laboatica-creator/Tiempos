"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.redisClient = exports.pool = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const announcement_route_1 = __importDefault(require("./routes/announcement.route"));
const promotion_route_1 = __importDefault(require("./routes/promotion.route"));
const seller_route_1 = __importDefault(require("./routes/seller.route"));
const migrate_1 = require("./database/migrate");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const http_1 = require("http");
const socket_io_1 = require("socket.io");
const cron_service_1 = require("./services/cron.service");
const billing_service_1 = require("./services/billing.service");
const rateLimit_middleware_1 = require("./middlewares/rateLimit.middleware");
process.env.TZ = 'America/Costa_Rica';
console.log('🔧 [1] Dotenv configurado');
const app = (0, express_1.default)();
// 🔥 CRÍTICO para rate limiting en Render (detrás de proxy)
app.set('trust proxy', 1);
const PORT = process.env.PORT || 4000;
console.log(`🔧 [2] Puerto configurado: ${PORT}`);
console.log('🔧 [3] Creando servidor HTTP...');
const httpServer = (0, http_1.createServer)(app);
const io = new socket_io_1.Server(httpServer, { cors: { origin: '*' } });
app.set('io', io);
console.log('🔧 [4] Servidor HTTP y Socket.io creados');
io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);
    socket.on('disconnect', () => console.log('Client disconnected:', socket.id));
});
console.log('🔧 [5] Configurando middleware...');
const allowedOrigins = [
    'http://localhost:3000',
    'https://tiempos.vercel.app',
    'https://tiempos-frontend.vercel.app',
    /\.vercel\.app$/,
    /\.onrender\.com$/
];
app.use((0, cors_1.default)({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.some(ao => typeof ao === 'string' ? ao === origin : ao.test(origin))) {
            callback(null, true);
        }
        else {
            callback(new Error('Origin not allowed by CORS'));
        }
    },
    credentials: true
}));
app.use(express_1.default.json({ limit: '50mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '50mb' }));
// 🔥 Rate limiting global
app.use(rateLimit_middleware_1.globalLimiter);
console.log('🔧 [6] Middleware configurado (con rate limiting)');
app.get('/', (req, res) => {
    res.json({
        message: 'Welcome to Tiempos Pro API',
        version: '1.0.0',
        status: 'ACTIVE'
    });
});
console.log('🔧 [7] Cargando rutas...');
const auth_route_1 = __importDefault(require("./routes/auth.route"));
const wallet_route_1 = __importDefault(require("./routes/wallet.route"));
const bet_route_1 = __importDefault(require("./routes/bet.route"));
const draw_route_1 = __importDefault(require("./routes/draw.route"));
const whatsapp_route_1 = __importDefault(require("./routes/whatsapp.route"));
const admin_route_1 = __importDefault(require("./routes/admin.route"));
const admin_reports_route_1 = __importDefault(require("./routes/admin.reports.route"));
const user_route_1 = __importDefault(require("./routes/user.route"));
const payment_route_1 = __importDefault(require("./routes/payment.route"));
const webhook_route_1 = __importDefault(require("./routes/webhook.route"));
const owner_route_1 = __importDefault(require("./routes/owner.route"));
app.use('/api/webhook', webhook_route_1.default);
app.use('/api/payment-methods', payment_route_1.default);
app.use('/api/auth', auth_route_1.default);
app.use('/api/wallet', wallet_route_1.default);
app.use('/api/user', user_route_1.default);
app.use('/api/bets', bet_route_1.default);
app.use('/api/draws', draw_route_1.default);
app.use('/api/whatsapp', whatsapp_route_1.default);
app.use('/api/admin', admin_route_1.default);
app.use('/api/admin/reports', admin_reports_route_1.default);
app.use('/api/announcements', announcement_route_1.default);
app.use('/api/admin/promotions', promotion_route_1.default);
app.use('/api/seller', seller_route_1.default);
app.use('/api/owner', owner_route_1.default);
console.log('✅ [RUTAS REGISTRADAS]');
console.log('   - /api/auth');
console.log('   - /api/wallet');
console.log('   - /api/user');
console.log('   - /api/bets');
console.log('   - /api/draws');
console.log('   - /api/whatsapp');
console.log('   - /api/admin');
console.log('   - /api/admin/reports');
console.log('   - /api/payment-methods');
console.log('   - /api/announcements');
console.log('   - /api/admin/promotions');
console.log('   - /api/seller');
console.log('   - /api/webhook');
console.log('   - /api/owner');
console.log('🔧 [8] Rutas cargadas');
console.log('🔧 [9] Configurando PostgreSQL...');
const db_1 = require("./database/db");
Object.defineProperty(exports, "pool", { enumerable: true, get: function () { return db_1.pool; } });
console.log('🔧 [10] PostgreSQL configurado');
exports.redisClient = null;
app.get('/health', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const dbRes = yield db_1.pool.query('SELECT NOW()');
        res.json({
            status: 'UP',
            time: dbRes.rows[0].now,
            redis: 'DISABLED'
        });
    }
    catch (err) {
        res.status(500).json({ error: 'System unhealthy' });
    }
}));
app.get('/api/time', (req, res) => {
    const now = new Date();
    const timeZone = 'America/Costa_Rica';
    res.json({
        serverTime: now.toISOString(),
        costaRicaDate: now.toLocaleDateString('en-CA', { timeZone }),
        costaRicaTime: now.toLocaleTimeString('en-GB', { timeZone, hour12: false }),
        timezone: timeZone
    });
});
console.log('🔧 [13] Health check configurado');
const startServer = () => __awaiter(void 0, void 0, void 0, function* () {
    console.log('🚀 [14] Iniciando servidor...');
    try {
        console.log('⏰ [16] Inicializando cron jobs...');
        try {
            (0, cron_service_1.setupCronJobs)();
            console.log('✅ Cron jobs initialized.');
        }
        catch (e) {
            console.warn('⚠️ Cron jobs failed:', e.message);
        }
        console.log('💰 [16.1] Inicializando cron de billing...');
        try {
            (0, billing_service_1.setupBillingCron)();
            console.log('✅ Billing cron initialized.');
        }
        catch (e) {
            console.warn('⚠️ Billing cron failed:', e.message);
        }
        console.log('🗄️ [16.5] Ejecutando migraciones...');
        try {
            yield (0, migrate_1.runMigrations)();
            console.log('✅ Migraciones completadas.');
        }
        catch (migErr) {
            console.error('⚠️ Migraciones fallidas (continuando):', migErr.message);
        }
        console.log('🗄️ [17] Probando base de datos...');
        try {
            const dbTest = yield db_1.pool.query('SELECT NOW()');
            console.log('✅ Database connected successfully at:', dbTest.rows[0].now);
        }
        catch (dbErr) {
            console.error('❌ CRITICAL: Database connection failed:', dbErr.message);
        }
        console.log(`🌐 [18] Iniciando servidor HTTP en puerto ${PORT}...`);
        httpServer.listen(PORT, () => {
            console.log(`✅ [server]: Server is running on port ${PORT}`);
        });
        console.log('🔧 [19] httpServer.listen ejecutado (callback registrado)');
    }
    catch (error) {
        console.error('❌ Failed to start server:', error);
    }
});
console.log('🔧 [20] Llamando a startServer()...');
startServer();
console.log('🔧 [21] startServer() llamado (continuará asincrónicamente)');
