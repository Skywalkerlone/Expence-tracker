
import { useState } from 'react';
import {
  Upload,
  Sparkles,
  Pencil,
  Trash2,
  Check,
  X,
  Loader2,
} from 'lucide-react';

import {
  motion,
  AnimatePresence,
  useReducedMotion,
} from 'motion/react';

import {
  CATEGORIES,
  type CurrencyCode,
  type Transaction,
} from '../types';

import { apiRequest, formatMoney } from '../api';
import { ToggleSwitch } from './ToggleSwitch';

interface AddExpenseViewProps {
  onAddTransaction: (tx: Omit<Transaction, 'id'>) => Promise<void>;
}

interface TransactionsViewProps {
  transactions: Transaction[];
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  onUpdateTransaction: (
    id: string,
    patch: Partial<Transaction>,
  ) => Promise<void>;
  onDeleteTransaction: (id: string) => Promise<void>;
}

const ease = [0.22, 1, 0.36, 1] as const;

const viewportSettings = {
  once: false,
  amount: 0.12,
};

export function AddExpenseView({
  onAddTransaction,
}: AddExpenseViewProps) {
  const shouldReduceMotion = useReducedMotion();

  const duration = shouldReduceMotion ? 0 : 0.55;

  const reveal = {
    hidden: {
      opacity: shouldReduceMotion ? 1 : 0,
      y: shouldReduceMotion ? 0 : 24,
    },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration, ease },
    },
  };

  const stagger = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: shouldReduceMotion ? 0 : 0.07,
      },
    },
  };

  const fieldReveal = {
    hidden: {
      opacity: shouldReduceMotion ? 1 : 0,
      y: shouldReduceMotion ? 0 : 12,
    },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration, ease },
    },
  };

  const today = new Date().toISOString().slice(0, 10);

  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [recurring, setRecurring] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrStatus, setOcrStatus] = useState(
    'Upload a receipt photo to auto-fill amount, category, and note.',
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const numericAmount = parseFloat(amount);

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFeedback('Please enter a valid positive amount.');
      return;
    }

    setSaving(true);
    setFeedback('');

    try {
      await onAddTransaction({
        type,
        amount: numericAmount,
        category,
        date,
        note: note.trim(),
        recurring,
      });

      setAmount('');
      setNote('');
      setRecurring(false);
      setDate(today);

      setFeedback('Transaction saved to your ledger.');
    } catch (err) {
      setFeedback(
        err instanceof Error
          ? err.message
          : 'Could not save transaction.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleReceiptUpload(
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = e.target.files?.[0];

    if (!file) return;

    if (file.size > 4 * 1024 * 1024) {
      setOcrStatus('Receipt image must be under 4 MB.');
      return;
    }

    setOcrLoading(true);
    setOcrStatus('Analyzing receipt with Gemini...');

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
          const result = String(reader.result || '');
          const commaIdx = result.indexOf(',');

          resolve(
            commaIdx >= 0
              ? result.slice(commaIdx + 1)
              : result,
          );
        };

        reader.onerror = () => reject(
          new Error('Failed to read file'),
        );

        reader.readAsDataURL(file);
      });

      const parsed = await apiRequest<{
        amount: number;
        category: string;
        date: string;
        note: string;
      }>('/ai/receipt', {
        method: 'POST',
        body: {
          imageBase64: base64,
          mimeType: file.type || 'image/jpeg',
        },
      });

      if (parsed.amount > 0) {
        setAmount(String(parsed.amount));
      }

      if (parsed.category) setCategory(parsed.category);
      if (parsed.date) setDate(parsed.date);
      if (parsed.note) setNote(parsed.note);

      setOcrStatus(
        'Receipt fields filled. Please verify and save.',
      );
    } catch (err) {
      setOcrStatus(
        err instanceof Error
          ? err.message
          : 'Receipt scan failed. Enter details manually.',
      );
    } finally {
      setOcrLoading(false);
      e.target.value = '';
    }
  }

  return (
    <div className="max-w-2xl mx-auto">

      <motion.div
        variants={reveal}
        initial="hidden"
        animate="visible"
        className="cf-card p-6 sm:p-8 space-y-5 relative overflow-hidden"
      >
        {!shouldReduceMotion && (
          <motion.div
            aria-hidden="true"
            className="absolute -top-24 -right-20 w-64 h-64 rounded-full bg-blue-500/10 blur-3xl pointer-events-none"
            animate={{
              scale: [1, 1.2, 1],
              opacity: [0.3, 0.65, 0.3],
            }}
            transition={{
              duration: 8,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        )}

        <motion.div
          variants={fieldReveal}
          initial="hidden"
          animate="visible"
          className="relative z-10"
        >
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Add Transaction
          </h2>

          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Enter an expense or income amount, or scan a receipt photo.
          </p>
        </motion.div>

        <motion.form
          onSubmit={handleSubmit}
          variants={stagger}
          initial="hidden"
          animate="visible"
          className="space-y-4 relative z-10"
        >
          {/* Transaction Type and Amount */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <motion.div variants={fieldReveal}>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Type
              </label>

              <select
                value={type}
                onChange={(e) =>
                  setType(e.target.value as 'expense' | 'income')
                }
                className="cf-input w-full px-3.5 py-2.5 text-sm"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </motion.div>

            <motion.div variants={fieldReveal}>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Amount (Base NGN)
              </label>

              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="cf-input font-mono-num w-full px-3.5 py-2.5 text-sm"
              />
            </motion.div>
          </div>

          {/* Category and Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <motion.div variants={fieldReveal}>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Category
              </label>

              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="cf-input w-full px-3.5 py-2.5 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </motion.div>

            <motion.div variants={fieldReveal}>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Date
              </label>

              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="cf-input font-mono-num w-full px-3.5 py-2.5 text-sm"
              />
            </motion.div>
          </div>

          {/* Note */}
          <motion.div variants={fieldReveal}>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Note
            </label>

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional description (e.g. Weekly groceries)"
              className="cf-input w-full px-3.5 py-2.5 text-sm"
            />
          </motion.div>

          {/* Recurring Switch */}
          <motion.div
            variants={fieldReveal}
            className="flex items-center justify-between py-2"
          >
            <ToggleSwitch
              id="recurring-switch"
              checked={recurring}
              onChange={setRecurring}
              label="Recurring monthly entry"
            />
          </motion.div>

          {/* Receipt Upload */}
          <motion.div
            variants={fieldReveal}
            whileHover={
              shouldReduceMotion
                ? undefined
                : { borderColor: 'rgba(59,130,246,0.8)' }
            }
            className="rounded-xl border border-dashed border-blue-500/50 bg-slate-50 dark:bg-slate-900/50 p-4 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <motion.span
                  animate={
                    ocrLoading && !shouldReduceMotion
                      ? { rotate: [0, 12, -12, 0] }
                      : {}
                  }
                  transition={{
                    duration: 0.8,
                    repeat: ocrLoading ? Infinity : 0,
                  }}
                >
                  <Sparkles className="w-4 h-4 text-blue-500" />
                </motion.span>

                <span>AI Receipt Scan</span>
              </div>

              <motion.label
                whileHover={
                  shouldReduceMotion ? undefined : { scale: 1.04 }
                }
                whileTap={
                  shouldReduceMotion ? undefined : { scale: 0.96 }
                }
                className="px-3 py-1.5 rounded-lg bg-gb-gradient text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-105"
              >
                {ocrLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}

                <span>
                  {ocrLoading ? 'Scanning...' : 'Upload Receipt'}
                </span>

                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleReceiptUpload}
                  disabled={ocrLoading}
                  className="hidden"
                />
              </motion.label>
            </div>

            <AnimatePresence mode="wait">
              <motion.p
                key={ocrStatus}
                initial={{
                  opacity: 0,
                  y: shouldReduceMotion ? 0 : 6,
                }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="text-xs text-slate-500 dark:text-slate-400"
              >
                {ocrStatus}
              </motion.p>
            </AnimatePresence>
          </motion.div>

          {/* Feedback */}
          <AnimatePresence mode="wait">
            {feedback && (
              <motion.div
                key={feedback}
                initial={{
                  opacity: 0,
                  y: shouldReduceMotion ? 0 : 10,
                  height: 0,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                  height: 'auto',
                }}
                exit={{
                  opacity: 0,
                  y: shouldReduceMotion ? 0 : -6,
                  height: 0,
                }}
                transition={{
                  duration: 0.25,
                  ease,
                }}
                className="rounded-xl border border-blue-500/40 bg-blue-50 dark:bg-blue-950/40 px-4 py-2.5 text-sm text-slate-800 dark:text-slate-200 overflow-hidden"
              >
                {feedback}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Submit */}
          <motion.button
            type="submit"
            disabled={saving}
            whileHover={
              shouldReduceMotion ? undefined : { scale: 1.015 }
            }
            whileTap={
              shouldReduceMotion ? undefined : { scale: 0.985 }
            }
            className="w-full py-3 px-4 rounded-xl bg-gb-gradient text-white font-semibold text-sm hover:brightness-105 transition-all cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {saving && (
              <Loader2 className="w-4 h-4 animate-spin" />
            )}

            {saving ? 'Saving...' : 'Save Transaction'}
          </motion.button>
        </motion.form>
      </motion.div>
    </div>
  );
}

export function TransactionsView({
  transactions,
  currency,
  rates,
  onUpdateTransaction,
  onDeleteTransaction,
}: TransactionsViewProps) {
  const shouldReduceMotion = useReducedMotion();

  const duration = shouldReduceMotion ? 0 : 0.45;

  const reveal = {
    hidden: {
      opacity: shouldReduceMotion ? 1 : 0,
      y: shouldReduceMotion ? 0 : 20,
    },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration, ease },
    },
  };

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editCategory, setEditCategory] = useState('Other');
  const [editNote, setEditNote] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = transactions
    .filter((t) => {
      if (catFilter && t.category !== catFilter) return false;
      if (typeFilter && t.type !== typeFilter) return false;

      if (
        search &&
        !`${t.note} ${t.category}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ) {
        return false;
      }

      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  function beginEdit(tx: Transaction) {
    setEditingId(tx.id);
    setEditAmount(String(tx.amount));
    setEditCategory(tx.category);
    setEditNote(tx.note || '');
    setConfirmDeleteId(null);
  }

  async function saveEdit(id: string) {
    const amt = parseFloat(editAmount);

    if (!Number.isFinite(amt) || amt <= 0) return;

    await onUpdateTransaction(id, {
      amount: amt,
      category: editCategory,
      note: editNote.trim(),
    });

    setEditingId(null);
  }

  return (
    <motion.div
      variants={reveal}
      initial="hidden"
      animate="visible"
      className="cf-card p-5 sm:p-6 space-y-4"
    >

      {/* Search and Filters */}
      <motion.div
        initial="hidden"
        animate="visible"
        variants={{
          hidden: {},
          visible: {
            transition: {
              staggerChildren: shouldReduceMotion ? 0 : 0.07,
            },
          },
        }}
        className="flex flex-wrap items-center gap-3"
      >
        <motion.div
          variants={{
            hidden: { opacity: shouldReduceMotion ? 1 : 0, y: 10 },
            visible: { opacity: 1, y: 0 },
          }}
          className="flex-1 min-w-[200px]"
        >
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes or category..."
            className="cf-input w-full px-3.5 py-2 text-sm"
          />
        </motion.div>

        <motion.select
          variants={{
            hidden: { opacity: shouldReduceMotion ? 1 : 0, y: 10 },
            visible: { opacity: 1, y: 0 },
          }}
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="cf-input px-3 py-2 text-sm"
        >
          <option value="">All Categories</option>

          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </motion.select>

        <motion.select
          variants={{
            hidden: { opacity: shouldReduceMotion ? 1 : 0, y: 10 },
            visible: { opacity: 1, y: 0 },
          }}
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="cf-input px-3 py-2 text-sm"
        >
          <option value="">All Types</option>
          <option value="expense">Expenses</option>
          <option value="income">Income</option>
        </motion.select>
      </motion.div>

      {/* Results Count */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Showing {filtered.length} of {transactions.length} transactions
        </p>
      </div>

      {/* Transaction List */}
      <AnimatePresence mode="wait">
        {!filtered.length ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="py-10 text-center text-sm text-slate-500 dark:text-slate-400"
          >
            No matching transactions found.
          </motion.div>
        ) : (
          <motion.ul
            key="results"
            layout
            className="space-y-2.5"
          >
            <AnimatePresence initial={false}>
              {filtered.map((tx, index) => {
                const isEditing = editingId === tx.id;
                const isDeleting = confirmDeleteId === tx.id;

                return (
                  <motion.li
                    key={tx.id}
                    layout
                    initial={{
                      opacity: shouldReduceMotion ? 1 : 0,
                      y: shouldReduceMotion ? 0 : 14,
                    }}
                    animate={{
                      opacity: 1,
                      y: 0,
                    }}
                    exit={{
                      opacity: 0,
                      x: shouldReduceMotion ? 0 : -20,
                    }}
                    transition={{
                      duration,
                      delay: shouldReduceMotion ? 0 : Math.min(index * 0.035, 0.25),
                      ease,
                    }}
                    whileHover={
                      shouldReduceMotion ? undefined : {
                        y: -2,
                        transition: { duration: 0.2 },
                      }
                    }
                    className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/70 p-3.5"
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      {isEditing ? (
                        <motion.div
                          key="editing"
                          initial={{
                            opacity: 0,
                            y: shouldReduceMotion ? 0 : 8,
                          }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.2 }}
                          className="flex flex-wrap items-center gap-2.5"
                        >
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            className="cf-input font-mono-num w-32 px-3 py-1.5 text-sm"
                            aria-label="Edit amount"
                          />

                          <select
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value)}
                            className="cf-input px-3 py-1.5 text-sm"
                            aria-label="Edit category"
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>

                          <input
                            type="text"
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            placeholder="Note"
                            className="cf-input flex-1 min-w-[160px] px-3 py-1.5 text-sm"
                            aria-label="Edit note"
                          />

                          <motion.button
                            type="button"
                            whileHover={shouldReduceMotion ? undefined : { scale: 1.05 }}
                            whileTap={shouldReduceMotion ? undefined : { scale: 0.95 }}
                            onClick={() => saveEdit(tx.id)}
                            className="px-3 py-1.5 rounded-lg bg-gb-gradient text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Save</span>
                          </motion.button>

                          <motion.button
                            type="button"
                            whileHover={shouldReduceMotion ? undefined : { scale: 1.05 }}
                            whileTap={shouldReduceMotion ? undefined : { scale: 0.95 }}
                            onClick={() => setEditingId(null)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Cancel</span>
                          </motion.button>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="viewing"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 dark:text-white">
                              {tx.note || tx.category}
                            </div>

                            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num mt-0.5">
                              {tx.category} · {tx.date} · {tx.type}
                              {tx.recurring ? ' · recurring' : ''}
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span
                              className={`font-mono-num text-sm font-bold ${
                                tx.type === 'income'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {tx.type === 'income' ? '+' : '-'}
                              {formatMoney(tx.amount, currency, rates)}
                            </span>

                            <AnimatePresence mode="wait">
                              {isDeleting ? (
                                <motion.div
                                  key="confirm"
                                  initial={{ opacity: 0, scale: 0.9 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.9 }}
                                  className="flex items-center gap-1.5"
                                >
                                  <motion.button
                                    type="button"
                                    whileHover={shouldReduceMotion ? undefined : { scale: 1.04 }}
                                    whileTap={shouldReduceMotion ? undefined : { scale: 0.95 }}
                                    onClick={() => onDeleteTransaction(tx.id)}
                                    className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                                  >
                                    Confirm Delete
                                  </motion.button>

                                  <motion.button
                                    type="button"
                                    whileHover={shouldReduceMotion ? undefined : { scale: 1.04 }}
                                    whileTap={shouldReduceMotion ? undefined : { scale: 0.95 }}
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                                  >
                                    Keep
                                  </motion.button>
                                </motion.div>
                              ) : (
                                <motion.div
                                  key="actions"
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  exit={{ opacity: 0 }}
                                  className="flex items-center gap-1"
                                >
                                  <motion.button
                                    type="button"
                                    whileHover={shouldReduceMotion ? undefined : {
                                      scale: 1.12,
                                      rotate: -5,
                                    }}
                                    whileTap={shouldReduceMotion ? undefined : {
                                      scale: 0.9,
                                    }}
                                    onClick={() => beginEdit(tx)}
                                    title="Edit transaction"
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-blue-500 cursor-pointer"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </motion.button>

                                  <motion.button
                                    type="button"
                                    whileHover={shouldReduceMotion ? undefined : {
                                      scale: 1.12,
                                      rotate: 5,
                                    }}
                                    whileTap={shouldReduceMotion ? undefined : {
                                      scale: 0.9,
                                    }}
                                    onClick={() => setConfirmDeleteId(tx.id)}
                                    title="Delete transaction"
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-blue-500 cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </motion.button>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </motion.ul>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
