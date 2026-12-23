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
exports.getDrawSoldNumbers = exports.getNumberExposure = exports.cancelBet = exports.getUserBets = exports.placeBet = void 0;
const db_1 = require("../database/db");
const MAX_BET_PER_NUMBER_PER_USER = 20000;
const MAX_TOTAL_BET_PER_NUMBER_PER_DRAW = 100000;
const PAYOUT_MULTIPLIER = 90;
const getDrawClosingTime = (drawDate, drawTime) => {
    try {
        const dateStr = drawDate instanceof Date ? drawDate.toISOString().split('T')[0] : drawDate.toString();
        const [year, month, day] = dateStr.split('-').map(Number);
        const [hour, minute] = drawTime.split(':').map(Number);
        const drawDateTime = new Date(year, month - 1, day, hour, minute, 0);
        return new Date(drawDateTime.getTime() - 20 * 60 * 1000);
    }
    catch (e) {
        console.error('[BET] Error calculando cierre:', e);
        return new Date(0);
    }
};
const placeBet = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
    const { draw_id, bets } = req.body;
    if (!draw_id || !bets || !Array.isArray(bets) || bets.length === 0) {
        return res.status(400).json({ error: 'Formato de apuesta inválido.' });
    }
    const client = yield db_1.pool.connect();
    try {
        yield client.query('BEGIN');
        // 1. Verificar sorteo y validar horario de cierre (20 minutos antes)
        const drawRes = yield client.query(`SELECT status, draw_date, draw_time, lottery_type, is_extraordinary, description, owner_id FROM draws WHERE id = $1 FOR UPDATE`, [draw_id]);
        if (drawRes.rows.length === 0)
            throw new Error('Sorteo no encontrado.');
        const draw = drawRes.rows[0];
        // 🔥 Separación total: el jugador solo puede apostar a sorteos de su mismo owner_id.
        // (superadmin no apuesta; si un jugador no tiene owner_id, no puede apostar a sorteos de un owner)
        const userOwnerRes = yield client.query(`SELECT owner_id FROM users WHERE id = $1`, [userId]);
        const userOwnerId = userOwnerRes.rows.length > 0 ? userOwnerRes.rows[0].owner_id : null;
        if (draw.owner_id && userOwnerId !== draw.owner_id) {
            throw new Error('No puedes apostar a sorteos de otro dueño.');
        }
        const closeTime = getDrawClosingTime(draw.draw_date, draw.draw_time);
        const now = new Date();
        if (now > closeTime) {
            const timeLimit = closeTime.toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' });
            throw new Error(`⏰ Sorteo cerrado. El tiempo límite era las ${timeLimit} (20 min antes).`);
        }
        if (draw.status !== 'OPEN') {
            throw new Error('El sorteo no está abierto para apuestas.');
        }
        // 🔥 RIFAS: un número = un jugador
        if (draw.is_extraordinary) {
            const requestedNumbers = bets.map((b) => b.number);
            const uniqueNumbers = new Set(requestedNumbers);
            if (uniqueNumbers.size !== requestedNumbers.length) {
                throw new Error('No puede comprar el mismo número dos veces en una rifa.');
            }
            const takenRes = yield client.query(`SELECT bi.number FROM bet_items bi
                 JOIN bets b ON bi.bet_id = b.id
                 WHERE b.draw_id = $1 
                   AND b.status NOT IN ('CANCELLED', 'refunded')
                   AND bi.number = ANY($2::text[])`, [draw_id, requestedNumbers]);
            if (takenRes.rows.length > 0) {
                const takenList = takenRes.rows.map(r => r.number).join(', ');
                throw new Error(`Los siguientes números ya fueron comprados: ${takenList}`);
            }
        }
        let totalAmount = 0;
        for (const b of bets) {
            if (b.amount < 100)
                throw new Error('Monto mínimo ₡100');
            totalAmount += b.amount;
            if (!draw.is_extraordinary) {
                const exposureRes = yield client.query(`SELECT current_exposure, max_exposure, is_closed FROM draw_exposure WHERE draw_id = $1 AND number = $2 FOR UPDATE`, [draw_id, b.number]);
                if (exposureRes.rows.length > 0) {
                    const exp = exposureRes.rows[0];
                    if (exp.is_closed || (Number(exp.current_exposure) + b.amount) > Number(exp.max_exposure)) {
                        throw new Error(`El número ${b.number} ya no acepta más apuestas para este sorteo.`);
                    }
                }
            }
        }
        // 2. Cobro de Saldo
        const walletRes = yield client.query(`SELECT balance, bonus_balance FROM wallets WHERE user_id = $1 FOR UPDATE`, [userId]);
        const wallet = walletRes.rows[0];
        const totalAvailable = Number(wallet.balance) + Number(wallet.bonus_balance);
        if (totalAvailable < totalAmount)
            throw new Error('Saldo insuficiente.');
        const bonusUsed = Math.min(Number(wallet.bonus_balance), totalAmount);
        const balanceUsed = totalAmount - bonusUsed;
        yield client.query(`UPDATE wallets SET balance = balance - $1, bonus_balance = bonus_balance - $2, total_bets = total_bets + $3 WHERE user_id = $4`, [balanceUsed, bonusUsed, totalAmount, userId]);
        // 3. Crear Apuesta
        const ownerId = userOwnerId || draw.owner_id || null;
        const betTicketRes = yield client.query(`INSERT INTO bets (user_id, draw_id, total_amount, bonus_amount, status, payment_method, owner_id) 
             VALUES ($1, $2, $3, $4, 'ACTIVE', 'wallet', $5) RETURNING id`, [userId, draw_id, totalAmount, bonusUsed, ownerId]);
        const betId = betTicketRes.rows[0].id;
        for (const b of bets) {
            yield client.query(`INSERT INTO bet_items (bet_id, number, amount, status) VALUES ($1, $2, $3, 'PENDING')`, [betId, b.number, b.amount]);
            if (!draw.is_extraordinary) {
                yield client.query(`INSERT INTO draw_exposure (draw_id, number, current_exposure) VALUES ($1, $2, $3)
                     ON CONFLICT (draw_id, number) DO UPDATE SET current_exposure = draw_exposure.current_exposure + $3`, [draw_id, b.number, b.amount]);
            }
        }
        yield client.query(`INSERT INTO wallet_transactions (wallet_id, type, amount, description, reference_id, owner_id) 
             VALUES ((SELECT id FROM wallets WHERE user_id = $1), 'BET', $2, $3, $4, $5)`, [userId, totalAmount, draw.is_extraordinary
                ? `Rifa: ${draw.description || 'Rifa'}`
                : `Apuesta: ${draw.lottery_type} ${draw.draw_time}`, betId, ownerId]);
        yield client.query('COMMIT');
        res.status(201).json({ message: '¡Apuesta exitosa!', bet_id: betId });
    }
    catch (error) {
        yield client.query('ROLLBACK');
        res.status(400).json({ error: error.message });
    }
    finally {
        client.release();
    }
});
exports.placeBet = placeBet;
const getUserBets = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        const { date } = req.query;
        let query = `
            SELECT b.*, 
                   d.lottery_type, d.draw_date, d.draw_time, 
                   d.description, d.is_extraordinary, d.prize_count,
                   d.prize_description_1, d.prize_description_2, d.prize_description_3,
                   d.winning_number, d.winning_number_2, d.winning_number_3,
                   (SELECT json_agg(bi.*) FROM bet_items bi WHERE bi.bet_id = b.id) as items
            FROM bets b
            JOIN draws d ON b.draw_id = d.id
            WHERE b.user_id = $1
        `;
        const params = [userId];
        if (date) {
            query += ` AND (b.created_at AT TIME ZONE 'America/Costa_Rica')::date = $2`;
            params.push(date);
        }
        query += ` ORDER BY b.created_at DESC LIMIT 50`;
        const result = yield db_1.pool.query(query, params);
        res.json(result.rows);
    }
    catch (error) {
        console.error('Error fetching user bets:', error);
        res.status(500).json({ error: 'Error al obtener historial' });
    }
});
exports.getUserBets = getUserBets;
const cancelBet = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
    const { betId } = req.params;
    const client = yield db_1.pool.connect();
    try {
        yield client.query('BEGIN');
        const betRes = yield client.query(`SELECT b.*, d.status as draw_status FROM bets b JOIN draws d ON b.draw_id = d.id 
             WHERE b.id = $1 AND b.user_id = $2 FOR UPDATE`, [betId, userId]);
        if (betRes.rows.length === 0)
            throw new Error('Apuesta no encontrada.');
        const bet = betRes.rows[0];
        if (bet.status !== 'ACTIVE' || bet.draw_status !== 'OPEN')
            throw new Error('No anulable.');
        const bonusRefund = Number(bet.bonus_amount || 0);
        const cashRefund = Number(bet.total_amount) - bonusRefund;
        yield client.query(`UPDATE wallets SET balance = balance + $1, bonus_balance = bonus_balance + $2, total_bets = total_bets - $3 WHERE user_id = $4`, [cashRefund, bonusRefund, bet.total_amount, userId]);
        yield client.query(`UPDATE bets SET status = 'CANCELLED' WHERE id = $1`, [betId]);
        yield client.query('COMMIT');
        res.json({ message: 'Apuesta anulada.' });
    }
    catch (error) {
        yield client.query('ROLLBACK');
        res.status(400).json({ error: error.message });
    }
    finally {
        client.release();
    }
});
exports.cancelBet = cancelBet;
const getNumberExposure = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { draw_id } = req.params;
    try {
        const result = yield db_1.pool.query(`SELECT number, current_exposure FROM draw_exposure WHERE draw_id = $1`, [draw_id]);
        res.json(result.rows);
    }
    catch (error) {
        res.status(500).json({ error: 'Error' });
    }
});
exports.getNumberExposure = getNumberExposure;
const getDrawSoldNumbers = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { drawId } = req.params;
    try {
        const drawRes = yield db_1.pool.query(`SELECT owner_id FROM draws WHERE id = $1`, [drawId]);
        if (drawRes.rows.length > 0 && req.ownerId && drawRes.rows[0].owner_id && drawRes.rows[0].owner_id !== req.ownerId) {
            return res.status(403).json({ error: 'No tienes permisos sobre esta rifa.' });
        }
        const result = yield db_1.pool.query(`SELECT bi.number, bi.amount, u.full_name, u.email, b.created_at
             FROM bet_items bi
             JOIN bets b ON bi.bet_id = b.id
             JOIN users u ON b.user_id = u.id
             WHERE b.draw_id = $1 AND b.status NOT IN ('CANCELLED', 'refunded')
             ORDER BY bi.number ASC`, [drawId]);
        res.json(result.rows);
    }
    catch (error) {
        console.error('Error fetching sold numbers:', error);
        res.status(500).json({ error: 'Error al obtener números vendidos' });
    }
});
exports.getDrawSoldNumbers = getDrawSoldNumbers;
