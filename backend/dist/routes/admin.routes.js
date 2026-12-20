"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const draw_controller_1 = require("../controllers/draw.controller");
const admin_controller_1 = require("../controllers/admin.controller");
const router = (0, express_1.Router)();
// ========== RUTAS DE SORTEOS ==========
router.post('/draws/set-winner', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('draws'), draw_controller_1.setWinningNumber);
router.post('/draws/cancel/:drawId', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('draws'), draw_controller_1.cancelDraw);
router.get('/draws/suggested-results', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('draws'), draw_controller_1.getSuggestedResults);
// ========== RUTAS DE REPORTES Y ESTADÍSTICAS ==========
router.get('/reports/dashboard', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('reports'), admin_controller_1.getDashboardStats);
// ========== RUTAS DE CONFIGURACIÓN ==========
router.get('/settings', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('settings'), admin_controller_1.getSystemSettings);
router.put('/settings', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('settings'), admin_controller_1.updateSystemSettings);
exports.default = router;
