/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Compass,
  Home,
  LayoutGrid,
  LogOut,
  PiggyBank,
  Smartphone,
  Target,
  TrendingDown,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import {
  AutoPostedRecurringSummaryItem,
  BudgetRecord,
  DashboardSummary,
  DetectedTransactionRecord,
  ExpenseRecord,
  GovernmentSchemeRecord,
  IncomeRecord,
  NavigationSection,
  RecurringRuleRecord,
  SavingsGoalRecord,
  SmartDetectionSettings,
  UserProfile,
} from './types/finance';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';
import { fomoApi } from './utils/api';
import {
  computeUpcomingRecurringReminders,
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
  triggerRecurringBrowserNotifications,
} from './utils/recurringScheduler';
import { AuthScreen } from './components/AuthScreen';
import { DashboardView } from './components/DashboardView';
import { IncomeView } from './components/IncomeView';
import { ExpenseView } from './components/ExpenseView';
import { BudgetPlannerView } from './components/BudgetPlannerView';
import { SavingsGoalsView } from './components/SavingsGoalsView';
import { GovernmentSchemesView } from './components/GovernmentSchemesView';
import { FinancialInsightsView } from './components/FinancialInsightsView';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { SmartDetectionView } from './components/SmartDetectionView';
import { AvatarBadge } from './components/LifestyleArtwork';

