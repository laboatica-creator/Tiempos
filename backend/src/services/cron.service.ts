import cron from 'node-cron';
import { pool } from '../database/db';

const TICA_TIMES = ['13:00:00', '16:30:00', '19:30:00'];
const NICA_TIMES = ['11:00:00', '15:00:00', '18:00:00', '21:00:00'];
const PANAMA_TIMES = ['13:00:00'];
const DOMINICANA_TIMES_WEEK = ['12:30:00', '18:30:00'];
const DOMINICANA_TIMES_SUNDAY = ['12:30:00', '15:30:00'];
const CTZ = 'America/Costa_Rica';

export const generateDrawsForNextDays = async (days: number = 7) => {
  console.log(`[CRON] Generando sorteos para los próximos ${days} días...`);
  try {
    // 🔥 Multi-tenant: obtener todos los dueños activos (no bloqueados)
    const ownersRes = await pool.query(
      `SELECT id FROM owners WHERE is_active = TRUE AND is_blocked = FALSE`
    );
    const owners = ownersRes.rows.map((r: any) => r.id);

    if (owners.length === 0) {
      console.log('[CRON] No hay dueños activos. No se generan sorteos.');
      return;
    }

    console.log(`[CRON] Generando para ${owners.length} dueño(s) activo(s)`);

    for (let i = 0; i < days; i++) {
        const date = new Date();
        date.setDate(date.getDate() + i);
        const dateStr = new Intl.DateTimeFormat('en-CA', { timeZone: CTZ }).format(date);
        const dayOfWeek = new Date(dateStr + 'T12:00:00-06:00').getDay();
        
        for (const ownerId of owners) {
            for (const time of TICA_TIMES) {
                await createIfNotExists('TICA', dateStr, time, ownerId);
            }
            for (const time of NICA_TIMES) {
                await createIfNotExists('NICA', dateStr, time, ownerId);
            }
            
            if (dayOfWeek === 0 || dayOfWeek === 3) {
                for (const time of PANAMA_TIMES) {
                    await createIfNotExists('PANAMA', dateStr, time, ownerId);
                }
            }

            if (dayOfWeek === 0) {
                for (const time of DOMINICANA_TIMES_SUNDAY) {
                    await createIfNotExists('DOMINICANA', dateStr, time, ownerId);
                }
            } else {
                for (const time of DOMINICANA_TIMES_WEEK) {
                    await createIfNotExists('DOMINICANA', dateStr, time, ownerId);
                }
            }
        }
    }
    console.log('[CRON] Generación de sorteos completada');
  } catch (error) { 
    console.error('[CRON] Error generando sorteos:', error); 
  }
};

const createIfNotExists = async (lottery: string, date: string, time: string, ownerId: string) => {
    try {
        const exists = await pool.query(
            'SELECT id FROM draws WHERE lottery_type = $1 AND draw_date = $2 AND draw_time = $3 AND owner_id = $4', 
            [lottery, date, time, ownerId]
        );
        if (exists.rows.length === 0) {
            await pool.query(
                `INSERT INTO draws (lottery_type, draw_date, draw_time, status, min_bet, max_bet, max_exposure_limit, owner_id) 
                 VALUES ($1, $2, $3, 'OPEN', 100, 20000, 50000, $4)`, 
                [lottery, date, time, ownerId]
            );
            console.log(`[CRON] Sorteo creado: ${lottery} ${date} ${time} (owner ${ownerId.slice(0, 8)})`);
        }
    } catch (error) {
        console.error(`[CRON] Error creando sorteo ${lottery} ${date} ${time}:`, error);
    }
};

const closeExpiredDraws = async () => {
    try {
        const now = new Date();
        const today = new Intl.DateTimeFormat('en-CA', { timeZone: CTZ }).format(now);
        const currentTime = new Intl.DateTimeFormat('en-GB', { timeZone: CTZ, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(now);
        
        const result = await pool.query(
            `UPDATE draws SET status = 'CLOSED' 
             WHERE status = 'OPEN' 
               AND (draw_date < $1 OR (draw_date = $1 AND draw_time < $2))
             RETURNING id, lottery_type, draw_date, draw_time`,
            [today, currentTime]
        );
        
        if (result.rows.length > 0) {
            console.log(`[CRON] Cerrados ${result.rows.length} sorteos vencidos`);
        }
    } catch (error) {
        console.error('[CRON] Error cerrando sorteos:', error);
    }
};

export const setupCronJobs = () => {
    cron.schedule('0 * * * *', () => {
        console.log('[CRON] Ejecutando generación programada de sorteos...');
        generateDrawsForNextDays(7);
    }, { timezone: CTZ });
    
    cron.schedule('* * * * *', () => {
        closeExpiredDraws();
    }, { timezone: CTZ });
    
    generateDrawsForNextDays(14);
    
    console.log('✅ [CRON] Cron jobs inicializados');
};