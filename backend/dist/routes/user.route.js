"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const wallet_controller_1 = require("../controllers/wallet.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const user_controller_1 = require("../controllers/user.controller");
const router = (0, express_1.Router)();
// 🔥 Perfil de usuario
router.get('/profile', auth_middleware_1.authenticateJWT, user_controller_1.getUserProfile);
router.put('/profile', auth_middleware_1.authenticateJWT, user_controller_1.updateUserProfile);
// Financial history
router.get('/deposits', auth_middleware_1.authenticateJWT, wallet_controller_1.getDepositHistory);
router.get('/winnings', auth_middleware_1.authenticateJWT, wallet_controller_1.getWinningsHistory);
// Withdrawals
router.post('/withdrawals', auth_middleware_1.authenticateJWT, wallet_controller_1.requestWithdrawal);
// 🔥 NUEVO: endpoint PÚBLICO (sin autenticación) para obtener los números SINPE del admin
router.get('/payment-methods/public', wallet_controller_1.getPublicSinpeNumbers);
// Payment Methods
router.get('/payment-methods', auth_middleware_1.authenticateJWT, wallet_controller_1.getPaymentMethods);
router.post('/payment-methods', auth_middleware_1.authenticateJWT, wallet_controller_1.addPaymentMethod);
router.delete('/payment-methods/:methodId', auth_middleware_1.authenticateJWT, wallet_controller_1.deletePaymentMethod);
exports.default = router;
