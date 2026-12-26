import rateLimit from 'express-rate-limit';

// 🔥 RATE LIMITING GLOBAL: 300 peticiones por IP cada 15 min
export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas peticiones. Intenta de nuevo en unos minutos.' }
});

// 🔥 LOGIN: 10 intentos fallidos por IP + email cada 15 min
// Keyea por IP + email para que un ataque a una cuenta no bloquee a otras
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req: any) => {
    const email = String(req.body?.email || '').toLowerCase().trim();
    const ip = req.ip || req.connection?.remoteAddress || 'unknown';
    return `${ip}:${email}`;
  },
  message: { error: 'Demasiados intentos de inicio de sesión para esta cuenta. Intenta de nuevo en 15 minutos.' }
});

// 🔥 APUESTAS: 30 por IP cada minuto
export const betLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas apuestas en poco tiempo. Espera un momento.' }
});

// 🔥 REGISTRO: 5 registros por IP cada hora
export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados registros desde esta IP. Intenta más tarde.' }
});

// 🔥 RECUPERACIÓN DE CONTRASEÑA: 5 solicitudes por IP + email cada hora
export const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: any) => {
    const email = String(req.body?.email || '').toLowerCase().trim();
    const ip = req.ip || req.connection?.remoteAddress || 'unknown';
    return `${ip}:${email}`;
  },
  message: { error: 'Demasiadas solicitudes de recuperación. Intenta más tarde.' }
});