const NAV_ITEMS: {
  id: NavigationSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Overview', icon: Home },
  { id: 'smart-detection', label: 'Smart Detection', icon: Smartphone },
  { id: 'income', label: 'Income', icon: TrendingUp },
  { id: 'expenses', label: 'Expenses', icon: TrendingDown },
  { id: 'budgets', label: 'Budget Planner', icon: Target },
  { id: 'goals', label: 'Savings Goals', icon: PiggyBank },
  { id: 'schemes', label: 'Government Schemes', icon: Compass },
  { id: 'insights', label: 'Financial Insights', icon: BarChart3 },
  { id: 'profile', label: 'Profile and Settings', icon: User },
];

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeSection, setActiveSection] = useState<NavigationSection>('overview');
  const [isInitializing, setIsInitializing] = useState(true);

  // App data stores fetched from Cloud Firestore
  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [incomes, setIncomes] = useState<IncomeRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [budgets, setBudgets] = useState<BudgetRecord[]>([]);
  const [goals, setGoals] = useState<SavingsGoalRecord[]>([]);
  const [schemes, setSchemes] = useState<GovernmentSchemeRecord[]>([]);
  const [smartSettings, setSmartSettings] = useState<SmartDetectionSettings>({
    enabled: true,
    sms_permission_granted: true,
    notification_listener_granted: true,
    auto_ignore_otps: true,
    on_device_only_mode: true,
  });
  const [detectedTransactions, setDetectedTransactions] = useState<DetectedTransactionRecord[]>(
    []
  );
  const [recurringRules, setRecurringRules] = useState<RecurringRuleRecord[]>([]);
  const [autoPostedSummary, setAutoPostedSummary] = useState<AutoPostedRecurringSummaryItem[]>([]);
  const [browserNotifPermission, setBrowserNotifPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getBrowserNotificationPermission());

  // Quick add modal triggers from Overview Dashboard
  const [quickOpenIncomeModal, setQuickOpenIncomeModal] = useState(false);
  const [quickOpenExpenseModal, setQuickOpenExpenseModal] = useState(false);

  // Mobile "More Sections" sheet drawer
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const recurringReminders = useMemo(
    () => computeUpcomingRecurringReminders(recurringRules),
    [recurringRules]
  );

  const loadAllUserData = useCallback(async (explicitUid?: string) => {
    const uid = explicitUid || auth.currentUser?.uid;
    if (!uid) return;
    try {
      const data = await fomoApi.loadAllUserData(uid);
      setDashboard(data.dashboard);
      setIncomes(data.incomes);
      setExpenses(data.expenses);
      setBudgets(data.budgets);
      setGoals(data.goals);
      setSchemes(data.schemes);
      setSmartSettings(data.smartSettings);
      setDetectedTransactions(data.detectedTransactions);
      setRecurringRules(data.recurringRules);
      if (data.autoPostedSummary.length > 0) {
        setAutoPostedSummary((prev) => [...data.autoPostedSummary, ...prev]);
      }
    } catch (err) {
      console.error('Error loading user financial data:', err);
    }
  }, []);

  useEffect(() => {
    if (!user || recurringReminders.length === 0) return;
    triggerRecurringBrowserNotifications(
      recurringReminders,
      user.notification_preferences?.recurring_reminders !== false
    );
  }, [user, recurringReminders, browserNotifPermission]);

  const handleEnableBrowserNotifications = useCallback(async () => {
    const permission = await requestBrowserNotificationPermission();
    setBrowserNotifPermission(permission);
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) return;
      if (firebaseUser) {
        try {
          const { profile, smartSettings: loadedSmart } =
            await fomoApi.ensureUserProfile(firebaseUser);
          if (!active) return;
          setUser(profile);
          setSmartSettings(loadedSmart);
          await loadAllUserData(firebaseUser.uid);
        } catch (err) {
          console.error('Failed to hydrate authenticated user workspace:', err);
        } finally {
          if (active) setIsInitializing(false);
        }
      } else {
        setUser(null);
        setDashboard(null);
        setIncomes([]);
        setExpenses([]);
        setBudgets([]);
        setGoals([]);
        setDetectedTransactions([]);
        setRecurringRules([]);
        setAutoPostedSummary([]);
        setActiveSection('overview');
        setIsInitializing(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadAllUserData]);

  const handleLogout = async () => {
    try {
      await fomoApi.logout();
    } catch {
      // ignore sign-out errors
    }
    setUser(null);
    setDashboard(null);
    setRecurringRules([]);
    setAutoPostedSummary([]);
    setIsMobileMenuOpen(false);
  };

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-[#F5EBDD] text-[#292725] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <p className="text-3xl font-display font-extrabold tracking-tight">
            FOMO<span className="text-[#B85C38]">.</span>
          </p>
          <p className="text-xs text-[#78716A]">Loading your financial workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="min-h-screen bg-[#F5EBDD] text-[#292725] flex flex-col lg:flex-row">
      {/* Desktop Sidebar Navigation (8 required sections) */}
      <aside className="hidden lg:flex lg:w-68 xl:w-72 bg-[#292725] text-[#F5EBDD] flex-col justify-between p-6 shrink-0 sticky top-0 h-screen">
        <div className="space-y-8">
          {/* Brand Logo */}
          <div className="flex items-center justify-between px-2">
            <button
              type="button"
              onClick={() => setActiveSection('overview')}
              className="text-2xl font-display font-extrabold tracking-tight text-[#FAF5EE] cursor-pointer"
            >
              FOMO<span className="text-[#B85C38]">.</span>
            </button>
            <span className="text-[11px] font-mono-num text-[#EADBC8]/70">₹ INR</span>
          </div>

          {/* Primary Navigation Links */}
          <nav aria-label="Main Navigation" className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              const pendingCount =
                item.id === 'smart-detection'
                  ? detectedTransactions.filter((t) => t.status === 'pending').length
                  : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-xs font-display font-bold transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#B85C38] text-[#FAF5EE] shadow-md'
                      : 'text-[#EADBC8]/80 hover:bg-[#FAF5EE]/10 hover:text-[#FAF5EE]'
                  }`}
                >
                  <span className="flex items-center gap-3.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {pendingCount > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono-num font-bold ${
                        isActive
                          ? 'bg-[#292725] text-[#FAF5EE]'
                          : 'bg-[#B85C38] text-[#FAF5EE]'
                      }`}
                    >
                      {pendingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* User Footer Card in Sidebar */}
        <div className="pt-6 border-t border-[#F5EBDD]/15 space-y-3">
          <div className="flex items-center gap-3 px-2">
            <AvatarBadge variant={user.profile_picture} name={user.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-display font-bold text-[#FAF5EE] truncate">
                {user.name}
              </p>
              <p className="text-[11px] text-[#EADBC8]/70 truncate">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAF5EE]/10 hover:bg-[#B93829] text-[#FAF5EE] text-xs font-semibold transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Mobile Top Header (under 56px height) */}
        <header className="lg:hidden sticky top-0 z-30 bg-[#F5EBDD]/95 backdrop-blur-md border-b border-[#292725]/10 px-4 h-13 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveSection('overview')}
            className="text-xl font-display font-extrabold tracking-tight text-[#292725] shrink-0"
          >
            FOMO<span className="text-[#B85C38]">.</span>
          </button>

          <span className="text-xs font-display font-bold text-[#292725] truncate">
            {NAV_ITEMS.find((i) => i.id === activeSection)?.label}
          </span>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-12">
          {activeSection === 'overview' && dashboard && (
            <DashboardView
              user={user}
              dashboard={dashboard}
              pendingDetections={detectedTransactions.filter((t) => t.status === 'pending')}
              onQuickConfirmDetection={async (tx) => {
                await fomoApi.confirmDetectedTransaction(tx.id);
                await loadAllUserData();
              }}
              recurringReminders={recurringReminders}
              autoPostedSummary={autoPostedSummary}
              onDismissAutoPostedSummary={() => setAutoPostedSummary([])}
              onConfirmRecurringReminder={async (ruleId, dueDate, overrideAmount) => {
                await fomoApi.confirmPendingRecurringOccurrence(ruleId, dueDate, overrideAmount);
                await loadAllUserData();
              }}
              onSkipRecurringReminder={async (ruleId, dueDate) => {
                await fomoApi.skipPendingRecurringOccurrence(ruleId, dueDate);
                await loadAllUserData();
              }}
              onLogEarlyRecurring={async (ruleId) => {
                await fomoApi.logEarlyRecurringOccurrence(ruleId);
                await loadAllUserData();
              }}
              browserNotifPermission={browserNotifPermission}
              onEnableBrowserNotifications={handleEnableBrowserNotifications}
              onNavigate={(sec) => setActiveSection(sec)}
              onQuickAddIncome={() => {
                setQuickOpenIncomeModal(true);
                setActiveSection('income');
              }}
              onQuickAddExpense={() => {
                setQuickOpenExpenseModal(true);
                setActiveSection('expenses');
              }}
            />
          )}

          {activeSection === 'smart-detection' && (
            <SmartDetectionView
              settings={smartSettings}
              transactions={detectedTransactions}
              onRefresh={loadAllUserData}
              onNavigate={(sec) => setActiveSection(sec)}
            />
          )}

          {activeSection === 'income' && (
            <IncomeView
              incomes={incomes}
              recurringRules={recurringRules.filter((r) => r.type === 'income')}
              onRefresh={loadAllUserData}
              initialOpenModal={quickOpenIncomeModal}
              onModalClosed={() => setQuickOpenIncomeModal(false)}
            />
          )}

          {activeSection === 'expenses' && (
            <ExpenseView
              expenses={expenses}
              recurringRules={recurringRules.filter((r) => r.type === 'expense')}
              onRefresh={loadAllUserData}
              initialOpenModal={quickOpenExpenseModal}
              onModalClosed={() => setQuickOpenExpenseModal(false)}
            />
          )}

          {activeSection === 'budgets' && (
            <BudgetPlannerView
              budgets={budgets}
              expenses={expenses}
              onRefresh={loadAllUserData}
            />
          )}

          {activeSection === 'goals' && (
            <SavingsGoalsView goals={goals} onRefresh={loadAllUserData} />
          )}

          {activeSection === 'schemes' && (
            <GovernmentSchemesView
              schemes={schemes}
              user={user}
              monthlyIncome={dashboard?.totals.monthlyIncome || 0}
              totalIncome={dashboard?.totals.totalIncome || 0}
              monthlyExpenses={dashboard?.totals.monthlyExpenses || 0}
              totalSavings={dashboard?.totals.totalSavings || 0}
              topExpenseCategories={(dashboard?.categoryExpenseBreakdown || [])
                .slice(0, 4)
                .map((c) => `${c.category} (₹${c.amount.toLocaleString('en-IN')})`)
                .join(', ')}
              activeGoalsSummary={(dashboard?.activeGoals || [])
                .map(
                  (g) =>
                    `${g.goal_name} (Saved ₹${g.current_amount.toLocaleString('en-IN')} of ₹${g.target_amount.toLocaleString('en-IN')})`
                )
                .join('; ')}
            />
          )}

          {activeSection === 'insights' && dashboard && (
            <FinancialInsightsView
              dashboard={dashboard}
              onNavigate={(sec) => setActiveSection(sec)}
            />
          )}

          {activeSection === 'profile' && (
            <ProfileSettingsView
              user={user}
              onUserUpdated={(updated) => setUser(updated)}
              onLogout={handleLogout}
              browserNotifPermission={browserNotifPermission}
              onEnableBrowserNotifications={handleEnableBrowserNotifications}
            />
          )}
        </main>
      </div>

      {/* Mobile Floating Rounded Bottom Navigation Bar inspired by Reference Image */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-3 left-4 right-4 z-40 bg-[#292725] text-[#F5EBDD] rounded-full px-3 py-2 shadow-2xl flex items-center justify-between border border-[#FAF5EE]/10"
      >
        <button
          type="button"
          onClick={() => setActiveSection('overview')}
          aria-label="Overview"
          className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
            activeSection === 'overview'
              ? 'bg-[#FAF5EE] text-[#292725] shadow-md'
              : 'text-[#F5EBDD]/80 hover:text-[#FAF5EE]'
          }`}
        >
          <Home className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('expenses')}
          aria-label="Expenses"
          className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
            activeSection === 'expenses'
              ? 'bg-[#B85C38] text-[#FAF5EE] shadow-md'
              : 'text-[#F5EBDD]/80 hover:text-[#FAF5EE]'
          }`}
        >
          <TrendingDown className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('budgets')}
          aria-label="Budget Planner"
          className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
            activeSection === 'budgets'
              ? 'bg-[#B85C38] text-[#FAF5EE] shadow-md'
              : 'text-[#F5EBDD]/80 hover:text-[#FAF5EE]'
          }`}
        >
          <Target className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('insights')}
          aria-label="Financial Insights"
          className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
            activeSection === 'insights'
              ? 'bg-[#B85C38] text-[#FAF5EE] shadow-md'
              : 'text-[#F5EBDD]/80 hover:text-[#FAF5EE]'
          }`}
        >
          <BarChart3 className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => setIsMobileMenuOpen(true)}
          aria-label="All Sections"
          className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
            ['smart-detection', 'income', 'goals', 'schemes', 'profile'].includes(activeSection)
              ? 'bg-[#B85C38] text-[#FAF5EE] shadow-md'
              : 'text-[#F5EBDD]/80 hover:text-[#FAF5EE]'
          }`}
        >
          <LayoutGrid className="w-5 h-5" />
        </button>
      </nav>

      {/* Mobile Full Navigation Bottom Sheet Drawer */}
      {isMobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="lg:hidden fixed inset-0 z-50 bg-[#292725]/60 backdrop-blur-sm flex items-end"
        >
          <div className="bg-[#FAF5EE] w-full rounded-t-[32px] p-6 space-y-4 border-t border-[#292725]/15">
            <div className="flex items-center justify-between">
              <span className="text-base font-display font-extrabold text-[#292725]">
                FOMO Navigation
              </span>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-full bg-[#F5EBDD] text-[#292725]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setIsMobileMenuOpen(false);
                    }}
                    className={`flex items-center gap-2.5 p-3.5 rounded-2xl text-xs font-display font-bold text-left ${
                      isActive
                        ? 'bg-[#B85C38] text-[#FAF5EE]'
                        : 'bg-[#F5EBDD] text-[#292725]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-3 rounded-2xl bg-[#292725] text-[#F5EBDD] text-xs font-display font-bold flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
