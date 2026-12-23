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
exports.setupCronJobs = exports.generateDrawsForNextDays = void 0;
const node_cron_1 = __importDefault(require("node-cron"));
const db_1 = require("../database/db");
const TICA_TIMES = ['13:00:00', '16:30:00', '19:30:00'];
const NICA_TIMES = ['11:00:00', '15:00:00', '18:00:00', '21:00:00'];
// 🔥 PANAMEÑA: solo miércoles (3) y domingo (0) a las 13:00
const PANAMA_TIMES = ['13:00:00'];
// 🔥 DOMINICANA:
//   - Lunes a sábado: 12:30 y 18:30
//   - Domingo: 12:30 y 15:30
const DOMINICANA_TIMES_WEEK = ['12:30:00', '18:30:00'];
const DOMINICANA_TIMES_SUNDAY = ['12:30:00', '15:30:00'];
const CTZ = 'America/Costa_Rica';
const generateDrawsForNextDays = (...args_1) => __awaiter(void 0, [...args_1], void 0, function* (days = 7) {
    console.log(`[CRON] Generando sorteos para los próximos ${days} días...`);
    try {
        for (let i = 0; i < days; i++) {
            const date = new Date();
            date.setDate(date.getDate() + i);
            const dateStr = new Intl.DateTimeFormat('en-CA', { timeZone: CTZ }).format(date);
            // 🔥 Determinar día de la semana en Costa Rica (0=domingo, 3=miércoles)
            const dayOfWeek = new Date(dateStr + 'T12:00:00-06:00').getDay();
            console.log(`[CRON] Procesando fecha: ${dateStr} (día ${dayOfWeek})`);
            for (const time of TICA_TIMES) {
                yield createIfNotExists('TICA', dateStr, time);
            }
            for (const time of NICA_TIMES) {
                yield createIfNotExists('NICA', dateStr, time);
            }
            // 🔥 PANAMEÑA: solo miércoles (3) y domingo (0)
            if (dayOfWeek === 0 || dayOfWeek === 3) {
                for (const time of PANAMA_TIMES) {
                    yield createIfNotExists('PANAMA', dateStr, time);
                }
            }
            // 🔥 DOMINICANA: todos los días (lunes a sábado con 2 horarios, domingo con 2 horarios distintos)
            if (dayOfWeek === 0) {
                // Domingo: 12:30 y 15:30
                for (const time of DOMINICANA_TIMES_SUNDAY) {
                    yield createIfNotExists('DOMINICANA', dateStr, time);
                }
            }
            else {
                // Lunes a sábado: 12:30 y 18:30
                for (const time of DOMINICANA_TIMES_WEEK) {
                    yield createIfNotExists('DOMINICANA', dateStr, time);
                }
            }
        }
        console.log('[CRON] Generación de sorteos completada');
    }
    catch (error) {
        console.error('[CRON] Error generando sorteos:', error);
    }
});
exports.generateDrawsForNextDays = generateDrawsForNextDays;
const createIfNotExists = (lottery, date, time) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const exists = yield db_1.pool.query('SELECT id FROM draws WHERE lottery_type = $1 AND draw_date = $2 AND draw_time = $3', [lottery, date, time]);
        if (exists.rows.length === 0) {
            yield db_1.pool.query(`INSERT INTO draws (lottery_type, draw_date, draw_time, status, min_bet, max_bet, max_exposure_limit) 
                 VALUES ($1, $2, $3, 'OPEN', 100, 20000, 50000)`, [lottery, date, time]);
            console.log(`[CRON] Sorteo creado: ${lottery} ${date} ${time}`);
        }
    }
    catch (error) {
        console.error(`[CRON] Error creando sorteo ${lottery} ${date} ${time}:`, error);
    }
});
const closeExpiredDraws = () => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const now = new Date();
        const today = new Intl.DateTimeFormat('en-CA', { timeZone: CTZ }).format(now);
        const currentTime = new Intl.DateTimeFormat('en-GB', { timeZone: CTZ, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(now);
        const result = yield db_1.pool.query(`UPDATE draws SET status = 'CLOSED' 
             WHERE status = 'OPEN' 
               AND (draw_date < $1 OR (draw_date = $1 AND draw_time < $2))
             RETURNING id, lottery_type, draw_date, draw_time`, [today, currentTime]);
        if (result.rows.length > 0) {
            console.log(`[CRON] Cerrados ${result.rows.length} sorteos vencidos`);
        }
    }
    catch (error) {
        console.error('[CRON] Error cerrando sorteos:', error);
    }
});
const setupCronJobs = () => {
    // Ejecutar cada hora para generar sorteos
    node_cron_1.default.schedule('0 * * * *', () => {
        console.log('[CRON] Ejecutando generación programada de sorteos...');
        (0, exports.generateDrawsForNextDays)(7);
    }, { timezone: CTZ });
    // Ejecutar cada minuto para cerrar sorteos vencidos
    node_cron_1.default.schedule('* * * * *', () => {
        closeExpiredDraws();
    }, { timezone: CTZ });
    // Generar sorteos inmediatamente al iniciar
    (0, exports.generateDrawsForNextDays)(14);
    console.log('✅ [CRON] Cron jobs inicializados');
};
exports.setupCronJobs = setupCronJobs;
