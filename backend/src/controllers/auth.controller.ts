import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { pool } from '../index';
import { sendWelcomeEmail, sendPasswordRecoveryEmail } from '../services/email.service';
import { applyNewUserBonus } from '../services/promotion.service';
import { v4 as uuidv4 } from 'uuid';
import { AuthRequest } from '../middlewares/auth.middleware';

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretjwtkey_tiempos_prod_2026';

export const registerUser = async (req: Request, res: Response) => {
    const { 
        full_name, national_id, phone_number, email, 
        date_of_birth, password, role = 'CUSTOMER', 
        franchise_id, agent_id,
        owner_slug, owner_id
    } = req.body;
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
        let resolvedOwnerId: string | null = null;

        if (owner_id) {
            const oRes = await pool.query(
                `SELECT id FROM owners WHERE id = $1 AND is_active = TRUE LIMIT 1`,
                [owner_id]
            );
            if (oRes.rows.length === 0) {
                return res.status(400).json({ error: 'El dueño seleccionado no existe o no está activo.' });
            }
            resolvedOwnerId = oRes.rows[0].id;
        } else if (owner_slug) {
            const oRes = await pool.query(
                `SELECT id FROM owners WHERE slug = $1 AND is_active = TRUE LIMIT 1`,
                [owner_slug]
            );
            if (oRes.rows.length === 0) {
                return res.status(400).json({ error: 'El dueño seleccionado no existe o no está activo.' });
            }
            resolvedOwnerId = oRes.rows[0].id;
        } else {
            const oRes = await pool.query(
                `SELECT id FROM owners WHERE slug = 'principal' LIMIT 1`
            );
            if (oRes.rows.length > 0) {
                resolvedOwnerId = oRes.rows[0].id;
            }
        }

        const saltRounds = 10;
        const password_hash = await bcrypt.hash(password, saltRounds);

        const result = await pool.query(
            `INSERT INTO users (
                full_name, national_id, phone_number, email, date_of_birth,
                password_hash, role, franchise_id, agent_id, commission_percentage, owner_id
             ) 
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) 
             RETURNING id, role, email, full_name, owner_id`,
            [
                full_name, national_id, phone_number, email, date_of_birth,
                password_hash, role, franchise_id, agent_id,
                role === 'SELLER' ? 10.00 : 0.00,
                resolvedOwnerId
            ]
        );

        const newUser = result.rows[0];
        console.log(`Usuario creado ID: ${newUser.id} (owner_id=${newUser.owner_id})`);

        if (newUser.role !== 'SELLER') {
            await pool.query(
                `INSERT INTO wallets (user_id, balance) VALUES ($1, $2)`,
                [newUser.id, 0.00]
            );
        }

        try {
            await sendWelcomeEmail(newUser.email, newUser.full_name);
        } catch (mailErr) {
            console.warn('Error enviando correo de bienvenida:', mailErr);
        }

        try {
            await applyNewUserBonus(newUser.id);
        } catch (bonusErr) {
            console.warn('Error aplicando bono de bienvenida:', bonusErr);
        }

        const token = jwt.sign(
            { 
                id: newUser.id, 
                role: newUser.role, 
                is_master: false,
                franchise_id: franchise_id || null,
                agent_id: agent_id || null,
                owner_id: newUser.owner_id || null
            },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.status(201).json({
            message: 'Usuario registrado exitosamente',
            user: newUser,
            token
        });
    } catch (error: any) {
        console.error('Registration error details:', error);
        if (error.code === '23505') {
            let field = 'ID, email o teléfono';
            if (error.detail.includes('email')) field = 'correo electrónico';
            if (error.detail.includes('national_id')) field = 'cédula/identificación';
            if (error.detail.includes('phone_number')) field = 'número de teléfono';
            return res.status(409).json({ error: `Ya existe un usuario con este ${field}.` });
        }
        res.status(500).json({ error: 'Error interno del servidor al registrar usuario.' });
    }
};

