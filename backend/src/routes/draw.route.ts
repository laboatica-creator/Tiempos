import { Router } from 'express';
import { createDraw, setWinningNumber, getDraws, cancelDraw, getSuggestedResults, deleteDraw } from '../controllers/draw.controller';
import { authenticateJWT, requirePermission } from '../middlewares/auth.middleware';

const router = Router();

// Public/Customer routes
router.get('/', authenticateJWT, getDraws);

// Admin-only routes
router.get('/suggestions', authenticateJWT, requirePermission('draws'), getSuggestedResults);
router.post('/create', authenticateJWT, requirePermission('draws'), createDraw);
router.post('/:drawId/win', authenticateJWT, requirePermission('draws'), setWinningNumber);
router.post('/:drawId/cancel', authenticateJWT, requirePermission('draws'), cancelDraw);
router.post('/:drawId/delete', authenticateJWT, requirePermission('draws'), deleteDraw);

export default router;