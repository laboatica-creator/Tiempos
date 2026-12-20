"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const payment_controller_1 = require("../controllers/payment.controller");
const router = (0, express_1.Router)();
// Public / User read routes
router.get('/', payment_controller_1.getPaymentMethods);
// User card routes
router.get('/cards', auth_middleware_1.authenticateJWT, payment_controller_1.getCards);
router.post('/cards', auth_middleware_1.authenticateJWT, payment_controller_1.addCard);
router.delete('/cards/:id', auth_middleware_1.authenticateJWT, payment_controller_1.deleteCard);
// Admin only payment method routes
router.post('/', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']), payment_controller_1.addPaymentMethod);
router.delete('/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']), payment_controller_1.removePaymentMethod);
exports.default = router;
