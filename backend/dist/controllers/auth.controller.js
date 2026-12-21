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
exports.getPublicOwners = exports.getFranchises = exports.resetPassword = exports.forgotPassword = exports.logoutUser = exports.loginUser = exports.registerUser = void 0;
const bcrypt_1 = __importDefault(require("bcrypt"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const index_1 = require("../index");
const email_service_1 = require("../services/email.service");
const promotion_service_1 = require("../services/promotion.service");
const JWT_SECRET = process.env.JWT_SECRET || 'supersecretjwtkey_tiempos_prod_2026';
const registerUser = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { full_name, national_id, phone_number, email, date_of_birth, password, role = 'CUSTOMER', franchise_id, agent_id, owner_slug, owner_id } = req.body;
    console.log(`Solicitud de registro para: ${email} (${role})`);
    try {
        if (!email || !password || !full_name) {
            return res.status(400).json({ error: 'Faltan campos obligatorios (email, password, nombre).' });
        }
        if (!date_of_birth) {
            return res.status(400).json({ error: 'La fecha de nacimiento es obligatoria.' });
        }
        const birthDateObj = new Date(date_of_birth);
        const ageDifMs = Date.now() - birthDateObj.getTime();
        const ageDate = new Date(ageDifMs);
        const age = Math.abs(ageDate.getUTCFullYear() - 1970);
        if (age < 18) {
            return res.status(400).json({ error: 'Debes ser mayor de 18 años para registrarte.' });
        }
        // 🔥 Multi-tenant: resolver owner_id del nuevo usuario.
        let resolvedOwnerId = null;
        if (owner_id) {
            const oRes = yield index_1.pool.query(`SELECT id FROM owners WHERE id = $1 AND is_active = TRUE LIMIT 1`, [owner_id]);
            if (oRes.rows.length === 0) {
                return res.status(400).json({ error: 'El dueño seleccionado no existe o no está activo.' });
            }
            resolvedOwnerId = oRes.rows[0].id;
        }
        else if (owner_slug) {
            const oRes = yield index_1.pool.query(`SELECT id FROM owners WHERE slug = $1 AND is_active = TRUE LIMIT 1`, [owner_slug]);
            if (oRes.rows.length === 0) {
                return res.status(400).json({ error: 'El dueño seleccionado no existe o no está activo.' });
            }
            resolvedOwnerId = oRes.rows[0].id;
        }
        else {
            const oRes = yield index_1.pool.query(`SELECT id FROM owners WHERE slug = 'principal' LIMIT 1`);
            if (oRes.rows.length > 0) {
                resolvedOwnerId = oRes.rows[0].id;
            }
        }
        const saltRounds = 10;
        const password_hash = yield bcrypt_1.default.hash(password, saltRounds);
        const result = yield index_1.pool.query(`INSERT INTO users (
                full_name, national_id, phone_number, email, date_of_birth,
                password_hash, role, franchise_id, agent_id, commission_percentage, owner_id
             ) 
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) 
             RETURNING id, role, email, full_name, owner_id`, [
            full_name, national_id, phone_number, email, date_of_birth,
            password_hash, role, franchise_id, agent_id,
            role === 'SELLER' ? 10.00 : 0.00,
            resolvedOwnerId
        ]);
        const newUser = result.rows[0];
        console.log(`Usuario creado ID: ${newUser.id} (owner_id=${newUser.owner_id})`);
        if (newUser.role !== 'SELLER') {
            yield index_1.pool.query(`INSERT INTO wallets (user_id, balance) VALUES ($1, $2)`, [newUser.id, 0.00]);
        }
        try {
            yield (0, email_service_1.sendWelcomeEmail)(newUser.email, newUser.full_name);
        }
        catch (mailErr) {
            console.warn('Error enviando correo de bienvenida:', mailErr);
        }
        try {
            yield (0, promotion_service_1.applyNewUserBonus)(newUser.id);
        }
        catch (bonusErr) {
            console.warn('Error aplicando bono de bienvenida:', bonusErr);
        }
        const token = jsonwebtoken_1.default.sign({
            id: newUser.id,
            role: newUser.role,
            is_master: false,
            franchise_id: franchise_id || null,
            agent_id: agent_id || null,
            owner_id: newUser.owner_id || null
        }, JWT_SECRET, { expiresIn: '24h' });
        res.status(201).json({
            message: 'Usuario registrado exitosamente',
            user: newUser,
            token
        });
    }
    catch (error) {
        console.error('Registration error details:', error);
        if (error.code === '23505') {
            let field = 'ID, email o teléfono';
            if (error.detail.includes('email'))
                field = 'correo electrónico';
            if (error.detail.includes('national_id'))
                field = 'cédula/identificación';
            if (error.detail.includes('phone_number'))
                field = 'número de teléfono';
            return res.status(409).json({ error: `Ya existe un usuario con este ${field}.` });
        }
        res.status(500).json({ error: 'Error interno del servidor al registrar usuario.' });
    }
});
exports.registerUser = registerUser;
const loginUser = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { email, password } = req.body;
    console.log(`Intento de login para: ${email}`);
    try {
        const trimmedEmail = email.trim().toLowerCase();
        console.log(`Buscando usuario con email (trimmed/lower): '${trimmedEmail}'`);
        const result = yield index_1.pool.query(`SELECT * FROM users WHERE LOWER(TRIM(email)) = $1 AND is_active = TRUE`, [trimmedEmail]);
        console.log(`Cuentas encontradas: ${result.rows.length}`);
        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Credenciales inválidas o cuenta inactiva.' });
        }
        const user = result.rows[0];
        console.log(`Usuario encontrado: ${user.full_name} (${user.role})`);
        console.log(`Email en BD: '${user.email}'`);
        const passwordMatch = yield bcrypt_1.default.compare(password, user.password_hash);
        console.log(`¿Contraseña coincide?: ${passwordMatch}`);
        if (!passwordMatch) {
            return res.status(401).json({ error: 'Credenciales inválidas.' });
        }
        const token = jsonwebtoken_1.default.sign({
            id: user.id,
            role: user.role,
            is_master: user.is_master || false,
            permissions: user.permissions || [],
            franchise_id: user.franchise_id,
            agent_id: user.agent_id,
            owner_id: user.owner_id || null
        }, JWT_SECRET, { expiresIn: '24h' });
        res.json({
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                full_name: user.full_name,
                role: user.role,
                is_master: user.is_master || false,
                permissions: user.permissions || [],
                email: user.email,
                phone: user.phone_number,
                owner_id: user.owner_id || null
            }
        });
    }
    catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Error interno del servidor al iniciar sesión.' });
    }
});
exports.loginUser = loginUser;
const logoutUser = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
    try {
        yield index_1.pool.query(`UPDATE users SET session_token = NULL, session_created_at = NULL WHERE id = $1`, [userId]);
        res.json({ message: 'Sesión cerrada correctamente' });
    }
    catch (error) {
        console.error('Logout error:', error);
        res.status(500).json({ error: 'Error al cerrar sesión' });
    }
});
exports.logoutUser = logoutUser;
const forgotPassword = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { email } = req.body;
    try {
        const result = yield index_1.pool.query(`SELECT id, email FROM users WHERE email = $1`, [email]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado.' });
        }
        const user = result.rows[0];
        const resetToken = jsonwebtoken_1.default.sign({ id: user.id }, JWT_SECRET, { expiresIn: '1h' });
        const resetLink = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;
        yield (0, email_service_1.sendPasswordRecoveryEmail)(user.email, resetLink);
        res.json({ message: 'Correo de recuperación enviado exitosamente.' });
    }
    catch (error) {
        console.error('Error in forgotPassword:', error);
        res.status(500).json({ error: 'Error del servidor al solicitar recuperación.' });
    }
});
exports.forgotPassword = forgotPassword;
const resetPassword = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { token, newPassword } = req.body;
    try {
        const decoded = jsonwebtoken_1.default.verify(token, JWT_SECRET);
        const password_hash = yield bcrypt_1.default.hash(newPassword, 10);
        yield index_1.pool.query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [password_hash, decoded.id]);
        res.json({ message: 'Contraseña restablecida exitosamente.' });
    }
    catch (error) {
        console.error('Error in resetPassword:', error);
        res.status(400).json({ error: 'Enlace inválido o expirado.' });
    }
});
exports.resetPassword = resetPassword;
const getFranchises = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const result = yield index_1.pool.query(`SELECT id, full_name FROM users WHERE role = 'FRANCHISE' AND is_active = TRUE`);
        res.json(result.rows);
    }
    catch (error) {
        console.error('Error fetching franchises:', error);
        res.status(500).json({ error: 'Error del servidor al obtener franquicias.' });
    }
});
exports.getFranchises = getFranchises;
// ============================================================
// 🔥 NUEVO: Endpoint PÚBLICO para el selector de dueño en /register
// Devuelve los dueños activos (no bloqueados) con id, business_name, slug.
// ============================================================
const getPublicOwners = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const result = yield index_1.pool.query(`SELECT id, business_name, slug
             FROM owners
             WHERE is_active = TRUE AND is_blocked = FALSE
             ORDER BY business_name ASC`);
        res.json({ owners: result.rows });
    }
    catch (error) {
        console.error('Error fetching public owners:', error);
        res.status(500).json({ error: 'Error del servidor al obtener dueños.' });
    }
});
exports.getPublicOwners = getPublicOwners;
