"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const admin_controller_1 = require("../controllers/admin.controller");
const admin_reports_1 = require("../controllers/admin.reports");
const wallet_controller_1 = require("../controllers/wallet.controller");
const backup_controller_1 = require("../controllers/backup.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const draw_controller_1 = require("../controllers/draw.controller");
const admin_seller_controller_1 = require("../controllers/admin-seller.controller");
const router = (0, express_1.Router)();
// 🔥 Roles operativos: ADMIN (superadmin), OWNER (dueño), FRANCHISE
const OPERATIONAL_ROLES = ['ADMIN', 'OWNER', 'FRANCHISE'];
// ==================== STATS / REPORTS ====================
router.get('/stats', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(OPERATIONAL_ROLES), admin_controller_1.getDashboardStats);
router.get('/stats/report', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(OPERATIONAL_ROLES), admin_controller_1.getSalesReport);
router.get('/transactions', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(OPERATIONAL_ROLES), admin_controller_1.getRecentTransactions);
router.get('/exposure/:lotteryType', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(OPERATIONAL_ROLES), admin_controller_1.getRiskExposure);
router.get('/reports/dashboard', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(OPERATIONAL_ROLES), admin_reports_1.getDashboardReport);
router.get('/reports/sales', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(OPERATIONAL_ROLES), admin_reports_1.getSalesReport);
router.get('/reports/players', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(OPERATIONAL_ROLES), admin_reports_1.getPlayersReport);
router.get('/reports/sinpe', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(OPERATIONAL_ROLES), admin_reports_1.getSinpeDepositsReport);
router.get('/reports/withdrawals', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(OPERATIONAL_ROLES), admin_reports_1.getWithdrawalsReport);
router.get('/reports/winners', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(OPERATIONAL_ROLES), admin_reports_1.getWinnersReport);
// ==================== USERS ====================
router.get('/users', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('players'), admin_controller_1.getAllPlayers);
router.put('/users/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('players'), admin_controller_1.updatePlayer);
router.delete('/users/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('players'), admin_controller_1.deletePlayer);
router.put('/promote-franchise/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']), admin_controller_1.promoteToFranchise);
// ==================== DEPOSITS / WITHDRAWALS / WALLETS ====================
router.get('/deposits', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('recharges'), wallet_controller_1.getPendingRecharges);
router.post('/deposits/:rechargeId/approve', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('recharges'), wallet_controller_1.approveRecharge);
router.post('/deposits/:rechargeId/reject', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('recharges'), wallet_controller_1.rejectRecharge);
router.get('/withdrawals', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('recharges'), wallet_controller_1.getPendingWithdrawals);
router.post('/withdrawals/:withdrawalId/process', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('recharges'), wallet_controller_1.approveWithdrawal);
router.post('/wallets/adjust', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('recharges'), wallet_controller_1.adjustWalletBalance);
// ==================== SETTINGS ====================
// Lectura: ADMIN / OWNER / FRANCHISE. Escritura: solo ADMIN (los OWNER editan su config en /owner).
router.get('/settings', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(OPERATIONAL_ROLES), admin_controller_1.getSystemSettings);
router.post('/settings', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']), admin_controller_1.updateSystemSettings);
// ==================== FRANCHISES (solo ADMIN) ====================
router.get('/franchises', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']), admin_controller_1.getAllFranchises);
router.delete('/franchises/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']), admin_controller_1.deleteFranchise);
// ==================== ADMINS (solo ADMIN) ====================
router.get('/admins', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']), admin_controller_1.getAdmins);
router.post('/admins', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']), admin_controller_1.createAdmin);
router.put('/admins/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']), admin_controller_1.updateAdminPermissions);
// ==================== BACKUP (solo ADMIN) ====================
router.post('/backup/export', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']), backup_controller_1.exportDatabase);
router.post('/backup/import', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']), backup_controller_1.importDatabase);
// ==================== SORTEOS ====================
router.post('/draws/set-winner/:drawId', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('draws'), draw_controller_1.setWinningNumber);
router.post('/draws/cancel/:drawId', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('draws'), draw_controller_1.cancelDraw);
router.post('/draws/liquidate', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('draws'), draw_controller_1.liquidateDraw);
router.get('/draws/suggested-results', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('draws'), draw_controller_1.getSuggestedResults);
// ==================== SELLERS ====================
router.get('/sellers', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(OPERATIONAL_ROLES), admin_seller_controller_1.getSellers);
router.get('/sellers/:id/detail', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(OPERATIONAL_ROLES), admin_seller_controller_1.getSellerDetail);
router.post('/sellers/:id/toggle-status', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(OPERATIONAL_ROLES), admin_seller_controller_1.toggleSellerStatus);
router.post('/sellers/liquidate', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(OPERATIONAL_ROLES), admin_seller_controller_1.liquidatePeriod);
router.post('/sellers/pay-prize/:betId', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(OPERATIONAL_ROLES), admin_seller_controller_1.payPrize);
exports.default = router;
