import { Router } from 'express';
import { 
    getDashboardStats, 
    getRecentTransactions, 
    getAllPlayers, 
    updatePlayer, 
    deletePlayer,
    getRiskExposure,
    getAllFranchises, 
    deleteFranchise,
    getAdmins,
    createAdmin,
    updateAdminPermissions,
    promoteToFranchise,
    getSystemSettings,
    updateSystemSettings,
    getSalesReport
} from '../controllers/admin.controller';
import {
    getDashboardReport,
    getSalesReport as getSalesReportV2,
    getPlayersReport,
    getSinpeDepositsReport,
    getWithdrawalsReport,
    getWinnersReport
} from '../controllers/admin.reports';
import { approveRecharge, rejectRecharge, getPendingRecharges, adjustWalletBalance, getPendingWithdrawals, approveWithdrawal } from '../controllers/wallet.controller';
import { exportDatabase, importDatabase } from '../controllers/backup.controller';
import { authenticateJWT, requireRole, requirePermission } from '../middlewares/auth.middleware';
import { setWinningNumber, cancelDraw, getSuggestedResults, liquidateDraw } from '../controllers/draw.controller';

import { 
    getSellers,
    getSellerDetail,
    payPrize,
    liquidatePeriod,
    toggleSellerStatus
} from '../controllers/admin-seller.controller';

const router = Router();

// 🔥 Roles operativos: ADMIN (superadmin), OWNER (dueño), FRANCHISE
const OPERATIONAL_ROLES = ['ADMIN', 'OWNER', 'FRANCHISE'];

// ==================== STATS / REPORTS ====================
router.get('/stats', authenticateJWT, requireRole(OPERATIONAL_ROLES), getDashboardStats);
router.get('/stats/report', authenticateJWT, requireRole(OPERATIONAL_ROLES), getSalesReport);
router.get('/transactions', authenticateJWT, requireRole(OPERATIONAL_ROLES), getRecentTransactions);
router.get('/exposure/:lotteryType', authenticateJWT, requireRole(OPERATIONAL_ROLES), getRiskExposure);

router.get('/reports/dashboard', authenticateJWT, requireRole(OPERATIONAL_ROLES), getDashboardReport);
router.get('/reports/sales', authenticateJWT, requireRole(OPERATIONAL_ROLES), getSalesReportV2);
router.get('/reports/players', authenticateJWT, requireRole(OPERATIONAL_ROLES), getPlayersReport);
router.get('/reports/sinpe', authenticateJWT, requireRole(OPERATIONAL_ROLES), getSinpeDepositsReport);
router.get('/reports/withdrawals', authenticateJWT, requireRole(OPERATIONAL_ROLES), getWithdrawalsReport);
router.get('/reports/winners', authenticateJWT, requireRole(OPERATIONAL_ROLES), getWinnersReport);

// ==================== USERS ====================
router.get('/users', authenticateJWT, requirePermission('players'), getAllPlayers);
router.put('/users/:id', authenticateJWT, requirePermission('players'), updatePlayer);
router.delete('/users/:id', authenticateJWT, requirePermission('players'), deletePlayer);
router.put('/promote-franchise/:id', authenticateJWT, requireRole(['ADMIN']), promoteToFranchise);

// ==================== DEPOSITS / WITHDRAWALS / WALLETS ====================
router.get('/deposits', authenticateJWT, requirePermission('recharges'), getPendingRecharges);
router.post('/deposits/:rechargeId/approve', authenticateJWT, requirePermission('recharges'), approveRecharge);
router.post('/deposits/:rechargeId/reject', authenticateJWT, requirePermission('recharges'), rejectRecharge);

router.get('/withdrawals', authenticateJWT, requirePermission('recharges'), getPendingWithdrawals);
router.post('/withdrawals/:withdrawalId/process', authenticateJWT, requirePermission('recharges'), approveWithdrawal);

router.post('/wallets/adjust', authenticateJWT, requirePermission('recharges'), adjustWalletBalance);

// ==================== SETTINGS ====================
// Lectura: ADMIN / OWNER / FRANCHISE. Escritura: solo ADMIN (los OWNER editan su config en /owner).
router.get('/settings', authenticateJWT, requireRole(OPERATIONAL_ROLES), getSystemSettings);
router.post('/settings', authenticateJWT, requireRole(['ADMIN']), updateSystemSettings);

// ==================== FRANCHISES (solo ADMIN) ====================
router.get('/franchises', authenticateJWT, requireRole(['ADMIN']), getAllFranchises);
router.delete('/franchises/:id', authenticateJWT, requireRole(['ADMIN']), deleteFranchise);

// ==================== ADMINS (solo ADMIN) ====================
router.get('/admins', authenticateJWT, requireRole(['ADMIN']), getAdmins);
router.post('/admins', authenticateJWT, requireRole(['ADMIN']), createAdmin);
router.put('/admins/:id', authenticateJWT, requireRole(['ADMIN']), updateAdminPermissions);

// ==================== BACKUP (solo ADMIN) ====================
router.post('/backup/export', authenticateJWT, requireRole(['ADMIN']), exportDatabase);
router.post('/backup/import', authenticateJWT, requireRole(['ADMIN']), importDatabase);

// ==================== SORTEOS ====================
router.post('/draws/set-winner/:drawId', authenticateJWT, requirePermission('draws'), setWinningNumber);
router.post('/draws/cancel/:drawId', authenticateJWT, requirePermission('draws'), cancelDraw);
router.post('/draws/liquidate', authenticateJWT, requirePermission('draws'), liquidateDraw);
router.get('/draws/suggested-results', authenticateJWT, requirePermission('draws'), getSuggestedResults);

// ==================== SELLERS ====================
router.get('/sellers', authenticateJWT, requireRole(OPERATIONAL_ROLES), getSellers);
router.get('/sellers/:id/detail', authenticateJWT, requireRole(OPERATIONAL_ROLES), getSellerDetail);
router.post('/sellers/:id/toggle-status', authenticateJWT, requireRole(OPERATIONAL_ROLES), toggleSellerStatus);

router.post('/sellers/liquidate', authenticateJWT, requireRole(OPERATIONAL_ROLES), liquidatePeriod);
router.post('/sellers/pay-prize/:betId', authenticateJWT, requireRole(OPERATIONAL_ROLES), payPrize);

export default router;