"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const announcement_controller_1 = require("../controllers/announcement.controller");
const router = (0, express_1.Router)();
// Público (jugadores ven el anuncio activo)
router.get('/active', announcement_controller_1.getActiveAnnouncement);
// 🔥 ADMIN y OWNER pueden gestionar anuncios
router.get('/', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN', 'OWNER']), announcement_controller_1.getAllAnnouncements);
router.post('/', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN', 'OWNER']), announcement_controller_1.createAnnouncement);
router.put('/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN', 'OWNER']), announcement_controller_1.updateAnnouncement);
router.delete('/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN', 'OWNER']), announcement_controller_1.deleteAnnouncement);
exports.default = router;
