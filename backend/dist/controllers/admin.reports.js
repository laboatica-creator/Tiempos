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
exports.getWinnersReport = exports.getWithdrawalsReport = exports.getSinpeDepositsReport = exports.getPlayersReport = exports.getSalesReport = exports.getDashboardReport = void 0;
const db_1 = require("../database/db");
const getDashboardReport = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // 🔥 Multi-tenant: ownerId = null para superadmin (ve todo), o UUID para dueño/jugador
        const ownerId = req.ownerId || null;
        // "Hoy" en Costa Rica (YYYY-MM-DD)
        const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Costa_Rica' }).format(new Date());
        // "Primer día del mes actual" en Costa Rica
        const monthStart = today.substring(0, 7) + '-01';
        const queries = {
            total_sales: `
                SELECT COALESCE(SUM(total_amount), 0) AS sum
                FROM bets
                WHERE (created_at AT TIME ZONE 'America/Costa_Rica')::date = $1
                  AND status != 'CANCELLED'
                  AND ($2::uuid IS NULL OR owner_id = $2)
            `,
            total_players: `
                SELECT COUNT(*) as count
                FROM users
                WHERE role = 'CUSTOMER'
                  AND ($1::uuid IS NULL OR owner_id = $1)
            `,
            sinpe_deposits_count: `
                SELECT COUNT(*) as count
                FROM sinpe_deposits
                WHERE status = 'PENDING'
                  AND ($1::uuid IS NULL OR owner_id = $1)
            `,
            pending_withdrawals: `
                SELECT COUNT(*) as count
                FROM withdrawal_requests
                WHERE status = 'PENDING'
                  AND ($1::uuid IS NULL OR owner_id = $1)
            `,
            approved_withdrawals_total: `
                SELECT COALESCE(SUM(amount), 0) AS sum
                FROM withdrawal_requests
                WHERE status = 'APPROVED'
                  AND ($1::uuid IS NULL OR owner_id = $1)
            `,
            sinpe_deposits_total: `
                SELECT COALESCE(SUM(amount), 0) AS sum
                FROM sinpe_deposits
                WHERE (created_at AT TIME ZONE 'America/Costa_Rica')::date = $1
                  AND status = 'APPROVED'
                  AND ($2::uuid IS NULL OR owner_id = $2)
            `,
            total_winnings: `
                SELECT COALESCE(SUM(amount), 0) AS sum
                FROM winnings
                WHERE (created_at AT TIME ZONE 'America/Costa_Rica')::date >= $1
                  AND ($2::uuid IS NULL OR owner_id = $2)
            `
        };
        const [sales, players, sinpeCount, withdrawals, approvedWithdrawals, sinpeTotal, winnings] = yield Promise.all([
            db_1.pool.query(queries.total_sales, [today, ownerId]),
            db_1.pool.query(queries.total_players, [ownerId]),
            db_1.pool.query(queries.sinpe_deposits_count, [ownerId]),
            db_1.pool.query(queries.pending_withdrawals, [ownerId]),
            db_1.pool.query(queries.approved_withdrawals_total, [ownerId]),
            db_1.pool.query(queries.sinpe_deposits_total, [today, ownerId]),
            db_1.pool.query(queries.total_winnings, [monthStart, ownerId])
        ]);
        res.json({
            total_sales: parseFloat(sales.rows[0].sum),
            total_players: parseInt(players.rows[0].count),
            sinpe_deposits_count: parseInt(sinpeCount.rows[0].count),
            pending_withdrawals: parseInt(withdrawals.rows[0].count),
            approved_withdrawals_total: parseFloat(approvedWithdrawals.rows[0].sum),
            sinpe_deposits_total: parseFloat(sinpeTotal.rows[0].sum),
            total_winnings: parseFloat(winnings.rows[0].sum)
        });
    }
    catch (error) {
        console.error('Dashboard error:', error);
        res.status(500).json({ error: 'Stats error' });
    }
});
exports.getDashboardReport = getDashboardReport;
const getSalesReport = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { start_date, end_date } = req.query;
    const ownerId = req.ownerId || null;
    try {
        const query = `
            SELECT 
                DATE(created_at AT TIME ZONE 'America/Costa_Rica') as date,
                COUNT(*) as total_bets,
                COALESCE(SUM(total_amount), 0) as total_amount,
                COUNT(DISTINCT user_id) as unique_players
            FROM bets
            WHERE DATE(created_at AT TIME ZONE 'America/Costa_Rica') BETWEEN $1 AND $2
                AND status != 'CANCELLED'
                AND ($3::uuid IS NULL OR owner_id = $3)
            GROUP BY DATE(created_at AT TIME ZONE 'America/Costa_Rica')
            ORDER BY date DESC
        `;
        const result = yield db_1.pool.query(query, [start_date, end_date, ownerId]);
        res.json(result.rows);
    }
    catch (err) {
        console.error('Sales report error:', err);
        res.status(500).json({ error: 'Error reporte ventas' });
    }
});
exports.getSalesReport = getSalesReport;
const getPlayersReport = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { start_date, end_date, status } = req.query;
    const ownerId = req.ownerId || null;
    try {
        let query = `
            SELECT 
                id, full_name as username, email, phone_number as phone, role, 
                CASE WHEN is_active THEN 'ACTIVO' ELSE 'INACTIVO' END as status,
                created_at as registered_date,
                (SELECT COUNT(*) FROM bets WHERE user_id = users.id) as total_bets,
                (SELECT COALESCE(SUM(total_amount), 0) FROM bets WHERE user_id = users.id) as total_bet_amount
            FROM users
            WHERE role = 'CUSTOMER'
              AND DATE(created_at AT TIME ZONE 'America/Costa_Rica') BETWEEN $1 AND $2
              AND ($3::uuid IS NULL OR owner_id = $3)
        `;
        if (status === 'ACTIVO')
            query = query.replace('WHERE', 'WHERE is_active = true AND');
        if (status === 'INACTIVO')
            query = query.replace('WHERE', 'WHERE is_active = false AND');
        query += ` ORDER BY created_at DESC`;
        const result = yield db_1.pool.query(query, [start_date, end_date, ownerId]);
        res.json(result.rows);
    }
    catch (err) {
        console.error('Players report error:', err);
        res.status(500).json({ error: 'Error reporte jugadores' });
    }
});
exports.getPlayersReport = getPlayersReport;
const getSinpeDepositsReport = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { start_date, end_date } = req.query;
    const ownerId = req.ownerId || null;
    try {
        const query = `
            SELECT 
                sd.id,
                sd.user_id,
                sd.amount,
                sd.reference_number,
                sd.sender_name,
                sd.method_type,
                sd.status,
                sd.created_at,
                u.full_name as user_name,
                u.email as user_email
            FROM sinpe_deposits sd
            JOIN users u ON sd.user_id = u.id
            WHERE DATE(sd.created_at AT TIME ZONE 'America/Costa_Rica') BETWEEN $1 AND $2
              AND ($3::uuid IS NULL OR sd.owner_id = $3)
            ORDER BY sd.created_at DESC
        `;
        const result = yield db_1.pool.query(query, [start_date, end_date, ownerId]);
        res.json(result.rows);
    }
    catch (err) {
        console.error('Sinpe report error:', err);
        res.status(500).json({ error: 'Error reporte sinpe' });
    }
});
exports.getSinpeDepositsReport = getSinpeDepositsReport;
const getWithdrawalsReport = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { start_date, end_date, type } = req.query;
    const ownerId = req.ownerId || null;
    try {
        let query = `
            SELECT 
                wr.id,
                wr.user_id,
                wr.amount,
                wr.method,
                wr.status,
                wr.created_at,
                u.full_name as user_name,
                u.email as user_email,
                u.phone_number as user_phone
            FROM withdrawal_requests wr
            JOIN users u ON wr.user_id = u.id
            WHERE DATE(wr.created_at AT TIME ZONE 'America/Costa_Rica') BETWEEN $1 AND $2
              AND ($3::uuid IS NULL OR wr.owner_id = $3)
        `;
        if (type === 'SINPE')
            query += ` AND wr.method = 'SINPE'`;
        if (type === 'IBAN')
            query += ` AND wr.method = 'IBAN'`;
        query += ` ORDER BY wr.created_at DESC`;
        const result = yield db_1.pool.query(query, [start_date, end_date, ownerId]);
        res.json(result.rows);
    }
    catch (err) {
        console.error('Withdrawals report error:', err);
        res.status(500).json({ error: 'Error reporte retiros' });
    }
});
exports.getWithdrawalsReport = getWithdrawalsReport;
const getWinnersReport = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { start_date, end_date } = req.query;
    const ownerId = req.ownerId || null;
    try {
        const query = `
            SELECT 
                w.id,
                w.user_id,
                w.draw_id,
                w.amount,
                w.created_at,
                u.full_name as user_name,
                u.email as user_email,
                u.phone_number as user_phone,
                d.lottery_type,
                d.draw_date,
                d.draw_time
            FROM winnings w
            JOIN users u ON w.user_id = u.id
            JOIN draws d ON w.draw_id = d.id
            WHERE DATE(w.created_at AT TIME ZONE 'America/Costa_Rica') BETWEEN $1 AND $2
              AND ($3::uuid IS NULL OR w.owner_id = $3)
            ORDER BY w.created_at DESC
        `;
        const result = yield db_1.pool.query(query, [start_date, end_date, ownerId]);
        res.json(result.rows);
    }
    catch (err) {
        console.error('Winners report error:', err);
        res.status(500).json({ error: 'Error reporte premios' });
    }
});
exports.getWinnersReport = getWinnersReport;
