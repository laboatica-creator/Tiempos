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
exports.runMigrations = void 0;
const db_1 = require("./db");
/**
 * Executes comprehensive database migrations to ensure a 100% functional schema.
 */
const runMigrations = () => __awaiter(void 0, void 0, void 0, function* () {
    console.log('🔄 [Migration] Starting comprehensive system migration...');
    // 🔥 IMPORTANTE: ALTER TYPE ... ADD VALUE no puede ejecutarse dentro de una transacción.
    try {
        yield db_1.pool.query(`ALTER TYPE lottery_type ADD VALUE IF NOT EXISTS 'PANAMA'`);
        yield db_1.pool.query(`ALTER TYPE lottery_type ADD VALUE IF NOT EXISTS 'DOMINICANA'`);
        console.log('✅ [Migration] Enum lottery_type: PANAMA y DOMINICANA asegurados');
    }
    catch (e) {
        console.log('ℹ️ [Migration] lottery_type aún no existe (se creará más abajo con todos los valores)');
    }
    const client = yield db_1.pool.connect();
    try {
        yield client.query('BEGIN');
        // 1. Ensure Extensions
        yield client.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
        yield client.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');
        // 2. Enum Types
        const types = [
            { name: 'user_role', values: ["'CUSTOMER'", "'AGENT'", "'FRANCHISE'", "'ADMIN'", "'SELLER'", "'OWNER'"] },
            { name: 'lottery_type', values: ["'TICA'", "'NICA'", "'PANAMA'", "'DOMINICANA'"] },
            { name: 'draw_status', values: ["'OPEN'", "'CLOSED'", "'FINISHED'", "'CANCELLED'"] },
            { name: 'tx_type', values: ["'DEPOSIT'", "'BET'", "'WIN'", "'WITHDRAW'", "'COMMISSION'", "'REFUND'", "'BONUS'"] }
        ];
        for (const type of types) {
            const checkType = yield client.query(`SELECT 1 FROM pg_type WHERE typname = '${type.name}'`);
            if (checkType.rowCount === 0) {
                yield client.query(`CREATE TYPE ${type.name} AS ENUM (${type.values.join(', ')})`);
                console.log(`✅ [Migration] Type ${type.name} created`);
            }
            else {
                for (const value of type.values) {
                    try {
                        yield client.query(`ALTER TYPE ${type.name} ADD VALUE IF NOT EXISTS ${value}`);
                    }
                    catch (e) { }
                }
            }
        }
        // 3. Tables and Columns
        // USERS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        role user_role NOT NULL DEFAULT 'CUSTOMER',
        full_name VARCHAR(255) NOT NULL,
        national_id VARCHAR(50) UNIQUE NOT NULL,
        phone_number VARCHAR(20) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE,
        date_of_birth DATE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        is_master BOOLEAN DEFAULT FALSE,
        permissions JSONB DEFAULT '[]',
        franchise_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
        agent_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
        is_active BOOLEAN DEFAULT TRUE,
        commission_percentage DECIMAL(5, 2) DEFAULT 0.00,
        daily_sales DECIMAL(15, 2) DEFAULT 0.00,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
        yield client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_master BOOLEAN DEFAULT FALSE`);
        yield client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '[]'`);
        yield client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS commission_percentage DECIMAL(5, 2) DEFAULT 0.00`);
        yield client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS daily_sales DECIMAL(15, 2) DEFAULT 0.00`);
        console.log('✅ [Migration] Table users ensured');
        // WALLETS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS wallets (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        balance DECIMAL(15, 2) DEFAULT 0.00,
        bonus_balance DECIMAL(15, 2) DEFAULT 0.00,
        total_deposits DECIMAL(15, 2) DEFAULT 0.00,
        total_bets DECIMAL(15, 2) DEFAULT 0.00,
        total_winnings DECIMAL(15, 2) DEFAULT 0.00,
        total_commissions DECIMAL(15, 2) DEFAULT 0.00,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
        yield client.query(`ALTER TABLE wallets ADD COLUMN IF NOT EXISTS bonus_balance DECIMAL(15, 2) DEFAULT 0.00`);
        console.log('✅ [Migration] Table wallets ensured');
        // DRAWS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS draws (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        lottery_type lottery_type NOT NULL,
        draw_date DATE NOT NULL,
        draw_time TIME NOT NULL,
        status draw_status DEFAULT 'OPEN',
        winning_number VARCHAR(2) NULL,
        max_exposure_limit DECIMAL(15, 2) DEFAULT 50000.00,
        min_bet DECIMAL(12, 2) DEFAULT 100.00,
        max_bet DECIMAL(12, 2) DEFAULT 20000.00,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS max_exposure_limit DECIMAL(15, 2) DEFAULT 50000.00`);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS min_bet DECIMAL(12, 2) DEFAULT 100.00`);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS max_bet DECIMAL(12, 2) DEFAULT 20000.00`);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS is_settled BOOLEAN DEFAULT FALSE`);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS settled_at TIMESTAMP`);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS winner_set_by UUID REFERENCES users(id)`);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS winner_set_at TIMESTAMP`);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS winner_modified_by UUID REFERENCES users(id)`);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS winner_modified_at TIMESTAMP`);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS description TEXT`);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS is_extraordinary BOOLEAN DEFAULT FALSE`);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS price_per_number DECIMAL(12, 2) NULL`);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS prize_count INTEGER DEFAULT 1`);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS prize_description_1 TEXT`);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS prize_description_2 TEXT`);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS prize_description_3 TEXT`);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS winning_number_2 VARCHAR(2) NULL`);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS winning_number_3 VARCHAR(2) NULL`);
        yield client.query(`ALTER TABLE draws ADD COLUMN IF NOT EXISTS owner_id UUID NULL REFERENCES owners(id) ON DELETE SET NULL`);
        console.log('✅ [Migration] Table draws ensured');
        // 🧹 Limpieza: borrar sorteos viejos con horarios anteriores (NICA 12:00 y TICA 16:00)
        const cleanupNica = yield client.query(`
      DELETE FROM draws
      WHERE lottery_type = 'NICA' AND draw_time = '12:00:00'
        AND draw_date >= CURRENT_DATE
        AND status IN ('OPEN', 'CLOSED')
        AND NOT EXISTS (SELECT 1 FROM bets WHERE bets.draw_id = draws.id)
    `);
        const cleanupTica = yield client.query(`
      DELETE FROM draws
      WHERE lottery_type = 'TICA' AND draw_time = '16:00:00'
        AND draw_date >= CURRENT_DATE
        AND status IN ('OPEN', 'CLOSED')
        AND NOT EXISTS (SELECT 1 FROM bets WHERE bets.draw_id = draws.id)
    `);
        console.log(`🧹 [Migration] Sorteos viejos eliminados: NICA 12:00 (${cleanupNica.rowCount}), TICA 16:00 (${cleanupTica.rowCount})`);
        // BETS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS bets (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL REFERENCES users(id),
        draw_id UUID NOT NULL REFERENCES draws(id),
        seller_id UUID NULL REFERENCES users(id),
        total_amount DECIMAL(15, 2) NOT NULL,
        bonus_amount DECIMAL(15, 2) DEFAULT 0.00,
        commission_amount DECIMAL(15, 2) DEFAULT 0.00,
        agent_commission DECIMAL(15, 2) DEFAULT 0.00,
        payment_method VARCHAR(20) DEFAULT 'wallet',
        prize_amount DECIMAL(15, 2) DEFAULT 0.00,
        prize_paid BOOLEAN DEFAULT FALSE,
        prize_paid_at TIMESTAMP WITH TIME ZONE NULL,
        status VARCHAR(20) DEFAULT 'ACTIVE',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
        yield client.query(`ALTER TABLE bets ADD COLUMN IF NOT EXISTS commission_amount DECIMAL(15, 2) DEFAULT 0.00`);
        yield client.query(`ALTER TABLE bets ADD COLUMN IF NOT EXISTS bonus_amount DECIMAL(15, 2) DEFAULT 0.00`);
        yield client.query(`ALTER TABLE bets ADD COLUMN IF NOT EXISTS agent_commission DECIMAL(15, 2) DEFAULT 0.00`);
        yield client.query(`ALTER TABLE bets ADD COLUMN IF NOT EXISTS seller_id UUID NULL REFERENCES users(id)`);
        yield client.query(`ALTER TABLE bets ADD COLUMN IF NOT EXISTS payment_method VARCHAR(20) DEFAULT 'wallet'`);
        yield client.query(`ALTER TABLE bets ADD COLUMN IF NOT EXISTS prize_amount DECIMAL(15, 2) DEFAULT 0.00`);
        yield client.query(`ALTER TABLE bets ADD COLUMN IF NOT EXISTS prize_paid BOOLEAN DEFAULT FALSE`);
        yield client.query(`ALTER TABLE bets ADD COLUMN IF NOT EXISTS prize_paid_at TIMESTAMP WITH TIME ZONE NULL`);
        console.log('✅ [Migration] Table bets ensured');
        // SELLER LIQUIDATIONS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS seller_liquidations (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        seller_id UUID NOT NULL REFERENCES users(id),
        admin_id UUID NOT NULL REFERENCES users(id),
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        total_sales DECIMAL(15, 2) NOT NULL,
        total_prizes DECIMAL(15, 2) NOT NULL,
        commission_percentage DECIMAL(5, 2) NOT NULL,
        commission_amount DECIMAL(15, 2) NOT NULL,
        net_amount DECIMAL(15, 2) NOT NULL,
        status VARCHAR(20) DEFAULT 'pending',
        paid_at TIMESTAMP WITH TIME ZONE NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
        console.log('✅ [Migration] Table seller_liquidations ensured');
        // BET ITEMS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS bet_items (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        bet_id UUID NOT NULL REFERENCES bets(id) ON DELETE CASCADE,
        number VARCHAR(2) NOT NULL,
        amount DECIMAL(15, 2) NOT NULL,
        prize DECIMAL(15, 2) DEFAULT 0.00,
        status VARCHAR(20) DEFAULT 'PENDING'
      )
    `);
        console.log('✅ [Migration] Table bet_items ensured');
        // SINPE DEPOSITS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS sinpe_deposits (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL REFERENCES users(id),
        amount DECIMAL(15, 2) NOT NULL,
        reference_number VARCHAR(100) UNIQUE NOT NULL,
        receipt_hash VARCHAR(64) UNIQUE NULL,
        sender_name VARCHAR(255) NULL,
        method_type VARCHAR(20) DEFAULT 'SINPE',
        status VARCHAR(20) DEFAULT 'PENDING',
        approved_by UUID NULL REFERENCES users(id),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
        yield client.query(`ALTER TABLE sinpe_deposits ADD COLUMN IF NOT EXISTS bank_name VARCHAR(100) NULL`);
        yield client.query(`ALTER TABLE sinpe_deposits ADD COLUMN IF NOT EXISTS processed_at TIMESTAMP WITH TIME ZONE NULL`);
        yield client.query(`ALTER TABLE sinpe_deposits ADD COLUMN IF NOT EXISTS telefono_emisor VARCHAR(20)`);
        yield client.query(`ALTER TABLE sinpe_deposits ADD COLUMN IF NOT EXISTS telefono_receptor VARCHAR(20)`);
        yield client.query(`ALTER TABLE sinpe_deposits ADD COLUMN IF NOT EXISTS nombre_emisor VARCHAR(100)`);
        yield client.query(`ALTER TABLE sinpe_deposits ADD COLUMN IF NOT EXISTS nombre_receptor VARCHAR(100)`);
        yield client.query(`ALTER TABLE sinpe_deposits ADD COLUMN IF NOT EXISTS concepto VARCHAR(200)`);
        yield client.query(`ALTER TABLE sinpe_deposits ADD COLUMN IF NOT EXISTS banco_detectado VARCHAR(50)`);
        yield client.query(`ALTER TABLE sinpe_deposits ADD COLUMN IF NOT EXISTS ocr_texto_completo TEXT`);
        yield client.query(`ALTER TABLE sinpe_deposits ADD COLUMN IF NOT EXISTS third_party_alert BOOLEAN DEFAULT FALSE`);
        console.log('✅ [Migration] Table sinpe_deposits ensured');
        // WITHDRAWAL REQUESTS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS withdrawal_requests (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL REFERENCES users(id),
        amount DECIMAL(15, 2) NOT NULL,
        method VARCHAR(20) NOT NULL,
        details TEXT,
        status VARCHAR(20) DEFAULT 'PENDING',
        processed_by UUID NULL REFERENCES users(id),
        admin_notes TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
        console.log('✅ [Migration] Table withdrawal_requests ensured');
        // WINNINGS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS winnings (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        bet_item_id UUID NOT NULL REFERENCES bet_items(id),
        user_id UUID NOT NULL REFERENCES users(id),
        draw_id UUID NOT NULL REFERENCES draws(id),
        amount DECIMAL(15, 2) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
        console.log('✅ [Migration] Table winnings ensured');
        // COMMISSIONS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS commissions (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL REFERENCES users(id),
        bet_id UUID NOT NULL REFERENCES bets(id),
        amount DECIMAL(15, 2) NOT NULL,
        type VARCHAR(20) DEFAULT 'SALE',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
        console.log('✅ [Migration] Table commissions ensured');
        // NOTIFICATIONS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        type VARCHAR(50) DEFAULT 'SYSTEM',
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
        console.log('✅ [Migration] Table notifications ensured');
        // SYSTEM SETTINGS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS system_settings (
        key VARCHAR(100) PRIMARY KEY,
        value JSONB NOT NULL,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
        console.log('✅ [Migration] Table system_settings ensured');
        // USER SESSIONS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS user_sessions (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL REFERENCES users(id),
        ip_address VARCHAR(45),
        user_agent TEXT,
        last_activity TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
        console.log('✅ [Migration] Table user_sessions ensured');
        // AUDIT LOGS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID REFERENCES users(id),
        action VARCHAR(255) NOT NULL,
        table_name VARCHAR(100),
        record_id UUID,
        old_data JSONB,
        new_data JSONB,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
        console.log('✅ [Migration] Table audit_logs ensured');
        // ADMIN LOGS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS admin_logs (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        admin_id UUID NOT NULL REFERENCES users(id),
        action VARCHAR(255) NOT NULL,
        details JSONB,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
        console.log('✅ [Migration] Table admin_logs ensured');
        // PAYMENT METHODS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS payment_methods (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NULL REFERENCES users(id) ON DELETE CASCADE,
        type VARCHAR(20) DEFAULT 'SINPE',
        bank_name VARCHAR(100),
        phone_number VARCHAR(20),
        account_number VARCHAR(50),
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
        yield client.query(`ALTER TABLE payment_methods ADD COLUMN IF NOT EXISTS bank_name VARCHAR(100)`);
        yield client.query(`ALTER TABLE payment_methods ADD COLUMN IF NOT EXISTS phone_number VARCHAR(20)`);
        yield client.query(`ALTER TABLE payment_methods ADD COLUMN IF NOT EXISTS account_number VARCHAR(50)`);
        yield client.query(`ALTER TABLE payment_methods ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true`);
        yield client.query(`ALTER TABLE payment_methods ADD COLUMN IF NOT EXISTS type VARCHAR(20) DEFAULT 'SINPE'`);
        yield client.query(`ALTER TABLE payment_methods ALTER COLUMN user_id DROP NOT NULL`);
        yield client.query(`
      INSERT INTO payment_methods (bank_name, phone_number, type) VALUES
      ('Banco Nacional', '1234-5678', 'SINPE'),
      ('Banco de Costa Rica', '8765-4321', 'SINPE'),
      ('BAC San José', '1122-3344', 'SINPE')
      ON CONFLICT DO NOTHING
    `);
        console.log('✅ [Migration] Table payment_methods ensured');
        // CARDS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS cards (
        id SERIAL PRIMARY KEY,
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        card_number_masked VARCHAR(20),
        card_type VARCHAR(20),
        expiry_month INTEGER,
        expiry_year INTEGER,
        holder_name VARCHAR(100),
        is_default BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);
        console.log('✅ [Migration] Table cards ensured');
        // ANNOUNCEMENTS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS announcements (
        id SERIAL PRIMARY KEY,
        message TEXT NOT NULL,
        is_active BOOLEAN DEFAULT true,
        interval_seconds INTEGER DEFAULT 300,
        duration_seconds INTEGER DEFAULT 4,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);
        console.log('✅ [Migration] Table announcements ensured');
        // PROMOTIONS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS promotions (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        description TEXT,
        type VARCHAR(50) NOT NULL,
        bonus_amount DECIMAL(10,2) DEFAULT 0,
        trigger_condition JSONB,
        is_active BOOLEAN DEFAULT true,
        applied_count INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);
        console.log('✅ [Migration] Table promotions ensured');
        // PROMOTION APPLICATIONS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS promotion_applications (
        id SERIAL PRIMARY KEY,
        promotion_id INTEGER REFERENCES promotions(id) ON DELETE CASCADE,
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        amount DECIMAL(10,2),
        applied_at TIMESTAMP DEFAULT NOW()
      )
    `);
        console.log('✅ [Migration] Table promotion_applications ensured');
        // DRAW EXPOSURE
        yield client.query(`
      CREATE TABLE IF NOT EXISTS draw_exposure (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        draw_id UUID NOT NULL REFERENCES draws(id) ON DELETE CASCADE,
        number VARCHAR(2) NOT NULL,
        current_exposure DECIMAL(15, 2) DEFAULT 0.00,
        max_exposure DECIMAL(15, 2) DEFAULT 50000.00,
        is_closed BOOLEAN DEFAULT FALSE,
        UNIQUE(draw_id, number)
      )
    `);
        console.log('✅ [Migration] Table draw_exposure ensured');
        // WALLET TRANSACTIONS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS wallet_transactions (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        wallet_id UUID NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
        type tx_type NOT NULL,
        amount DECIMAL(15, 2) NOT NULL,
        description TEXT,
        reference_id UUID NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
        console.log('✅ [Migration] Table wallet_transactions ensured');
        // DRAW WINNER AUDIT
        yield client.query(`
      CREATE TABLE IF NOT EXISTS draw_winner_audit (
        id SERIAL PRIMARY KEY,
        draw_id UUID REFERENCES draws(id),
        old_winning_number VARCHAR(2),
        new_winning_number VARCHAR(2),
        changed_by UUID REFERENCES users(id),
        changed_at TIMESTAMP DEFAULT NOW(),
        reason TEXT
      )
    `);
        console.log('✅ [Migration] Table draw_winner_audit ensured');
        // ============================================================
        // 🔥 MULTI-TENANT (Fase 1 + Fase 2 piloto + Fase 3.1)
        // ============================================================
        // OWNERS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS owners (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        business_name VARCHAR(255) NOT NULL,
        slug VARCHAR(100) UNIQUE NOT NULL,
        is_active BOOLEAN DEFAULT TRUE,
        is_blocked BOOLEAN DEFAULT FALSE,
        blocked_reason TEXT,
        blocked_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
        console.log('✅ [Migration] Table owners ensured');
        // OWNER SETTINGS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS owner_settings (
        owner_id UUID PRIMARY KEY REFERENCES owners(id) ON DELETE CASCADE,
        payout_percentage DECIMAL(5,2) DEFAULT 90.00,
        min_bet DECIMAL(12,2) DEFAULT 100.00,
        max_bet_per_number DECIMAL(12,2) DEFAULT 20000.00,
        max_exposure_per_draw DECIMAL(15,2) DEFAULT 50000.00,
        close_minutes_before INTEGER DEFAULT 20,
        enabled_lotteries JSONB DEFAULT '["TICA","NICA"]',
        sinpe_numbers JSONB DEFAULT '[]',
        whatsapp_support VARCHAR(30),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
        console.log('✅ [Migration] Table owner_settings ensured');
        // DRAW NUMBER LIMITS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS draw_number_limits (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        owner_id UUID NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
        draw_id UUID NOT NULL REFERENCES draws(id) ON DELETE CASCADE,
        number VARCHAR(2) NOT NULL,
        max_amount DECIMAL(15,2) NOT NULL,
        current_amount DECIMAL(15,2) DEFAULT 0,
        UNIQUE(owner_id, draw_id, number)
      )
    `);
        console.log('✅ [Migration] Table draw_number_limits ensured');
        // OWNER BILLING
        yield client.query(`
      CREATE TABLE IF NOT EXISTS owner_billing (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        owner_id UUID NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
        period_start DATE NOT NULL,
        period_end DATE NOT NULL,
        billing_date DATE NOT NULL,
        due_date DATE NOT NULL,
        total_sales DECIMAL(15,2) NOT NULL DEFAULT 0,
        total_prizes DECIMAL(15,2) NOT NULL DEFAULT 0,
        net_sales DECIMAL(15,2) NOT NULL DEFAULT 0,
        commission_percentage DECIMAL(5,2) NOT NULL DEFAULT 1.00,
        commission_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
        registered_players INTEGER NOT NULL DEFAULT 0,
        per_player_fee DECIMAL(12,2) NOT NULL DEFAULT 100.00,
        players_fee DECIMAL(15,2) NOT NULL DEFAULT 0,
        total_to_pay DECIMAL(15,2) NOT NULL DEFAULT 0,
        status VARCHAR(20) DEFAULT 'PENDING',
        paid_at TIMESTAMPTZ,
        paid_by UUID REFERENCES users(id),
        notes TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
        console.log('✅ [Migration] Table owner_billing ensured');
        // SYSTEM LIMITS
        yield client.query(`
      CREATE TABLE IF NOT EXISTS system_limits (
        key VARCHAR(100) PRIMARY KEY,
        value JSONB NOT NULL,
        description TEXT,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
        console.log('✅ [Migration] Table system_limits ensured');
        yield client.query(`
      INSERT INTO system_limits (key, value, description) VALUES
      ('payout_percentage', '{"min":70,"max":95}'::jsonb, 'Porcentaje de pago permitido por dueño'),
      ('close_minutes_before', '{"min":5,"max":60}'::jsonb, 'Minutos de cierre antes del sorteo'),
      ('min_bet', '{"min":100,"max":10000}'::jsonb, 'Monto mínimo de apuesta por número'),
      ('max_bet_per_number', '{"min":1000,"max":100000}'::jsonb, 'Máximo por número por jugador'),
      ('max_exposure_per_draw', '{"min":10000,"max":5000000}'::jsonb, 'Máxima exposición por sorteo'),
      ('commission_percentage', '{"value":1.00}'::jsonb, 'Tu % de comisión sobre ventas brutas del dueño'),
      ('per_player_fee', '{"value":100.00}'::jsonb, 'Monto fijo mensual por jugador registrado bajo el dueño')
      ON CONFLICT (key) DO NOTHING
    `);
        console.log('✅ [Migration] system_limits initial values ensured');
        // 🔧 Fix: ampliar rangos de system_limits para permitir valores realistas
        yield client.query(`
      UPDATE system_limits
      SET value = '{"min": 1000, "max": 100000}'::jsonb, updated_at = NOW()
      WHERE key = 'max_bet_per_number'
    `);
        yield client.query(`
      UPDATE system_limits
      SET value = '{"min": 10000, "max": 5000000}'::jsonb, updated_at = NOW()
      WHERE key = 'max_exposure_per_draw'
    `);
        yield client.query(`
      UPDATE system_limits
      SET value = '{"min": 100, "max": 10000}'::jsonb, updated_at = NOW()
      WHERE key = 'min_bet'
    `);
        console.log('✅ [Migration] system_limits rangos ampliados');
        // users.owner_id
        yield client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS owner_id UUID NULL REFERENCES owners(id) ON DELETE SET NULL`);
        console.log('✅ [Migration] users.owner_id column ensured');
        // Admin user
        yield client.query(`
      INSERT INTO users (
        full_name, national_id, phone_number, email, date_of_birth,
        password_hash, role, is_active, permissions
      ) VALUES (
        'Jorge Lesli Veitch',
        '107550614',
        '50661487250',
        'laboatica@hotmail.com',
        '1969-09-14',
        '$2b$10$.WNR8tUtsbtiL5THQREkHOyKde6MEixAowCwaNlVADnSmLPPqifPm',
        'ADMIN',
        true,
        '["recharges","withdrawals","users","draws","reports","promotions","announcements","settings","sellers","bets"]'::jsonb
      )
      ON CONFLICT (email) DO UPDATE SET
        password_hash = EXCLUDED.password_hash,
        role = 'ADMIN',
        is_active = true,
        permissions = EXCLUDED.permissions
    `);
        console.log('✅ [Migration] Admin user ensured (password + permissions updated)');
        // Owner default + backfill
        const adminRes = yield client.query(`SELECT id FROM users WHERE email = 'laboatica@hotmail.com' LIMIT 1`);
        if (adminRes.rows.length > 0) {
            const adminUserId = adminRes.rows[0].id;
            yield client.query(`
        INSERT INTO owners (user_id, business_name, slug, is_active)
        VALUES ($1, 'Tiempos Pro (Principal)', 'principal', true)
        ON CONFLICT (user_id) DO UPDATE SET
          business_name = EXCLUDED.business_name,
          is_active = true,
          updated_at = NOW()
      `, [adminUserId]);
            const ownerRes = yield client.query(`SELECT id FROM owners WHERE user_id = $1 LIMIT 1`, [adminUserId]);
            if (ownerRes.rows.length > 0) {
                const ownerId = ownerRes.rows[0].id;
                yield client.query(`
          INSERT INTO owner_settings (owner_id)
          VALUES ($1)
          ON CONFLICT (owner_id) DO NOTHING
        `, [ownerId]);
                yield client.query(`UPDATE users SET owner_id = $1 WHERE owner_id IS NULL`, [ownerId]);
                // Backfill draws.owner_id al owner default (los sorteos del cron existentes)
                yield client.query(`UPDATE draws SET owner_id = $1 WHERE owner_id IS NULL`, [ownerId]);
                console.log('✅ [Migration] draws.owner_id backfill (owner default)');
                // FASE 3.1: owner_id en 8 tablas
                yield client.query(`ALTER TABLE bets ADD COLUMN IF NOT EXISTS owner_id UUID NULL REFERENCES owners(id) ON DELETE SET NULL`);
                yield client.query(`UPDATE bets SET owner_id = $1 WHERE owner_id IS NULL`, [ownerId]);
                console.log('✅ [Migration] bets.owner_id ensured + backfill');
                yield client.query(`ALTER TABLE sinpe_deposits ADD COLUMN IF NOT EXISTS owner_id UUID NULL REFERENCES owners(id) ON DELETE SET NULL`);
                yield client.query(`UPDATE sinpe_deposits SET owner_id = $1 WHERE owner_id IS NULL`, [ownerId]);
                console.log('✅ [Migration] sinpe_deposits.owner_id ensured + backfill');
                yield client.query(`ALTER TABLE withdrawal_requests ADD COLUMN IF NOT EXISTS owner_id UUID NULL REFERENCES owners(id) ON DELETE SET NULL`);
                yield client.query(`UPDATE withdrawal_requests SET owner_id = $1 WHERE owner_id IS NULL`, [ownerId]);
                console.log('✅ [Migration] withdrawal_requests.owner_id ensured + backfill');
                yield client.query(`ALTER TABLE winnings ADD COLUMN IF NOT EXISTS owner_id UUID NULL REFERENCES owners(id) ON DELETE SET NULL`);
                yield client.query(`UPDATE winnings SET owner_id = $1 WHERE owner_id IS NULL`, [ownerId]);
                console.log('✅ [Migration] winnings.owner_id ensured + backfill');
                yield client.query(`ALTER TABLE wallet_transactions ADD COLUMN IF NOT EXISTS owner_id UUID NULL REFERENCES owners(id) ON DELETE SET NULL`);
                yield client.query(`UPDATE wallet_transactions SET owner_id = $1 WHERE owner_id IS NULL`, [ownerId]);
                console.log('✅ [Migration] wallet_transactions.owner_id ensured + backfill');
                yield client.query(`ALTER TABLE payment_methods ADD COLUMN IF NOT EXISTS owner_id UUID NULL REFERENCES owners(id) ON DELETE SET NULL`);
                yield client.query(`
          UPDATE payment_methods pm
          SET owner_id = COALESCE(
            (SELECT u.owner_id FROM users u WHERE u.id = pm.user_id),
            $1
          )
          WHERE pm.owner_id IS NULL
        `, [ownerId]);
                console.log('✅ [Migration] payment_methods.owner_id ensured + backfill (según usuario)');
                yield client.query(`ALTER TABLE announcements ADD COLUMN IF NOT EXISTS owner_id UUID NULL REFERENCES owners(id) ON DELETE SET NULL`);
                yield client.query(`UPDATE announcements SET owner_id = $1 WHERE owner_id IS NULL`, [ownerId]);
                console.log('✅ [Migration] announcements.owner_id ensured + backfill');
                yield client.query(`ALTER TABLE promotions ADD COLUMN IF NOT EXISTS owner_id UUID NULL REFERENCES owners(id) ON DELETE SET NULL`);
                yield client.query(`UPDATE promotions SET owner_id = $1 WHERE owner_id IS NULL`, [ownerId]);
                console.log('✅ [Migration] promotions.owner_id ensured + backfill');
                console.log(`✅ [Migration] Owner default ensured (id=${ownerId}) + backfill users.owner_id + Fase 3.1 completa`);
            }
        }
        yield client.query('COMMIT');
        console.log('🚀 [Migration] System 100% updated and functional.');
    }
    catch (error) {
        yield client.query('ROLLBACK');
        console.error('❌ [Migration] Error during migration:', error);
    }
    finally {
        client.release();
    }
});
exports.runMigrations = runMigrations;
