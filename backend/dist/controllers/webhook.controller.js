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
exports.processSinpeWebhook = void 0;
const db_1 = require("../database/db");
const processSinpeWebhook = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        console.log('[WEBHOOK] Body recibido:', req.body);
        const { phone, amount, reference_number, user_id } = req.body;
        if (!amount || !reference_number) {
            return res.status(400).json({ error: 'Faltan amount o reference_number' });
        }
        let userId = user_id;
        if (!userId && phone) {
            const userRes = yield db_1.pool.query(`SELECT id FROM users WHERE phone_number = $1`, [phone]);
            if (userRes.rows.length > 0) {
                userId = userRes.rows[0].id;
            }
        }
        if (!userId) {
            return res.status(400).json({ error: 'No se pudo identificar el usuario' });
        }
        yield db_1.pool.query(`INSERT INTO sinpe_deposits (user_id, amount, reference_number, status, method_type) 
             VALUES ($1, $2, $3, 'PENDING', 'WEBHOOK')`, [userId, amount, reference_number]);
        res.json({ success: true, message: 'Recarga registrada correctamente' });
    }
    catch (error) {
        console.error('[WEBHOOK] Error:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});
exports.processSinpeWebhook = processSinpeWebhook;
