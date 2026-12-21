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
exports.updateSystemLimit = exports.getSystemLimits = exports.markBillingPaid = exports.getOwnerBilling = exports.updateOwner = exports.createOwner = exports.listOwners = exports.deleteMyNumberLimit = exports.upsertMyNumberLimit = exports.getMyNumberLimits = exports.getMyBilling = exports.updateMyOwnerSettings = exports.getMyOwnerProfile = void 0;
const index_1 = require("../index");
const bcrypt_1 = __importDefault(require("bcrypt"));
// ============================================================
// HELPERS
// ============================================================
/**
 * Lee un límite global de system_limits.
 * Devuelve el JSON completo, ej: { min: 70, max: 95 } o { value: 1.00 }
 */
const getSystemLimit = (key) => __awaiter(void 0, void 0, void 0, function* () {
    const r = yield index_1.pool.query(`SELECT value FROM system_limits WHERE key = $1`, [key]);
    if (r.rows.length === 0)
        return null;
    return r.rows[0].value;
});
/**
 * Valida que un valor numérico esté dentro del rango {min, max} de system_limits.
 * Devuelve true si es válido.
 */
const withinRange = (value, limit) => {
    if (!limit)
        return true;
    if (typeof limit.min === 'number' && value < limit.min)
        return false;
    if (typeof limit.max === 'number' && value > limit.max)
        return false;
    return true;
};
// ============================================================
// 🔥 DUEÑO (OWNER) — endpoints para el propio dueño
// ============================================================
/**
 * GET /api/owner/me
 * Devuelve perfil del dueño + settings + estado de bloqueo.
 */
const getMyOwnerProfile = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const ownerId = req.ownerId;
        if (!ownerId) {
            return res.status(403).json({ error: 'No tienes un perfil de dueño asignado.' });
        }
        const ownerRes = yield index_1.pool.query(`SELECT o.*, u.full_name, u.email, u.phone_number
       FROM owners o
       JOIN users u ON u.id = o.user_id
       WHERE o.id = $1`, [ownerId]);
        if (ownerRes.rows.length === 0) {
            return res.status(404).json({ error: 'Perfil de dueño no encontrado.' });
        }
        const settingsRes = yield index_1.pool.query(`SELECT * FROM owner_settings WHERE owner_id = $1`, [ownerId]);
        res.json({
            owner: ownerRes.rows[0],
            settings: settingsRes.rows[0] || null
        });
    }
    catch (error) {
        console.error('[owner.controller] getMyOwnerProfile:', error);
        res.status(500).json({ error: 'Error al obtener perfil de dueño.' });
    }
});
exports.getMyOwnerProfile = getMyOwnerProfile;
/**
 * PUT /api/owner/me/settings
 * Actualiza la configuración del dueño, respetando system_limits.
 * Campos permitidos: payout_percentage, min_bet, max_bet_per_number,
 * max_exposure_per_draw, close_minutes_before, enabled_lotteries,
 * sinpe_numbers, whatsapp_support.
 */
