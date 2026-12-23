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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.liquidateDraw = exports.getSuggestedResults = exports.deleteDraw = exports.cancelDraw = exports.setWinningNumber = exports.getDraws = exports.createDraw = void 0;
const db_1 = require("../database/db");
const scraper_service_1 = require("../services/scraper.service");
const bcrypt_1 = __importDefault(require("bcrypt"));
const PAYOUT_MULTIPLIER = 90;
const isDrawOpenForBets = (drawTime, drawDate) => {
    try {
        const [year, month, day] = drawDate.split('-');
        const [hour, minute] = drawTime.split(':');
        const drawDateTime = new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), 0);
        const now = new Date();
        const closeTime = new Date(drawDateTime.getTime() - 20 * 60 * 1000);
        return now <= closeTime;
    }
    catch (error) {
        console.error('[BET] Error en isDrawOpenForBets:', error);
        return false;
    }
};
const createDraw = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const { lottery_type, draw_date, draw_time, min_bet, max_bet, max_exposure_limit, description, is_extraordinary, price_per_number, prize_count, prize_description_1, prize_description_2, prize_description_3 } = req.body;
    try {
        const ownerId = (_a = req.ownerId) !== null && _a !== void 0 ? _a : null;
        const result = yield db_1.pool.query(`INSERT INTO draws (lottery_type, draw_date, draw_time, min_bet, max_bet, max_exposure_limit, description, is_extraordinary, price_per_number, prize_count, prize_description_1, prize_description_2, prize_description_3, owner_id) 
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING *`, [lottery_type, draw_date, draw_time, min_bet || 100, max_bet || 20000, max_exposure_limit || 50000, description || null, is_extraordinary || false, price_per_number || null, prize_count || 1, prize_description_1 || null, prize_description_2 || null, prize_description_3 || null, ownerId]);
        res.status(201).json(result.rows[0]);
    }
    catch (error) {
        console.error('Error creating draw:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.createDraw = createDraw;
const getDraws = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { date, status } = req.query;
        const today = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Costa_Rica',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).format(new Date());
        let query = `
            SELECT 
                d.id,
                d.lottery_type,
                TO_CHAR(d.draw_date, 'YYYY-MM-DD') as draw_date,
                d.draw_time,
                d.status,
                d.winning_number,
                d.winning_number_2,
                d.winning_number_3,
                d.max_exposure_limit,
                d.min_bet,
                d.max_bet,
                d.is_settled,
                d.description,
                d.is_extraordinary,
                d.price_per_number,
                d.prize_count,
                d.prize_description_1,
                d.prize_description_2,
                d.prize_description_3,
                d.owner_id,
                (SELECT COALESCE(SUM(total_amount), 0) FROM bets WHERE draw_id = d.id AND status != 'CANCELLED' AND status != 'refunded') as total_sold
            FROM draws d 
            WHERE 1=1
        `;
        const params = [];
        // 🔥 Separación total: si req.ownerId existe (OWNER o jugador bajo dueño), solo ve sorteos de su owner.
        // Superadmin (req.ownerId === null) ve todo.
        if (req.ownerId) {
            params.push(req.ownerId);
            query += ` AND d.owner_id = $${params.length}`;
        }
        if (date) {
            params.push(date);
            query += ` AND d.draw_date = $${params.length}`;
        }
        else if (status === 'ACTIVE') {
            params.push(today);
            query += ` AND d.draw_date >= $${params.length} AND d.status = 'OPEN'`;
        }
        query += ` ORDER BY d.draw_date ASC, d.draw_time ASC LIMIT 500`;
        const result = yield db_1.pool.query(query, params);
        let draws = result.rows;
        if (status === 'ACTIVE') {
            draws = draws.map(draw => {
                const isOpen = isDrawOpenForBets(draw.draw_time, draw.draw_date);
                draw.can_bet = isOpen;
                return draw;
            });
        }
        res.json(draws);
    }
    catch (error) {
        console.error('Error fetching draws:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.getDraws = getDraws;
const setWinningNumber = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const { drawId } = req.params;
    const { winning_number, winning_number_2, winning_number_3, admin_password, is_correction, reason } = req.body;
    const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
    const client = yield db_1.pool.connect();
    try {
        yield client.query('BEGIN');
        const drawRes = yield client.query(`SELECT * FROM draws WHERE id = $1 FOR UPDATE`, [drawId]);
        if (drawRes.rows.length === 0)
            throw new Error('Sorteo no encontrado.');
        const draw = drawRes.rows[0];
        // 🔥 Separación total: solo bloquear a OWNER/jugador si el sorteo pertenece a OTRO owner.
        // Superadmin (ownerId null) no se bloquea.
        if (req.ownerId && draw.owner_id && draw.owner_id !== req.ownerId) {
            yield client.query('ROLLBACK');
            return res.status(403).json({ error: 'No tienes permisos sobre este sorteo.' });
        }
        const isExtra = draw.is_extraordinary === true;
        if (isExtra && draw.prize_count && draw.prize_count > 1) {
            if (!winning_number || (draw.prize_count >= 2 && !winning_number_2) || (draw.prize_count >= 3 && !winning_number_3)) {
                yield client.query('ROLLBACK');
                return res.status(400).json({ error: `Esta rifa tiene ${draw.prize_count} premios. Debe ingresar todos los números ganadores.` });
            }
        }
        const drawDateTime = new Date(`${draw.draw_date}T${draw.draw_time}:00`);
        const horaGracia = new Date(drawDateTime.getTime() + 60 * 60 * 1000);
        const ahora = new Date();
        const fueraDeTiempo = ahora > horaGracia;
        const necesitaPassword = (draw.winning_number !== null && is_correction === true) || fueraDeTiempo;
        if (necesitaPassword) {
            const adminCheck = yield client.query(`SELECT password_hash FROM users WHERE id = $1 AND role = ANY($2::text[])`, [userId, ['ADMIN', 'OWNER']]);
            if (adminCheck.rows.length === 0) {
                yield client.query('ROLLBACK');
                return res.status(403).json({ error: 'No autorizado.' });
            }
            const isValidPassword = yield bcrypt_1.default.compare(admin_password, adminCheck.rows[0].password_hash);
            if (!isValidPassword) {
                yield client.query('ROLLBACK');
                return res.status(403).json({ error: 'Contraseña incorrecta.' });
            }
        }
        const isCorrection = draw.winning_number !== null && is_correction === true;
        if (isExtra) {
            const prizeCount = draw.prize_count || 1;
            const winningNumbers = [winning_number];
            if (prizeCount >= 2 && winning_number_2)
                winningNumbers.push(winning_number_2);
            if (prizeCount >= 3 && winning_number_3)
                winningNumbers.push(winning_number_3);
            if (isCorrection) {
                yield client.query(`UPDATE bet_items SET status = 'PENDING', prize = 0 
                     WHERE bet_id IN (SELECT id FROM bets WHERE draw_id = $1) 
                     AND status = 'WON'`, [drawId]);
                yield client.query(`UPDATE bets SET status = 'ACTIVE', prize_amount = 0 
                     WHERE draw_id = $1 AND status != 'CANCELLED'`, [drawId]);
                yield client.query(`DELETE FROM notifications WHERE user_id IN (
                        SELECT b.user_id FROM bets b 
                        JOIN bet_items bi ON bi.bet_id = b.id 
                        WHERE b.draw_id = $1 AND bi.status = 'WON'
                    ) AND type = 'RIFA_WIN' AND message LIKE $2`, [drawId, `%${draw.description || 'Rifa'}%`]);
            }
            for (let i = 0; i < winningNumbers.length; i++) {
                const num = winningNumbers[i];
                const prizeDesc = i === 0 ? draw.prize_description_1 : i === 1 ? draw.prize_description_2 : draw.prize_description_3;
                const placeLabel = i === 0 ? '🥇 Primer lugar' : i === 1 ? '🥈 Segundo lugar' : '🥉 Tercer lugar';
                const winners = yield client.query(`SELECT bi.*, b.user_id, b.id as bet_id
                     FROM bet_items bi
                     JOIN bets b ON bi.bet_id = b.id
                     WHERE b.draw_id = $1 AND bi.number = $2 AND b.status = 'ACTIVE'`, [drawId, num]);
                for (const item of winners.rows) {
                    yield client.query(`UPDATE bet_items SET status = 'WON', prize = 0 WHERE id = $1`, [item.id]);
                    yield client.query(`UPDATE bets SET status = 'WON' WHERE id = $1`, [item.bet_id]);
                    const prizeText = prizeDesc || 'Premio de rifa';
                    const message = `🎉 ¡Felicidades! Ganaste en la rifa "${draw.description || 'Rifa'}" — ${placeLabel}: ${prizeText}`;
                    yield client.query(`INSERT INTO notifications (user_id, title, message, type) 
                         VALUES ($1, $2, $3, 'RIFA_WIN')`, [item.user_id, `🎁 Ganaste en ${draw.description || 'Rifa'}`, message]);
                }
            }
            yield client.query(`UPDATE bet_items SET status = 'LOST' 
                 WHERE bet_id IN (SELECT id FROM bets WHERE draw_id = $1) 
                 AND number NOT IN (${winningNumbers.map((_, i) => `$${i + 2}`).join(',')})
                 AND status != 'WON'`, [drawId, ...winningNumbers]);
            yield client.query(`UPDATE draws 
                 SET winning_number = $1, 
                     winning_number_2 = $2,
                     winning_number_3 = $3,
                     status = 'FINISHED',
                     is_settled = true,
                     settled_at = NOW(),
                     winner_set_by = $4,
                     winner_set_at = NOW(),
                     winner_modified_by = $5,
                     winner_modified_at = NOW(),
                     updated_at = NOW()
                 WHERE id = $6`, [winning_number, winning_number_2 || null, winning_number_3 || null, userId, isCorrection ? userId : null, drawId]);
            yield client.query('COMMIT');
            return res.json({
                message: `🎁 Rifa finalizada. Ganadores notificados.`,
                is_correction: isCorrection,
                is_rifa: true,
                prize_count: prizeCount
            });
        }
        if (isCorrection) {
            const previousWinners = yield client.query(`SELECT bi.*, b.user_id, w.id as winning_id, w.amount as prize_amount
                 FROM bet_items bi
                 JOIN bets b ON bi.bet_id = b.id
                 JOIN winnings w ON w.bet_item_id = bi.id
                 WHERE b.draw_id = $1 AND bi.number = $2`, [drawId, draw.winning_number]);
            for (const winner of previousWinners.rows) {
                const userOwnerRes = yield client.query(`SELECT owner_id FROM users WHERE id = $1`, [winner.user_id]);
                const winnerOwnerId = userOwnerRes.rows.length > 0 ? userOwnerRes.rows[0].owner_id : null;
                yield client.query(`UPDATE wallets SET balance = balance - $1, total_winnings = total_winnings - $1 
                     WHERE user_id = $2`, [winner.prize_amount, winner.user_id]);
                yield client.query(`DELETE FROM winnings WHERE id = $1`, [winner.winning_id]);
                yield client.query(`INSERT INTO wallet_transactions (wallet_id, type, amount, description, owner_id) 
                     SELECT id, 'REFUND', $1, 'REVERSIÓN: Corrección de número ganador', $2 
                     FROM wallets WHERE user_id = $3`, [winner.prize_amount, winnerOwnerId, winner.user_id]);
            }
            yield client.query(`INSERT INTO draw_winner_audit (draw_id, old_winning_number, new_winning_number, changed_by, reason)
                 VALUES ($1, $2, $3, $4, $5)`, [drawId, draw.winning_number, winning_number, userId, reason || 'Corrección manual']);
        }
        yield client.query(`UPDATE draws 
             SET winning_number = $1, 
                 status = 'FINISHED',
                 winner_set_by = $2,
                 winner_set_at = NOW(),
                 winner_modified_by = $3,
                 winner_modified_at = NOW(),
                 updated_at = NOW()
             WHERE id = $4`, [winning_number, userId, isCorrection ? userId : null, drawId]);
        const winningBets = yield client.query(`SELECT bi.*, b.user_id, b.payment_method, b.owner_id as bet_owner_id
             FROM bet_items bi
             JOIN bets b ON bi.bet_id = b.id
             WHERE b.draw_id = $1 AND bi.number = $2 AND b.status = 'ACTIVE'`, [drawId, winning_number]);
        for (const item of winningBets.rows) {
            const prize = Number(item.amount) * PAYOUT_MULTIPLIER;
            const ownerId = item.bet_owner_id || null;
            if (item.payment_method !== 'cash') {
                yield client.query(`UPDATE wallets SET balance = balance + $1, total_winnings = total_winnings + $1, updated_at = NOW() 
                     WHERE user_id = $2`, [prize, item.user_id]);
                yield client.query(`INSERT INTO wallet_transactions (wallet_id, type, amount, description, reference_id, owner_id) 
                     SELECT id, 'WIN', $1, $2, $3, $4 FROM wallets WHERE user_id = $5`, [prize, `PREMIO: ${draw.lottery_type} ${draw.draw_time} (#${winning_number})`, drawId, ownerId, item.user_id]);
            }
            yield client.query(`INSERT INTO winnings (bet_item_id, user_id, draw_id, amount, owner_id) VALUES ($1, $2, $3, $4, $5)`, [item.id, item.user_id, drawId, prize, ownerId]);
            yield client.query(`UPDATE bet_items SET status = 'WON', prize = $1 WHERE id = $2`, [prize, item.id]);
            yield client.query(`UPDATE bets SET prize_amount = prize_amount + $1 WHERE id = $2`, [prize, item.bet_id]);
        }
        if (!isCorrection) {
            yield client.query(`UPDATE bet_items SET status = 'LOST' 
                 WHERE bet_id IN (SELECT id FROM bets WHERE draw_id = $1) AND number != $2`, [drawId, winning_number]);
        }
        yield client.query('COMMIT');
        let message = '';
        if (isCorrection) {
            message = `✅ Número CORREGIDO a ${winning_number}. Premios recalculados.`;
        }
        else if (fueraDeTiempo) {
            message = `✅ Número ganador ${winning_number} registrado FUERA DE HORARIO (con contraseña). Premios pagados.`;
        }
        else {
            message = `✅ Número ganador ${winning_number} registrado. Premios pagados.`;
        }
        res.json({
            message,
            winners: winningBets.rows.length,
            is_correction: isCorrection,
            fuera_de_tiempo: fueraDeTiempo
        });
    }
    catch (error) {
        yield client.query('ROLLBACK');
        console.error('Error setting winning number:', error);
        res.status(500).json({ error: error.message });
    }
    finally {
        client.release();
    }
});
exports.setWinningNumber = setWinningNumber;
const cancelDraw = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const { drawId } = req.params;
    const { admin_password } = req.body;
    const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
    const client = yield db_1.pool.connect();
    try {
        if (!admin_password || typeof admin_password !== 'string') {
            return res.status(400).json({ error: 'Se requiere la contraseña.' });
        }
        const adminCheck = yield client.query(`SELECT password_hash FROM users WHERE id = $1 AND role = ANY($2::text[])`, [userId, ['ADMIN', 'OWNER']]);
        if (adminCheck.rows.length === 0) {
            return res.status(403).json({ error: 'No autorizado.' });
        }
        const isValidPassword = yield bcrypt_1.default.compare(admin_password, adminCheck.rows[0].password_hash);
        if (!isValidPassword) {
            return res.status(403).json({ error: 'Contraseña incorrecta.' });
        }
        yield client.query('BEGIN');
        const drawRes = yield client.query(`SELECT status, owner_id FROM draws WHERE id = $1 FOR UPDATE`, [drawId]);
        if (drawRes.rows.length === 0)
            throw new Error('Draw not found');
        if (req.ownerId && drawRes.rows[0].owner_id && drawRes.rows[0].owner_id !== req.ownerId) {
            yield client.query('ROLLBACK');
            return res.status(403).json({ error: 'No tienes permisos sobre este sorteo.' });
        }
        if (drawRes.rows[0].status === 'FINISHED')
            throw new Error('Cannot cancel a finished draw');
        if (drawRes.rows[0].status === 'CANCELLED')
            throw new Error('El sorteo ya está cancelado');
        yield client.query(`UPDATE draws SET status = 'CANCELLED', updated_at = NOW() WHERE id = $1`, [drawId]);
        const bets = yield client.query(`SELECT id, user_id, total_amount, bonus_amount FROM bets WHERE draw_id = $1 AND status = 'ACTIVE'`, [drawId]);
        for (const bet of bets.rows) {
            const bonusRefund = Number(bet.bonus_amount);
            const balanceRefund = Number(bet.total_amount) - bonusRefund;
            const userOwnerRes = yield client.query(`SELECT owner_id FROM users WHERE id = $1`, [bet.user_id]);
            const betOwnerId = userOwnerRes.rows.length > 0 ? userOwnerRes.rows[0].owner_id : null;
            yield client.query(`UPDATE wallets SET balance = balance + $1, bonus_balance = bonus_balance + $2 WHERE user_id = $3`, [balanceRefund, bonusRefund, bet.user_id]);
            yield client.query(`UPDATE bets SET status = 'CANCELLED' WHERE id = $1`, [bet.id]);
            yield client.query(`INSERT INTO wallet_transactions (wallet_id, type, amount, description, reference_id, owner_id) 
                 SELECT id, 'REFUND', $1, 'Sorteo Cancelado - Reembolso', $2, $3 FROM wallets WHERE user_id = $4`, [bet.total_amount, drawId, betOwnerId, bet.user_id]);
        }
        yield client.query('COMMIT');
        res.json({ message: 'Sorteo cancelado y apuestas devueltas.', total_refunded: bets.rows.length });
    }
    catch (error) {
        yield client.query('ROLLBACK');
        console.error('Error cancelling draw:', error);
        res.status(500).json({ error: error.message });
    }
    finally {
        client.release();
    }
});
exports.cancelDraw = cancelDraw;
const deleteDraw = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const { drawId } = req.params;
    const { admin_password } = req.body;
    const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
    const client = yield db_1.pool.connect();
    try {
        if (!admin_password || typeof admin_password !== 'string') {
            return res.status(400).json({ error: 'Se requiere la contraseña.' });
        }
        const adminCheck = yield client.query(`SELECT password_hash FROM users WHERE id = $1 AND role = ANY($2::text[])`, [userId, ['ADMIN', 'OWNER']]);
        if (adminCheck.rows.length === 0) {
            return res.status(403).json({ error: 'No autorizado.' });
        }
        const isValidPassword = yield bcrypt_1.default.compare(admin_password, adminCheck.rows[0].password_hash);
        if (!isValidPassword) {
            return res.status(403).json({ error: 'Contraseña incorrecta.' });
        }
        yield client.query('BEGIN');
        const drawRes = yield client.query(`SELECT id, status, is_extraordinary, description, owner_id FROM draws WHERE id = $1 FOR UPDATE`, [drawId]);
        if (drawRes.rows.length === 0)
            throw new Error('Rifa no encontrada');
        const draw = drawRes.rows[0];
        if (req.ownerId && draw.owner_id && draw.owner_id !== req.ownerId) {
            yield client.query('ROLLBACK');
            return res.status(403).json({ error: 'No tienes permisos sobre esta rifa.' });
        }
        if (!draw.is_extraordinary)
            throw new Error('Solo se pueden borrar rifas extraordinarias');
        if (draw.status !== 'CANCELLED')
            throw new Error('Solo se pueden borrar rifas CANCELADAS');
        yield client.query(`DELETE FROM bet_items WHERE bet_id IN (SELECT id FROM bets WHERE draw_id = $1)`, [drawId]);
        yield client.query(`DELETE FROM bets WHERE draw_id = $1`, [drawId]);
        yield client.query(`DELETE FROM notifications WHERE type = 'RIFA_WIN' AND message LIKE $1`, [`%${draw.description || 'Rifa'}%`]);
        yield client.query(`DELETE FROM draws WHERE id = $1`, [drawId]);
        yield client.query('COMMIT');
        res.json({ message: 'Rifa borrada definitivamente.' });
    }
    catch (error) {
        yield client.query('ROLLBACK');
        console.error('Error deleting draw:', error);
        res.status(500).json({ error: error.message });
    }
    finally {
        client.release();
    }
});
exports.deleteDraw = deleteDraw;
const getSuggestedResults = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { drawId } = req.query;
        if (!drawId)
            return res.json({ number: null, message: 'Se requiere drawId' });
        const draw = yield db_1.pool.query(`SELECT lottery_type, draw_time, draw_date FROM draws WHERE id = $1`, [drawId]);
        if (draw.rows.length === 0)
            return res.json({ number: null, message: 'Sorteo no encontrado' });
        const { lottery_type, draw_time, draw_date } = draw.rows[0];
        const result = yield scraper_service_1.ScraperService.getSuggestedResults(draw_time, draw_date, lottery_type);
        res.json(result);
    }
    catch (error) {
        console.error('[SUGGESTIONS] Error:', error);
        res.json({ number: null, message: 'No se pudieron obtener sugerencias' });
    }
});
exports.getSuggestedResults = getSuggestedResults;
const liquidateDraw = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { draw_id } = req.body;
    const client = yield db_1.pool.connect();
    try {
        yield client.query('BEGIN');
        const drawRes = yield client.query(`SELECT * FROM draws WHERE id = $1 FOR UPDATE`, [draw_id]);
        if (drawRes.rows.length === 0)
            throw new Error('Sorteo no encontrado');
        const draw = drawRes.rows[0];
        if (req.ownerId && draw.owner_id && draw.owner_id !== req.ownerId) {
            yield client.query('ROLLBACK');
            return res.status(403).json({ error: 'No tienes permisos sobre este sorteo.' });
        }
        if (!draw.winning_number)
            throw new Error('El sorteo no tiene número ganador');
        if (draw.is_settled)
            throw new Error('El sorteo ya fue liquidado');
        yield client.query(`UPDATE draws SET is_settled = true, settled_at = NOW(), updated_at = NOW() WHERE id = $1`, [draw_id]);
        yield client.query('COMMIT');
        res.json({ message: 'Sorteo liquidado correctamente' });
    }
    catch (error) {
        yield client.query('ROLLBACK');
        console.error('Error liquidating draw:', error);
        res.status(500).json({ error: error.message });
    }
    finally {
        client.release();
    }
});
exports.liquidateDraw = liquidateDraw;
