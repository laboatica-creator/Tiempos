"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_controller_1 = require("../controllers/auth.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const rateLimit_middleware_1 = require("../middlewares/rateLimit.middleware");
const router = (0, express_1.Router)();
// Public routes
router.post('/register', rateLimit_middleware_1.registerLimiter, auth_controller_1.registerUser);
router.post('/login', rateLimit_middleware_1.loginLimiter, auth_controller_1.loginUser);
router.post('/forgot-password', rateLimit_middleware_1.passwordResetLimiter, auth_controller_1.forgotPassword);
router.post('/reset-password', rateLimit_middleware_1.passwordResetLimiter, auth_controller_1.resetPassword);
router.get('/franchises', auth_controller_1.getFranchises);
router.get('/owners/public', auth_controller_1.getPublicOwners);
// Admin-only route example to register other admins/franchises
router.post('/register-staff', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN', 'FRANCHISE']), auth_controller_1.registerUser);
exports.default = router;
