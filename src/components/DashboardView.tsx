
import { useState } from 'react';
import {
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  Loader2,
} from 'lucide-react';

import {
  motion,
  AnimatePresence,
  useReducedMotion,
} from 'motion/react';

import type {
  AuthUser,
  CurrencyCode,
  PageId,
  Transaction,
  VoiceOption,
} from '../types';

import { apiRequest, formatMoney } from '../api';
import { CategoryDonut, CumulativeLine } from './Charts';
import { VoiceBriefingCard } from './VoiceBriefingCard';

interface DashboardViewProps {
  user: AuthUser;
  transactions: Transaction[];
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  dark: boolean;
  voice: VoiceOption;
  onVoiceChange: (v: VoiceOption) => void;
  onAddTransaction: (tx: Omit<Transaction, 'id'>) => Promise<void>;
  onNavigate: (page: PageId) => void;
}

const ease = [0.22, 1, 0.36, 1] as const;

const viewportSettings = {
  once: false,
  amount: 0.15,
};

function parseQuickLocal(text: string): Omit<Transaction, 'id'> | null {
  const lower = text.toLowerCase();
  const amountMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(k|m)?/);

  if (!amountMatch) return null;

  let amount = parseFloat(amountMatch[1].replace(',', ''));

  if (amountMatch[2] === 'k') amount *= 1000;
  if (amountMatch[2] === 'm') amount *= 1_000_000;

  if (!Number.isFinite(amount) || amount <= 0) return null;

  let date = new Date().toISOString().slice(0, 10);

  if (lower.includes('yesterday')) {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    date = d.toISOString().slice(0, 10);
  }

  const catMap: Record<string, string> = {
    food: 'Food',
    eat: 'Food',
    lunch: 'Food',
    dinner: 'Food',
    grocer: 'Food',
    transport: 'Transport',
    fuel: 'Transport',
    bus: 'Transport',
    uber: 'Transport',
    bolt: 'Transport',
    rent: 'Rent',
    data: 'Data',
    internet: 'Data',
    airtime: 'Data',
    fun: 'Fun',
    movie: 'Fun',
    shopping: 'Shopping',
    clothes: 'Shopping',
    health: 'Health',
    drug: 'Health',
    pharmacy: 'Health',
  };

  let category = 'Other';

  for (const [k, v] of Object.entries(catMap)) {
    if (lower.includes(k)) {
      category = v;
      break;
    }
  }

  const isIncome =
    lower.includes('salary') ||
    lower.includes('income') ||
    lower.includes('paid') ||
    lower.includes('received');

  return {
    type: isIncome ? 'income' : 'expense',
    amount,
    category,
    date,
    note: text.trim(),
    recurring: false,
  };
}

