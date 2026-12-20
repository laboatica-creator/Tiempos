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
exports.deleteCard = exports.addCard = exports.getCards = exports.removePaymentMethod = exports.addPaymentMethod = exports.getPaymentMethods = void 0;
const db_1 = require("../database/db");
/**
 * Obtener métodos de pago (Público)
 * Corregido para mapear campos bank_name -> name y phone_number -> sinpePhone
 */
const getPaymentMethods = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const methods = yield db_1.pool.query(`
            SELECT 
                id, 
                bank_name as "name", 
                phone_number as "sinpePhone", 
                account_number as "account", 
                type, 
                is_active 
            FROM payment_methods 
            WHERE is_active = true 
            ORDER BY bank_name ASC
        `);
        res.json(methods.rows);
    }
    catch (error) {
        console.error('Error getting payment methods:', error);
        res.status(500).json({ error: 'Error al obtener métodos de pago' });
    }
});
exports.getPaymentMethods = getPaymentMethods;
/**
 * Agregar método de pago (Admin)
 */
const addPaymentMethod = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { bank_name, phone_number, account_number, type } = req.body;
        const result = yield db_1.pool.query(`
            INSERT INTO payment_methods (bank_name, phone_number, account_number, type) 
            VALUES ($1, $2, $3, $4) RETURNING *
        `, [bank_name, phone_number, account_number, type]);
        res.status(201).json(result.rows[0]);
    }
    catch (error) {
        console.error('Error adding payment method', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});
exports.addPaymentMethod = addPaymentMethod;
/**
 * Desactivar método de pago (Admin)
 */
const removePaymentMethod = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        yield db_1.pool.query(`UPDATE payment_methods SET is_active = false WHERE id = $1`, [id]);
        res.json({ message: 'Método de pago desactivado' });
    }
    catch (error) {
        console.error('Error removing payment method', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});
exports.removePaymentMethod = removePaymentMethod;
/**
 * Obtener tarjetas del usuario
 */
const getCards = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        const result = yield db_1.pool.query(`SELECT * FROM cards WHERE user_id = $1 ORDER BY created_at DESC`, [userId]);
        res.json(result.rows);
    }
    catch (error) {
        console.error('Error getting cards', error);
        res.status(500).json({ error: 'Error al obtener tarjetas' });
    }
});
exports.getCards = getCards;
/**
 * Agregar tarjeta
 */
const addCard = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        const { card_number, expiry_month, expiry_year, holder_name, card_type } = req.body;
        const masked = card_number.slice(-4);
        const result = yield db_1.pool.query(`
            INSERT INTO cards (user_id, card_number_masked, card_type, expiry_month, expiry_year, holder_name) 
            VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, card_number_masked, card_type, is_default
        `, [userId, masked, card_type, expiry_month, expiry_year, holder_name]);
        res.status(201).json(result.rows[0]);
    }
    catch (error) {
        console.error('Error adding card', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.addCard = addCard;
/**
 * Eliminar tarjeta
 */
const deleteCard = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        const { id } = req.params;
        yield db_1.pool.query(`DELETE FROM cards WHERE id = $1 AND user_id = $2`, [id, userId]);
        res.json({ message: 'Tarjeta eliminada' });
    }
    catch (error) {
        console.error('Error deleting card', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.deleteCard = deleteCard;
