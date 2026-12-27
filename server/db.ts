import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomUUID, scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new DatabaseSync(path.join(dataDir, 'cashflow.db'));
db.exec('PRAGMA journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    name          TEXT NOT NULL,
    email         TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at    TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS transactions (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL,
    type       TEXT NOT NULL,
    amount     REAL NOT NULL,
    category   TEXT NOT NULL,
    date       TEXT NOT NULL,
    note       TEXT DEFAULT '',
    recurring  INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS budgets (
    user_id  TEXT NOT NULL,
    category TEXT NOT NULL,
    amount   REAL NOT NULL,
    PRIMARY KEY (user_id, category)
  );
  CREATE TABLE IF NOT EXISTS goals (
    id      TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name    TEXT NOT NULL,
    target  REAL NOT NULL,
    saved   REAL DEFAULT 0,
    date    TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS splits (
    id      TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    friend  TEXT NOT NULL,
    amount  REAL NOT NULL,
    note    TEXT DEFAULT '',
    settled INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS settings (
    user_id TEXT NOT NULL,
    key     TEXT NOT NULL,
    value   TEXT NOT NULL,
    PRIMARY KEY (user_id, key)
  );
`);

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: string;
}

export interface TransactionRecord {
  id: string;
  user_id: string;
  type: 'expense' | 'income';
  amount: number;
  category: string;
  date: string;
  note: string;
  recurring: boolean;
}

export interface GoalRecord {
  id: string;
  user_id: string;
  name: string;
  target: number;
  saved: number;
  date: string;
}

export interface SplitRecord {
  id: string;
  user_id: string;
  friend: string;
  amount: number;
  note: string;
  settled: number;
}

export const newId = (): string => randomUUID();

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  const derived = scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hashHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return timingSafeEqual(derived, storedBuf);
}

/* ---------- users ---------- */
export function findUserByEmail(email: string): UserRecord | undefined {
  return db.prepare('SELECT id, name, email, password_hash, created_at FROM users WHERE email = ?').get(email.toLowerCase().trim()) as UserRecord | undefined;
}

export function findUserById(id: string): Omit<UserRecord, 'password_hash'> | undefined {
  return db.prepare('SELECT id, name, email, created_at FROM users WHERE id = ?').get(id) as Omit<UserRecord, 'password_hash'> | undefined;
}

export function createUser(name: string, email: string, password: string): Omit<UserRecord, 'password_hash'> {
  const id = newId();
  const normalizedEmail = email.toLowerCase().trim();
  const cleanName = name.trim();
  const passwordHash = hashPassword(password);
  db.prepare('INSERT INTO users (id, name, email, password_hash) VALUES (?, ?, ?, ?)').run(
    id,
    cleanName,
    normalizedEmail,
    passwordHash,
  );
  setSetting(id, 'currency', 'NGN');
  setSetting(id, 'dark', 'false');
  return { id, name: cleanName, email: normalizedEmail, created_at: new Date().toISOString() };
}

/* ---------- transactions ---------- */
export function listTransactions(userId: string): TransactionRecord[] {
  const rows = db
    .prepare('SELECT id, user_id, type, amount, category, date, note, recurring FROM transactions WHERE user_id = ? ORDER BY date DESC, created_at DESC')
    .all(userId) as Array<Omit<TransactionRecord, 'recurring'> & { recurring: number }>;
  return rows.map((r) => ({ ...r, recurring: Boolean(r.recurring) }));
}

export function createTransaction(t: TransactionRecord): TransactionRecord {
  db.prepare(
    'INSERT INTO transactions (id, user_id, type, amount, category, date, note, recurring) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(t.id, t.user_id, t.type, t.amount, t.category, t.date, t.note, t.recurring ? 1 : 0);
  return t;
}

export function updateTransaction(
  userId: string,
  id: string,
  patch: Partial<Pick<TransactionRecord, 'type' | 'amount' | 'category' | 'date' | 'note' | 'recurring'>>,
): TransactionRecord | null {
  const ex = db
    .prepare('SELECT id, user_id, type, amount, category, date, note, recurring FROM transactions WHERE id = ? AND user_id = ?')
    .get(id, userId) as (Omit<TransactionRecord, 'recurring'> & { recurring: number }) | undefined;
  if (!ex) return null;

  const merged: TransactionRecord = {
    id: ex.id,
    user_id: ex.user_id,
    type: patch.type ?? ex.type,
    amount: patch.amount ?? ex.amount,
    category: patch.category ?? ex.category,
    date: patch.date ?? ex.date,
    note: patch.note ?? ex.note,
    recurring: patch.recurring !== undefined ? Boolean(patch.recurring) : Boolean(ex.recurring),
  };

  db.prepare(
    'UPDATE transactions SET type = ?, amount = ?, category = ?, date = ?, note = ?, recurring = ? WHERE id = ? AND user_id = ?',
  ).run(merged.type, merged.amount, merged.category, merged.date, merged.note, merged.recurring ? 1 : 0, id, userId);

  return merged;
}

export function deleteTransaction(userId: string, id: string): void {
  db.prepare('DELETE FROM transactions WHERE id = ? AND user_id = ?').run(id, userId);
}

/* ---------- budgets ---------- */
export function getBudgets(userId: string): Record<string, number> {
  const rows = db.prepare('SELECT category, amount FROM budgets WHERE user_id = ?').all(userId) as Array<{
    category: string;
    amount: number;
  }>;
  return Object.fromEntries(rows.map((r) => [r.category, r.amount]));
}

export function setBudgets(userId: string, obj: Record<string, number>): Record<string, number> {
  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM budgets WHERE user_id = ?').run(userId);
    const stmt = db.prepare('INSERT INTO budgets (user_id, category, amount) VALUES (?, ?, ?)');
    for (const [cat, amt] of Object.entries(obj)) {
      if (Number.isFinite(amt) && amt > 0) {
        stmt.run(userId, cat, amt);
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return getBudgets(userId);
}

/* ---------- goals ---------- */
export function listGoals(userId: string): GoalRecord[] {
  return db
    .prepare('SELECT id, user_id, name, target, saved, date FROM goals WHERE user_id = ?')
    .all(userId) as unknown as GoalRecord[];
}

export function createGoal(g: GoalRecord): GoalRecord {
  db.prepare('INSERT INTO goals (id, user_id, name, target, saved, date) VALUES (?, ?, ?, ?, ?, ?)').run(
    g.id,
    g.user_id,
    g.name,
    g.target,
    g.saved ?? 0,
    g.date,
  );
  return g;
}

export function addToGoal(userId: string, id: string, amt: number): GoalRecord | null {
  const res = db
    .prepare('UPDATE goals SET saved = saved + ? WHERE id = ? AND user_id = ?')
    .run(amt, id, userId);
  if (res.changes === 0) return null;
  return db
    .prepare('SELECT id, user_id, name, target, saved, date FROM goals WHERE id = ? AND user_id = ?')
    .get(id, userId) as GoalRecord | undefined ?? null;
}

export function deleteGoal(userId: string, id: string): void {
  db.prepare('DELETE FROM goals WHERE id = ? AND user_id = ?').run(id, userId);
}

/* ---------- splits ---------- */
export function listSplits(userId: string): SplitRecord[] {
  return db
    .prepare('SELECT id, user_id, friend, amount, note, settled FROM splits WHERE user_id = ?')
    .all(userId) as unknown as SplitRecord[];
}

export function createSplit(s: SplitRecord): SplitRecord {
  db.prepare('INSERT INTO splits (id, user_id, friend, amount, note, settled) VALUES (?, ?, ?, ?, ?, ?)').run(
    s.id,
    s.user_id,
    s.friend,
    s.amount,
    s.note,
    0,
  );
  return s;
}

export function deleteSplit(userId: string, id: string): void {
  db.prepare('DELETE FROM splits WHERE id = ? AND user_id = ?').run(id, userId);
}

/* ---------- settings ---------- */
export function getSettings(userId: string): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM settings WHERE user_id = ?').all(userId) as Array<{
    key: string;
    value: string;
  }>;
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export function setSetting(userId: string, key: string, value: string | boolean): void {
  db.prepare(
    'INSERT INTO settings (user_id, key, value) VALUES (?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value',
  ).run(userId, key, String(value));
}

/* ---------- bulk ---------- */
export function exportAll(userId: string) {
  return {
    transactions: listTransactions(userId),
    budgets: getBudgets(userId),
    goals: listGoals(userId),
    splits: listSplits(userId),
    settings: getSettings(userId),
    exportedAt: new Date().toISOString(),
  };
}

export function clearUserData(userId: string): void {
  db.prepare('DELETE FROM transactions WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM budgets WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM goals WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM splits WHERE user_id = ?').run(userId);
}

export default db;
