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
exports.updateUserProfile = exports.getUserProfile = void 0;
const index_1 = require("../index");
const getUserProfile = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        if (!userId) {
            return res.status(401).json({ error: 'Usuario no autenticado' });
        }
        const result = yield index_1.pool.query('SELECT id, full_name, email, phone_number, role, is_active, created_at FROM users WHERE id = $1', [userId]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }
        res.json(result.rows[0]);
    }
    catch (error) {
        console.error('Error en getUserProfile:', error);
        res.status(500).json({ error: 'Error al obtener perfil' });
    }
});
exports.getUserProfile = getUserProfile;
const updateUserProfile = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        const { full_name, phone_number } = req.body;
        if (!userId) {
            return res.status(401).json({ error: 'Usuario no autenticado' });
        }
        const result = yield index_1.pool.query('UPDATE users SET full_name = $1, phone_number = $2 WHERE id = $3 RETURNING id, full_name, email, phone_number, role', [full_name, phone_number, userId]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }
        res.json(result.rows[0]);
    }
    catch (error) {
        console.error('Error en updateUserProfile:', error);
        res.status(500).json({ error: 'Error al actualizar perfil' });
    }
});
exports.updateUserProfile = updateUserProfile;
