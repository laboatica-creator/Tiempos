"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const seller_controller_1 = require("../controllers/seller.controller");
const router = (0, express_1.Router)();
// Todas las rutas requieren autenticación y rol SELLER
router.use(auth_middleware_1.authenticateJWT);
router.use((0, auth_middleware_1.requireRole)(['SELLER']));
// Sorteos activos
router.get('/draws', seller_controller_1.getActiveDraws);
// Apuesta en efectivo
router.post('/cash-bet', seller_controller_1.createCashBet);
// Ventas del día
router.get('/today-sales', seller_controller_1.getTodaySales);
// Historial de ventas (Nombre de ruta unificado con frontend)
router.get('/history', seller_controller_1.getSalesHistory);
// Obtener datos del ticket para imprimir
router.get('/ticket/:betId', seller_controller_1.getTicketData);
exports.default = router;
