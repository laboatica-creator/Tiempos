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
exports.getSalesReport = exports.updateSystemSettings = exports.getSystemSettings = exports.promoteToFranchise = exports.createAdmin = exports.updateAdminPermissions = exports.getAdmins = exports.deleteFranchise = exports.getAllFranchises = exports.getRiskExposure = exports.deletePlayer = exports.updatePlayer = exports.getAllPlayers = exports.getRecentTransactions = exports.getDashboardStats = void 0;
const db_1 = require("../database/db");
const getDashboardStats = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const role = (_a = req.user) === null || _a === void 0 ? void 0 : _a.role;
        const userId = (_b = req.user) === null || _b === void 0 ? void 0 : _b.id;
        const ownerId = req.ownerId || null; // 🔥 Multi-tenant
        const timeZone = 'America/Costa_Rica';
        const today = new Date().toLocaleDateString('en-CA', { timeZone });
        let salesQuery = `
            SELECT SUM(total_amount) as total
            FROM bets
            WHERE (created_at AT TIME ZONE 'UTC' AT TIME ZONE $2)::date = $1
              AND status != 'CANCELLED'
              AND ($3::uuid IS NULL OR owner_id = $3)
        `;
        let winQuery = `
            SELECT SUM(amount) as total
            FROM winnings
            WHERE (created_at AT TIME ZONE 'UTC' AT TIME ZONE $2)::date = $1
              AND ($3::uuid IS NULL OR owner_id = $3)
        `;
        let userQuery = `SELECT COUNT(*) as total FROM users WHERE role = 'CUSTOMER' AND ($1::uuid IS NULL OR owner_id = $1)`;
        let sinpeQuery = `SELECT COUNT(*) as total FROM sinpe_deposits WHERE status = 'PENDING' AND ($1::uuid IS NULL OR owner_id = $1)`;
        let withdrawQuery = `SELECT COUNT(*) as total FROM withdrawal_requests WHERE status = 'PENDING' AND ($1::uuid IS NULL OR owner_id = $1)`;
        let withdrawApprovedTotalQuery = `SELECT COALESCE(SUM(amount), 0) as total FROM withdrawal_requests WHERE status = 'APPROVED' AND ($1::uuid IS NULL OR owner_id = $1)`;
        const queryParams = [today, timeZone, ownerId];
        const noParamQuery = [ownerId];
        const withdrawParams = [ownerId];
        const approvedParams = [ownerId];
        if (role === 'FRANCHISE') {
            salesQuery = `
                SELECT SUM(b.total_amount) as total
                FROM bets b
                JOIN users u ON b.user_id = u.id
                WHERE (b.created_at AT TIME ZONE 'UTC' AT TIME ZONE $2)::date = $1
                  AND u.franchise_id = $3
                  AND b.status != 'CANCELLED'
            `;
            winQuery = `
                SELECT SUM(w.amount) as total
                FROM winnings w
                JOIN users u ON w.user_id = u.id
                WHERE (w.created_at AT TIME ZONE 'UTC' AT TIME ZONE $2)::date = $1
                  AND u.franchise_id = $3
            `;
            userQuery = `SELECT COUNT(*) as total FROM users WHERE role = 'CUSTOMER' AND franchise_id = $1`;
            sinpeQuery = `
                SELECT COUNT(*) as total
                FROM sinpe_deposits sd
                JOIN users u ON sd.user_id = u.id
                WHERE sd.status = 'PENDING' AND u.franchise_id = $1
            `;
            withdrawQuery = `
                SELECT COUNT(*) as total
                FROM withdrawal_requests wr
                JOIN users u ON wr.user_id = u.id
                WHERE wr.status = 'PENDING' AND u.franchise_id = $1
            `;
            withdrawApprovedTotalQuery = `
                SELECT COALESCE(SUM(wr.amount), 0) as total
                FROM withdrawal_requests wr
                JOIN users u ON wr.user_id = u.id
                WHERE wr.status = 'APPROVED' AND u.franchise_id = $1
            `;
            queryParams.splice(0, queryParams.length, today, timeZone, userId);
            noParamQuery.splice(0, noParamQuery.length, userId);
            withdrawParams.splice(0, withdrawParams.length, userId);
            approvedParams.splice(0, approvedParams.length, userId);
        }
        const [salesRes, winningsRes, usersRes, pendingSinpe, pendingWithdrawals, approvedWithdrawalsRes] = yield Promise.all([
            db_1.pool.query(salesQuery, queryParams),
            db_1.pool.query(winQuery, queryParams),
            db_1.pool.query(userQuery, noParamQuery),
            db_1.pool.query(sinpeQuery, noParamQuery),
            db_1.pool.query(withdrawQuery, withdrawParams),
            db_1.pool.query(withdrawApprovedTotalQuery, approvedParams),
        ]);
        res.json({
            todaySales: parseFloat(salesRes.rows[0].total || 0),
            todayWinnings: parseFloat(winningsRes.rows[0].total || 0),
            totalUsers: parseInt(usersRes.rows[0].total || 0),
            pendingSinpe: parseInt(pendingSinpe.rows[0].total || 0),
            pendingWithdrawals: parseInt(pendingWithdrawals.rows[0].total || 0),
            approvedWithdrawalsTotal: parseFloat(approvedWithdrawalsRes.rows[0].total || 0),
        });
    }
    catch (error) {
        console.error('Error fetching admin stats:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.getDashboardStats = getDashboardStats;
const getRecentTransactions = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const { startDate, endDate, player, type } = req.query;
        const role = (_a = req.user) === null || _a === void 0 ? void 0 : _a.role;
        const currentUserId = (_b = req.user) === null || _b === void 0 ? void 0 : _b.id;
        const ownerId = req.ownerId || null;
        let query = `
             SELECT wt.*, u.full_name as user_name 
             FROM wallet_transactions wt
             JOIN wallets w ON wt.wallet_id = w.id
             JOIN users u ON w.user_id = u.id
             WHERE 1=1 `;
        const queryParams = [];
        if (role === 'FRANCHISE') {
            queryParams.push(currentUserId);
            query += ` AND u.franchise_id = $${queryParams.length}`;
        }
        else {
            // 🔥 Multi-tenant: filtro por owner_id (si no es FRANCHISE)
            queryParams.push(ownerId);
            query += ` AND ($${queryParams.length}::uuid IS NULL OR wt.owner_id = $${queryParams.length})`;
        }
        if (startDate) {
            queryParams.push(startDate);
            query += ` AND wt.created_at::date >= $${queryParams.length}`;
        }
        if (endDate) {
            queryParams.push(endDate);
            query += ` AND wt.created_at::date <= $${queryParams.length}`;
        }
        if (player) {
            queryParams.push(`%${player}%`);
            query += ` AND (u.full_name ILIKE $${queryParams.length} OR u.email ILIKE $${queryParams.length} OR u.phone_number ILIKE $${queryParams.length})`;
        }
        if (type && type !== 'ALL') {
            queryParams.push(type);
            query += ` AND wt.type::text = $${queryParams.length}`;
        }
        query += ` ORDER BY wt.created_at DESC LIMIT 100`;
        const result = yield db_1.pool.query(query, queryParams);
        res.json(result.rows);
    }
    catch (error) {
        console.error('Error fetching recent transactions:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.getRecentTransactions = getRecentTransactions;
const getAllPlayers = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const role = (_a = req.user) === null || _a === void 0 ? void 0 : _a.role;
        const userId = (_b = req.user) === null || _b === void 0 ? void 0 : _b.id;
        const ownerId = req.ownerId || null;
        let query = `
             SELECT u.id, u.full_name, u.email, u.national_id, u.phone_number, u.is_active, u.created_at, w.balance, w.bonus_balance 
             FROM users u
             LEFT JOIN wallets w ON u.id = w.user_id
             WHERE u.role = 'CUSTOMER'`;
        const queryParams = [];
        if (role === 'FRANCHISE') {
            queryParams.push(userId);
            query += ` AND u.franchise_id = $${queryParams.length}`;
        }
        else {
            // 🔥 Multi-tenant: filtro por owner_id
            queryParams.push(ownerId);
            query += ` AND ($${queryParams.length}::uuid IS NULL OR u.owner_id = $${queryParams.length})`;
        }
        query += ` ORDER BY u.created_at DESC`;
        const result = yield db_1.pool.query(query, queryParams);
        res.json(result.rows);
    }
    catch (error) {
        console.error('Error fetching players:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.getAllPlayers = getAllPlayers;
const updatePlayer = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { id } = req.params;
    const { full_name, email, is_active } = req.body;
    try {
        const result = yield db_1.pool.query(`UPDATE users SET full_name = $1, email = $2, is_active = $3, updated_at = NOW() WHERE id = $4 AND role = 'CUSTOMER' RETURNING *`, [full_name, email, is_active, id]);
        if (result.rows.length === 0)
            return res.status(404).json({ error: 'Player not found' });
        res.json(result.rows[0]);
    }
    catch (error) {
        console.error('Error updating player:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.updatePlayer = updatePlayer;
const deletePlayer = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { id } = req.params;
    try {
        const result = yield db_1.pool.query(`DELETE FROM users WHERE id = $1 AND role = 'CUSTOMER' RETURNING id`, [id]);
        if (result.rows.length === 0)
            return res.status(404).json({ error: 'Player not found' });
        res.json({ message: 'Player deleted successfully' });
    }
    catch (error) {
        console.error('Error deleting player:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.deletePlayer = deletePlayer;
const getRiskExposure = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { lotteryType } = req.params;
    const ownerId = req.ownerId || null;
    try {
        const drawRes = yield db_1.pool.query(`SELECT id FROM draws WHERE lottery_type = $1 AND status IN ('OPEN', 'CLOSED') ORDER BY draw_date ASC, draw_time ASC LIMIT 1`, [lotteryType]);
        if (drawRes.rows.length === 0) {
            return res.json({ exposure: {} });
        }
        const drawId = drawRes.rows[0].id;
        const exposureRes = yield db_1.pool.query(`SELECT bi.number, SUM(bi.amount) as total_amount 
             FROM bet_items bi
             JOIN bets b ON bi.bet_id = b.id
             WHERE b.draw_id = $1 AND b.status != 'CANCELLED'
               AND ($2::uuid IS NULL OR b.owner_id = $2)
             GROUP BY bi.number`, [drawId, ownerId]);
        const exposureMap = {};
        exposureRes.rows.forEach(row => {
            exposureMap[row.number] = parseFloat(row.total_amount);
        });
        res.json({ drawId, exposure: exposureMap });
    }
    catch (error) {
        console.error('Error fetching risk exposure:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.getRiskExposure = getRiskExposure;
const getAllFranchises = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const result = yield db_1.pool.query(`SELECT u.id, u.full_name, u.national_id, u.phone_number, u.email, u.is_active, u.created_at,
                    w.balance,
                    (SELECT COUNT(*) FROM users WHERE franchise_id = u.id AND role = 'CUSTOMER') as player_count
             FROM users u
             LEFT JOIN wallets w ON u.id = w.user_id
             WHERE u.role = 'FRANCHISE'
             ORDER BY u.created_at DESC`);
        res.json(result.rows);
    }
    catch (error) {
        console.error('Error fetching franchises:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.getAllFranchises = getAllFranchises;
const deleteFranchise = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { id } = req.params;
    try {
        yield db_1.pool.query(`UPDATE users SET franchise_id = NULL WHERE franchise_id = $1`, [id]);
        const result = yield db_1.pool.query(`DELETE FROM users WHERE id = $1 AND role = 'FRANCHISE' RETURNING id`, [id]);
        if (result.rows.length === 0)
            return res.status(404).json({ error: 'Franquicia no encontrada.' });
        res.json({ message: 'Franquicia eliminada exitosamente.' });
    }
    catch (error) {
        console.error('Error deleting franchise:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.deleteFranchise = deleteFranchise;
const getAdmins = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const result = yield db_1.pool.query(`SELECT id, full_name, email, is_active, is_master, permissions, created_at FROM users WHERE role = 'ADMIN' ORDER BY is_master DESC, created_at DESC`);
        res.json(result.rows);
    }
    catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.getAdmins = getAdmins;
const updateAdminPermissions = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { id } = req.params;
    const { permissions, is_active } = req.body;
    try {
        yield db_1.pool.query(`UPDATE users SET permissions = $1, is_active = $2, updated_at = NOW() WHERE id = $3 AND role = 'ADMIN' AND is_master = FALSE`, [JSON.stringify(permissions), is_active, id]);
        res.json({ message: 'Permisos actualizados correctamente.' });
    }
    catch (error) {
        res.status(500).json({ error: 'Error al actualizar permisos.' });
    }
});
exports.updateAdminPermissions = updateAdminPermissions;
const createAdmin = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { full_name, email, password, permissions } = req.body;
    try {
        const bcrypt = require('bcrypt');
        const password_hash = yield bcrypt.hash(password, 10);
        yield db_1.pool.query(`INSERT INTO users (full_name, email, password_hash, role, permissions, national_id, phone_number, date_of_birth) 
             VALUES ($1, $2, $3, 'ADMIN', $4, 'ADM-' || encode(gen_random_bytes(4), 'hex'), '506-' || encode(gen_random_bytes(4), 'hex'), '2000-01-01')`, [full_name, email, password_hash, JSON.stringify(permissions)]);
        res.status(201).json({ message: 'Nuevo administrador creado exitosamente.' });
    }
    catch (error) {
        if (error.code === '23505')
            return res.status(409).json({ error: 'El correo electrónico ya está en uso.' });
        res.status(500).json({ error: 'Error interno al crear administrador.' });
    }
});
exports.createAdmin = createAdmin;
const promoteToFranchise = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { id } = req.params;
    try {
        const result = yield db_1.pool.query(`UPDATE users SET role = 'FRANCHISE', updated_at = NOW() WHERE id = $1 RETURNING full_name`, [id]);
        if (result.rows.length === 0)
            return res.status(404).json({ error: 'No se encontró el usuario.' });
        res.json({ message: `¡Usuario ${result.rows[0].full_name} ascendido a FRANQUICIA exitosamente!` });
    }
    catch (error) {
        res.status(500).json({ error: 'Error del servidor al ascender usuario.' });
    }
});
exports.promoteToFranchise = promoteToFranchise;
const getSystemSettings = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const result = yield db_1.pool.query(`SELECT * FROM system_settings`);
        const settings = {};
        result.rows.forEach(row => {
            settings[row.key] = row.value;
        });
        res.json(settings);
    }
    catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.getSystemSettings = getSystemSettings;
const updateSystemSettings = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { key, value } = req.body;
    try {
        yield db_1.pool.query(`INSERT INTO system_settings (key, value, updated_at) VALUES ($1, $2, NOW())
             ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`, [key, JSON.stringify(value)]);
        res.json({ message: `Configuración '${key}' actualizada exitosamente.` });
    }
    catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.updateSystemSettings = updateSystemSettings;
const getSalesReport = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const ownerId = req.ownerId || null;
    try {
        const { startDate, endDate } = req.query;
        let query = `
            SELECT b.lottery_type, SUM(b.total_amount) as total_sales, COUNT(*) as count 
            FROM bets b
            WHERE b.status != 'CANCELLED'
              AND ($3::uuid IS NULL OR b.owner_id = $3)
        `;
        const params = [];
        if (startDate) {
            params.push(startDate);
            query += ` AND b.created_at::date >= $${params.length}`;
        }
        if (endDate) {
            params.push(endDate);
            query += ` AND b.created_at::date <= $${params.length}`;
        }
        // 🔥 ownerId siempre al final (posición 3 si no hay fechas, o N si hay fechas)
        params.push(ownerId);
        // Reemplazar $3 por el índice real de ownerId
        const ownerIdx = params.length;
        query = query.replace('$3::uuid', `$${ownerIdx}::uuid`).replace('b.owner_id = $3', `b.owner_id = $${ownerIdx}`);
        query += ` GROUP BY b.lottery_type ORDER BY b.lottery_type`;
        const result = yield db_1.pool.query(query, params);
        res.json(result.rows);
    }
    catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.getSalesReport = getSalesReport;
