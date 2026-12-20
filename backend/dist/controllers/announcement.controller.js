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
exports.deleteAnnouncement = exports.updateAnnouncement = exports.createAnnouncement = exports.getAllAnnouncements = exports.getActiveAnnouncement = void 0;
const db_1 = require("../database/db");
const getActiveAnnouncement = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const result = yield db_1.pool.query(`SELECT id, message, duration_seconds, interval_seconds 
       FROM announcements 
       WHERE is_active = true 
       ORDER BY created_at DESC 
       LIMIT 1`);
        res.json(result.rows[0] || null);
    }
    catch (error) {
        console.error('[ANNOUNCEMENTS] Error fetching announcement:', error);
        res.status(500).json({ error: 'Error al obtener anuncio activo', details: error.message });
    }
});
exports.getActiveAnnouncement = getActiveAnnouncement;
const getAllAnnouncements = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const result = yield db_1.pool.query(`SELECT * FROM announcements ORDER BY created_at DESC`);
        res.json(result.rows);
    }
    catch (error) {
        console.error('Error fetching announcements:', error);
        res.status(500).json({ error: 'Error al listar anuncios', details: error.message });
    }
});
exports.getAllAnnouncements = getAllAnnouncements;
const createAnnouncement = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { message, is_active, interval_seconds, duration_seconds } = req.body;
    try {
        const result = yield db_1.pool.query(`INSERT INTO announcements (message, is_active, interval_seconds, duration_seconds) 
       VALUES ($1, $2, $3, $4) 
       RETURNING *`, [message, is_active !== null && is_active !== void 0 ? is_active : true, interval_seconds || 300, duration_seconds || 4]);
        res.status(201).json(result.rows[0]);
    }
    catch (error) {
        console.error('Error creating announcement:', error);
        res.status(500).json({ error: 'Error al crear anuncio', details: error.message });
    }
});
exports.createAnnouncement = createAnnouncement;
const updateAnnouncement = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { id } = req.params;
    const { message, is_active, interval_seconds, duration_seconds } = req.body;
    try {
        const result = yield db_1.pool.query(`UPDATE announcements 
       SET message = $1, is_active = $2, interval_seconds = $3, duration_seconds = $4, updated_at = NOW()
       WHERE id = $5 RETURNING *`, [message, is_active, interval_seconds, duration_seconds, id]);
        res.json(result.rows[0]);
    }
    catch (error) {
        console.error('Error updating announcement:', error);
        res.status(500).json({ error: 'Error al actualizar anuncio', details: error.message });
    }
});
exports.updateAnnouncement = updateAnnouncement;
const deleteAnnouncement = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { id } = req.params;
    try {
        yield db_1.pool.query('DELETE FROM announcements WHERE id = $1', [id]);
        res.json({ success: true });
    }
    catch (error) {
        console.error('Error deleting announcement:', error);
        res.status(500).json({ error: 'Error al eliminar anuncio', details: error.message });
    }
});
exports.deleteAnnouncement = deleteAnnouncement;