const updateMyOwnerSettings = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const ownerId = req.ownerId;
        if (!ownerId) {
            return res.status(403).json({ error: 'No tienes un perfil de dueño asignado.' });
        }
        const { payout_percentage, min_bet, max_bet_per_number, max_exposure_per_draw, close_minutes_before, enabled_lotteries, sinpe_numbers, whatsapp_support } = req.body;
        // Validar contra system_limits
        const checks = [
            { key: 'payout_percentage', value: payout_percentage, label: 'payout_percentage' },
            { key: 'min_bet', value: min_bet, label: 'min_bet' },
            { key: 'max_bet_per_number', value: max_bet_per_number, label: 'max_bet_per_number' },
            { key: 'max_exposure_per_draw', value: max_exposure_per_draw, label: 'max_exposure_per_draw' },
            { key: 'close_minutes_before', value: close_minutes_before, label: 'close_minutes_before' }
        ];
        for (const c of checks) {
            if (typeof c.value === 'number') {
                const limit = yield getSystemLimit(c.key);
                if (!withinRange(c.value, limit)) {
                    return res.status(400).json({
                        error: `El valor de ${c.label} está fuera del rango permitido (${limit === null || limit === void 0 ? void 0 : limit.min}–${limit === null || limit === void 0 ? void 0 : limit.max}).`
                    });
                }
            }
        }
        // Construir UPDATE dinámico solo con campos enviados
        const fields = [];
        const values = [];
        let idx = 1;
        const add = (col, val) => {
            if (typeof val !== 'undefined') {
                fields.push(`${col} = $${idx}`);
                values.push(val);
                idx++;
            }
        };
        add('payout_percentage', payout_percentage);
        add('min_bet', min_bet);
        add('max_bet_per_number', max_bet_per_number);
        add('max_exposure_per_draw', max_exposure_per_draw);
        add('close_minutes_before', close_minutes_before);
        add('enabled_lotteries', enabled_lotteries ? JSON.stringify(enabled_lotteries) : undefined);
        add('sinpe_numbers', sinpe_numbers ? JSON.stringify(sinpe_numbers) : undefined);
        add('whatsapp_support', whatsapp_support);
        if (fields.length === 0) {
            return res.status(400).json({ error: 'No se enviaron campos para actualizar.' });
        }
        values.push(ownerId);
        const query = `
      UPDATE owner_settings
      SET ${fields.join(', ')}, updated_at = NOW()
      WHERE owner_id = $${idx}
      RETURNING *
    `;
        const result = yield index_1.pool.query(query, values);
        if (result.rows.length === 0) {
            // Si no existe la fila de settings, crearla con defaults y luego actualizar
            yield index_1.pool.query(`INSERT INTO owner_settings (owner_id) VALUES ($1) ON CONFLICT (owner_id) DO NOTHING`, [ownerId]);
            const retry = yield index_1.pool.query(query, values);
            return res.json({ message: 'Configuración actualizada.', settings: retry.rows[0] });
        }
        res.json({ message: 'Configuración actualizada.', settings: result.rows[0] });
    }
    catch (error) {
        console.error('[owner.controller] updateMyOwnerSettings:', error);
        res.status(500).json({ error: 'Error al actualizar configuración.' });
    }
});
exports.updateMyOwnerSettings = updateMyOwnerSettings;
/**
 * GET /api/owner/me/billing
 * Lista las facturas del dueño.
 */
const getMyBilling = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const ownerId = req.ownerId;
        if (!ownerId)
            return res.status(403).json({ error: 'No tienes perfil de dueño.' });
        const result = yield index_1.pool.query(`SELECT * FROM owner_billing WHERE owner_id = $1 ORDER BY period_start DESC`, [ownerId]);
        res.json({ billing: result.rows });
    }
    catch (error) {
        console.error('[owner.controller] getMyBilling:', error);
        res.status(500).json({ error: 'Error al obtener estado de cuenta.' });
    }
});
exports.getMyBilling = getMyBilling;
/**
 * GET /api/owner/me/limits
 * Lista los límites por número del dueño.
 */
const getMyNumberLimits = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const ownerId = req.ownerId;
        if (!ownerId)
            return res.status(403).json({ error: 'No tienes perfil de dueño.' });
        const result = yield index_1.pool.query(`SELECT l.*, d.lottery_type, d.draw_date, d.draw_time
       FROM draw_number_limits l
       JOIN draws d ON d.id = l.draw_id
       WHERE l.owner_id = $1
       ORDER BY d.draw_date DESC, l.number ASC`, [ownerId]);
        res.json({ limits: result.rows });
    }
    catch (error) {
        console.error('[owner.controller] getMyNumberLimits:', error);
        res.status(500).json({ error: 'Error al obtener límites por número.' });
    }
});
exports.getMyNumberLimits = getMyNumberLimits;
/**
 * POST /api/owner/me/limits
 * Crea o actualiza un límite por número.
 * Body: { draw_id, number, max_amount }
 */
