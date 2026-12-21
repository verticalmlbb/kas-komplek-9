import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

/**
 * Membuka atau menginisialisasi database SQLite dengan schema KasKompleks.
 * @param {string} dbPath - Path file SQLite atau ':memory:' untuk pengujian.
 * @returns {DatabaseSync}
 */
export function createDatabase(dbPath = path.resolve(process.cwd(), 'data', 'kaskompleks.db')) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec('PRAGMA foreign_keys = ON;');

  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schemaSql);

  // Migrasi aman kolom baru pada tabel messages untuk database lama
  const messageCols = new Set(db.prepare('PRAGMA table_info(messages)').all().map((c) => c.name));
  if (!messageCols.has('category')) {
    db.exec("ALTER TABLE messages ADD COLUMN category TEXT NOT NULL DEFAULT 'umum';");
  }
  if (!messageCols.has('resident_id')) {
    db.exec('ALTER TABLE messages ADD COLUMN resident_id TEXT REFERENCES residents(id) ON DELETE SET NULL;');
  }
  if (!messageCols.has('period')) {
    db.exec('ALTER TABLE messages ADD COLUMN period TEXT;');
  }
  if (!messageCols.has('reason')) {
    db.exec('ALTER TABLE messages ADD COLUMN reason TEXT;');
  }

  return db;
}

/**
 * Menjalankan callback di dalam transaksi SQLite atomik (BEGIN IMMEDIATE).
 * @template T
 * @param {DatabaseSync} db
 * @param {() => T} fn
 * @returns {T}
 */
export function withTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // Abaikan error rollback jika koneksi sudah tidak dalam transaksi
    }
    throw err;
  }
}
