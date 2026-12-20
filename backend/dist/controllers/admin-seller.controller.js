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
exports.toggleSellerStatus = exports.liquidatePeriod = exports.payPrize = exports.getSellerDetail = exports.getSellers = void 0;
const index_1 = require("../index");
const getSellers = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // 🔥 FIX: Mostrar ventas totales acumuladas para evitar el 'Cero' si hoy no ha vendido
        const result = yield index_1.pool.query(`
            SELECT u.id, u.full_name, u.email, u.phone_number, u.is_active, u.created_at,
            (SELECT COALESCE(SUM(total_amount), 0) FROM bets WHERE seller_id = u.id) as total_life_sales,
            (SELECT COALESCE(SUM(total_amount), 0) FROM bets WHERE seller_id = u.id AND DATE(created_at) = CURRENT_DATE) as sales_today
            FROM users u WHERE u.role = 'SELLER'
            ORDER BY u.full_name ASC
        `);
        res.json(result.rows);
    }
    catch (error) {
        res.status(500).json({ error: 'Error al obtener vendedores' });
    }
});
exports.getSellers = getSellers;
const getSellerDetail = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { id } = req.params;
    const { start, end } = req.query;
    // Si no hay fechas, por defecto los últimos 30 días para no mostrar CERO
    const dateStart = start || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const dateEnd = end || new Date().toISOString().split('T')[0];
    try {
        const seller = yield index_1.pool.query(`SELECT id, full_name, email, phone_number, is_active, commission_percentage FROM users WHERE id = $1`, [id]);
        if (seller.rows.length === 0)
            return res.status(404).json({ error: 'Vendedor no encontrado' });
        const bets = yield index_1.pool.query(`
            SELECT b.*, d.draw_date, d.draw_time, d.lottery_type
            FROM bets b
            JOIN draws d ON b.draw_id = d.id
            WHERE b.seller_id = $1 AND DATE(b.created_at) BETWEEN $2 AND $3
            ORDER BY b.created_at DESC
        `, [id, dateStart, dateEnd]);
        const totals = yield index_1.pool.query(`
            SELECT 
                COALESCE(SUM(total_amount), 0) as total_sales,
                COALESCE(SUM(prize_amount), 0) as total_prizes,
                COUNT(*) as total_count
            FROM bets
            WHERE seller_id = $1 AND DATE(created_at) BETWEEN $2 AND $3
        `, [id, dateStart, dateEnd]);
        res.json({
            seller: seller.rows[0],
            bets: bets.rows,
            totals: totals.rows[0],
            period: { start: dateStart, end: dateEnd }
        });
    }
    catch (error) {
        res.status(500).json({ error: 'Error al obtener detalle' });
    }
});
exports.getSellerDetail = getSellerDetail;
const payPrize = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { betId } = req.params;
    try {
        yield index_1.pool.query(`UPDATE bets SET prize_paid = true, prize_paid_at = NOW() WHERE id = $1`, [betId]);
        res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ error: 'Error al pagar premio' });
    }
});
exports.payPrize = payPrize;
const liquidatePeriod = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const { seller_id, start_date, end_date, commission_pct } = req.body;
    const admin_id = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
    const client = yield index_1.pool.connect();
    try {
        yield client.query('BEGIN');
        const totals = yield client.query(`
            SELECT SUM(total_amount) as sales, SUM(prize_amount) as prizes
            FROM bets WHERE seller_id = $1 AND DATE(created_at) BETWEEN $2 AND $3
        `, [seller_id, start_date, end_date]);
        const sales = Number(totals.rows[0].sales || 0);
        const prizes = Number(totals.rows[0].prizes || 0);
        const commission = sales * (commission_pct / 100);
        const net = sales - prizes - commission;
        yield client.query(`
            INSERT INTO seller_liquidations (seller_id, admin_id, start_date, end_date, total_sales, total_prizes, commission_percentage, commission_amount, net_amount, status)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'paid')
        `, [seller_id, admin_id, start_date, end_date, sales, prizes, commission_pct, commission, net]);
        yield client.query('COMMIT');
        res.json({ success: true });
    }
    catch (error) {
        yield client.query('ROLLBACK');
        res.status(500).json({ error: 'Error al liquidar' });
    }
    finally {
        client.release();
    }
});
exports.liquidatePeriod = liquidatePeriod;
const toggleSellerStatus = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { id } = req.params;
    const { is_active } = req.body;
    try {
        yield index_1.pool.query(`UPDATE users SET is_active = $1 WHERE id = $2`, [is_active, id]);
        res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ error: 'Error al cambiar estado' });
    }
});
exports.toggleSellerStatus = toggleSellerStatus;
