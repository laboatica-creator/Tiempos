import { pool } from '../database/db';

// ============================================================
// 🔥 MULTI-TENANT: SERVICIO DE COBRO (BILLING)
// - Corte: día 25 de cada mes
// - Vencimiento: día 1 del mes siguiente
// - Bloqueo: día 7 del mes siguiente (6 días después del vencimiento)
// ============================================================

/**
 * Obtiene la fecha actual en Costa Rica como { year, month, day }.
 */
const getCostaRicaDate = () => {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Costa_Rica',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(now);

  const get = (type: string) => parts.find(p => p.type === type)?.value || '';
  return {
    year: parseInt(get('year')),
    month: parseInt(get('month')),
    day: parseInt(get('day'))
  };
};

/**
 * Formatea una fecha como YYYY-MM-DD.
 */
const fmt = (y: number, m: number, d: number) => {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

/**
 * Devuelve el período de facturación actual:
 * - period_start: día 25 del mes anterior
 * - period_end: día 24 del mes actual
 * - billing_date: día 25 del mes actual (hoy)
 * - due_date: día 1 del mes siguiente
 */
const getCurrentBillingPeriod = () => {
  const { year, month, day } = getCostaRicaDate();

  // Período: 25 del mes anterior → 24 del mes actual
  let prevYear = year;
  let prevMonth = month - 1;
  if (prevMonth === 0) {
    prevMonth = 12;
    prevYear = year - 1;
  }

  const period_start = fmt(prevYear, prevMonth, 25);
  const period_end = fmt(year, month, 24);
  const billing_date = fmt(year, month, 25);

  // Vencimiento: día 1 del mes siguiente
  let nextYear = year;
  let nextMonth = month + 1;
  if (nextMonth === 13) {
    nextMonth = 1;
    nextYear = year + 1;
  }
  const due_date = fmt(nextYear, nextMonth, 1);

  return { period_start, period_end, billing_date, due_date };
};

/**
 * Calcula y crea la factura del período para un dueño.
 * Si ya existe una factura para ese período, no la duplica.
 */
const createBillingForOwner = async (ownerId: string) => {
  const { period_start, period_end, billing_date, due_date } = getCurrentBillingPeriod();

  // Verificar si ya existe factura para este período
  const existing = await pool.query(
    `SELECT id FROM owner_billing 
     WHERE owner_id = $1 AND period_start = $2 AND period_end = $3`,
    [ownerId, period_start, period_end]
  );

  if (existing.rows.length > 0) {
    return { skipped: true };
  }

  // 1. Ventas brutas del período (bets no canceladas)
  const salesRes = await pool.query(
    `SELECT COALESCE(SUM(total_amount), 0) AS total
     FROM bets
     WHERE owner_id = $1
       AND status != 'CANCELLED'
       AND (created_at AT TIME ZONE 'America/Costa_Rica')::date BETWEEN $2 AND $3`,
    [ownerId, period_start, period_end]
  );
  const total_sales = parseFloat(salesRes.rows[0].total || 0);

  // 2. Premios pagados del período
  const prizesRes = await pool.query(
    `SELECT COALESCE(SUM(amount), 0) AS total
     FROM winnings
     WHERE owner_id = $1
       AND (created_at AT TIME ZONE 'America/Costa_Rica')::date BETWEEN $2 AND $3`,
    [ownerId, period_start, period_end]
  );
  const total_prizes = parseFloat(prizesRes.rows[0].total || 0);

  // 3. Jugadores registrados bajo este dueño (activos)
  const playersRes = await pool.query(
    `SELECT COUNT(*) AS count
     FROM users
     WHERE owner_id = $1 AND role = 'CUSTOMER' AND is_active = TRUE`,
    [ownerId]
  );
  const registered_players = parseInt(playersRes.rows[0].count || 0);

  // 4. Comisión y fee por jugador (leer de system_limits)
  const commissionLimit = await pool.query(`SELECT value FROM system_limits WHERE key = 'commission_percentage'`);
  const commission_percentage = commissionLimit.rows.length > 0
    ? parseFloat(commissionLimit.rows[0].value.value || 1.00)
    : 1.00;

  const playerFeeLimit = await pool.query(`SELECT value FROM system_limits WHERE key = 'per_player_fee'`);
  const per_player_fee = playerFeeLimit.rows.length > 0
    ? parseFloat(playerFeeLimit.rows[0].value.value || 100.00)
    : 100.00;

  const net_sales = total_sales - total_prizes;
  const commission_amount = total_sales * (commission_percentage / 100);
  const players_fee = registered_players * per_player_fee;
  const total_to_pay = commission_amount + players_fee;

  // 5. Insertar factura
  const insertRes = await pool.query(
    `INSERT INTO owner_billing (
      owner_id, period_start, period_end, billing_date, due_date,
      total_sales, total_prizes, net_sales,
      commission_percentage, commission_amount,
      registered_players, per_player_fee, players_fee,
      total_to_pay, status
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'PENDING')
    RETURNING *`,
    [
      ownerId, period_start, period_end, billing_date, due_date,
      total_sales, total_prizes, net_sales,
      commission_percentage, commission_amount,
      registered_players, per_player_fee, players_fee,
      total_to_pay
    ]
  );

  return { created: true, billing: insertRes.rows[0] };
};

/**
 * Ejecuta el corte mensual: crea facturas para todos los dueños activos.
 * Se llama el día 25 de cada mes.
 */
export const runMonthlyBilling = async () => {
  console.log('💰 [Billing] Ejecutando corte mensual...');

  try {
    const ownersRes = await pool.query(
      `SELECT id, business_name FROM owners WHERE is_active = TRUE`
    );

    let created = 0;
    let skipped = 0;

    for (const owner of ownersRes.rows) {
      try {
        const result = await createBillingForOwner(owner.id);
        if (result.created) {
          created++;
          console.log(`✅ [Billing] Factura creada para ${owner.business_name}`);
        } else if (result.skipped) {
          skipped++;
        }
      } catch (e: any) {
        console.error(`❌ [Billing] Error con dueño ${owner.business_name}:`, e.message);
      }
    }

    console.log(`💰 [Billing] Corte mensual completado: ${created} creadas, ${skipped} ya existían`);
  } catch (error) {
    console.error('❌ [Billing] Error en corte mensual:', error);
  }
};

/**
 * Marca facturas vencidas (due_date < hoy) que sigan PENDING.
 * Se llama el día 1 de cada mes (informativo).
 */
export const markOverdueBillings = async () => {
  console.log('⏰ [Billing] Marcando facturas vencidas...');

  try {
    const { year, month, day } = getCostaRicaDate();
    const today = fmt(year, month, day);

    const result = await pool.query(
      `UPDATE owner_billing
       SET status = 'OVERDUE'
       WHERE status = 'PENDING' AND due_date < $1
       RETURNING id, owner_id`,
      [today]
    );

    console.log(`⏰ [Billing] ${result.rows.length} facturas marcadas como OVERDUE`);
  } catch (error) {
    console.error('❌ [Billing] Error marcando vencidas:', error);
  }
};

/**
 * Bloquea dueños con facturas vencidas hace más de 6 días.
 * Se llama el día 7 de cada mes.
 */
export const blockDelinquentOwners = async () => {
  console.log('🚫 [Billing] Bloqueando dueños morosos...');

  try {
    const { year, month, day } = getCostaRicaDate();
    const today = fmt(year, month, day);

    // Facturas PENDING u OVERDUE con due_date < hoy - 6 días
    const overdueRes = await pool.query(
      `SELECT DISTINCT owner_id
       FROM owner_billing
       WHERE status IN ('PENDING', 'OVERDUE')
         AND due_date < ($1::date - INTERVAL '6 days')`,
      [today]
    );

    let blocked = 0;

    for (const row of overdueRes.rows) {
      const ownerId = row.owner_id;

      // Verificar si ya está bloqueado
      const ownerRes = await pool.query(
        `SELECT is_blocked FROM owners WHERE id = $1`,
        [ownerId]
      );

      if (ownerRes.rows.length === 0 || ownerRes.rows[0].is_blocked) {
        continue;
      }

      await pool.query(
        `UPDATE owners
         SET is_blocked = TRUE,
             blocked_reason = 'Factura vencida sin pago (más de 6 días)',
             blocked_at = NOW(),
             updated_at = NOW()
         WHERE id = $1`,
        [ownerId]
      );

      blocked++;
      console.log(`🚫 [Billing] Dueño ${ownerId} bloqueado por morosidad`);
    }

    console.log(`🚫 [Billing] ${blocked} dueños bloqueados`);
  } catch (error) {
    console.error('❌ [Billing] Error bloqueando morosos:', error);
  }
};

/**
 * Función principal que se ejecuta cada hora desde el cron.
 * Verifica el día actual en Costa Rica y ejecuta la tarea correspondiente.
 */
export const runBillingChecks = async () => {
  const { day } = getCostaRicaDate();

  if (day === 25) {
    await runMonthlyBilling();
  }

  if (day === 1) {
    await markOverdueBillings();
  }

  if (day === 7) {
    await blockDelinquentOwners();
  }
};

/**
 * Setup del cron de billing: ejecuta runBillingChecks cada hora.
 * Se llama desde index.ts (junto a setupCronJobs).
 */
export const setupBillingCron = () => {
  // Ejecutar cada hora
  setInterval(async () => {
    try {
      await runBillingChecks();
    } catch (e: any) {
      console.error('❌ [Billing] Error en cron:', e.message);
    }
  }, 60 * 60 * 1000); // 1 hora

  console.log('✅ [Billing] Cron de billing configurado (cada hora)');
};