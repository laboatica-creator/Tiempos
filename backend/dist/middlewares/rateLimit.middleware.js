"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.passwordResetLimiter = exports.registerLimiter = exports.betLimiter = exports.loginLimiter = exports.globalLimiter = void 0;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
// 🔥 RATE LIMITING GLOBAL: 300 peticiones por IP cada 15 min
exports.globalLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Demasiadas peticiones. Intenta de nuevo en unos minutos.' }
});
// 🔥 LOGIN: 10 intentos fallidos por IP cada 15 min (evita fuerza bruta)
exports.loginLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true, // solo cuenta intentos fallidos
    message: { error: 'Demasiados intentos de inicio de sesión. Intenta de nuevo en 15 minutos.' }
});
// 🔥 APUESTAS: 30 por IP cada minuto (evita bots)
exports.betLimiter = (0, express_rate_limit_1.default)({
    windowMs: 1 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Demasiadas apuestas en poco tiempo. Espera un momento.' }
});
// 🔥 REGISTRO: 5 registros por IP cada hora (evita creación masiva de cuentas)
exports.registerLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Demasiados registros desde esta IP. Intenta más tarde.' }
});
// 🔥 RECUPERACIÓN DE CONTRASEÑA: 5 solicitudes por IP cada hora
exports.passwordResetLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Demasiadas solicitudes de recuperación. Intenta más tarde.' }
});
