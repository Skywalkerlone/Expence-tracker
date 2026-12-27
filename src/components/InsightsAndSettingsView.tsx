import { useState } from 'react';
import { Sparkles, Loader2, Download, Upload, LogOut, Trash2 } from 'lucide-react';
import {
  CATEGORIES,
  VOICE_OPTIONS,
  type AiInsights,
  type AuthUser,
  type CategoryAdvice,
  type CurrencyCode,
  type Transaction,
  type UserSettings,
  type VoiceOption,
} from '../types';
import { apiRequest, formatMoney } from '../api';
import { ToggleSwitch } from './ToggleSwitch';
import { VoiceBriefingCard } from './VoiceBriefingCard';

interface InsightsViewProps {
  user: AuthUser;
  transactions: Transaction[];
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  voice: VoiceOption;
  onVoiceChange: (v: VoiceOption) => void;
}

export function InsightsView({
  user,
  transactions,
  currency,
  rates,
  voice,
  onVoiceChange,
}: InsightsViewProps) {
  const [aiInsights, setAiInsights] = useState<AiInsights | null>(null);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [insightsError, setInsightsError] = useState('');

  const [selectedCategory, setSelectedCategory] = useState<string>('Food');
  const [categoryAdvice, setCategoryAdvice] = useState<CategoryAdvice | null>(null);
  const [loadingCat, setLoadingCat] = useState(false);
  const [catError, setCatError] = useState('');

  const now = new Date();
  const ym = now.toISOString().slice(0, 7);
  const monthExpenses = transactions.filter(
    (t) => t.type === 'expense' && t.date.startsWith(ym),
  );

  const byCat: Record<string, number> = {};
  const byDay: Record<string, number> = {};
  for (const t of monthExpenses) {
    byCat[t.category] = (byCat[t.category] || 0) + t.amount;
    byDay[t.date] = (byDay[t.date] || 0) + t.amount;
  }
  const topCat = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
  const bigDay = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0];
  const totalSpent = monthExpenses.reduce((s, t) => s + t.amount, 0);
  const daysElapsed = Math.max(1, now.getDate());
  const projection = (totalSpent / daysElapsed) * 30;

  const fallbackVoiceScript = monthExpenses.length
    ? `Hi ${user.name}, here is what you need to know right now. Your top spending category this month is ${topCat?.[0]} at ${Math.round(topCat?.[1] || 0)}. Your highest single spending day was ${bigDay?.[0]}. At your current pace, projected monthly spending is ${Math.round(projection)}. Generate your full AI insights for tailored category recommendations.`
    : `Hello ${user.name}. Once you add a few expenses this month, CashFlow can generate a personalized briefing and read your key takeaways aloud.`;

  async function generateInsights() {
    setLoadingInsights(true);
    setInsightsError('');
    try {
      const res = await apiRequest<AiInsights>('/ai/insights', { method: 'POST' });
      setAiInsights(res);
    } catch (err) {
      setInsightsError(err instanceof Error ? err.message : 'Unable to generate AI insights.');
    } finally {
      setLoadingInsights(false);
    }
  }

  async function runCategoryDeepDive() {
    setLoadingCat(true);
    setCatError('');
    try {
      const res = await apiRequest<CategoryAdvice>('/ai/category-advice', {
        method: 'POST',
        body: { category: selectedCategory, currency },
      });
      setCategoryAdvice(res);
    } catch (err) {
      setCatError(err instanceof Error ? err.message : 'Unable to analyze category.');
    } finally {
      setLoadingCat(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Live Snapshot */}
      <div className="cf-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Generative Insights for {user.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              AI-powered spending analysis, need-to-know briefing, and spoken voice summary.
            </p>
          </div>
          <button
            type="button"
            onClick={generateInsights}
            disabled={loadingInsights}
            className="px-4 py-2.5 rounded-xl bg-gb-gradient text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer hover:brightness-105 disabled:opacity-60 whitespace-nowrap"
          >
            {loadingInsights ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{loadingInsights ? 'Generating Insights...' : 'Generate AI Insights'}</span>
          </button>
        </div>

        {!monthExpenses.length ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Add some expenses this month to unlock full statistical projections.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-3.5 border border-slate-200/80 dark:border-slate-700/70">
              <div className="text-xs text-slate-500 dark:text-slate-400">Top Category</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                {topCat?.[0]} ·{' '}
                <span className="font-mono-num">{formatMoney(topCat?.[1] || 0, currency, rates)}</span>
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-3.5 border border-slate-200/80 dark:border-slate-700/70">
              <div className="text-xs text-slate-500 dark:text-slate-400">Biggest Day</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 font-mono-num">
                {bigDay?.[0]} · {formatMoney(bigDay?.[1] || 0, currency, rates)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-3.5 border border-slate-200/80 dark:border-slate-700/70">
              <div className="text-xs text-slate-500 dark:text-slate-400">30-Day Projection</div>
              <div className="text-sm font-bold text-blue-600 dark:text-blue-400 mt-0.5 font-mono-num">
                {formatMoney(projection, currency, rates)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-3.5 border border-slate-200/80 dark:border-slate-700/70">
              <div className="text-xs text-slate-500 dark:text-slate-400">Monthly Volume</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 font-mono-num">
                {formatMoney(totalSpent, currency, rates)} · {monthExpenses.length} tx
              </div>
            </div>
          </div>
        )}

        {insightsError && (
          <div className="rounded-xl border border-blue-500/40 bg-blue-50 dark:bg-blue-950/40 px-4 py-3 text-sm text-slate-800 dark:text-slate-200">
            {insightsError}
          </div>
        )}

        {aiInsights && (
          <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-700">
            <div>
              <h3 className="text-base font-extrabold text-gb-gradient">{aiInsights.headline}</h3>
              <p className="text-sm text-slate-700 dark:text-slate-300 mt-1.5 leading-relaxed">
                {aiInsights.executiveSummary}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-4 border border-slate-200/80 dark:border-slate-700/70 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Category Highlights
                </h4>
                <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                  {aiInsights.categoryHighlights.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl bg-gb-gradient-subtle p-4 border border-blue-500/40 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Need to Know Action Plan
                </h4>
                <ul className="space-y-1.5 text-sm text-slate-800 dark:text-slate-200 list-disc pl-4">
                  {aiInsights.needToKnow.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Gemini Voice Briefing Player */}
      <VoiceBriefingCard
        title="Voice Reading — Need to Know Briefing"
        script={aiInsights?.voiceScript || fallbackVoiceScript}
        defaultVoice={voice}
        onVoiceChange={onVoiceChange}
        styleHint="Friendly, clear financial advisor delivering key need-to-know takeaways"
      />

      {/* Per-Category AI Helper */}
      <div className="cf-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Category AI Assistant
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Get generative text coaching tailored to any spending category.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="cf-input px-3 py-2 text-sm"
              aria-label="Choose category for AI coaching"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={runCategoryDeepDive}
              disabled={loadingCat}
              className="px-4 py-2 rounded-xl bg-gb-gradient text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-105 disabled:opacity-60 whitespace-nowrap"
            >
              {loadingCat ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>Analyze {selectedCategory}</span>
            </button>
          </div>
        </div>

        {catError && (
          <div className="rounded-xl border border-blue-500/40 bg-blue-50 dark:bg-blue-950/40 px-4 py-2.5 text-sm text-slate-800 dark:text-slate-200">
            {catError}
          </div>
        )}

        {categoryAdvice && (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-blue-500/40 p-4 space-y-3">
            <p className="text-sm font-medium text-slate-900 dark:text-white leading-relaxed">
              {categoryAdvice.summary}
            </p>
            <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
              {categoryAdvice.tips.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-700 text-xs">
              <span className="text-slate-600 dark:text-slate-400">
                Watchout: {categoryAdvice.watchout}
              </span>
              <span className="font-mono-num font-bold text-blue-600 dark:text-blue-400">
                Suggested monthly limit: {formatMoney(categoryAdvice.suggestedBudget, currency, rates)}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface SettingsViewProps {
  user: AuthUser;
  settings: UserSettings;
  fxLive: boolean;
  aiReady: boolean;
  onUpdateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  onExportJson: () => Promise<void>;
  onExportCsv: () => void;
  onImportJson: (data: unknown) => Promise<void>;
  onClearAll: () => Promise<void>;
  onLogout: () => void;
}

export function SettingsView({
  user,
  settings,
  fxLive,
  aiReady,
  onUpdateSettings,
  onExportJson,
  onExportCsv,
  onImportJson,
  onClearAll,
  onLogout,
}: SettingsViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [feedback, setFeedback] = useState('');

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await onImportJson(parsed);
      setFeedback('Backup imported successfully.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Invalid JSON backup file.');
    }
    e.target.value = '';
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="cf-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-700">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Account & Preferences</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Signed in as {user.name} ({user.email})
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="px-3.5 py-2 rounded-xl border border-blue-500 text-blue-600 dark:text-blue-400 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-blue-500/10 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>

        <div className="flex items-center justify-between py-2 border-b border-slate-200/80 dark:border-slate-800">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">Currency</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              FX Rates: {fxLive ? 'Frankfurter Live' : 'Offline Fallback'}
            </div>
          </div>
          <select
            value={settings.currency}
            onChange={(e) => onUpdateSettings({ currency: e.target.value as CurrencyCode })}
            className="cf-input px-3 py-2 text-sm font-medium"
          >
            <option value="NGN">₦ NGN</option>
            <option value="USD">$ USD</option>
            <option value="EUR">€ EUR</option>
            <option value="GBP">£ GBP</option>
          </select>
        </div>

        <div className="flex items-center justify-between py-2 border-b border-slate-200/80 dark:border-slate-800">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">Appearance</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Switch between light and dark theme
            </div>
          </div>
          <ToggleSwitch
            id="settings-dark-switch"
            checked={settings.dark}
            onChange={(next) => onUpdateSettings({ dark: next })}
            label={settings.dark ? 'Dark' : 'Light'}
          />
        </div>

        <div className="flex items-center justify-between py-2 border-b border-slate-200/80 dark:border-slate-800">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Default Briefing Voice
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              AI Insights & Voice Reading: {aiReady ? 'Gemini API Ready' : 'Waiting for GEMINI_API_KEY in Secrets'}
            </div>
          </div>
          <select
            value={settings.voice}
            onChange={(e) => onUpdateSettings({ voice: e.target.value as VoiceOption })}
            className="cf-input px-3 py-2 text-sm font-medium"
          >
            {VOICE_OPTIONS.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-slate-200/80 dark:border-slate-800">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">Export Backup</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Download your ledger as JSON or CSV
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExportJson}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-blue-500 hover:text-blue-500 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={onExportCsv}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-blue-500 hover:text-blue-500 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-slate-200/80 dark:border-slate-800">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">Import Backup</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Restore from a CashFlow JSON backup
            </div>
          </div>
          <label className="px-3.5 py-2 rounded-xl bg-gb-gradient text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-105">
            <Upload className="w-3.5 h-3.5" />
            <span>Import JSON</span>
            <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">Reset Workspace</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Clear all transactions, budgets, vaults, and splits for this account
            </div>
          </div>
          {confirmClear ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onClearAll();
                  setConfirmClear(false);
                  setFeedback('All account records cleared.');
                }}
                className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Clear All
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="px-3.5 py-2 rounded-xl border border-blue-500 text-blue-600 dark:text-blue-400 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-blue-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear All Data</span>
            </button>
          )}
        </div>

        {feedback && (
          <div className="rounded-xl border border-blue-500/40 bg-blue-50 dark:bg-blue-950/40 px-4 py-2.5 text-sm text-slate-800 dark:text-slate-200">
            {feedback}
          </div>
        )}
      </div>
    </div>
  );
}
