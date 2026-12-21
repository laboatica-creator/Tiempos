import { Router } from 'express';
import { authenticateJWT, requireRole } from '../middlewares/auth.middleware';
import {
  getMyOwnerProfile,
  updateMyOwnerSettings,
  getMyBilling,
  getMyNumberLimits,
  upsertMyNumberLimit,
  deleteMyNumberLimit,
  listOwners,
  createOwner,
  updateOwner,
  getOwnerBilling,
  markBillingPaid,
  getSystemLimits,
  updateSystemLimit
} from '../controllers/owner.controller';

const router = Router();

// ============================================================
// 🔥 RUTAS DEL DUEÑO (OWNER)
// Prefijo: /api/owner
// ============================================================

router.get('/me', authenticateJWT, requireRole(['OWNER']), getMyOwnerProfile);
router.put('/me/settings', authenticateJWT, requireRole(['OWNER']), updateMyOwnerSettings);
router.get('/me/billing', authenticateJWT, requireRole(['OWNER']), getMyBilling);
router.get('/me/limits', authenticateJWT, requireRole(['OWNER']), getMyNumberLimits);
router.post('/me/limits', authenticateJWT, requireRole(['OWNER']), upsertMyNumberLimit);
router.delete('/me/limits/:id', authenticateJWT, requireRole(['OWNER']), deleteMyNumberLimit);

// ============================================================
// 🔥 RUTAS DEL SUPERADMIN (ADMIN)
// Prefijo: /api/owner/admin  (se monta bajo /api/owner)
// ============================================================

router.get('/admin/owners', authenticateJWT, requireRole(['ADMIN']), listOwners);
router.post('/admin/owners', authenticateJWT, requireRole(['ADMIN']), createOwner);
router.put('/admin/owners/:id', authenticateJWT, requireRole(['ADMIN']), updateOwner);
router.get('/admin/owners/:id/billing', authenticateJWT, requireRole(['ADMIN']), getOwnerBilling);
router.post('/admin/owners/:id/billing/:billingId/pay', authenticateJWT, requireRole(['ADMIN']), markBillingPaid);

router.get('/admin/system-limits', authenticateJWT, requireRole(['ADMIN']), getSystemLimits);
router.put('/admin/system-limits/:key', authenticateJWT, requireRole(['ADMIN']), updateSystemLimit);

export default router;