export const loginUser = async (req: Request, res: Response) => {
    const { email, password } = req.body;
    console.log(`Intento de login para: ${email}`);

    try {
        const trimmedEmail = email.trim().toLowerCase();
        console.log(`Buscando usuario con email (trimmed/lower): '${trimmedEmail}'`);
        
        const result = await pool.query(
            `SELECT * FROM users WHERE LOWER(TRIM(email)) = $1 AND is_active = TRUE`,
            [trimmedEmail]
        );

        console.log(`Cuentas encontradas: ${result.rows.length}`);

        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Credenciales inválidas o cuenta inactiva.' });
        }

        const user = result.rows[0];
        console.log(`Usuario encontrado: ${user.full_name} (${user.role})`);
        console.log(`Email en BD: '${user.email}'`);

        const passwordMatch = await bcrypt.compare(password, user.password_hash);
        console.log(`¿Contraseña coincide?: ${passwordMatch}`);

        if (!passwordMatch) {
            return res.status(401).json({ error: 'Credenciales inválidas.' });
        }

        const token = jwt.sign(
            { 
                id: user.id, 
                role: user.role, 
                is_master: user.is_master || false,
                permissions: user.permissions || [],
                franchise_id: user.franchise_id, 
                agent_id: user.agent_id,
                owner_id: user.owner_id || null
            }, 
            JWT_SECRET, 
            { expiresIn: '24h' }
        );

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
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Error interno del servidor al iniciar sesión.' });
    }
};

export const logoutUser = async (req: AuthRequest, res: Response) => {
    const userId = req.user?.id;
    try {
        await pool.query(
            `UPDATE users SET session_token = NULL, session_created_at = NULL WHERE id = $1`,
            [userId]
        );
        res.json({ message: 'Sesión cerrada correctamente' });
    } catch (error) {
        console.error('Logout error:', error);
        res.status(500).json({ error: 'Error al cerrar sesión' });
    }
};

export const forgotPassword = async (req: Request, res: Response) => {
    const { email } = req.body;
    try {
        const result = await pool.query(`SELECT id, email FROM users WHERE email = $1`, [email]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado.' });
        }
        
        const user = result.rows[0];
        const resetToken = jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '1h' });
        
        const resetLink = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;
        
        await sendPasswordRecoveryEmail(user.email, resetLink);
        
        res.json({ message: 'Correo de recuperación enviado exitosamente.' });
    } catch (error) {
        console.error('Error in forgotPassword:', error);
        res.status(500).json({ error: 'Error del servidor al solicitar recuperación.' });
    }
};

export const resetPassword = async (req: Request, res: Response) => {
    const { token, newPassword } = req.body;
    try {
        const decoded = jwt.verify(token, JWT_SECRET) as { id: string };
        const password_hash = await bcrypt.hash(newPassword, 10);
        
        await pool.query(
            `UPDATE users SET password_hash = $1 WHERE id = $2`, 
            [password_hash, decoded.id]
        );
        
        res.json({ message: 'Contraseña restablecida exitosamente.' });
    } catch (error) {
        console.error('Error in resetPassword:', error);
        res.status(400).json({ error: 'Enlace inválido o expirado.' });
    }
};

export const getFranchises = async (req: Request, res: Response) => {
    try {
        const result = await pool.query(
            `SELECT id, full_name FROM users WHERE role = 'FRANCHISE' AND is_active = TRUE`
        );
        res.json(result.rows);
    } catch (error) {
        console.error('Error fetching franchises:', error);
        res.status(500).json({ error: 'Error del servidor al obtener franquicias.' });
    }
};

// ============================================================
// 🔥 NUEVO: Endpoint PÚBLICO para el selector de dueño en /register
// Devuelve los dueños activos (no bloqueados) con id, business_name, slug.
// ============================================================
export const getPublicOwners = async (req: Request, res: Response) => {
    try {
        const result = await pool.query(
            `SELECT id, business_name, slug
             FROM owners
             WHERE is_active = TRUE AND is_blocked = FALSE
             ORDER BY business_name ASC`
        );
        res.json({ owners: result.rows });
    } catch (error) {
        console.error('Error fetching public owners:', error);
        res.status(500).json({ error: 'Error del servidor al obtener dueños.' });
    }
};