import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import * as db from './server/db.ts';
import * as gemini from './server/gemini.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SESSION_SECRET = process.env.SESSION_SECRET || randomBytes(32).toString('hex');
const VALID_CATEGORIES = new Set(['Food', 'Transport', 'Rent', 'Data', 'Fun', 'Shopping', 'Health', 'Other']);
const VALID_CURRENCIES = new Set(['NGN', 'USD', 'EUR', 'GBP']);

interface AuthUser {
  id: string;
  name: string;
  email: string;
}

interface AuthedRequest extends Request {
  user?: AuthUser;
}

function signToken(user: AuthUser): string {
  const payload = {
    sub: user.id,
    name: user.name,
    email: user.email,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifyToken(token: string): AuthUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;
  const expectedSig = createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
  const sigBuf = Buffer.from(sigB64);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sub?: string;
      name?: string;
      email?: string;
      exp?: number;
    };
    if (!parsed.sub || !parsed.exp || parsed.exp < Date.now()) return null;
    const dbUser = db.findUserById(parsed.sub);
    if (!dbUser) return null;
    return { id: dbUser.id, name: dbUser.name, email: dbUser.email };
  } catch {
    return null;
  }
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const user = verifyToken(token);
  if (!user) {
    res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
    return;
  }
  req.user = user;
  next();
}

