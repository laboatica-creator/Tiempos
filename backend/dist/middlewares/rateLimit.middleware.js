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
// 🔥 LOGIN: 10 intentos fallidos por IP + email cada 15 min
// Keyea por IP + email para que un ataque a una cuenta no bloquee a otras
exports.loginLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => {
        var _a, _b;
        const email = String(((_a = req.body) === null || _a === void 0 ? void 0 : _a.email) || '').toLowerCase().trim();
        const ip = req.ip || ((_b = req.connection) === null || _b === void 0 ? void 0 : _b.remoteAddress) || 'unknown';
        return `${ip}:${email}`;
    },
    message: { error: 'Demasiados intentos de inicio de sesión para esta cuenta. Intenta de nuevo en 15 minutos.' }
});
// 🔥 APUESTAS: 30 por IP cada minuto
exports.betLimiter = (0, express_rate_limit_1.default)({
    windowMs: 1 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Demasiadas apuestas en poco tiempo. Espera un momento.' }
});
// 🔥 REGISTRO: 5 registros por IP cada hora
exports.registerLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Demasiados registros desde esta IP. Intenta más tarde.' }
});
// 🔥 RECUPERACIÓN DE CONTRASEÑA: 5 solicitudes por IP + email cada hora
exports.passwordResetLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
        var _a, _b;
        const email = String(((_a = req.body) === null || _a === void 0 ? void 0 : _a.email) || '').toLowerCase().trim();
        const ip = req.ip || ((_b = req.connection) === null || _b === void 0 ? void 0 : _b.remoteAddress) || 'unknown';
        return `${ip}:${email}`;
    },
    message: { error: 'Demasiadas solicitudes de recuperación. Intenta más tarde.' }
});
