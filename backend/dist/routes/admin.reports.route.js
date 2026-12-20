"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const admin_reports_1 = require("../controllers/admin.reports");
const router = (0, express_1.Router)();
// Todas las rutas requieren autenticación y rol ADMIN o FRANCHISE
router.use(auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN', 'FRANCHISE']));
router.get('/sales', admin_reports_1.getSalesReport);
router.get('/players', admin_reports_1.getPlayersReport);
router.get('/sinpe', admin_reports_1.getSinpeDepositsReport);
router.get('/withdrawals', admin_reports_1.getWithdrawalsReport);
router.get('/winnings', admin_reports_1.getWinnersReport);
router.get('/dashboard', admin_reports_1.getDashboardReport);
exports.default = router;
