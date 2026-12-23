import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretjwtkey_tiempos_prod_2026';

export interface AuthRequest extends Request {
    user?: {
        id: string;
        role: string;
        is_master: boolean;
        franchise_id?: string;
        agent_id?: string;
        owner_id?: string | null;
    };
    ownerId?: string | null;
}

export const authenticateJWT = (req: AuthRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.split(' ')[1];

        jwt.verify(token, JWT_SECRET, async (err: any, decoded: any) => {
            if (err) {
                return res.status(403).json({ error: 'Token is not valid or has expired.' });
            }

            req.user = decoded;

            if (decoded && typeof decoded.owner_id !== 'undefined') {
                req.ownerId = decoded.owner_id || null;
                return next();
            }

            try {
                const { pool } = require('../index');
                const userRes = await pool.query(
                    'SELECT owner_id, role, is_master FROM users WHERE id = $1',
                    [decoded.id]
                );

                if (userRes.rows.length > 0) {
                    const u = userRes.rows[0];

                    if (u.role === 'ADMIN' && u.is_master) {
                        req.ownerId = null;
                    } else {
                        req.ownerId = u.owner_id || null;
                    }
                } else {
                    req.ownerId = null;
                }
            } catch (e) {
                console.error('[auth.middleware] Error resolviendo ownerId:', e);
                req.ownerId = null;
            }

            next();
        });
    } else {
        res.status(401).json({ error: 'Authorization header is missing or invalid.' });
    }
};

export const requireRole = (roles: string[]) => {
    return (req: AuthRequest, res: Response, next: NextFunction) => {
        if (!req.user) {
            return res.status(401).json({ error: 'User not authenticated.' });
        }
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ error: `Requires one of roles: ${roles.join(', ')}` });
        }
        next();
    };
};

export const requirePermission = (permission: string) => {
    return async (req: AuthRequest, res: Response, next: NextFunction) => {
        if (!req.user) {
            return res.status(401).json({ error: 'No autenticado.' });
        }

        // Superadmin total
        if (req.user.is_master) return next();

        // OWNER: dueño de negocio -> puede usar TODAS las herramientas administrativas
        // (sus datos se filtran por owner_id dentro de cada controller).
        if (req.user.role === 'OWNER') return next();

        // Franchise / Agent: como antes
        if (req.user.role === 'FRANCHISE' || req.user.role === 'AGENT') {
            return next();
        }

        if (req.user.role !== 'ADMIN') {
            return res.status(403).json({ error: 'No tienes permisos administrativos.' });
        }

        try {
            const { pool } = require('../index'); 
            const userRes = await pool.query('SELECT permissions, is_master FROM users WHERE id = $1', [req.user.id]);
            if (userRes.rows.length === 0) return res.status(404).json({ error: 'Usuario no encontrado.' });
            
            const user = userRes.rows[0];
            if (user.is_master) return next();
            
            const perms = Array.isArray(user.permissions) ? user.permissions : [];
            if (!perms.includes(permission)) {
                return res.status(403).json({ error: `Acceso denegado: Se requiere módulo de ${permission}.` });
            }
            next();
        } catch (e) {
            console.error(e);
            res.status(500).json({ error: 'Error de servidor verificando permisos.' });
        }
    };
};