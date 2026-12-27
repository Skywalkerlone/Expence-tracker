import { useEffect, useState } from 'react';
import { Sparkles, Loader2, Download } from 'lucide-react';
import {
  CATEGORIES,
  type CategoryAdvice,
  type CurrencyCode,
  type Transaction,
} from '../types';
import { apiRequest, formatMoney } from '../api';

const BUDGET_TEMPLATES: Record<'student' | 'salary' | 'freelancer', Record<string, number>> = {
  student: { Food: 30000, Transport: 10000, Data: 5000, Fun: 5000, Shopping: 5000, Other: 5000 },
  salary: {
    Food: 80000,
    Transport: 30000,
    Rent: 150000,
    Data: 10000,
    Fun: 20000,
    Shopping: 30000,
    Health: 20000,
    Other: 20000,
  },
  freelancer: {
    Food: 60000,
    Transport: 25000,
    Rent: 120000,
    Data: 15000,
    Fun: 15000,
    Shopping: 20000,
    Health: 15000,
    Other: 15000,
  },
};

interface BudgetViewProps {
  budgets: Record<string, number>;
  transactions: Transaction[];
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  onSaveBudgets: (next: Record<string, number>) => Promise<void>;
}

export function BudgetView({
  budgets,
  transactions,
  currency,
  rates,
  onSaveBudgets,
}: BudgetViewProps) {
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [adviceByCategory, setAdviceByCategory] = useState<Record<string, CategoryAdvice>>({});
  const [loadingCat, setLoadingCat] = useState<string | null>(null);
  const [catError, setCatError] = useState<Record<string, string>>({});

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const c of CATEGORIES) {
      next[c] = budgets[c] ? String(budgets[c]) : '';
    }
    setDraft(next);
  }, [budgets]);

  const ym = new Date().toISOString().slice(0, 7);

  function applyTemplate(key: 'student' | 'salary' | 'freelancer') {
    const tpl = BUDGET_TEMPLATES[key];
    const next: Record<string, string> = {};
    for (const c of CATEGORIES) {
      next[c] = tpl[c] ? String(tpl[c]) : '';
    }
    setDraft(next);
    setFeedback(`Loaded ${key} template. Click Save Budgets to persist.`);
  }

  async function handleSave() {
    setSaving(true);
    setFeedback('');
    try {
      const clean: Record<string, number> = {};
      for (const c of CATEGORIES) {
        const val = parseFloat(draft[c] || '0');
        if (Number.isFinite(val) && val > 0) clean[c] = val;
      }
      await onSaveBudgets(clean);
      setFeedback('Monthly budgets saved.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to save budgets.');
    } finally {
      setSaving(false);
    }
  }

  async function askCategoryAi(category: string) {
    setLoadingCat(category);
    setCatError((prev) => ({ ...prev, [category]: '' }));
    try {
      const advice = await apiRequest<CategoryAdvice>('/ai/category-advice', {
        method: 'POST',
        body: { category, currency },
      });
      setAdviceByCategory((prev) => ({ ...prev, [category]: advice }));
    } catch (err) {
      setCatError((prev) => ({
        ...prev,
        [category]: err instanceof Error ? err.message : 'AI advice failed.',
      }));
    } finally {
      setLoadingCat(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="cf-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Monthly Budget Maker</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Set actual monthly limits per category or ask the AI Coach for tailored recommendations.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(['student', 'salary', 'freelancer'] as const).map((tpl) => (
              <button
                key={tpl}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold capitalize text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-500 cursor-pointer transition-colors"
              >
                {tpl === 'salary' ? 'Salary Earner' : tpl}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {CATEGORIES.map((cat) => {
            const budgetVal = parseFloat(draft[cat] || '0') || 0;
            const spent = transactions
              .filter((t) => t.type === 'expense' && t.category === cat && t.date.startsWith(ym))
              .reduce((s, t) => s + t.amount, 0);
            const pct = budgetVal > 0 ? Math.min((spent / budgetVal) * 100, 100) : 0;
            const advice = adviceByCategory[cat];
            const errMsg = catError[cat];

            return (
              <div
                key={cat}
                className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/70 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <strong className="text-sm font-bold text-slate-900 dark:text-white">
                    {cat}
                  </strong>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={draft[cat] ?? ''}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, [cat]: e.target.value }))
                      }
                      placeholder="Limit (NGN)"
                      aria-label={`${cat} budget limit`}
                      className="cf-input font-mono-num w-32 px-2.5 py-1.5 text-sm text-right"
                    />
                    <button
                      type="button"
                      onClick={() => askCategoryAi(cat)}
                      disabled={loadingCat === cat}
                      className="px-2.5 py-1.5 rounded-lg border border-blue-500 text-blue-600 dark:text-blue-400 text-xs font-semibold inline-flex items-center gap-1 hover:bg-blue-500/10 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      {loadingCat === cat ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>AI Help</span>
                    </button>
                  </div>
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                  {formatMoney(spent, currency, rates)} / {formatMoney(budgetVal, currency, rates)} ·{' '}
                  {pct.toFixed(0)}% used · {formatMoney(Math.max(budgetVal - spent, 0), currency, rates)} left
                </div>

                <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gb-gradient transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {errMsg && (
                  <p className="text-xs text-blue-600 dark:text-blue-400">{errMsg}</p>
                )}

                {advice && (
                  <div className="mt-2 rounded-xl bg-white dark:bg-slate-950/60 border border-blue-500/40 p-3 space-y-2 text-xs">
                    <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                      {advice.summary}
                    </p>
                    <ul className="space-y-1 text-slate-600 dark:text-slate-300 list-disc pl-4">
                      {advice.tips.map((tip, idx) => (
                        <li key={idx}>{tip}</li>
                      ))}
                    </ul>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                      <span className="text-slate-600 dark:text-slate-400">
                        Watchout: {advice.watchout}
                      </span>
                      {advice.suggestedBudget > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              [cat]: String(Math.round(advice.suggestedBudget)),
                            }))
                          }
                          className="px-2.5 py-1 rounded-lg bg-gb-gradient text-white font-semibold cursor-pointer"
                        >
                          Use {formatMoney(advice.suggestedBudget, currency, rates)}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {feedback && (
          <div className="rounded-xl border border-blue-500/40 bg-blue-50 dark:bg-blue-950/40 px-4 py-2.5 text-sm text-slate-800 dark:text-slate-200">
            {feedback}
          </div>
        )}

        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="px-5 py-2.5 rounded-xl bg-gb-gradient text-white text-sm font-semibold hover:brightness-105 cursor-pointer disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Budgets'}
        </button>
      </div>
    </div>
  );
}

