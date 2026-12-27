import { useState } from 'react';
import { Vault, Plus, Trash2, Users, CheckCircle2 } from 'lucide-react';
import type { CurrencyCode, Goal, Split } from '../types';
import { formatMoney } from '../api';

interface GoalsViewProps {
  goals: Goal[];
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  onCreateGoal: (goal: Omit<Goal, 'id' | 'saved'>) => Promise<void>;
  onSaveUpGoal: (id: string, amount: number) => Promise<void>;
  onDeleteGoal: (id: string) => Promise<void>;
}

export function GoalsView({
  goals,
  currency,
  rates,
  onCreateGoal,
  onSaveUpGoal,
  onDeleteGoal,
}: GoalsViewProps) {
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [date, setDate] = useState('');
  const [saveInputs, setSaveInputs] = useState<Record<string, string>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const targetNum = parseFloat(target);
    if (!name.trim() || !Number.isFinite(targetNum) || targetNum <= 0 || !date) return;
    await onCreateGoal({ name: name.trim(), target: targetNum, date });
    setName('');
    setTarget('');
    setDate('');
    setFeedback('Savings vault created.');
  }

  async function handleAddSaveUp(goalId: string) {
    const raw = saveInputs[goalId] || '';
    const amount = parseFloat(raw);
    if (!Number.isFinite(amount) || amount <= 0) {
      setFeedback('Enter a positive save-up amount in the input field.');
      return;
    }
    await onSaveUpGoal(goalId, amount);
    setSaveInputs((prev) => ({ ...prev, [goalId]: '' }));
    setFeedback(`Added ${formatMoney(amount, currency, rates)} to your vault.`);
  }

  return (
    <div className="space-y-5">
      <div className="cf-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="h-9 w-9 rounded-xl bg-gb-gradient text-white grid place-items-center">
            <Vault className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Create Savings Vault</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Set a target and log save-ups directly with each vault&apos;s amount input.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Vault name (e.g. Emergency Fund)"
            className="cf-input px-3.5 py-2.5 text-sm sm:col-span-2"
          />
          <input
            type="number"
            required
            min="1"
            step="0.01"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="Target amount (NGN)"
            className="cf-input font-mono-num px-3.5 py-2.5 text-sm"
          />
          <div className="flex gap-2">
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="cf-input font-mono-num flex-1 px-3 py-2.5 text-sm"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-gb-gradient text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-105 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Create</span>
            </button>
          </div>
        </form>

        {feedback && (
          <div className="rounded-xl border border-blue-500/40 bg-blue-50 dark:bg-blue-950/40 px-4 py-2 text-xs text-slate-800 dark:text-slate-200">
            {feedback}
          </div>
        )}
      </div>

      {!goals.length ? (
        <div className="cf-card p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No savings vaults yet. Create your first goal above.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map((g) => {
            const pct = Math.min((g.saved / g.target) * 100, 100);
            const remaining = Math.max(g.target - g.saved, 0);
            const isConfirmingDelete = confirmDeleteId === g.id;

            return (
              <div key={g.id} className="cf-card p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{g.name}</h3>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num mt-0.5">
                      Target date: {g.date} · {pct.toFixed(0)}% funded
                    </div>
                  </div>
                  <div className="text-right font-mono-num">
                    <div className="text-sm font-extrabold text-gb-gradient">
                      {formatMoney(g.saved, currency, rates)}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      of {formatMoney(g.target, currency, rates)}
                    </div>
                  </div>
                </div>

                <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gb-gradient transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                  {remaining > 0
                    ? `${formatMoney(remaining, currency, rates)} remaining to reach goal`
                    : 'Goal target reached'}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={saveInputs[g.id] ?? ''}
                    onChange={(e) =>
                      setSaveInputs((prev) => ({ ...prev, [g.id]: e.target.value }))
                    }
                    placeholder="Save-up amount (NGN)"
                    aria-label={`Save-up amount for ${g.name}`}
                    className="cf-input font-mono-num flex-1 min-w-[140px] px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddSaveUp(g.id)}
                    className="px-3.5 py-2 rounded-xl bg-gb-gradient text-white text-xs font-semibold cursor-pointer hover:brightness-105 whitespace-nowrap"
                  >
                    Add Save-Up
                  </button>

                  {isConfirmingDelete ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onDeleteGoal(g.id)}
                        className="px-2.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(g.id)}
                      title="Delete vault"
                      className="p-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-blue-500 hover:border-blue-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface SplitsViewProps {
  splits: Split[];
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  onCreateSplit: (split: Omit<Split, 'id'>) => Promise<void>;
  onSettleSplit: (id: string) => Promise<void>;
}

export function SplitsView({
  splits,
  currency,
  rates,
  onCreateSplit,
  onSettleSplit,
}: SplitsViewProps) {
  const [friend, setFriend] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amt = parseFloat(amount);
    if (!friend.trim() || !Number.isFinite(amt) || amt <= 0) return;
    await onCreateSplit({ friend: friend.trim(), amount: amt, note: note.trim() });
    setFriend('');
    setAmount('');
    setNote('');
  }

  return (
    <div className="space-y-5">
      <div className="cf-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="h-9 w-9 rounded-xl bg-gb-gradient text-white grid place-items-center">
            <Users className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Split a Bill</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Track shared expenses and settle balances in one click.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={friend}
            onChange={(e) => setFriend(e.target.value)}
            placeholder="Friend's name"
            className="cf-input px-3.5 py-2.5 text-sm"
          />
          <input
            type="number"
            required
            min="1"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Total bill (NGN)"
            className="cf-input font-mono-num px-3.5 py-2.5 text-sm"
          />
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note (e.g. Dinner)"
            className="cf-input px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-gb-gradient text-white text-sm font-semibold cursor-pointer hover:brightness-105 whitespace-nowrap"
          >
            Add Split
          </button>
        </form>
      </div>

      <div className="cf-card p-5 sm:p-6">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
          Active Bill Splits
        </h3>
        {!splits.length ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
            No unsettled bill splits.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {splits.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/70"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {s.friend} owes{' '}
                    <span className="font-mono-num text-gb-gradient font-extrabold">
                      {formatMoney(s.amount / 2, currency, rates)}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num mt-0.5">
                    {s.note || 'Shared bill'} · Total {formatMoney(s.amount, currency, rates)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSettleSplit(s.id)}
                  className="px-3.5 py-1.5 rounded-xl border border-blue-500 text-blue-600 dark:text-blue-400 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-blue-500/10 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Settle</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
