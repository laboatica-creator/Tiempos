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
const pg_1 = require("pg");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const pool = new pg_1.Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});
function runMigrations() {
    return __awaiter(this, void 0, void 0, function* () {
        try {
            yield pool.query(`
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
        }
        catch (error) {
            console.error('❌ Error en migraciones:', error);
            throw error;
        }
        finally {
            yield pool.end();
        }
    });
}
runMigrations();