const upsertMyNumberLimit = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const ownerId = req.ownerId;
        if (!ownerId)
            return res.status(403).json({ error: 'No tienes perfil de dueño.' });
        const { draw_id, number, max_amount } = req.body;
        if (!draw_id || !number || typeof max_amount !== 'number') {
            return res.status(400).json({ error: 'Faltan campos: draw_id, number, max_amount.' });
        }
        const result = yield index_1.pool.query(`INSERT INTO draw_number_limits (owner_id, draw_id, number, max_amount)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (owner_id, draw_id, number)
       DO UPDATE SET max_amount = EXCLUDED.max_amount
       RETURNING *`, [ownerId, draw_id, number, max_amount]);
        res.json({ message: 'Límite guardado.', limit: result.rows[0] });
    }
    catch (error) {
        console.error('[owner.controller] upsertMyNumberLimit:', error);
        res.status(500).json({ error: 'Error al guardar límite.' });
    }
});
exports.upsertMyNumberLimit = upsertMyNumberLimit;
/**
 * DELETE /api/owner/me/limits/:id
 * Elimina un límite por número.
 */
const deleteMyNumberLimit = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const ownerId = req.ownerId;
        if (!ownerId)
            return res.status(403).json({ error: 'No tienes perfil de dueño.' });
        const { id } = req.params;
        const result = yield index_1.pool.query(`DELETE FROM draw_number_limits WHERE id = $1 AND owner_id = $2 RETURNING id`, [id, ownerId]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Límite no encontrado.' });
        }
        res.json({ message: 'Límite eliminado.' });
    }
    catch (error) {
        console.error('[owner.controller] deleteMyNumberLimit:', error);
        res.status(500).json({ error: 'Error al eliminar límite.' });
    }
});
exports.deleteMyNumberLimit = deleteMyNumberLimit;
// ============================================================
// 🔥 SUPERADMIN (ADMIN) — gestión de dueños
// ============================================================
/**
 * GET /api/admin/owners
 * Lista todos los dueños con su estado y settings.
 */
const listOwners = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const result = yield index_1.pool.query(`
      SELECT o.*, u.full_name, u.email, u.phone_number,
             s.payout_percentage, s.enabled_lotteries
      FROM owners o
      JOIN users u ON u.id = o.user_id
      LEFT JOIN owner_settings s ON s.owner_id = o.id
      ORDER BY o.created_at DESC
    `);
        res.json({ owners: result.rows });
    }
    catch (error) {
        console.error('[owner.controller] listOwners:', error);
        res.status(500).json({ error: 'Error al listar dueños.' });
    }
});
exports.listOwners = listOwners;
/**
 * POST /api/admin/owners
 * Crea un dueño nuevo: crea user OWNER + owner + owner_settings.
 * Body: { email, password, full_name, national_id, phone_number, date_of_birth, business_name, slug }
 */
const createOwner = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { email, password, full_name, national_id, phone_number, date_of_birth, business_name, slug } = req.body;
        if (!email || !password || !full_name || !business_name || !slug) {
            return res.status(400).json({ error: 'Faltan campos obligatorios.' });
        }
        const password_hash = yield bcrypt_1.default.hash(password, 10);
        // Crear user OWNER
        const userRes = yield index_1.pool.query(`INSERT INTO users (
        full_name, national_id, phone_number, email, date_of_birth,
        password_hash, role, is_active, permissions
      ) VALUES ($1, $2, $3, $4, $5, $6, 'OWNER', TRUE, '[]'::jsonb)
      RETURNING id, email, full_name, role`, [full_name, national_id, phone_number, email, date_of_birth || '1990-01-01', password_hash]);
        const user = userRes.rows[0];
        // Crear owner
        const ownerRes = yield index_1.pool.query(`INSERT INTO owners (user_id, business_name, slug, is_active)
       VALUES ($1, $2, $3, TRUE)
       RETURNING *`, [user.id, business_name, slug]);
        const owner = ownerRes.rows[0];
        // Crear owner_settings con defaults
        yield index_1.pool.query(`INSERT INTO owner_settings (owner_id) VALUES ($1) ON CONFLICT (owner_id) DO NOTHING`, [owner.id]);
        // Asignar owner_id al user OWNER
        yield index_1.pool.query(`UPDATE users SET owner_id = $1 WHERE id = $2`, [owner.id, user.id]);
        res.status(201).json({
            message: 'Dueño creado exitosamente.',
            owner,
            user
        });
    }
    catch (error) {
        console.error('[owner.controller] createOwner:', error);
        if (error.code === '23505') {
            return res.status(409).json({ error: 'Ya existe un dueño o usuario con esos datos (email, slug o cédula).' });
        }
        res.status(500).json({ error: 'Error al crear dueño.' });
    }
});
exports.createOwner = createOwner;
/**
 * PUT /api/admin/owners/:id
 * Actualiza estado del dueño (activar/bloquear).
 * Body: { is_active, is_blocked, blocked_reason }
 */