const TAX_EVENTS: Record<number, string> = {
  14: 'VAT Filing',
  21: 'PAYE Remittance',
  31: 'Personal Income Tax',
};

interface TaxCalendarViewProps {
  transactions: Transaction[];
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
}

export function TaxCalendarView({ transactions, currency, rates }: TaxCalendarViewProps) {
  const now = new Date();
  const [selectedDay, setSelectedDay] = useState<number | null>(now.getDate());
  const ym = now.toISOString().slice(0, 7);
  const monthLabel = now.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const firstWeekday = new Date(now.getFullYear(), now.getMonth(), 1).getDay();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

  const selectedDateStr = selectedDay
    ? `${ym}-${String(selectedDay).padStart(2, '0')}`
    : null;
  const dayTransactions = selectedDateStr
    ? transactions.filter((t) => t.date === selectedDateStr)
    : [];

  function exportTaxCsv() {
    const rows = transactions.filter((t) => t.date.startsWith(ym));
    let csv = 'Date,Type,Category,Amount,Note\n';
    for (const t of rows) {
      csv += `${t.date},${t.type},${t.category},${t.amount},"${(t.note || '').replace(/"/g, '""')}"\n`;
    }
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tax-report-${ym}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="cf-card p-5 sm:p-6 lg:col-span-7 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{monthLabel}</h2>
          <button
            type="button"
            onClick={exportTaxCsv}
            className="px-3.5 py-1.5 rounded-xl bg-gb-gradient text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-105"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Tax CSV</span>
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="text-xs font-bold text-slate-500 dark:text-slate-400 py-1">
              {d}
            </div>
          ))}
          {Array.from({ length: firstWeekday }).map((_, i) => (
            <div key={`blank-${i}`} className="aspect-square" />
          ))}
          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
            const isTax = Boolean(TAX_EVENTS[day]);
            const isSelected = selectedDay === day;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`aspect-square rounded-xl text-sm font-mono-num font-semibold grid place-items-center transition-all cursor-pointer ${
                  isTax
                    ? 'bg-gb-gradient text-white shadow-sm'
                    : isSelected
                      ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400 ring-2 ring-blue-500'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 hover:bg-blue-500/10'
                } ${isSelected && isTax ? 'ring-2 ring-offset-2 ring-blue-500 dark:ring-offset-slate-900' : ''}`}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>

      <div className="cf-card p-5 sm:p-6 lg:col-span-5 space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          {selectedDateStr ? `Schedule for ${selectedDateStr}` : 'Select a date'}
        </h3>

        {selectedDay && TAX_EVENTS[selectedDay] && (
          <div className="rounded-xl bg-gb-gradient text-white p-3.5 text-sm font-semibold">
            Tax Deadline: {TAX_EVENTS[selectedDay]}
          </div>
        )}

        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Statutory Dates This Month
          </div>
          {Object.entries(TAX_EVENTS).map(([d, label]) => (
            <div
              key={d}
              className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900/60"
            >
              <span className="font-semibold text-slate-800 dark:text-slate-200">{label}</span>
              <span className="font-mono-num text-blue-600 dark:text-blue-400">
                {ym}-{String(d).padStart(2, '0')}
              </span>
            </div>
          ))}
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Transactions on {selectedDateStr}
          </div>
          {!dayTransactions.length ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No transactions logged on this date.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {dayTransactions.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900/60"
                >
                  <span className="text-slate-800 dark:text-slate-200">
                    {t.note || t.category}
                  </span>
                  <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                    {formatMoney(t.amount, currency, rates)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
