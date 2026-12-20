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
exports.applyNewUserBonus = void 0;
const db_1 = require("../database/db");
const applyNewUserBonus = (userId) => __awaiter(void 0, void 0, void 0, function* () {
    const client = yield db_1.pool.connect();
    try {
        const result = yield client.query(`SELECT * FROM promotions 
       WHERE type = 'NEW_USER_BONUS' 
         AND is_active = true`, []);
        for (const promo of result.rows) {
            const existing = yield client.query(`SELECT id FROM promotion_applications 
         WHERE promotion_id = $1 AND user_id = $2`, [promo.id, userId]);
            if (existing.rows.length === 0) {
                yield client.query('BEGIN');
                const walletResult = yield client.query(`SELECT id FROM wallets WHERE user_id = $1`, [userId]);
                if (walletResult.rows.length === 0) {
                    console.log(`[PROMO] Usuario ${userId} no tiene wallet`);
                    yield client.query('ROLLBACK');
                    continue;
                }
                const walletId = walletResult.rows[0].id;
                yield client.query(`UPDATE wallets SET bonus_balance = bonus_balance + $1 
           WHERE user_id = $2`, [promo.bonus_amount, userId]);
                yield client.query(`INSERT INTO wallet_transactions (wallet_id, type, amount, description, reference_id)
           VALUES ($1, 'BONUS', $2, $3, NULL)`, [walletId, promo.bonus_amount, `Bono bienvenida: ${promo.name}`]);
                yield client.query(`INSERT INTO promotion_applications (promotion_id, user_id, amount) 
           VALUES ($1, $2, $3)`, [promo.id, userId, promo.bonus_amount]);
                yield client.query(`UPDATE promotions SET applied_count = applied_count + 1 WHERE id = $1`, [promo.id]);
                yield client.query('COMMIT');
                console.log(`[PROMO] Bono aplicado a usuario ${userId}: ₡${promo.bonus_amount}`);
            }
        }
    }
    catch (error) {
        console.error('[PROMO] Error aplicando bono:', error);
        yield client.query('ROLLBACK');
    }
    finally {
        client.release();
    }
});
exports.applyNewUserBonus = applyNewUserBonus;
