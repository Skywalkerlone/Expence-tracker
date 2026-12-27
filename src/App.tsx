import { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Plus,
  List,
  Target,
  Calendar,
  Vault,
  Users,
  Lightbulb,
  Settings,
  Wallet,
  Menu,
  ChevronLeft,
  LogOut,
} from 'lucide-react';
import {
  apiRequest,
  FALLBACK_RATES,
  fetchFxRates,
  setAuthToken,
} from './api';
import type {
  AuthUser,
  CurrencyCode,
  Goal,
  PageId,
  Split,
  Transaction,
  UserSettings,
} from './types';
import { ToggleSwitch } from './components/ToggleSwitch';
import { AuthScreen } from './components/AuthScreen';
import { DashboardView } from './components/DashboardView';
import { AddExpenseView, TransactionsView } from './components/AddAndTransactionsView';
import { BudgetView, TaxCalendarView } from './components/BudgetAndTaxView';
import { GoalsView, SplitsView } from './components/GoalsAndSplitsView';
import { InsightsView, SettingsView } from './components/InsightsAndSettingsView';

const NAV_ITEMS: Array<{ id: PageId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'add', label: 'Add Expense', icon: Plus },
  { id: 'transactions', label: 'Transactions', icon: List },
  { id: 'budget', label: 'Budget Maker', icon: Target },
  { id: 'tax', label: 'Tax Calendar', icon: Calendar },
  { id: 'goals', label: 'Goals / Vaults', icon: Vault },
  { id: 'split', label: 'Split Bills', icon: Users },
  { id: 'insights', label: 'Insights & AI', icon: Lightbulb },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const PAGE_TITLES: Record<PageId, string> = {
  dashboard: 'Dashboard',
  add: 'Add Expense',
  transactions: 'Transactions',
  budget: 'Budget Maker',
  tax: 'Tax Calendar',
  goals: 'Goals / Vaults',
  split: 'Split Bills',
  insights: 'Insights & Voice Briefing',
  settings: 'Settings',
};

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [page, setPage] = useState<PageId>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Record<string, number>>({});
  const [goals, setGoals] = useState<Goal[]>([]);
  const [splits, setSplits] = useState<Split[]>([]);
  const [settings, setSettings] = useState<UserSettings>({
    currency: 'NGN',
    dark: false,
    voice: 'Kore',
  });
  const [rates, setRates] = useState<Record<CurrencyCode, number>>(FALLBACK_RATES);
  const [fxLive, setFxLive] = useState(false);
  const [aiReady, setAiReady] = useState(false);

  // Sync dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.dark);
  }, [settings.dark]);

  // Load FX rates and server AI readiness
  useEffect(() => {
    fetchFxRates().then((res) => {
      setRates(res.rates);
      setFxLive(res.live);
    });
    apiRequest<{ ok: boolean; aiReady?: boolean }>('/health')
      .then((h) => setAiReady(Boolean(h.aiReady)))
      .catch(() => setAiReady(false));
  }, []);

  const loadUserWorkspace = useCallback(async () => {
    const [txs, bdg, gls, spl, stg] = await Promise.all([
      apiRequest<Transaction[]>('/transactions'),
      apiRequest<Record<string, number>>('/budgets'),
      apiRequest<Goal[]>('/goals'),
      apiRequest<Split[]>('/splits'),
      apiRequest<Record<string, string>>('/settings'),
    ]);
    setTransactions(txs);
    setBudgets(bdg);
    setGoals(gls);
    setSplits(spl);
    setSettings({
      currency: (stg.currency as CurrencyCode) || 'NGN',
      dark: stg.dark === 'true',
      voice: (stg.voice as UserSettings['voice']) || 'Kore',
    });
  }, []);

  async function handleAuthenticated(authedUser: AuthUser) {
    setUser(authedUser);
    setPage('dashboard');
    await loadUserWorkspace();
  }

  function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setTransactions([]);
    setBudgets({});
    setGoals([]);
    setSplits([]);
  }

  async function updateSettings(patch: Partial<UserSettings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    if (user) {
      await apiRequest('/settings', { method: 'PUT', body: patch });
    }
  }

  async function addTransaction(tx: Omit<Transaction, 'id'>) {
    const created = await apiRequest<Transaction>('/transactions', {
      method: 'POST',
      body: tx,
    });
    setTransactions((prev) => [created, ...prev]);
  }

  async function updateTransaction(id: string, patch: Partial<Transaction>) {
    const updated = await apiRequest<Transaction>(`/transactions/${id}`, {
      method: 'PUT',
      body: patch,
    });
    setTransactions((prev) => prev.map((t) => (t.id === id ? updated : t)));
  }

  async function deleteTransaction(id: string) {
    await apiRequest(`/transactions/${id}`, { method: 'DELETE' });
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  }

  async function saveBudgets(next: Record<string, number>) {
    const saved = await apiRequest<Record<string, number>>('/budgets', {
      method: 'PUT',
      body: next,
    });
    setBudgets(saved);
  }

  async function createGoal(goal: Omit<Goal, 'id' | 'saved'>) {
    const created = await apiRequest<Goal>('/goals', {
      method: 'POST',
      body: goal,
    });
    setGoals((prev) => [...prev, created]);
  }

  async function saveUpGoal(id: string, amount: number) {
    const updated = await apiRequest<Goal>(`/goals/${id}/add`, {
      method: 'POST',
      body: { amount },
    });
    setGoals((prev) => prev.map((g) => (g.id === id ? updated : g)));
  }

  async function deleteGoal(id: string) {
    await apiRequest(`/goals/${id}`, { method: 'DELETE' });
    setGoals((prev) => prev.filter((g) => g.id !== id));
  }

  async function createSplit(split: Omit<Split, 'id'>) {
    const created = await apiRequest<Split>('/splits', {
      method: 'POST',
      body: split,
    });
    setSplits((prev) => [...prev, created]);
  }

  async function settleSplit(id: string) {
    await apiRequest(`/splits/${id}`, { method: 'DELETE' });
    setSplits((prev) => prev.filter((s) => s.id !== id));
  }

  function downloadFile(filename: string, content: string, mime: string) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function exportJson() {
    const data = await apiRequest<unknown>('/export.json');
    downloadFile('cashflow-backup.json', JSON.stringify(data, null, 2), 'application/json');
  }

  function exportCsv() {
    let csv = 'Date,Type,Category,Amount,Note,Recurring\n';
    for (const t of transactions) {
      csv += `${t.date},${t.type},${t.category},${t.amount},"${(t.note || '').replace(/"/g, '""')}",${t.recurring}\n`;
    }
    downloadFile('cashflow-transactions.csv', csv, 'text/csv');
  }

  async function importJson(data: unknown) {
    await apiRequest('/import.json', { method: 'POST', body: data });
    await loadUserWorkspace();
  }

  async function clearAllData() {
    await apiRequest('/all', { method: 'DELETE' });
    setTransactions([]);
    setBudgets({});
    setGoals([]);
    setSplits([]);
  }

  if (!user) {
    return (
      <AuthScreen
        dark={settings.dark}
        onToggleDark={(next) => setSettings((prev) => ({ ...prev, dark: next }))}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-[#f4f6f9] dark:bg-[#0f172a] text-slate-900 dark:text-slate-100">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-slate-950 dark:bg-gradient-to-br from-blue-300/10 via-indigo-900/40 to-green-300/40 text-slate-300 rounded-r-3xl transition-all duration-300 ${
          sidebarCollapsed ? 'w-[76px] px-2.5 py-6' : 'w-60 px-4 py-6'
        } ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        <div className="flex items-center gap-2.5 px-1.5 mb-7">
          <span className="h-9 w-9 rounded-xl bg-gb-gradient text-white grid place-items-center shrink-0">
            <Wallet className="w-5 h-5" />
          </span>
          {!sidebarCollapsed && (
            <span className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap">
              CashFlow
            </span>
          )}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPage(item.id);
                  setMobileMenuOpen(false);
                }}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                  sidebarCollapsed ? 'justify-center' : ''
                } ${
                  active
                    ? 'bg-gb-gradient text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!sidebarCollapsed && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="pt-4 space-y-2 border-t border-slate-800">
          {!sidebarCollapsed && (
            <div className="px-2 py-1 text-xs text-slate-400 truncate">
              Hi, <strong className="text-white">{user.name}</strong>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer ${
              sidebarCollapsed ? 'justify-center' : ''
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            title="Collapse sidebar"
            className="hidden md:grid place-items-center w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-300 cursor-pointer"
          >
            <ChevronLeft
              className={`w-4 h-4 transition-transform duration-300 ${
                sidebarCollapsed ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/60 md:hidden"
        />
      )}

      {/* Main Content */}
      <div
        className={`flex-1 min-w-0 transition-all duration-300 ${
          sidebarCollapsed ? 'md:ml-[76px]' : 'md:ml-60'
        }`}
      >
        <header className="sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="md:hidden p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-extrabold text-slate-900 dark:text-white truncate">
              {PAGE_TITLES[page]}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <select
              value={settings.currency}
              onChange={(e) =>
                updateSettings({ currency: e.target.value as CurrencyCode })
              }
              aria-label="Select display currency"
              className="hidden sm:block cf-input px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="NGN">₦ NGN</option>
              <option value="USD">$ USD</option>
              <option value="EUR">€ EUR</option>
              <option value="GBP">£ GBP</option>
            </select>

            <ToggleSwitch
              id="topbar-theme-switch"
              checked={settings.dark}
              onChange={(next) => updateSettings({ dark: next })}
              label={settings.dark ? 'Dark' : 'Light'}
            />

            <button
              type="button"
              onClick={() => setPage('add')}
              className="px-3.5 py-2 rounded-xl bg-gb-gradient text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-105 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Add Expense</span>
            </button>
          </div>
        </header>

        <main className="p-4 sm:p-6 max-w-6xl mx-auto">
          {page === 'dashboard' && (
            <DashboardView
              user={user}
              transactions={transactions}
              currency={settings.currency}
              rates={rates}
              dark={settings.dark}
              voice={settings.voice}
              onVoiceChange={(v) => updateSettings({ voice: v })}
              onAddTransaction={addTransaction}
              onNavigate={setPage}
            />
          )}

          {page === 'add' && <AddExpenseView onAddTransaction={addTransaction} />}

          {page === 'transactions' && (
            <TransactionsView
              transactions={transactions}
              currency={settings.currency}
              rates={rates}
              onUpdateTransaction={updateTransaction}
              onDeleteTransaction={deleteTransaction}
            />
          )}

          {page === 'budget' && (
            <BudgetView
              budgets={budgets}
              transactions={transactions}
              currency={settings.currency}
              rates={rates}
              onSaveBudgets={saveBudgets}
            />
          )}

          {page === 'tax' && (
            <TaxCalendarView
              transactions={transactions}
              currency={settings.currency}
              rates={rates}
            />
          )}

          {page === 'goals' && (
            <GoalsView
              goals={goals}
              currency={settings.currency}
              rates={rates}
              onCreateGoal={createGoal}
              onSaveUpGoal={saveUpGoal}
              onDeleteGoal={deleteGoal}
            />
          )}

          {page === 'split' && (
            <SplitsView
              splits={splits}
              currency={settings.currency}
              rates={rates}
              onCreateSplit={createSplit}
              onSettleSplit={settleSplit}
            />
          )}

          {page === 'insights' && (
            <InsightsView
              user={user}
              transactions={transactions}
              currency={settings.currency}
              rates={rates}
              voice={settings.voice}
              onVoiceChange={(v) => updateSettings({ voice: v })}
            />
          )}

          {page === 'settings' && (
            <SettingsView
              user={user}
              settings={settings}
              fxLive={fxLive}
              aiReady={aiReady}
              onUpdateSettings={updateSettings}
              onExportJson={exportJson}
              onExportCsv={exportCsv}
              onImportJson={importJson}
              onClearAll={clearAllData}
              onLogout={handleLogout}
            />
          )}
        </main>
      </div>
    </div>
  );
}
