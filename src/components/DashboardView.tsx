import React, { useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  CalendarClock,
  Check,
  Compass,
  Lightbulb,
  PiggyBank,
  Plus,
  Repeat,
  Search,
  SkipForward,
  Smartphone,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  AutoPostedRecurringSummaryItem,
  DashboardSummary,
  DetectedTransactionRecord,
  NavigationSection,
  RecurringReminderItem,
  UserProfile,
} from '../types/finance';
import { formatINR, formatIndianDate } from '../utils/financeCalculations';
import { FREQUENCY_LABELS } from '../utils/recurringScheduler';
import {
  AvatarBadge,
  BalanceSpheresArtwork,
  SculpturalRingsArtwork,
} from './LifestyleArtwork';
import { DashboardCharts } from './DashboardCharts';

interface DashboardViewProps {
  user: UserProfile;
  dashboard: DashboardSummary;
  pendingDetections?: DetectedTransactionRecord[];
  onQuickConfirmDetection?: (tx: DetectedTransactionRecord) => Promise<void>;
  recurringReminders?: RecurringReminderItem[];
  autoPostedSummary?: AutoPostedRecurringSummaryItem[];
  onDismissAutoPostedSummary?: () => void;
  onConfirmRecurringReminder?: (
    ruleId: string,
    dueDate: string,
    overrideAmount?: number
  ) => Promise<void>;
  onSkipRecurringReminder?: (ruleId: string, dueDate: string) => Promise<void>;
  onLogEarlyRecurring?: (ruleId: string) => Promise<void>;
  browserNotifPermission?: NotificationPermission | 'unsupported';
  onEnableBrowserNotifications?: () => Promise<void>;
  onNavigate: (section: NavigationSection) => void;
  onQuickAddIncome: () => void;
  onQuickAddExpense: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  dashboard,
  pendingDetections = [],
  onQuickConfirmDetection,
  recurringReminders = [],
  autoPostedSummary = [],
  onDismissAutoPostedSummary,
  onConfirmRecurringReminder,
  onSkipRecurringReminder,
  onLogEarlyRecurring,
  browserNotifPermission = 'unsupported',
  onEnableBrowserNotifications,
  onNavigate,
  onQuickAddIncome,
  onQuickAddExpense,
}) => {
  const [selectedDayOffset, setSelectedDayOffset] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [busyReminderId, setBusyReminderId] = useState<string | null>(null);
  const [editingAmountId, setEditingAmountId] = useState<string | null>(null);
  const [overrideAmountInput, setOverrideAmountInput] = useState('');

  const today = new Date();
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];

  // Build 7-day pill scroller centered around today (like the reference image)
  const weekDays = Array.from({ length: 7 }, (_, idx) => {
    const offset = idx - 3;
    const d = new Date(today);
    d.setDate(today.getDate() + offset);
    const iso = d.toISOString().slice(0, 10);
    const hasActivity = dashboard.recentTransactions.some((t) => t.transaction_date === iso);
    return {
      offset,
      dayLabel: dayNames[d.getDay()],
      dateNum: d.getDate(),
      iso,
      hasActivity,
    };
  });

  const filteredTransactions = dashboard.recentTransactions.filter((t) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      t.description.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      String(t.amount).includes(q)
    );
  });

  const { totals, budgetOverview, activeGoals, insights, recommendedSchemes } = dashboard;

  const firstName = (user.name || 'Friend').split(' ')[0];

  return (
    <div className="space-y-7 pb-10">
      {/* Personalized Lifestyle Header inspired directly by reference image */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF5EE] rounded-[32px] p-5 sm:p-6 border border-[#292725]/10 shadow-sm">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="cursor-pointer focus:outline-none"
            title="View Profile & Settings"
          >
            <AvatarBadge variant={user.profile_picture} name={user.name} size="md" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-display font-extrabold text-[#292725]">
                Hello, {firstName}
              </h1>
            </div>
            <p className="text-xs text-[#78716A]">
              Today {today.getDate()} {monthNames[today.getMonth()]}. · {user.occupation}
            </p>
          </div>
        </div>

        {/* Search, Notifications & Quick Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-4 h-4 text-[#78716A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search activity..."
              aria-label="Search recent transactions"
              className="w-full sm:w-48 pl-9 pr-3.5 py-2.5 rounded-full bg-[#F5EBDD] border border-[#292725]/10 text-xs text-[#292725] focus:outline-none focus:border-[#B85C38]"
            />
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNotifications(!showNotifications)}
              aria-label="Toggle financial alerts"
              className="w-10 h-10 rounded-full bg-[#F5EBDD] hover:bg-[#EADBC8] border border-[#292725]/10 flex items-center justify-center text-[#292725] transition-colors cursor-pointer relative"
            >
              <Bell className="w-4 h-4" />
              {(insights.length > 0 || recurringReminders.length > 0) && (
                <span className="w-2 h-2 rounded-full bg-[#B85C38] absolute top-2 right-2.5" />
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 bg-[#FAF5EE] rounded-3xl p-4 shadow-xl border border-[#292725]/15 z-30 space-y-2.5 max-h-96 overflow-y-auto">
                <div className="flex items-center justify-between border-b border-[#292725]/10 pb-2">
                  <span className="text-xs font-display font-bold text-[#292725]">
                    Financial Alerts & Reminders
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNotifications(false)}
                    className="text-[11px] text-[#B85C38] font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                {recurringReminders.slice(0, 3).map((rem) => (
                  <div
                    key={rem.id}
                    className="p-2.5 rounded-2xl bg-[#EADBC8]/70 text-xs space-y-0.5"
                  >
                    <p className="font-semibold text-[#292725]">
                      {rem.kind === 'due_confirmation' ? 'Action Required: ' : 'Upcoming: '}
                      {rem.rule.description}
                    </p>
                    <p className="text-[11px] text-[#4A4642]">
                      {formatINR(rem.rule.amount)} · {formatIndianDate(rem.dueDate)}
                    </p>
                  </div>
                ))}
                {insights.slice(0, 3).map((ins) => (
                  <div key={ins.id} className="p-2.5 rounded-2xl bg-[#F5EBDD] text-xs space-y-0.5">
                    <p className="font-semibold text-[#292725]">{ins.title}</p>
                    <p className="text-[11px] text-[#4A4642]">{ins.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onQuickAddIncome}
            className="px-4 py-2.5 rounded-full bg-[#2F6F4E] hover:bg-[#25583E] text-[#FAF5EE] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Income</span>
          </button>

          <button
            type="button"
            onClick={onQuickAddExpense}
            className="px-4 py-2.5 rounded-full bg-[#B85C38] hover:bg-[#9B492A] text-[#FAF5EE] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* Smart Transaction Detection Prompt Banner (when pending transactions await confirmation) */}
      {pendingDetections.length > 0 && (
        <div
          data-testid="dashboard-smart-detection-banner"
          className="bg-[#292725] text-[#FAF5EE] rounded-[28px] p-5 border border-[#B85C38]/50 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-[#B85C38] text-[#FAF5EE] flex items-center justify-center shrink-0 mt-0.5">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-display font-bold text-[#EADBC8]">
                  FOMO Smart Transaction Detection · {pendingDetections.length} Pending Confirmation
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#FAF5EE] font-medium">
                Latest detected:{' '}
                <strong className="font-mono-num">
                  {formatINR(pendingDetections[0].amount)}
                </strong>{' '}
                at <strong>{pendingDetections[0].merchant_or_sender}</strong> (
                {pendingDetections[0].payment_method} · Suggested:{' '}
                {pendingDetections[0].suggested_category}). Would you like to add this transaction?
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onQuickConfirmDetection && (
              <button
                type="button"
                disabled={confirmingId === pendingDetections[0].id}
                onClick={async () => {
                  setConfirmingId(pendingDetections[0].id);
                  try {
                    await onQuickConfirmDetection(pendingDetections[0]);
                  } finally {
                    setConfirmingId(null);
                  }
                }}
                className="px-4 py-2 rounded-full bg-[#2F6F4E] hover:bg-[#25583E] text-[#FAF5EE] text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {confirmingId === pendingDetections[0].id
                    ? 'Adding...'
                    : `Confirm ${formatINR(pendingDetections[0].amount)}`}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('smart-detection')}
              className="px-4 py-2 rounded-full bg-[#B85C38] hover:bg-[#9B492A] text-[#FAF5EE] text-xs font-display font-bold cursor-pointer"
            >
              Review All ({pendingDetections.length}) →
            </button>
          </div>
        </div>
      )}

      {/* Top Row: Lifestyle Daily Challenge Hero Banner + 7-Day Activity Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Bold Monthly Budget & Amount Spent Hero Card */}
        <div className="lg:col-span-7 bg-[#EADBC8] rounded-[32px] p-6 sm:p-7 border border-[#292725]/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-6 relative overflow-hidden">
          <div className="space-y-4 flex-1 z-10 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#B85C38] tracking-wide">
                Monthly Budget · {monthNames[today.getMonth()]} {today.getFullYear()}
              </span>
              <span
                className={`text-xs font-display font-bold ${
                  budgetOverview.utilizationPercent > 100
                    ? 'text-[#B93829]'
                    : budgetOverview.utilizationPercent >= 80
                    ? 'text-[#C97A2B]'
                    : 'text-[#2F6F4E]'
                }`}
              >
                {budgetOverview.totalBudget > 0
                  ? budgetOverview.utilizationPercent > 100
                    ? `Over budget (${budgetOverview.utilizationPercent}%)`
                    : `${budgetOverview.utilizationPercent}% used`
                  : 'No budget limit set'}
              </span>
            </div>

            {/* Primary Bold Readout: Amount Spent & Monthly Budget */}
            <div className="grid grid-cols-2 gap-4 sm:gap-6">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#4A4642]">
                  Amount Spent
                </p>
                <p
                  data-testid="hero-amount-spent"
                  className={`text-2xl sm:text-4xl font-display font-extrabold font-mono-num tracking-tight mt-1 truncate ${
                    budgetOverview.utilizationPercent > 100
                      ? 'text-[#B93829]'
                      : budgetOverview.utilizationPercent >= 80
                      ? 'text-[#C97A2B]'
                      : 'text-[#292725]'
                  }`}
                >
                  {formatINR(budgetOverview.totalSpent)}
                </p>
              </div>

              <div className="border-l border-[#292725]/15 pl-4 sm:pl-6 min-w-0">
                <p className="text-xs font-semibold text-[#4A4642]">
                  Monthly Budget
                </p>
                <p
                  data-testid="hero-monthly-budget"
                  className="text-2xl sm:text-4xl font-display font-extrabold font-mono-num tracking-tight text-[#292725] mt-1 truncate"
                >
                  {formatINR(budgetOverview.totalBudget)}
                </p>
              </div>
            </div>

            {/* Bold Utilization Progress Bar & Remaining Summary */}
            <div className="space-y-1.5">
              <div className="w-full h-3 bg-[#FAF5EE] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    budgetOverview.utilizationPercent > 100
                      ? 'bg-[#B93829]'
                      : budgetOverview.utilizationPercent >= 80
                      ? 'bg-[#C97A2B]'
                      : 'bg-[#2F6F4E]'
                  }`}
                  style={{ width: `${Math.min(100, budgetOverview.utilizationPercent)}%` }}
                />
              </div>
              <p className="text-xs font-medium text-[#4A4642]">
                {budgetOverview.totalBudget > 0 ? (
                  budgetOverview.remainingBudget >= 0 ? (
                    <>
                      <strong className="font-mono-num text-[#292725]">
                        {formatINR(budgetOverview.remainingBudget)}
                      </strong>{' '}
                      remaining in your {monthNames[today.getMonth()]} budget
                    </>
                  ) : (
                    <>
                      Exceeded budget by{' '}
                      <strong className="font-mono-num text-[#B93829]">
                        {formatINR(Math.abs(budgetOverview.remainingBudget))}
                      </strong>
                    </>
                  )
                ) : (
                  'Set a monthly budget limit to track your remaining allowance.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('budgets')}
                className="px-4 py-2 rounded-full bg-[#292725] text-[#F5EBDD] text-xs font-semibold hover:bg-[#3D3A37] transition-colors cursor-pointer"
              >
                {budgetOverview.totalBudget > 0 ? 'Adjust Budget Plan' : 'Set Monthly Budget'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('insights')}
                className="px-4 py-2 rounded-full bg-[#FAF5EE] text-[#292725] text-xs font-semibold hover:bg-[#F5EBDD] border border-[#292725]/10 transition-colors cursor-pointer"
              >
                View {insights.length} Insights
              </button>
            </div>
          </div>

          <SculpturalRingsArtwork className="w-32 h-32 sm:w-40 sm:h-40 shrink-0 self-center" />
        </div>

        {/* 7-Day Calendar Scroller & Financial Tip Card */}
        <div className="lg:col-span-5 bg-[#FAF5EE] rounded-[32px] p-6 border border-[#292725]/10 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-display font-bold text-[#292725]">
                7-Day Cash Flow Pulse
              </span>
              <span className="text-xs text-[#78716A]">Tap day to inspect</span>
            </div>

            {/* 7 Pill Day Buttons matching the reference image */}
            <div className="grid grid-cols-7 gap-2">
              {weekDays.map((d) => {
                const isSelected = d.offset === selectedDayOffset;
                return (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => setSelectedDayOffset(d.offset)}
                    className={`py-3 rounded-full flex flex-col items-center justify-center transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-[#292725] text-[#F5EBDD] border-[#292725] shadow-md scale-[1.03]'
                        : 'bg-[#F5EBDD] text-[#4A4642] border-[#292725]/10 hover:border-[#B85C38]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full mb-1 ${
                        d.hasActivity
                          ? isSelected
                            ? 'bg-[#B85C38]'
                            : 'bg-[#292725]'
                          : 'bg-transparent'
                      }`}
                    />
                    <span className="text-[11px] opacity-80">{d.dayLabel}</span>
                    <span className="text-xs font-mono-num font-bold mt-0.5">{d.dateNum}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Useful Financial Tip Box */}
          <div className="p-4 rounded-2xl bg-[#F5EBDD] border border-[#292725]/10 flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#B85C38]/15 text-[#B85C38] flex items-center justify-center shrink-0 mt-0.5">
              <Lightbulb className="w-4 h-4" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-display font-bold text-[#292725]">
                50-30-20 Indian Household Rule
              </p>
              <p className="text-xs text-[#4A4642] leading-relaxed">
                Aim to allocate 50% of take-home pay to essentials (housing, groceries, utilities),
                30% to lifestyle choices, and at least 20% straight into emergency & goal savings.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Auto-Posted Recurring Confirmation Banner */}
      {autoPostedSummary.length > 0 && (
        <div
          data-testid="auto-posted-recurring-banner"
          className="bg-[#2F6F4E]/12 border border-[#2F6F4E]/25 rounded-[24px] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <Repeat className="w-4 h-4 text-[#2F6F4E] shrink-0 mt-0.5" />
            <div className="text-xs text-[#292725] space-y-0.5">
              <p className="font-display font-bold">
                Automatically recorded {autoPostedSummary.length} scheduled{' '}
                {autoPostedSummary.length === 1 ? 'transaction' : 'transactions'}
              </p>
              <p className="text-[#4A4642]">
                {autoPostedSummary
                  .slice(0, 3)
                  .map(
                    (item) =>
                      `${item.description} (${item.type === 'income' ? '+' : '-'}${formatINR(
                        item.amount
                      )} on ${formatIndianDate(item.transaction_date)})`
                  )
                  .join(' · ')}
                {autoPostedSummary.length > 3 ? ` · +${autoPostedSummary.length - 3} more` : ''}
              </p>
            </div>
          </div>

          {onDismissAutoPostedSummary && (
            <button
              type="button"
              onClick={onDismissAutoPostedSummary}
              aria-label="Dismiss auto-posted notice"
              className="p-1.5 rounded-full hover:bg-[#2F6F4E]/15 text-[#292725] self-end sm:self-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Recurring Due Confirmations & Upcoming Reminders Panel */}
      {recurringReminders.length > 0 && (
        <div
          data-testid="overview-recurring-reminders"
          className="bg-[#FAF5EE] rounded-[32px] p-6 border border-[#292725]/10 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#292725]/10 pb-3.5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#B85C38]/15 text-[#B85C38] flex items-center justify-center shrink-0">
                <CalendarClock className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-display font-extrabold text-[#292725]">
                  Recurring Reminders & Due Items ({recurringReminders.length})
                </h2>
                <p className="text-xs text-[#78716A]">
                  Confirm scheduled entries waiting for approval or prepare for upcoming cash flows.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {browserNotifPermission === 'default' && onEnableBrowserNotifications && (
                <button
                  type="button"
                  data-testid="enable-browser-alerts-btn"
                  onClick={onEnableBrowserNotifications}
                  className="px-3.5 py-2 rounded-full bg-[#EADBC8] hover:bg-[#DECAB2] text-[#292725] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5 text-[#B85C38]" />
                  <span>Enable Browser Alerts</span>
                </button>
              )}
              {browserNotifPermission === 'granted' && (
                <span className="text-[11px] font-semibold text-[#2F6F4E] whitespace-nowrap">
                  Browser alerts active
                </span>
              )}
            </div>
          </div>

          <div className="divide-y divide-[#292725]/10">
            {recurringReminders.map((rem) => {
              const isConfirmKind = rem.kind === 'due_confirmation';
              const isBusy = busyReminderId === rem.id;
              const isEditingThis = editingAmountId === rem.id;
              const timingLabel =
                rem.daysUntil < 0
                  ? `Overdue by ${Math.abs(rem.daysUntil)} day${
                      Math.abs(rem.daysUntil) === 1 ? '' : 's'
                    }`
                  : rem.daysUntil === 0
                  ? 'Due today'
                  : rem.daysUntil === 1
                  ? 'Due tomorrow'
                  : `Due in ${rem.daysUntil} days`;

              return (
                <div
                  key={rem.id}
                  className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-display font-bold text-[#292725]">
                        {rem.rule.description}
                      </span>
                      <span
                        className={`text-[11px] font-bold ${
                          isConfirmKind
                            ? rem.daysUntil < 0
                              ? 'text-[#B93829]'
                              : 'text-[#B85C38]'
                            : 'text-[#C97A2B]'
                        }`}
                      >
                        · {isConfirmKind ? 'Action Required' : 'Upcoming'} ({timingLabel})
                      </span>
                    </div>

                    <p className="text-xs text-[#78716A]">
                      {rem.rule.type === 'income' ? 'Income' : 'Expense'} · {rem.rule.category} ·{' '}
                      {FREQUENCY_LABELS[rem.rule.frequency]} · Scheduled:{' '}
                      <span className="font-mono-num">{formatIndianDate(rem.dueDate)}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {isEditingThis ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="1"
                          step="any"
                          value={overrideAmountInput}
                          onChange={(e) => setOverrideAmountInput(e.target.value)}
                          aria-label="Adjusted recurring amount"
                          className="w-28 px-3 py-1.5 rounded-xl bg-[#F5EBDD] border border-[#292725]/20 text-xs font-mono-num text-[#292725]"
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            if (!onConfirmRecurringReminder) return;
                            const parsed = Number(overrideAmountInput);
                            setBusyReminderId(rem.id);
                            try {
                              await onConfirmRecurringReminder(
                                rem.rule.id,
                                rem.dueDate,
                                Number.isFinite(parsed) && parsed > 0 ? parsed : undefined
                              );
                              setEditingAmountId(null);
                            } finally {
                              setBusyReminderId(null);
                            }
                          }}
                          className="px-3.5 py-2 rounded-full bg-[#2F6F4E] text-[#FAF5EE] text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          Save & Post
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingAmountId(null)}
                          className="px-3 py-2 rounded-full bg-[#EADBC8] text-[#292725] text-xs font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <span
                          className={`text-sm font-mono-num font-extrabold ${
                            rem.rule.type === 'income' ? 'text-[#2F6F4E]' : 'text-[#292725]'
                          }`}
                        >
                          {rem.rule.type === 'income' ? '+' : '-'}
                          {formatINR(rem.rule.amount)}
                        </span>

                        {isConfirmKind ? (
                          <>
                            {onConfirmRecurringReminder && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={async () => {
                                  setBusyReminderId(rem.id);
                                  try {
                                    await onConfirmRecurringReminder(rem.rule.id, rem.dueDate);
                                  } finally {
                                    setBusyReminderId(null);
                                  }
                                }}
                                className="px-3.5 py-2 rounded-full bg-[#2F6F4E] hover:bg-[#25583E] text-[#FAF5EE] text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>{isBusy ? 'Posting...' : 'Confirm & Post'}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setEditingAmountId(rem.id);
                                setOverrideAmountInput(String(rem.rule.amount));
                              }}
                              className="px-3 py-2 rounded-full bg-[#F5EBDD] hover:bg-[#EADBC8] text-[#292725] text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Adjust
                            </button>

                            {onSkipRecurringReminder && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={async () => {
                                  setBusyReminderId(rem.id);
                                  try {
                                    await onSkipRecurringReminder(rem.rule.id, rem.dueDate);
                                  } finally {
                                    setBusyReminderId(null);
                                  }
                                }}
                                className="px-3 py-2 rounded-full bg-[#F5EBDD] hover:bg-[#EADBC8] text-[#78716A] hover:text-[#292725] text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <SkipForward className="w-3.5 h-3.5" />
                                <span>Skip</span>
                              </button>
                            )}
                          </>
                        ) : (
                          <>
                            {onLogEarlyRecurring && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={async () => {
                                  setBusyReminderId(rem.id);
                                  try {
                                    await onLogEarlyRecurring(rem.rule.id);
                                  } finally {
                                    setBusyReminderId(null);
                                  }
                                }}
                                className="px-3.5 py-2 rounded-full bg-[#292725] hover:bg-[#3D3A37] text-[#FAF5EE] text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
                              >
                                {isBusy ? 'Logging...' : 'Log Now'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate(rem.rule.type === 'income' ? 'income' : 'expenses')
                              }
                              className="px-3 py-2 rounded-full bg-[#F5EBDD] hover:bg-[#EADBC8] text-[#292725] text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Manage
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4 Financial Overview KPI Cards (Derived strictly from user's records) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* 1. Total Income */}
        <div
          onClick={() => onNavigate('income')}
          className="bg-[#FAF5EE] hover:bg-[#EADBC8]/60 transition-colors rounded-[28px] p-6 border border-[#292725]/10 cursor-pointer flex flex-col justify-between space-y-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#4A4642]">Total Income</span>
            <div className="w-10 h-10 rounded-2xl bg-[#2F6F4E]/15 text-[#2F6F4E] flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div>
            <p
              data-testid="kpi-total-income"
              className="text-2xl sm:text-3xl font-display font-extrabold font-mono-num text-[#292725]"
            >
              {formatINR(totals.totalIncome)}
            </p>
            <p className="text-xs text-[#2F6F4E] font-medium mt-1 flex items-center gap-1">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>This month: {formatINR(totals.monthlyIncome)}</span>
            </p>
          </div>
        </div>

        {/* 2. Total Expenses */}
        <div
          onClick={() => onNavigate('expenses')}
          className="bg-[#FAF5EE] hover:bg-[#EADBC8]/60 transition-colors rounded-[28px] p-6 border border-[#292725]/10 cursor-pointer flex flex-col justify-between space-y-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#4A4642]">Total Expenses</span>
            <div className="w-10 h-10 rounded-2xl bg-[#B93829]/15 text-[#B93829] flex items-center justify-center">
              <TrendingDown className="w-5 h-5" />
            </div>
          </div>
          <div>
            <p
              data-testid="kpi-total-expenses"
              className="text-2xl sm:text-3xl font-display font-extrabold font-mono-num text-[#292725]"
            >
              {formatINR(totals.totalExpenses)}
            </p>
            <p className="text-xs text-[#B93829] font-medium mt-1 flex items-center gap-1">
              <ArrowDownRight className="w-3.5 h-3.5" />
              <span>This month: {formatINR(totals.monthlyExpenses)}</span>
            </p>
          </div>
        </div>

        {/* 3. Available Balance */}
        <div className="bg-[#292725] text-[#F5EBDD] rounded-[28px] p-6 flex flex-col justify-between space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#EADBC8]">Available Balance</span>
            <div className="w-10 h-10 rounded-2xl bg-[#B85C38] text-[#FAF5EE] flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <div>
            <p
              data-testid="kpi-available-balance"
              className="text-2xl sm:text-3xl font-display font-extrabold font-mono-num text-[#FAF5EE]"
            >
              {formatINR(totals.availableBalance)}
            </p>
            <p className="text-xs text-[#EADBC8]/80 mt-1">
              Net cash balance (Income minus Expenses)
            </p>
          </div>
        </div>

        {/* 4. Total Savings */}
        <div
          onClick={() => onNavigate('goals')}
          className="bg-[#FAF5EE] hover:bg-[#EADBC8]/60 transition-colors rounded-[28px] p-6 border border-[#292725]/10 cursor-pointer flex flex-col justify-between space-y-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#4A4642]">Total Savings</span>
            <div className="w-10 h-10 rounded-2xl bg-[#B85C38]/15 text-[#B85C38] flex items-center justify-center">
              <PiggyBank className="w-5 h-5" />
            </div>
          </div>
          <div>
            <p
              data-testid="kpi-total-savings"
              className="text-2xl sm:text-3xl font-display font-extrabold font-mono-num text-[#292725]"
            >
              {formatINR(totals.totalSavings)}
            </p>
            <p className="text-xs text-[#4A4642] mt-1">
              Across {activeGoals.length} active savings goals
            </p>
          </div>
        </div>
      </div>

      {/* Chart.js Visualization Module: Monthly Income vs. Expenses Bar Chart & Category Pie Chart */}
      <DashboardCharts
        monthlyTrendProp={dashboard.monthlyTrend}
        categoryBreakdownProp={dashboard.categoryExpenseBreakdown}
      />

      {/* "Your Plan" Asymmetric Bento Grid inspired by reference image */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-display font-extrabold text-[#292725]">
            Your financial plan & spending analysis
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('budgets')}
            className="text-xs font-semibold text-[#B85C38] hover:underline cursor-pointer"
          >
            Manage All Budgets
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column (5 cols): Asymmetric Two-Card Lifestyle Plan Block */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Tall Warm Card: Monthly Budget Overview */}
            <div className="bg-[#EADBC8] rounded-[32px] p-6 flex flex-col justify-between border border-[#292725]/10">
              <div className="space-y-2">
                <span className="text-xs font-semibold text-[#B85C38]">
                  {budgetOverview.utilizationPercent >= 90
                    ? 'High Utilization'
                    : 'Monthly Budget'}
                </span>
                <h3 className="text-xl font-display font-extrabold text-[#292725]">
                  Household Plan
                </h3>
                <p className="text-xs text-[#4A4642]">
                  Limit:{' '}
                  <span className="font-mono-num font-bold text-[#292725]">
                    {formatINR(budgetOverview.totalBudget)}
                  </span>
                </p>
                <p className="text-xs text-[#4A4642]">
                  Spent:{' '}
                  <span className="font-mono-num font-bold text-[#B93829]">
                    {formatINR(budgetOverview.totalSpent)}
                  </span>
                </p>
                <p className="text-xs text-[#4A4642]">
                  Remaining:{' '}
                  <span className="font-mono-num font-bold text-[#2F6F4E]">
                    {formatINR(budgetOverview.remainingBudget)}
                  </span>
                </p>
              </div>

              <div className="space-y-3 pt-6">
                <div>
                  <div className="flex justify-between text-xs font-mono-num font-bold mb-1">
                    <span>Utilization</span>
                    <span>{budgetOverview.utilizationPercent}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-[#FAF5EE] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        budgetOverview.utilizationPercent > 100
                          ? 'bg-[#B93829]'
                          : budgetOverview.utilizationPercent >= 80
                          ? 'bg-[#C97A2B]'
                          : 'bg-[#B85C38]'
                      }`}
                      style={{
                        width: `${Math.min(100, budgetOverview.utilizationPercent)}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Top 2 category bars */}
                <div className="space-y-2 pt-2 border-t border-[#292725]/10">
                  {budgetOverview.categoryProgress.slice(0, 3).map((cp) => (
                    <div key={cp.category} className="text-[11px]">
                      <div className="flex justify-between text-[#292725] font-medium">
                        <span className="truncate">{cp.category}</span>
                        <span className="font-mono-num">{cp.utilizationPercent}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-[#FAF5EE] rounded-full overflow-hidden mt-0.5">
                        <div
                          className={`h-full rounded-full ${
                            cp.status === 'exceeded'
                              ? 'bg-[#B93829]'
                              : cp.status === 'warning'
                              ? 'bg-[#C97A2B]'
                              : 'bg-[#2F6F4E]'
                          }`}
                          style={{ width: `${Math.min(100, cp.utilizationPercent)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Stacked Cards: Top Savings Goal + Quick Welfare Scheme Dock */}
            <div className="flex flex-col justify-between gap-4">
              <div
                onClick={() => onNavigate('goals')}
                className="bg-[#FAF5EE] rounded-[32px] p-6 border border-[#292725]/10 relative overflow-hidden flex-1 cursor-pointer hover:border-[#B85C38] transition-colors"
              >
                <span className="text-xs font-semibold text-[#2F6F4E]">Top Savings Goal</span>
                {activeGoals.length > 0 ? (
                  <div className="space-y-1.5 mt-1 z-10 relative">
                    <h3 className="text-lg font-display font-extrabold text-[#292725] leading-snug">
                      {activeGoals[0].goal_name}
                    </h3>
                    <p className="text-sm font-mono-num font-bold text-[#B85C38]">
                      {formatINR(activeGoals[0].current_amount)}
                    </p>
                    <p className="text-xs text-[#4A4642]">
                      of {formatINR(activeGoals[0].target_amount)} ({activeGoals[0].progressPercent}
                      %)
                    </p>
                    <div className="w-28 h-2 bg-[#EADBC8] rounded-full overflow-hidden mt-2">
                      <div
                        className="h-full bg-[#2F6F4E] rounded-full"
                        style={{ width: `${activeGoals[0].progressPercent}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#4A4642] mt-2">
                    Tap to create your first savings goal.
                  </p>
                )}
                <BalanceSpheresArtwork className="w-20 h-20 absolute -bottom-2 -right-2" />
              </div>

              {/* Compact Quick Dock Card inspired by the pink social card in reference */}
              <div className="bg-[#B85C38] text-[#FAF5EE] rounded-[28px] p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#F5EBDD]/90">Welfare Discovery</p>
                  <p className="text-sm font-display font-bold">8 Scheme Categories</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('schemes')}
                  className="px-3.5 py-2 rounded-full bg-[#292725] text-[#F5EBDD] text-xs font-semibold hover:bg-[#3D3A37] transition-colors cursor-pointer"
                >
                  Explore
                </button>
              </div>
            </div>
          </div>

          {/* Right Column (7 cols): Category-Wise Spending Breakdown & Savings Progress */}
          <div className="lg:col-span-7 bg-[#FAF5EE] rounded-[32px] p-6 sm:p-7 border border-[#292725]/10 flex flex-col justify-between space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-display font-extrabold text-[#292725]">
                  Category-Wise Spending & Savings Progress
                </h3>
                <p className="text-xs text-[#78716A]">
                  Top monthly household expense drivers & active goal milestones
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('expenses')}
                className="text-xs font-semibold text-[#B85C38] hover:underline cursor-pointer self-start sm:self-auto"
              >
                Full Expense Ledger
              </button>
            </div>

            {dashboard.categoryExpenseBreakdown.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {dashboard.categoryExpenseBreakdown.slice(0, 6).map((cat) => (
                  <div
                    key={cat.category}
                    className="p-3.5 rounded-2xl bg-[#F5EBDD] border border-[#292725]/10 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-display font-bold text-[#292725]">{cat.category}</span>
                      <span className="font-mono-num font-bold text-[#292725]">
                        {formatINR(cat.amount)}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#FAF5EE] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#B85C38] rounded-full"
                        style={{ width: `${Math.min(100, cat.percentage)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-[#78716A]">{cat.percentage}% of monthly spend</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#78716A]">
                No expenses recorded yet. Add an expense to see category analysis.
              </p>
            )}

            {/* Active Savings Goals Summary Row */}
            <div className="pt-3 border-t border-[#292725]/10 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-[#2F6F4E]" />
                <span className="font-semibold text-[#292725]">
                  {activeGoals.filter((g) => g.progressPercent < 100).length} goals in progress ·{' '}
                  {activeGoals.filter((g) => g.progressPercent >= 100).length} completed
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('goals')}
                className="font-semibold text-[#2F6F4E] hover:underline cursor-pointer"
              >
                Manage Savings Goals →
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Transactions + Personalized Insights & Government Schemes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Financial Activity */}
        <div className="lg:col-span-7 bg-[#FAF5EE] rounded-[32px] p-6 sm:p-7 border border-[#292725]/10 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-display font-extrabold text-[#292725]">
                Recent Financial Activity
              </h3>
              <p className="text-xs text-[#78716A]">
                Latest income credits and household expenses
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold">
              <button
                type="button"
                onClick={() => onNavigate('income')}
                className="text-[#2F6F4E] hover:underline cursor-pointer"
              >
                All Income
              </button>
              <span className="text-[#78716A]">·</span>
              <button
                type="button"
                onClick={() => onNavigate('expenses')}
                className="text-[#B85C38] hover:underline cursor-pointer"
              >
                All Expenses
              </button>
            </div>
          </div>

          {filteredTransactions.length > 0 ? (
            <div className="divide-y divide-[#292725]/10">
              {filteredTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="py-3.5 flex items-center justify-between gap-4 hover:bg-[#F5EBDD]/60 px-3 rounded-2xl transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                        tx.type === 'income'
                          ? 'bg-[#2F6F4E]/15 text-[#2F6F4E]'
                          : 'bg-[#B85C38]/15 text-[#B85C38]'
                      }`}
                    >
                      {tx.type === 'income' ? (
                        <ArrowUpRight className="w-5 h-5" />
                      ) : (
                        <ArrowDownRight className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#292725] truncate">
                        {tx.description}
                      </p>
                      <p className="text-xs text-[#78716A]">
                        {tx.category} · {formatIndianDate(tx.transaction_date)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-sm font-mono-num font-bold shrink-0 ${
                      tx.type === 'income' ? 'text-[#2F6F4E]' : 'text-[#292725]'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatINR(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center rounded-2xl bg-[#F5EBDD] space-y-2">
              <p className="text-sm font-semibold text-[#292725]">No matching transactions</p>
              <p className="text-xs text-[#78716A]">
                Log your first income or expense entry to see activity here.
              </p>
            </div>
          )}
        </div>

        {/* Personalized Insights & Government Schemes Recommendations */}
        <div className="lg:col-span-5 space-y-6">
          {/* Personalized Insights Card */}
          <div className="bg-[#FAF5EE] rounded-[32px] p-6 border border-[#292725]/10 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-display font-extrabold text-[#292725]">
                Personalized Insights & Alerts
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('insights')}
                className="text-xs font-semibold text-[#B85C38] hover:underline cursor-pointer"
              >
                See All
              </button>
            </div>

            <div className="space-y-2.5">
              {insights.slice(0, 3).map((ins) => (
                <div
                  key={ins.id}
                  className="p-3.5 rounded-2xl bg-[#F5EBDD] border border-[#292725]/10 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-display font-bold text-[#292725]">{ins.title}</p>
                    {ins.metric && (
                      <span
                        className={`text-[11px] font-mono-num font-bold ${
                          ins.type === 'alert'
                            ? 'text-[#B93829]'
                            : ins.type === 'warning'
                            ? 'text-[#C97A2B]'
                            : 'text-[#2F6F4E]'
                        }`}
                      >
                        {ins.metric}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#4A4642] leading-relaxed">{ins.message}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Government Schemes & AI Personalization Card */}
          <div className="bg-[#EADBC8] rounded-[32px] p-6 border border-[#292725]/10 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#B85C38]" />
                <h3 className="text-base font-display font-extrabold text-[#292725]">
                  AI-Personalized Government Schemes
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('schemes')}
                className="text-xs font-semibold text-[#B85C38] hover:underline cursor-pointer"
              >
                Personalize with AI
              </button>
            </div>

            <div className="space-y-2.5">
              {recommendedSchemes.slice(0, 2).map((sch) => (
                <div
                  key={sch.id}
                  onClick={() => onNavigate('schemes')}
                  className="p-3.5 rounded-2xl bg-[#FAF5EE] hover:bg-[#F5EBDD] transition-colors cursor-pointer space-y-1"
                >
                  <p className="text-[11px] font-semibold text-[#B85C38]">{sch.category}</p>
                  <p className="text-xs font-display font-bold text-[#292725]">
                    {sch.scheme_name}
                  </p>
                  <p className="text-[11px] text-[#78716A] line-clamp-1">{sch.overview}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
