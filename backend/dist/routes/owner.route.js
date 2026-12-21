"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const owner_controller_1 = require("../controllers/owner.controller");
const router = (0, express_1.Router)();
// ============================================================
// 🔥 RUTAS DEL DUEÑO (OWNER)
// Prefijo: /api/owner
// ============================================================
router.get('/me', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['OWNER']), owner_controller_1.getMyOwnerProfile);
router.put('/me/settings', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['OWNER']), owner_controller_1.updateMyOwnerSettings);
router.get('/me/billing', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['OWNER']), owner_controller_1.getMyBilling);
router.get('/me/limits', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['OWNER']), owner_controller_1.getMyNumberLimits);
router.post('/me/limits', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['OWNER']), owner_controller_1.upsertMyNumberLimit);
router.delete('/me/limits/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['OWNER']), owner_controller_1.deleteMyNumberLimit);
// ============================================================
// 🔥 RUTAS DEL SUPERADMIN (ADMIN)
// Prefijo: /api/owner/admin  (se monta bajo /api/owner)
// ============================================================
router.get('/admin/owners', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']), owner_controller_1.listOwners);
router.post('/admin/owners', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']), owner_controller_1.createOwner);
router.put('/admin/owners/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']), owner_controller_1.updateOwner);
router.get('/admin/owners/:id/billing', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']), owner_controller_1.getOwnerBilling);
router.post('/admin/owners/:id/billing/:billingId/pay', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']), owner_controller_1.markBillingPaid);
router.get('/admin/system-limits', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']), owner_controller_1.getSystemLimits);
router.put('/admin/system-limits/:key', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']), owner_controller_1.updateSystemLimit);
exports.default = router;