function handleAiError(res: Response, err: unknown): void {
  const msg = err instanceof Error ? err.message : 'AI request failed';
  if (msg === 'MISSING_API_KEY') {
    res.status(503).json({
      error: 'Gemini API key is not configured yet. Add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }
  if (msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    res.status(403).json({
      error: 'Gemini API key was rejected. Please verify GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    res.status(429).json({ error: 'AI quota reached temporarily. Please try again in a moment.' });
    return;
  }
  res.status(500).json({ error: msg });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  /* ---------- health ---------- */
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      mode: 'server',
      aiReady: gemini.isGeminiConfigured(),
    });
  });

  /* ---------- auth ---------- */
  app.post('/api/auth/register', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Please enter your name (2 to 80 characters).' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (db.findUserByEmail(email)) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }

    const user = db.createUser(name, email, password);
    const token = signToken(user);
    res.status(201).json({
      token,
      user: { id: user.id, name: user.name, email: user.email },
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = db.findUserByEmail(email);
    if (!user || !db.verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signToken({ id: user.id, name: user.name, email: user.email });
    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email },
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user });
  });

  /* ---------- transactions ---------- */
  app.get('/api/transactions', requireAuth, (req: AuthedRequest, res) => {
    res.json(db.listTransactions(req.user!.id));
  });

  app.post('/api/transactions', requireAuth, (req: AuthedRequest, res) => {
    const type = req.body?.type === 'income' ? 'income' : req.body?.type === 'expense' ? 'expense' : null;
    const amount = Number(req.body?.amount);
    const category = typeof req.body?.category === 'string' && VALID_CATEGORIES.has(req.body.category)
      ? req.body.category
      : 'Other';
    const date = typeof req.body?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.date)
      ? req.body.date
      : new Date().toISOString().slice(0, 10);
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 200) : '';
    const recurring = Boolean(req.body?.recurring);

    if (!type || !Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Valid transaction type and positive amount are required.' });
      return;
    }

    const tx = db.createTransaction({
      id: db.newId(),
      user_id: req.user!.id,
      type,
      amount,
      category,
      date,
      note,
      recurring,
    });
    res.status(201).json(tx);
  });

  app.put('/api/transactions/:id', requireAuth, (req: AuthedRequest, res) => {
    const patch: Partial<Pick<db.TransactionRecord, 'type' | 'amount' | 'category' | 'date' | 'note' | 'recurring'>> = {};
    if (req.body?.type === 'expense' || req.body?.type === 'income') patch.type = req.body.type;
    if (req.body?.amount !== undefined) {
      const amt = Number(req.body.amount);
      if (!Number.isFinite(amt) || amt <= 0) {
        res.status(400).json({ error: 'Amount must be a positive number.' });
        return;
      }
      patch.amount = amt;
    }
    if (typeof req.body?.category === 'string' && VALID_CATEGORIES.has(req.body.category)) {
      patch.category = req.body.category;
    }
    if (typeof req.body?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.date)) {
      patch.date = req.body.date;
    }
    if (typeof req.body?.note === 'string') {
      patch.note = req.body.note.trim().slice(0, 200);
    }
    if (req.body?.recurring !== undefined) {
      patch.recurring = Boolean(req.body.recurring);
    }

    const updated = db.updateTransaction(req.user!.id, String(req.params.id), patch);
    if (!updated) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    res.json(updated);
  });

  app.delete('/api/transactions/:id', requireAuth, (req: AuthedRequest, res) => {
    db.deleteTransaction(req.user!.id, String(req.params.id));
    res.status(204).end();
  });

  /* ---------- budgets ---------- */
  app.get('/api/budgets', requireAuth, (req: AuthedRequest, res) => {
    res.json(db.getBudgets(req.user!.id));
  });

  app.put('/api/budgets', requireAuth, (req: AuthedRequest, res) => {
    const clean: Record<string, number> = {};
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    for (const [k, v] of Object.entries(body)) {
      const num = Number(v);
      if (VALID_CATEGORIES.has(k) && Number.isFinite(num) && num > 0) {
        clean[k] = num;
      }
    }
    res.json(db.setBudgets(req.user!.id, clean));
  });

  /* ---------- goals ---------- */
  app.get('/api/goals', requireAuth, (req: AuthedRequest, res) => {
    res.json(db.listGoals(req.user!.id));
  });

  app.post('/api/goals', requireAuth, (req: AuthedRequest, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
    const target = Number(req.body?.target);
    const saved = Number(req.body?.saved ?? 0);
    const date = typeof req.body?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.date)
      ? req.body.date
      : new Date().toISOString().slice(0, 10);

    if (!name || !Number.isFinite(target) || target <= 0) {
      res.status(400).json({ error: 'Goal name and positive target amount are required.' });
      return;
    }

    const goal = db.createGoal({
      id: db.newId(),
      user_id: req.user!.id,
      name,
      target,
      saved: Number.isFinite(saved) && saved >= 0 ? saved : 0,
      date,
    });
    res.status(201).json(goal);
  });

  app.post('/api/goals/:id/add', requireAuth, (req: AuthedRequest, res) => {
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Save-up amount must be greater than zero.' });
      return;
    }
    const updated = db.addToGoal(req.user!.id, String(req.params.id), amount);
    if (!updated) {
      res.status(404).json({ error: 'Vault not found.' });
      return;
    }
    res.json(updated);
  });

  app.delete('/api/goals/:id', requireAuth, (req: AuthedRequest, res) => {
    db.deleteGoal(req.user!.id, String(req.params.id));
    res.status(204).end();
  });

  /* ---------- splits ---------- */
  app.get('/api/splits', requireAuth, (req: AuthedRequest, res) => {
    res.json(db.listSplits(req.user!.id));
  });

  app.post('/api/splits', requireAuth, (req: AuthedRequest, res) => {
    const friend = typeof req.body?.friend === 'string' ? req.body.friend.trim().slice(0, 80) : '';
    const amount = Number(req.body?.amount);
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 200) : '';

    if (!friend || !Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Friend name and positive total amount are required.' });
      return;
    }

    const split = db.createSplit({
      id: db.newId(),
      user_id: req.user!.id,
      friend,
      amount,
      note,
      settled: 0,
    });
    res.status(201).json(split);
  });

  app.delete('/api/splits/:id', requireAuth, (req: AuthedRequest, res) => {
    db.deleteSplit(req.user!.id, String(req.params.id));
    res.status(204).end();
  });

  /* ---------- settings ---------- */
  app.get('/api/settings', requireAuth, (req: AuthedRequest, res) => {
    res.json(db.getSettings(req.user!.id));
  });

  app.put('/api/settings', requireAuth, (req: AuthedRequest, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    if (typeof body.currency === 'string' && VALID_CURRENCIES.has(body.currency)) {
      db.setSetting(req.user!.id, 'currency', body.currency);
    }
    if (body.dark !== undefined) {
      db.setSetting(req.user!.id, 'dark', Boolean(body.dark));
    }
    if (typeof body.voice === 'string' && body.voice.length <= 32) {
      db.setSetting(req.user!.id, 'voice', body.voice);
    }
    res.json(db.getSettings(req.user!.id));
  });

  /* ---------- bulk export/import ---------- */
  app.get('/api/export.json', requireAuth, (req: AuthedRequest, res) => {
    res.setHeader('Content-Disposition', 'attachment; filename="cashflow-backup.json"');
    res.json(db.exportAll(req.user!.id));
  });

  app.post('/api/import.json', requireAuth, (req: AuthedRequest, res) => {
    const data = req.body && typeof req.body === 'object' ? req.body : {};
    const userId = req.user!.id;
    db.clearUserData(userId);

    if (Array.isArray(data.transactions)) {
      for (const t of data.transactions) {
        const amt = Number(t?.amount);
        if (!Number.isFinite(amt) || amt <= 0) continue;
        db.createTransaction({
          id: db.newId(),
          user_id: userId,
          type: t?.type === 'income' ? 'income' : 'expense',
          amount: amt,
          category: VALID_CATEGORIES.has(t?.category) ? t.category : 'Other',
          date: typeof t?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.date)
            ? t.date
            : new Date().toISOString().slice(0, 10),
          note: typeof t?.note === 'string' ? t.note.slice(0, 200) : '',
          recurring: Boolean(t?.recurring),
        });
      }
    }

    if (data.budgets && typeof data.budgets === 'object') {
      const cleanBudgets: Record<string, number> = {};
      for (const [k, v] of Object.entries(data.budgets as Record<string, unknown>)) {
        const n = Number(v);
        if (VALID_CATEGORIES.has(k) && Number.isFinite(n) && n > 0) cleanBudgets[k] = n;
      }
      db.setBudgets(userId, cleanBudgets);
    }

    if (Array.isArray(data.goals)) {
      for (const g of data.goals) {
        const target = Number(g?.target);
        if (!g?.name || !Number.isFinite(target) || target <= 0) continue;
        db.createGoal({
          id: db.newId(),
          user_id: userId,
          name: String(g.name).slice(0, 80),
          target,
          saved: Number.isFinite(Number(g?.saved)) ? Math.max(0, Number(g.saved)) : 0,
          date: typeof g?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g.date)
            ? g.date
            : new Date().toISOString().slice(0, 10),
        });
      }
    }

    if (Array.isArray(data.splits)) {
      for (const s of data.splits) {
        const amt = Number(s?.amount);
        if (!s?.friend || !Number.isFinite(amt) || amt <= 0) continue;
        db.createSplit({
          id: db.newId(),
          user_id: userId,
          friend: String(s.friend).slice(0, 80),
          amount: amt,
          note: typeof s?.note === 'string' ? s.note.slice(0, 200) : '',
          settled: 0,
        });
      }
    }

    if (data.settings && typeof data.settings === 'object') {
      const s = data.settings as Record<string, unknown>;
      if (typeof s.currency === 'string' && VALID_CURRENCIES.has(s.currency)) {
        db.setSetting(userId, 'currency', s.currency);
      }
      if (s.dark !== undefined) {
        db.setSetting(userId, 'dark', Boolean(s.dark));
      }
    }

    res.json({ ok: true });
  });

  app.delete('/api/all', requireAuth, (req: AuthedRequest, res) => {
    db.clearUserData(req.user!.id);
    db.setSetting(req.user!.id, 'currency', 'NGN');
    db.setSetting(req.user!.id, 'dark', false);
    res.status(204).end();
  });

  /* ---------- Gemini AI routes ---------- */
  app.post('/api/ai/category-advice', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const category = typeof req.body?.category === 'string' && VALID_CATEGORIES.has(req.body.category)
        ? req.body.category
        : 'Other';
      const currency = typeof req.body?.currency === 'string' && VALID_CURRENCIES.has(req.body.currency)
        ? req.body.currency
        : 'NGN';
      const userId = req.user!.id;
      const ym = new Date().toISOString().slice(0, 7);
      const txs = db
        .listTransactions(userId)
        .filter((t) => t.type === 'expense' && t.category === category && t.date.startsWith(ym));
      const budgets = db.getBudgets(userId);
      const budget = budgets[category] || 0;
      const spent = txs.reduce((sum, t) => sum + t.amount, 0);

      const advice = await gemini.generateCategoryAdvice({
        userName: req.user!.name,
        category,
        currency,
        budget,
        spent,
        transactions: txs.map((t) => ({ amount: t.amount, date: t.date, note: t.note })),
      });
      res.json(advice);
    } catch (err) {
      handleAiError(res, err);
    }
  });

  app.post('/api/ai/insights', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const userId = req.user!.id;
      const settings = db.getSettings(userId);
      const currency = VALID_CURRENCIES.has(settings.currency || '') ? settings.currency : 'NGN';

      const now = new Date();
      const ym = now.toISOString().slice(0, 7);
      const monthLabel = now.toLocaleString('en-US', { month: 'long', year: 'numeric' });
      const allTx = db.listTransactions(userId);
      const monthTx = allTx.filter((t) => t.date.startsWith(ym));
      const monthExpenses = monthTx.filter((t) => t.type === 'expense');
      const totalSpent = monthExpenses.reduce((s, t) => s + t.amount, 0);
      const totalIncome = monthTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const balance = totalIncome - totalSpent;
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const daysLeft = Math.max(1, daysInMonth - now.getDate() + 1);
      const dailyAllowance = Math.max(balance, 0) / daysLeft;

      const budgets = db.getBudgets(userId);
      const categoryBreakdown = Array.from(VALID_CATEGORIES).map((cat) => ({
        category: cat,
        spent: monthExpenses.filter((t) => t.category === cat).reduce((s, t) => s + t.amount, 0),
        budget: budgets[cat] || 0,
      }));

      const goals = db.listGoals(userId).map((g) => ({
        name: g.name,
        saved: g.saved,
        target: g.target,
        date: g.date,
      }));
      const splits = db.listSplits(userId).map((s) => ({
        friend: s.friend,
        amount: s.amount,
        note: s.note,
      }));

      const insights = await gemini.generateFinancialInsights({
        userName: req.user!.name,
        currency,
        monthLabel,
        totalSpent,
        totalIncome,
        balance,
        dailyAllowance,
        daysLeft,
        categoryBreakdown,
        goals,
        splits,
        recentNotes: monthExpenses.slice(0, 12).map((t) => ({
          category: t.category,
          amount: t.amount,
          date: t.date,
          note: t.note,
        })),
      });
      res.json(insights);
    } catch (err) {
      handleAiError(res, err);
    }
  });

  app.post('/api/ai/speak', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      const voiceName = typeof req.body?.voiceName === 'string' ? req.body.voiceName : 'Kore';
      const style = typeof req.body?.style === 'string' ? req.body.style : undefined;
      if (!text) {
        res.status(400).json({ error: 'Text to read aloud is required.' });
        return;
      }
      const audio = await gemini.generateSpeechAudio(text, voiceName, style);
      res.json(audio);
    } catch (err) {
      handleAiError(res, err);
    }
  });

  app.post('/api/ai/parse-expense', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 300) : '';
      if (!text) {
        res.status(400).json({ error: 'Enter a description to parse.' });
        return;
      }
      const today = new Date().toISOString().slice(0, 10);
      const parsed = await gemini.parseNaturalTransaction(text, today);
      res.json({
        type: parsed.type === 'income' ? 'income' : 'expense',
        amount: Number(parsed.amount) || 0,
        category: VALID_CATEGORIES.has(parsed.category) ? parsed.category : 'Other',
        date: /^\d{4}-\d{2}-\d{2}$/.test(parsed.date) ? parsed.date : today,
        note: (parsed.note || text).slice(0, 200),
      });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  app.post('/api/ai/receipt', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
      const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : '';
      const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
      if (!imageBase64 || !allowedMimes.has(mimeType)) {
        res.status(400).json({ error: 'Please upload a valid PNG, JPEG, or WebP receipt image.' });
        return;
      }
      const today = new Date().toISOString().slice(0, 10);
      const parsed = await gemini.parseReceiptImage(imageBase64, mimeType, today);
      res.json({
        amount: Number(parsed.amount) || 0,
        category: VALID_CATEGORIES.has(parsed.category) ? parsed.category : 'Other',
        date: /^\d{4}-\d{2}-\d{2}$/.test(parsed.date) ? parsed.date : today,
        note: (parsed.note || 'Receipt expense').slice(0, 200),
      });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  /* ---------- Vite / Static Frontend ---------- */
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CashFlow running on http://localhost:${PORT}`);
  });
}

startServer();
