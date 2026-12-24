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
exports.getWinningsHistory = exports.getDepositHistory = exports.approveWithdrawal = exports.getPendingWithdrawals = exports.adjustWalletBalance = exports.getPendingRecharges = exports.rejectRecharge = exports.approveRecharge = exports.getWalletHistory = exports.getWalletTransactions = exports.deletePaymentMethod = exports.addPaymentMethod = exports.getPublicSinpeNumbers = exports.getPaymentMethods = exports.requestWithdrawal = exports.createSinpeRecharge = exports.getWalletBalance = void 0;
const db_1 = require("../database/db");
const getWalletBalance = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        const result = yield db_1.pool.query(`SELECT balance, bonus_balance, total_deposits, total_bets, total_winnings FROM wallets WHERE user_id = $1`, [userId]);
        if (result.rows.length === 0)
            return res.status(404).json({ error: 'Billetera no encontrada' });
        res.json(result.rows[0]);
    }
    catch (error) {
        console.error('Error fetching wallet balance:', error);
        res.status(500).json({ error: 'Error interno' });
    }
});
exports.getWalletBalance = getWalletBalance;
const createSinpeRecharge = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        const { amount, reference_number, bank_name, telefono_emisor, telefono_receptor, nombre_emisor, nombre_receptor, concepto, banco_detectado, third_party_alert, ocr_texto_completo } = req.body;
        if (!reference_number)
            return res.status(400).json({ error: 'Referencia requerida' });
        const existing = yield db_1.pool.query(`SELECT id, status FROM sinpe_deposits WHERE reference_number = $1`, [reference_number]);
        if (existing.rows.length > 0) {
            const estado = existing.rows[0].status;
            if (estado === 'PENDING') {
                return res.status(400).json({ error: '⚠️ Ya existe una solicitud de recarga PENDIENTE con esta referencia.' });
            }
            else if (estado === 'APPROVED') {
                return res.status(400).json({ error: '⚠️ Esta referencia ya fue APROBADA anteriormente.' });
            }
            else if (estado === 'REJECTED') {
                return res.status(400).json({ error: '⚠️ Esta referencia fue RECHAZADA anteriormente. Contacte al administrador.' });
            }
        }
        const userRes = yield db_1.pool.query(`SELECT owner_id FROM users WHERE id = $1`, [userId]);
        const ownerId = userRes.rows.length > 0 ? userRes.rows[0].owner_id : null;
        yield db_1.pool.query(`INSERT INTO sinpe_deposits (
                user_id, amount, reference_number, bank_name, status,
                telefono_emisor, telefono_receptor, nombre_emisor, nombre_receptor,
                concepto, banco_detectado, third_party_alert, ocr_texto_completo, owner_id
            ) VALUES ($1, $2, $3, $4, 'PENDING', $5, $6, $7, $8, $9, $10, $11, $12, $13)`, [
            userId, amount, reference_number, bank_name || 'SINPE MOVIL',
            telefono_emisor || null, telefono_receptor || null,
            nombre_emisor || null, nombre_receptor || null,
            concepto || null, banco_detectado || null,
            third_party_alert || false, ocr_texto_completo || null,
            ownerId
        ]);
        res.status(201).json({ message: 'Recarga reportada' });
    }
    catch (error) {
        console.error('Error creating recharge:', error);
        if (error.code === '23505') {
            return res.status(400).json({ error: '⚠️ Esta referencia SINPE ya existe en el sistema.' });
        }
        res.status(500).json({ error: 'Error al procesar recarga' });
    }
});
exports.createSinpeRecharge = createSinpeRecharge;
const requestWithdrawal = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
    const { amount, method, details } = req.body;
    if (!amount || amount < 1000)
        return res.status(400).json({ error: 'Monto mínimo de retiro ₡1,000.' });
    if (!method || !['SINPE', 'IBAN'].includes(method))
        return res.status(400).json({ error: 'Método no válido.' });
    const client = yield db_1.pool.connect();
    try {
        yield client.query('BEGIN');
        const userRes = yield client.query(`SELECT owner_id FROM users WHERE id = $1`, [userId]);
        const ownerId = userRes.rows.length > 0 ? userRes.rows[0].owner_id : null;
        const walletRes = yield client.query('SELECT id, balance FROM wallets WHERE user_id = $1 FOR UPDATE', [userId]);
        const wallet = walletRes.rows[0];
        if (Number(wallet.balance) < Number(amount)) {
            throw new Error('Saldo insuficiente. El bono promocional no es retirable.');
        }
        yield client.query('UPDATE wallets SET balance = balance - $1 WHERE id = $2', [amount, wallet.id]);
        yield client.query(`INSERT INTO wallet_transactions (wallet_id, type, amount, description, owner_id) VALUES ($1, 'WITHDRAW', $2, $3, $4)`, [wallet.id, amount, `Retiro solicitado vía ${method}`, ownerId]);
        yield client.query(`INSERT INTO withdrawal_requests (user_id, amount, method, details, status, owner_id) VALUES ($1, $2, $3, $4, 'PENDING', $5)`, [userId, amount, method, details, ownerId]);
        yield client.query('COMMIT');
        res.json({ message: 'Solicitud enviada correctamente.' });
    }
    catch (e) {
        yield client.query('ROLLBACK');
        res.status(400).json({ error: e.message });
    }
    finally {
        client.release();
    }
});
exports.requestWithdrawal = requestWithdrawal;
const getPaymentMethods = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        const result = yield db_1.pool.query(`SELECT DISTINCT ON (bank_name, phone_number) 
                id, 
                bank_name as name, 
                phone_number as "sinpePhone", 
                account_number as account, 
                is_active 
             FROM payment_methods 
             WHERE is_active = true 
               AND (user_id = $1 OR user_id IS NULL)
             ORDER BY bank_name, phone_number, user_id NULLS FIRST`, [userId]);
        res.json(result.rows);
    }
    catch (error) {
        console.error('Error fetching payment methods:', error);
        res.status(500).json({ error: 'Error bancos' });
    }
});
exports.getPaymentMethods = getPaymentMethods;
// 🔥 FIX: Devuelve SINPE del dueño del jugador (si hay token) o globales (si no hay token / no tiene dueño)
const getPublicSinpeNumbers = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // 1. Leer token opcionalmente
        let ownerId = null;
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            try {
                const jwt = require('jsonwebtoken');
                const JWT_SECRET = process.env.JWT_SECRET || 'supersecretjwtkey_tiempos_prod_2026';
                const decoded = jwt.verify(authHeader.split(' ')[1], JWT_SECRET);
                if (decoded && typeof decoded.owner_id !== 'undefined') {
                    ownerId = decoded.owner_id || null;
                }
                else if (decoded && decoded.id) {
                    const uRes = yield db_1.pool.query(`SELECT owner_id, role, is_master FROM users WHERE id = $1`, [decoded.id]);
                    if (uRes.rows.length > 0) {
                        const u = uRes.rows[0];
                        if (u.role === 'ADMIN' && u.is_master) {
                            ownerId = null;
                        }
                        else {
                            ownerId = u.owner_id || null;
                        }
                    }
                }
            }
            catch (e) {
                ownerId = null;
            }
        }
        let list = [];
        // 2. Si hay ownerId → leer owner_settings.sinpe_numbers
        if (ownerId) {
            const ownerRes = yield db_1.pool.query(`SELECT sinpe_numbers FROM owner_settings WHERE owner_id = $1`, [ownerId]);
            if (ownerRes.rows.length > 0 && ownerRes.rows[0].sinpe_numbers) {
                const raw = ownerRes.rows[0].sinpe_numbers;
                try {
                    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
                    if (Array.isArray(parsed))
                        list = parsed;
                }
                catch (e) {
                    console.error('Error parsing owner sinpe_numbers:', e);
                }
            }
        }
        // 3. Fallback: si no hay dueño o no tiene SINPE configurados → globales
        if (list.length === 0) {
            const globalRes = yield db_1.pool.query(`SELECT value FROM system_settings WHERE key = 'sinpe_numbers'`);
            if (globalRes.rows.length > 0) {
                const raw = globalRes.rows[0].value;
                try {
                    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
                    if (Array.isArray(parsed))
                        list = parsed;
                }
                catch (e) {
                    console.error('Error parsing global sinpe_numbers:', e);
                }
            }
        }
        const sinpeNumbers = list
            .filter((s) => s && s.number && String(s.number).trim() !== '')
            .map((s) => ({
            number: String(s.number || '').trim(),
            bank: String(s.bank || '').trim(),
            owner: String(s.owner || '').trim()
        }));
        res.json({ sinpe_numbers: sinpeNumbers });
    }
    catch (error) {
        console.error('Error fetching public sinpe numbers:', error);
        res.status(500).json({ error: 'Error interno' });
    }
});
exports.getPublicSinpeNumbers = getPublicSinpeNumbers;
const addPaymentMethod = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        const { type, bank_name, phone_number, account_number } = req.body;
        const existing = yield db_1.pool.query(`SELECT id FROM payment_methods 
             WHERE bank_name = $1 AND phone_number = $2 AND (user_id = $3 OR user_id IS NULL)`, [bank_name, phone_number, userId]);
        if (existing.rows.length > 0) {
            return res.status(400).json({ error: 'Este método de pago ya está registrado' });
        }
        const userRes = yield db_1.pool.query(`SELECT owner_id FROM users WHERE id = $1`, [userId]);
        const ownerId = userRes.rows.length > 0 ? userRes.rows[0].owner_id : null;
        yield db_1.pool.query(`INSERT INTO payment_methods (user_id, type, bank_name, phone_number, account_number, owner_id) 
             VALUES ($1, $2, $3, $4, $5, $6)`, [userId, type, bank_name, phone_number, account_number, ownerId]);
        res.status(201).json({ message: 'Método de pago agregado correctamente.' });
    }
    catch (error) {
        console.error('Error adding payment method:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.addPaymentMethod = addPaymentMethod;
const deletePaymentMethod = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        const { methodId } = req.params;
        yield db_1.pool.query(`DELETE FROM payment_methods WHERE id = $1 AND user_id = $2`, [methodId, userId]);
        res.json({ message: 'Payment method deleted' });
    }
    catch (error) {
        console.error('Error deleting payment method:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.deletePaymentMethod = deletePaymentMethod;
const getWalletTransactions = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        const query = `
            SELECT t.id, t.amount, t.type, t.status, t.created_at, t.details, t.ocr_texto_completo FROM (
                (SELECT id::text, amount, 'DEPÓSITO' as type, status, created_at, reference_number as details, ocr_texto_completo FROM sinpe_deposits WHERE user_id = $1)
                UNION ALL
                (SELECT id::text, amount, 'RETIRO' as type, status, created_at, details, NULL as ocr_texto_completo FROM withdrawal_requests WHERE user_id = $1)
                UNION ALL
                (SELECT wt.id::text, wt.amount, wt.type::text, 'COMPLETED' as status, wt.created_at, wt.description as details, NULL as ocr_texto_completo 
                 FROM wallet_transactions wt JOIN wallets w ON wt.wallet_id = w.id WHERE w.user_id = $1)
            ) t ORDER BY t.created_at DESC LIMIT 50
        `;
        const result = yield db_1.pool.query(query, [userId]);
        res.json({ data: result.rows });
    }
    catch (error) {
        console.error('Error fetching transactions:', error);
        res.status(500).json({ error: 'Error en historial' });
    }
});
exports.getWalletTransactions = getWalletTransactions;
const getWalletHistory = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    (0, exports.getWalletTransactions)(req, res);
});
exports.getWalletHistory = getWalletHistory;
const approveRecharge = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const adminId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
    const { rechargeId } = req.params;
    const client = yield db_1.pool.connect();
    try {
        yield client.query('BEGIN');
        const rechargeRes = yield client.query(`SELECT * FROM sinpe_deposits WHERE id = $1 FOR UPDATE`, [rechargeId]);
        if (rechargeRes.rows.length === 0) {
            yield client.query('ROLLBACK');
            return res.status(404).json({ error: 'Deposit not found.' });
        }
        const recharge = rechargeRes.rows[0];
        if (recharge.status !== 'PENDING') {
            yield client.query('ROLLBACK');
            return res.status(400).json({ error: `Deposit is already ${recharge.status}.` });
        }
        yield client.query(`UPDATE sinpe_deposits SET status = 'APPROVED', approved_by = $1, updated_at = NOW() WHERE id = $2`, [adminId, rechargeId]);
        const walletRes = yield client.query(`UPDATE wallets SET balance = balance + $1, total_deposits = total_deposits + $1, updated_at = NOW() WHERE user_id = $2 RETURNING id`, [recharge.amount, recharge.user_id]);
        yield client.query(`INSERT INTO wallet_transactions (wallet_id, type, amount, description, reference_id, owner_id) 
             VALUES ($1, 'DEPOSIT', $2, 'SINPE Recharge Approved', $3, $4)`, [walletRes.rows[0].id, recharge.amount, rechargeId, recharge.owner_id || null]);
        yield client.query('COMMIT');
        res.json({ message: 'Recharge approved successfully.' });
    }
    catch (error) {
        yield client.query('ROLLBACK');
        console.error('Error approving recharge:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
    finally {
        client.release();
    }
});
exports.approveRecharge = approveRecharge;
const rejectRecharge = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { rechargeId } = req.params;
    try {
        yield db_1.pool.query(`UPDATE sinpe_deposits SET status = 'REJECTED', updated_at = NOW() WHERE id = $1 AND status = 'PENDING'`, [rechargeId]);
        res.json({ message: 'Recharge rejected successfully.' });
    }
    catch (error) {
        console.error('Error rejecting recharge:', error);
        res.status(500).json({ error: error.message });
    }
});
exports.rejectRecharge = rejectRecharge;
const getPendingRecharges = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const role = (_a = req.user) === null || _a === void 0 ? void 0 : _a.role;
        const userId = (_b = req.user) === null || _b === void 0 ? void 0 : _b.id;
        const ownerId = req.ownerId || null;
        let query = `
            SELECT sd.*, u.full_name as user_name, u.phone_number, u.email 
            FROM sinpe_deposits sd 
            JOIN users u ON sd.user_id = u.id 
            WHERE sd.status = 'PENDING'
        `;
        const params = [];
        if (role === 'FRANCHISE') {
            query += ` AND u.franchise_id = $1`;
            params.push(userId);
        }
        else {
            params.push(ownerId);
            query += ` AND ($${params.length}::uuid IS NULL OR sd.owner_id = $${params.length})`;
        }
        query += ` ORDER BY sd.created_at DESC`;
        const result = yield db_1.pool.query(query, params);
        res.json(result.rows);
    }
    catch (error) {
        console.error('Error fetching pending recharges:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.getPendingRecharges = getPendingRecharges;
const adjustWalletBalance = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { userId, amount, type, description, target_balance = 'balance' } = req.body;
    const client = yield db_1.pool.connect();
    try {
        yield client.query('BEGIN');
        const balanceField = target_balance === 'bonus' ? 'bonus_balance' : 'balance';
        const walletRes = yield client.query(`SELECT id FROM wallets WHERE user_id = $1 FOR UPDATE`, [userId]);
        if (walletRes.rows.length === 0)
            throw new Error('Wallet not found');
        const walletId = walletRes.rows[0].id;
        const userRes = yield client.query(`SELECT owner_id FROM users WHERE id = $1`, [userId]);
        const ownerId = userRes.rows.length > 0 ? userRes.rows[0].owner_id : null;
        yield client.query(`UPDATE wallets SET ${balanceField} = ${balanceField} + $1, updated_at = NOW() WHERE id = $2`, [type === 'CREDIT' ? amount : -amount, walletId]);
        yield client.query(`INSERT INTO wallet_transactions (wallet_id, type, amount, description, owner_id) 
             VALUES ($1, $2, $3, $4, $5)`, [walletId, target_balance === 'bonus' ? 'BONUS' : (type === 'CREDIT' ? 'DEPOSIT' : 'WITHDRAW'), amount, description, ownerId]);
        yield client.query('COMMIT');
        res.json({ message: 'Balance adjusted successfully.' });
    }
    catch (error) {
        yield client.query('ROLLBACK');
        console.error('Error adjusting balance:', error);
        res.status(500).json({ error: error.message });
    }
    finally {
        client.release();
    }
});
exports.adjustWalletBalance = adjustWalletBalance;
const getPendingWithdrawals = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const ownerId = req.ownerId || null;
        const result = yield db_1.pool.query(`SELECT wr.*, u.full_name, u.phone_number, u.email 
             FROM withdrawal_requests wr 
             JOIN users u ON wr.user_id = u.id 
             WHERE wr.status = 'PENDING'
               AND ($1::uuid IS NULL OR wr.owner_id = $1)
             ORDER BY wr.created_at DESC`, [ownerId]);
        res.json(result.rows);
    }
    catch (error) {
        console.error('Error fetching pending withdrawals:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.getPendingWithdrawals = getPendingWithdrawals;
const approveWithdrawal = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const { withdrawalId } = req.params;
    const { status, admin_notes } = req.body;
    const adminId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
    const client = yield db_1.pool.connect();
    try {
        yield client.query('BEGIN');
        const withdrawalRes = yield client.query(`SELECT * FROM withdrawal_requests WHERE id = $1 FOR UPDATE`, [withdrawalId]);
        if (withdrawalRes.rows.length === 0)
            throw new Error('Withdrawal not found.');
        const withdrawal = withdrawalRes.rows[0];
        if (withdrawal.status !== 'PENDING')
            throw new Error('Already processed.');
        if (status === 'REJECTED') {
            yield client.query(`UPDATE wallets SET balance = balance + $1 WHERE user_id = $2`, [withdrawal.amount, withdrawal.user_id]);
            yield client.query(`INSERT INTO wallet_transactions (wallet_id, type, amount, description, owner_id) 
                 SELECT id, 'REFUND', $1, 'Retiro RECHAZADO - Reembolso', $2 FROM wallets WHERE user_id = $3`, [withdrawal.amount, withdrawal.owner_id || null, withdrawal.user_id]);
        }
        yield client.query(`UPDATE withdrawal_requests SET status = $1, processed_by = $2, admin_notes = $3, updated_at = NOW() WHERE id = $4`, [status, adminId, admin_notes, withdrawalId]);
        yield client.query('COMMIT');
        res.json({ message: `Withdrawal ${status.toLowerCase()} successfully.` });
    }
    catch (e) {
        yield client.query('ROLLBACK');
        console.error('Error approving withdrawal:', e);
        res.status(500).json({ error: e.message });
    }
    finally {
        client.release();
    }
});
exports.approveWithdrawal = approveWithdrawal;
const getDepositHistory = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        const result = yield db_1.pool.query(`SELECT * FROM sinpe_deposits WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`, [userId]);
        res.json(result.rows);
    }
    catch (error) {
        console.error('Error fetching deposit history:', error);
        res.status(500).json({ error: 'Error al obtener historial de depósitos' });
    }
});
exports.getDepositHistory = getDepositHistory;
const getWinningsHistory = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        const result = yield db_1.pool.query(`SELECT w.*, d.lottery_type, d.draw_date, d.draw_time 
             FROM winnings w 
             JOIN draws d ON w.draw_id = d.id 
             WHERE w.user_id = $1 ORDER BY w.created_at DESC`, [userId]);
        res.json(result.rows);
    }
    catch (error) {
        console.error('Error fetching winnings history:', error);
        res.status(500).json({ error: 'Error al obtener historial de premios' });
    }
});
exports.getWinningsHistory = getWinningsHistory;
