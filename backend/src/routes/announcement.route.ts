import { Router } from 'express';
import { authenticateJWT, requireRole } from '../middlewares/auth.middleware';
import { 
  getActiveAnnouncement, 
  getAllAnnouncements, 
  createAnnouncement, 
  updateAnnouncement,
  deleteAnnouncement 
} from '../controllers/announcement.controller';

const router = Router();

// Público (jugadores ven el anuncio activo)
router.get('/active', getActiveAnnouncement);

// 🔥 ADMIN y OWNER pueden gestionar anuncios
router.get('/', authenticateJWT, requireRole(['ADMIN', 'OWNER']), getAllAnnouncements);
router.post('/', authenticateJWT, requireRole(['ADMIN', 'OWNER']), createAnnouncement);
router.put('/:id', authenticateJWT, requireRole(['ADMIN', 'OWNER']), updateAnnouncement);
router.delete('/:id', authenticateJWT, requireRole(['ADMIN', 'OWNER']), deleteAnnouncement);

export default router;