export function DashboardView({
  user,
  transactions,
  currency,
  rates,
  dark,
  voice,
  onVoiceChange,
  onAddTransaction,
  onNavigate,
}: DashboardViewProps) {
  const [quickText, setQuickText] = useState('');
  const [quickFeedback, setQuickFeedback] = useState('');
  const [quickError, setQuickError] = useState(false);
  const [aiParsing, setAiParsing] = useState(false);

  const shouldReduceMotion = useReducedMotion();

  const animationDuration = shouldReduceMotion ? 0 : 0.65;

  const revealUp = {
    hidden: {
      opacity: shouldReduceMotion ? 1 : 0,
      y: shouldReduceMotion ? 0 : 28,
    },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: animationDuration,
        ease,
      },
    },
  };

  const staggerContainer = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: shouldReduceMotion ? 0 : 0.1,
        delayChildren: shouldReduceMotion ? 0 : 0.05,
      },
    },
  };

  const cardReveal = {
    hidden: {
      opacity: shouldReduceMotion ? 1 : 0,
      y: shouldReduceMotion ? 0 : 22,
      scale: shouldReduceMotion ? 1 : 0.97,
    },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        duration: animationDuration,
        ease,
      },
    },
  };

  const hoverAnimation = shouldReduceMotion
    ? {}
    : {
        y: -5,
        scale: 1.01,
        transition: {
          duration: 0.25,
          ease,
        },
      };

  const now = new Date();
  const hour = now.getHours();

  const greeting =
    hour < 12
      ? 'Good morning'
      : hour < 18
        ? 'Good afternoon'
        : 'Good evening';

  const ym = now.toISOString().slice(0, 7);

  const monthTx = transactions.filter((t) => t.date.startsWith(ym));

  const monthExpenses = monthTx.filter(
    (t) => t.type === 'expense',
  );

  const spent = monthExpenses.reduce(
    (s, t) => s + t.amount,
    0,
  );

  const income = monthTx
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);

  const balance = income - spent;

  const daysInMonth = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    0,
  ).getDate();

  const daysLeft = Math.max(
    1,
    daysInMonth - now.getDate() + 1,
  );

  const daily = Math.max(balance, 0) / daysLeft;

  const recent = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  const catTotals: Record<string, number> = {};

  for (const t of monthExpenses) {
    catTotals[t.category] =
      (catTotals[t.category] || 0) + t.amount;
  }

  const topCategory = Object.entries(catTotals).sort(
    (a, b) => b[1] - a[1],
  )[0];

  const needToKnowScript = monthExpenses.length
    ? `Hello ${user.name}. Here is your CashFlow update for ${now.toLocaleString(
        'en-US',
        { month: 'long' },
      )}. You have earned ${Math.round(income)} and spent ${Math.round(
        spent,
      )}, leaving a balance of ${Math.round(
        balance,
      )}. Your daily allowance for the remaining ${daysLeft} days is ${Math.round(
        daily,
      )} per day. Your highest spending category is ${
        topCategory?.[0] || 'Other'
      } at ${Math.round(topCategory?.[1] || 0)}.`
    : `Welcome to CashFlow, ${user.name}. Your ledger is ready. Start by adding your income and expenses, setting category budgets, or creating a savings vault to unlock personalized insights.`;

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();

    const trimmed = quickText.trim();

    if (!trimmed) return;

    const parsed = parseQuickLocal(trimmed);

    if (!parsed) {
      setQuickError(true);
      setQuickFeedback(
        'Could not detect an amount. Try "50k fuel yesterday" or use AI Parse.',
      );
      return;
    }

    await onAddTransaction(parsed);

    setQuickError(false);

    setQuickFeedback(
      `Saved ${parsed.type}: ${formatMoney(
        parsed.amount,
        currency,
        rates,
      )} · ${parsed.category} · ${parsed.date}`,
    );

    setQuickText('');
  }

  async function handleAiQuickParse() {
    const trimmed = quickText.trim();

    if (!trimmed) return;

    setAiParsing(true);
    setQuickError(false);
    setQuickFeedback('');

    try {
      const parsed = await apiRequest<
        Omit<Transaction, 'id' | 'recurring'>
      >('/ai/parse-expense', {
        method: 'POST',
        body: { text: trimmed },
      });

      if (!parsed.amount || parsed.amount <= 0) {
        setQuickError(true);
        setQuickFeedback(
          'AI could not find a positive amount in that sentence.',
        );
        return;
      }

      await onAddTransaction({
        ...parsed,
        recurring: false,
      });

      setQuickFeedback(
        `AI added ${parsed.type}: ${formatMoney(
          parsed.amount,
          currency,
          rates,
        )} · ${parsed.category} · ${parsed.date}`,
      );

      setQuickText('');
    } catch (err) {
      setQuickError(true);

      setQuickFeedback(
        err instanceof Error
          ? err.message
          : 'AI parse failed.',
      );
    } finally {
      setAiParsing(false);
    }
  }

  return (
    <div className="space-y-5">

      {/* Welcome Banner */}
      <motion.section
        variants={revealUp}
        initial="hidden"
        whileInView="visible"
        viewport={viewportSettings}
        className="cf-card p-6 bg-gb-gradient-subtle relative overflow-hidden"
      >
        {!shouldReduceMotion && (
          <motion.div
            aria-hidden="true"
            className="absolute -top-20 -right-20 w-56 h-56 rounded-full bg-blue-500/10 blur-3xl pointer-events-none"
            animate={{
              scale: [1, 1.2, 1],
              opacity: [0.4, 0.7, 0.4],
            }}
            transition={{
              duration: 7,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        )}

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              {now.toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </p>

            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-0.5">
              {greeting},{' '}
              <motion.span
                className="text-gb-gradient inline-block"
                initial={{
                  opacity: shouldReduceMotion ? 1 : 0,
                  y: shouldReduceMotion ? 0 : 10,
                }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: animationDuration,
                  delay: shouldReduceMotion ? 0 : 0.2,
                  ease,
                }}
              >
                {user.name}
              </motion.span>
            </h2>

            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              {monthTx.length
                ? `You have ${monthTx.length} transactions logged this month.`
                : 'Log your first transaction or set up a budget to see live pacing.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <motion.button
              type="button"
              onClick={() => onNavigate('insights')}
              whileHover={shouldReduceMotion ? undefined : {
                scale: 1.04,
                y: -2,
              }}
              whileTap={shouldReduceMotion ? undefined : {
                scale: 0.96,
              }}
              className="px-4 py-2 rounded-xl bg-gb-gradient text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer hover:brightness-105 transition-all whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              <span>AI Insights</span>
            </motion.button>

            <motion.button
              type="button"
              onClick={() => onNavigate('goals')}
              whileHover={shouldReduceMotion ? undefined : {
                scale: 1.04,
                y: -2,
              }}
              whileTap={shouldReduceMotion ? undefined : {
                scale: 0.96,
              }}
              className="px-4 py-2 rounded-xl border border-blue-500 text-blue-600 dark:text-blue-400 text-sm font-semibold hover:bg-blue-500/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              Save-Up Vaults
            </motion.button>
          </div>
        </div>
      </motion.section>

      {/* KPI Cards */}
      <motion.section
        variants={staggerContainer}
        initial="hidden"
        whileInView="visible"
        viewport={viewportSettings}
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <motion.div
          variants={cardReveal}
          whileHover={hoverAnimation}
          className="cf-card p-5"
        >
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Spent This Month
          </div>

          <div className="font-mono-num text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5">
            {formatMoney(spent, currency, rates)}
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {monthExpenses.length} expense entries
          </div>
        </motion.div>

        <motion.div
          variants={cardReveal}
          whileHover={hoverAnimation}
          className="cf-card p-5"
        >
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Income This Month
          </div>

          <div className="font-mono-num text-2xl font-extrabold text-gb-gradient mt-1.5">
            {formatMoney(income, currency, rates)}
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Total inflows logged
          </div>
        </motion.div>

        <motion.div
          variants={cardReveal}
          whileHover={hoverAnimation}
          className="cf-card p-5"
        >
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Balance Left
          </div>

          <div className="font-mono-num text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5">
            {formatMoney(balance, currency, rates)}
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {balance >= 0
              ? 'Positive cashflow'
              : 'Spending exceeds income'}
          </div>
        </motion.div>

        <motion.div
          variants={cardReveal}
          whileHover={hoverAnimation}
          className="cf-card p-5"
        >
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Daily Allowance
          </div>

          <div className="font-mono-num text-2xl font-extrabold text-blue-600 dark:text-blue-400 mt-1.5">
            {formatMoney(daily, currency, rates)} / day
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono-num">
            {formatMoney(
              Math.max(balance, 0),
              currency,
              rates,
            )}{' '}
            left for {daysLeft} days
          </div>
        </motion.div>
      </motion.section>

      {/* Charts */}
      <motion.section
        variants={staggerContainer}
        initial="hidden"
        whileInView="visible"
        viewport={viewportSettings}
        className="grid grid-cols-1 lg:grid-cols-2 gap-5"
      >
        <motion.div
          variants={cardReveal}
          whileHover={hoverAnimation}
          className="cf-card p-5"
        >
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4">
            Spending by Category
          </h3>

          <CategoryDonut
            monthExpenses={monthExpenses}
            currency={currency}
            rates={rates}
          />
        </motion.div>

        <motion.div
          variants={cardReveal}
          whileHover={hoverAnimation}
          className="cf-card p-5"
        >
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4">
            Cumulative Spending
          </h3>

          <CumulativeLine
            monthExpenses={monthExpenses}
            dark={dark}
          />
        </motion.div>
      </motion.section>

      {/* Quick Add & Recent Transactions */}
      <motion.section
        variants={staggerContainer}
        initial="hidden"
        whileInView="visible"
        viewport={viewportSettings}
        className="grid grid-cols-1 lg:grid-cols-2 gap-5"
      >

        {/* Quick Add */}
        <motion.div
          variants={cardReveal}
          whileHover={hoverAnimation}
          className="cf-card p-5 space-y-3"
        >
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Quick Add Entry
          </h3>

          <form
            onSubmit={handleQuickAdd}
            className="flex flex-wrap gap-2"
          >
            <input
              type="text"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder='e.g. "50k fuel yesterday" or "Lunch 8,500"'
              className="cf-input flex-1 min-w-[200px] px-3.5 py-2.5 text-sm"
            />

            <motion.button
              type="submit"
              whileHover={shouldReduceMotion ? undefined : {
                scale: 1.04,
              }}
              whileTap={shouldReduceMotion ? undefined : {
                scale: 0.95,
              }}
              className="px-4 py-2.5 rounded-xl bg-gb-gradient text-white text-sm font-semibold cursor-pointer hover:brightness-105 transition-all whitespace-nowrap"
            >
              Quick Add
            </motion.button>

            <motion.button
              type="button"
              disabled={aiParsing || !quickText.trim()}
              onClick={handleAiQuickParse}
              whileHover={shouldReduceMotion ? undefined : {
                scale: 1.04,
              }}
              whileTap={shouldReduceMotion ? undefined : {
                scale: 0.95,
              }}
              className="px-3.5 py-2.5 rounded-xl border border-blue-500 text-blue-600 dark:text-blue-400 text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-blue-500/10 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {aiParsing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}

              <span>
                {aiParsing ? 'Parsing...' : 'AI Parse'}
              </span>
            </motion.button>
          </form>

          <AnimatePresence mode="wait">
            {quickFeedback && (
              <motion.p
                key={quickFeedback}
                initial={{
                  opacity: 0,
                  y: shouldReduceMotion ? 0 : 8,
                  height: 0,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                  height: 'auto',
                }}
                exit={{
                  opacity: 0,
                  y: shouldReduceMotion ? 0 : -5,
                  height: 0,
                }}
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.25,
                  ease,
                }}
                className={`text-xs font-medium overflow-hidden ${
                  quickError
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {quickFeedback}
              </motion.p>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Recent Transactions */}
        <motion.div
          variants={cardReveal}
          whileHover={hoverAnimation}
          className="cf-card p-5"
        >
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Recent Transactions
            </h3>

            <motion.button
              type="button"
              onClick={() => onNavigate('transactions')}
              whileHover={shouldReduceMotion ? undefined : {
                x: 3,
              }}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              View all
            </motion.button>
          </div>

          <AnimatePresence mode="wait">
            {!recent.length ? (
              <motion.p
                key="empty-transactions"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="text-sm text-slate-500 dark:text-slate-400 py-4"
              >
                No transactions yet. Use Quick Add or Add Expense.
              </motion.p>
            ) : (
              <motion.ul
                key="transaction-list"
                layout
                className="space-y-2"
              >
                {recent.map((t, index) => (
                  <motion.li
                    key={t.id}
                    layout
                    initial={{
                      opacity: 0,
                      x: shouldReduceMotion ? 0 : 18,
                    }}
                    animate={{
                      opacity: 1,
                      x: 0,
                    }}
                    exit={{
                      opacity: 0,
                      x: shouldReduceMotion ? 0 : -12,
                    }}
                    transition={{
                      duration: animationDuration,
                      delay: shouldReduceMotion ? 0 : index * 0.06,
                      ease,
                    }}
                    whileHover={shouldReduceMotion ? undefined : {
                      x: 4,
                      transition: { duration: 0.2 },
                    }}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/60"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <motion.span
                        whileHover={shouldReduceMotion ? undefined : {
                          scale: 1.12,
                          rotate: 5,
                        }}
                        className="h-8 w-8 rounded-lg bg-gb-gradient-subtle text-blue-600 dark:text-blue-400 grid place-items-center shrink-0"
                      >
                        {t.type === 'income' ? (
                          <ArrowDownRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        )}
                      </motion.span>

                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {t.note || t.category}
                        </div>

                        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                          {t.category} · {t.date}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`font-mono-num text-sm font-bold shrink-0 ${
                        t.type === 'income'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {t.type === 'income' ? '+' : '-'}
                      {formatMoney(
                        t.amount,
                        currency,
                        rates,
                      )}
                    </span>
                  </motion.li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </motion.div>
      </motion.section>

      {/* Need-to-Know Voice Summary */}
      <motion.section
        variants={revealUp}
        initial="hidden"
        whileInView="visible"
        viewport={viewportSettings}
      >
        <VoiceBriefingCard
          title="Need to Know — Voice Briefing"
          script={needToKnowScript}
          defaultVoice={voice}
          onVoiceChange={onVoiceChange}
          styleHint="Warm, clear personal finance advisor reading a monthly dashboard summary"
        />
      </motion.section>

    </div>
  );
}
