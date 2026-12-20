"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const db_1 = require("../database/db");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticateJWT, (0, auth_middleware_1.requireRole)(['ADMIN']));
router.get('/', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const result = yield db_1.pool.query('SELECT * FROM promotions ORDER BY created_at DESC');
        res.json(result.rows);
    }
    catch (err) {
        console.error('Error listing promotions:', err);
        res.status(500).json({ error: 'Error al listar promociones', details: err.message });
    }
}));
router.post('/', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { name, description, type, bonus_amount, is_active } = req.body;
    try {
        const result = yield db_1.pool.query(`INSERT INTO promotions (name, description, type, bonus_amount, is_active) 
       VALUES ($1, $2, $3, $4, $5) RETURNING *`, [name, description, type, bonus_amount, is_active !== null && is_active !== void 0 ? is_active : true]);
        res.status(201).json(result.rows[0]);
    }
    catch (err) {
        console.error('Error creating promotion:', err);
        res.status(500).json({ error: 'Error al crear promoción', details: err.message });
    }
}));
router.put('/:id', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { id } = req.params;
    const { name, description, type, bonus_amount, is_active } = req.body;
    try {
        const result = yield db_1.pool.query(`UPDATE promotions 
       SET name = $1, description = $2, type = $3, bonus_amount = $4, is_active = $5, updated_at = NOW()
       WHERE id = $6 RETURNING *`, [name, description, type, bonus_amount, is_active, id]);
        res.json(result.rows[0]);
    }
    catch (err) {
        console.error('Error updating promotion:', err);
        res.status(500).json({ error: 'Error al actualizar promoción', details: err.message });
    }
}));
router.delete('/:id', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const promotionId = req.params.id;
    try {
        // 🔥 Primero eliminar las aplicaciones de esta promoción (evita error de clave foránea)
        yield db_1.pool.query('DELETE FROM promotion_applications WHERE promotion_id = $1', [promotionId]);
        // 🔥 Luego eliminar la promoción
        yield db_1.pool.query('DELETE FROM promotions WHERE id = $1', [promotionId]);
        res.json({ success: true, message: 'Promoción eliminada correctamente' });
    }
    catch (err) {
        console.error('Error deleting promotion:', err);
        res.status(500).json({ error: 'Error al eliminar promoción', details: err.message });
    }
}));
exports.default = router;