const updateOwner = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const { is_active, is_blocked, blocked_reason } = req.body;
        const result = yield index_1.pool.query(`UPDATE owners
       SET is_active = COALESCE($1, is_active),
           is_blocked = COALESCE($2, is_blocked),
           blocked_reason = COALESCE($3, blocked_reason),
           blocked_at = CASE WHEN $2 = TRUE THEN NOW() ELSE NULL END,
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`, [is_active, is_blocked, blocked_reason, id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Dueño no encontrado.' });
        }
        res.json({ message: 'Dueño actualizado.', owner: result.rows[0] });
    }
    catch (error) {
        console.error('[owner.controller] updateOwner:', error);
        res.status(500).json({ error: 'Error al actualizar dueño.' });
    }
});
exports.updateOwner = updateOwner;
/**
 * GET /api/admin/owners/:id/billing
 * Lista las facturas de un dueño específico.
 */
const getOwnerBilling = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const result = yield index_1.pool.query(`SELECT * FROM owner_billing WHERE owner_id = $1 ORDER BY period_start DESC`, [id]);
        res.json({ billing: result.rows });
    }
    catch (error) {
        console.error('[owner.controller] getOwnerBilling:', error);
        res.status(500).json({ error: 'Error al obtener facturación del dueño.' });
    }
});
exports.getOwnerBilling = getOwnerBilling;
/**
 * POST /api/admin/owners/:id/billing/:billingId/pay
 * Marca una factura como pagada.
 */
const markBillingPaid = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id, billingId } = req.params;
        const paidBy = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        const result = yield index_1.pool.query(`UPDATE owner_billing
       SET status = 'PAID', paid_at = NOW(), paid_by = $1
       WHERE id = $2 AND owner_id = $3
       RETURNING *`, [paidBy, billingId, id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Factura no encontrada.' });
        }
        res.json({ message: 'Factura marcada como pagada.', billing: result.rows[0] });
    }
    catch (error) {
        console.error('[owner.controller] markBillingPaid:', error);
        res.status(500).json({ error: 'Error al marcar factura como pagada.' });
    }
});
exports.markBillingPaid = markBillingPaid;
// ============================================================
// 🔥 SYSTEM LIMITS (solo superadmin)
// ============================================================
/**
 * GET /api/admin/system-limits
 * Lista todos los márgenes globales.
 */
const getSystemLimits = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const result = yield index_1.pool.query(`SELECT * FROM system_limits ORDER BY key ASC`);
        res.json({ system_limits: result.rows });
    }
    catch (error) {
        console.error('[owner.controller] getSystemLimits:', error);
        res.status(500).json({ error: 'Error al obtener márgenes globales.' });
    }
});
exports.getSystemLimits = getSystemLimits;
/**
 * PUT /api/admin/system-limits/:key
 * Actualiza un margen global.
 * Body: { value: {...} }
 */
const updateSystemLimit = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { key } = req.params;
        const { value } = req.body;
        if (!value || typeof value !== 'object') {
            return res.status(400).json({ error: 'El campo value debe ser un objeto JSON.' });
        }
        const result = yield index_1.pool.query(`UPDATE system_limits SET value = $1, updated_at = NOW() WHERE key = $2 RETURNING *`, [JSON.stringify(value), key]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Margen global no encontrado.' });
        }
        res.json({ message: 'Margen actualizado.', system_limit: result.rows[0] });
    }
    catch (error) {
        console.error('[owner.controller] updateSystemLimit:', error);
        res.status(500).json({ error: 'Error al actualizar margen global.' });
    }
});
exports.updateSystemLimit = updateSystemLimit;
