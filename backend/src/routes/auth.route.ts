import { Router } from 'express';
import { registerUser, loginUser, forgotPassword, resetPassword, getFranchises, getPublicOwners } from '../controllers/auth.controller';
import { authenticateJWT, requireRole } from '../middlewares/auth.middleware';
import { loginLimiter, registerLimiter, passwordResetLimiter } from '../middlewares/rateLimit.middleware';

const router = Router();

// Public routes
router.post('/register', registerLimiter, registerUser);
router.post('/login', loginLimiter, loginUser);
router.post('/forgot-password', passwordResetLimiter, forgotPassword);
router.post('/reset-password', passwordResetLimiter, resetPassword);
router.get('/franchises', getFranchises);
router.get('/owners/public', getPublicOwners);

// Admin-only route example to register other admins/franchises
router.post('/register-staff', authenticateJWT, requireRole(['ADMIN', 'FRANCHISE']), registerUser);

export default router;