"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const wallet_controller_1 = require("../controllers/wallet.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const router = (0, express_1.Router)();
// Customer/Agent/Franchise routes
router.get('/balance', auth_middleware_1.authenticateJWT, wallet_controller_1.getWalletBalance);
router.post('/recharge', auth_middleware_1.authenticateJWT, wallet_controller_1.createSinpeRecharge);
router.post('/withdraw', auth_middleware_1.authenticateJWT, wallet_controller_1.requestWithdrawal);
router.get('/history', auth_middleware_1.authenticateJWT, wallet_controller_1.getWalletHistory);
router.get('/transactions', auth_middleware_1.authenticateJWT, wallet_controller_1.getWalletTransactions);
// Payment Methods
router.get('/methods', auth_middleware_1.authenticateJWT, wallet_controller_1.getPaymentMethods);
router.post('/methods', auth_middleware_1.authenticateJWT, wallet_controller_1.addPaymentMethod);
router.delete('/methods/:methodId', auth_middleware_1.authenticateJWT, wallet_controller_1.deletePaymentMethod);
// Admin/Franchise routes
router.post('/recharge/:rechargeId/approve', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('recharges'), wallet_controller_1.approveRecharge);
router.post('/recharge/:rechargeId/reject', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('recharges'), wallet_controller_1.rejectRecharge);
router.post('/adjust', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('recharges'), wallet_controller_1.adjustWalletBalance);
router.get('/pending', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requirePermission)('recharges'), wallet_controller_1.getPendingRecharges);
exports.default = router;
