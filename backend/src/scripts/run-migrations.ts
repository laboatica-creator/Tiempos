import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function runMigrations() {
  try {
    await pool.query(`
      ALTER TABLE draws ADD COLUMN IF NOT EXISTS is_settled BOOLEAN DEFAULT FALSE;
      ALTER TABLE draws ADD COLUMN IF NOT EXISTS settled_at TIMESTAMP;
      ALTER TABLE draws ADD COLUMN IF NOT EXISTS winner_set_by UUID REFERENCES users(id);
      ALTER TABLE draws ADD COLUMN IF NOT EXISTS winner_set_at TIMESTAMP;
      ALTER TABLE draws ADD COLUMN IF NOT EXISTS winner_modified_by UUID REFERENCES users(id);
      ALTER TABLE draws ADD COLUMN IF NOT EXISTS winner_modified_at TIMESTAMP;
      ALTER TABLE sinpe_deposits ADD COLUMN IF NOT EXISTS telefono_emisor VARCHAR(20);
      ALTER TABLE sinpe_deposits ADD COLUMN IF NOT EXISTS telefono_receptor VARCHAR(20);
      ALTER TABLE sinpe_deposits ADD COLUMN IF NOT EXISTS nombre_emisor VARCHAR(100);
      ALTER TABLE sinpe_deposits ADD COLUMN IF NOT EXISTS nombre_receptor VARCHAR(100);
      ALTER TABLE sinpe_deposits ADD COLUMN IF NOT EXISTS concepto VARCHAR(200);
      ALTER TABLE sinpe_deposits ADD COLUMN IF NOT EXISTS banco_detectado VARCHAR(50);
      ALTER TABLE sinpe_deposits ADD COLUMN IF NOT EXISTS ocr_texto_completo TEXT;
    `);
    console.log('✅ Migraciones ejecutadas correctamente');
  } catch (error) {
    console.error('❌ Error en migraciones:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

runMigrations();