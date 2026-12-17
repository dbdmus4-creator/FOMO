import React, { useState } from 'react';
import {
  Bell,
  CalendarClock,
  Edit3,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  RecurringExecutionMode,
  RecurringFrequency,
  RecurringReminderLeadDays,
  RecurringRuleRecord,
} from '../types/finance';
import { fomoApi } from '../utils/api';
import { formatINR, formatIndianDate } from '../utils/financeCalculations';
import {
  advanceRecurringDate,
  FREQUENCY_LABELS,
  getLocalTodayIso,
  parseIsoParts,
  REMINDER_LEAD_OPTIONS,
} from '../utils/recurringScheduler';

interface RecurringFieldsState {
  frequency: RecurringFrequency;
  executionMode: RecurringExecutionMode;
  reminderDaysBefore: RecurringReminderLeadDays;
  endDate: string;
}

interface RecurringFormFieldsProps {
  type: 'income' | 'expense';
  startDate: string;
  state: RecurringFieldsState;
  onChange: (next: RecurringFieldsState) => void;
}

export const RecurringFormFields: React.FC<RecurringFormFieldsProps> = ({
  type,
  startDate,
  state,
  onChange,
}) => {
  const todayIso = getLocalTodayIso();
  const anchorDay = parseIsoParts(startDate || todayIso).day;
  const previewNext =
    startDate && startDate <= todayIso
      ? advanceRecurringDate(startDate, state.frequency, anchorDay)
      : startDate || todayIso;

  return (
    <div className="p-4 rounded-2xl bg-[#181614] border border-[#DED6CA]/12 space-y-3.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor={`recurring-frequency-${type}`}
            className="block text-xs font-semibold text-[#DED6CA] mb-1"
          >
            Repeat Cadence
          </label>
          <select
            id={`recurring-frequency-${type}`}
            value={state.frequency}
            onChange={(e) =>
              onChange({ ...state, frequency: e.target.value as RecurringFrequency })
            }
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#201E1B] border border-[#DED6CA]/15 text-xs font-medium text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
          >
            {(Object.keys(FREQUENCY_LABELS) as RecurringFrequency[]).map((freq) => (
              <option key={freq} value={freq}>
                {FREQUENCY_LABELS[freq]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={`recurring-reminder-${type}`}
            className="block text-xs font-semibold text-[#DED6CA] mb-1"
          >
            Reminder Alert
          </label>
          <select
            id={`recurring-reminder-${type}`}
            value={state.reminderDaysBefore}
            onChange={(e) =>
              onChange({
                ...state,
                reminderDaysBefore: Number(e.target.value) as RecurringReminderLeadDays,
              })
            }
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#201E1B] border border-[#DED6CA]/15 text-xs font-medium text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
          >
            {REMINDER_LEAD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <span className="block text-xs font-semibold text-[#DED6CA] mb-1.5">
          When Due Date Arrives
        </span>
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#26231F] border border-[#DED6CA]/10">
          <button
            type="button"
            onClick={() => onChange({ ...state, executionMode: 'auto' })}
            className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              state.executionMode === 'auto'
                ? 'bg-[#A35233] text-[#F0E9DF] shadow-sm'
                : 'text-[#B3AAA0] hover:text-[#DED6CA]'
            }`}
          >
            Auto-post
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...state, executionMode: 'confirm' })}
            className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              state.executionMode === 'confirm'
                ? 'bg-[#A35233] text-[#F0E9DF] shadow-sm'
                : 'text-[#B3AAA0] hover:text-[#DED6CA]'
            }`}
          >
            Ask me first
          </button>
        </div>
        <p className="text-[11px] text-[#948C82] mt-1.5">
          {state.executionMode === 'auto'
            ? `Automatically creates this ${type} entry whenever its scheduled date arrives.`
            : 'Queues this item on your Overview reminders so you can confirm or adjust the amount.'}
        </p>
      </div>

      <div>
        <label
          htmlFor={`recurring-end-date-${type}`}
          className="block text-xs font-semibold text-[#DED6CA] mb-1"
        >
          End Date (Optional)
        </label>
        <input
          id={`recurring-end-date-${type}`}
          type="date"
          min={startDate || undefined}
          value={state.endDate}
          onChange={(e) => onChange({ ...state, endDate: e.target.value })}
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#201E1B] border border-[#DED6CA]/15 text-xs font-mono-num text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
        />
      </div>

      <p className="text-[11px] font-medium text-[#B3AAA0] pt-1 border-t border-[#DED6CA]/10">
        Next scheduled occurrence: <span className="font-mono-num font-bold text-[#DED6CA]">{formatIndianDate(previewNext)}</span>
      </p>
    </div>
  );
};

interface RecurringSchedulesPanelProps {
  type: 'income' | 'expense';
  rules: RecurringRuleRecord[];
  onRefresh: () => Promise<void>;
}

export const RecurringSchedulesPanel: React.FC<RecurringSchedulesPanelProps> = ({
  type,
  rules,
  onRefresh,
}) => {
  const todayIso = getLocalTodayIso();
  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<RecurringRuleRecord | null>(null);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>(categories[0]);
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState(todayIso);
  const [nextDueDate, setNextDueDate] = useState(todayIso);
  const [recurringState, setRecurringState] = useState<RecurringFieldsState>({
    frequency: 'monthly',
    executionMode: type === 'income' ? 'auto' : 'confirm',
    reminderDaysBefore: 3,
    endDate: '',
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyRuleId, setBusyRuleId] = useState<string | null>(null);

  const openCreateModal = () => {
    setEditingRule(null);
    setAmount('');
    setCategory(categories[0]);
    setDescription('');
    setStartDate(todayIso);
    setNextDueDate(todayIso);
    setRecurringState({
      frequency: 'monthly',
      executionMode: type === 'income' ? 'auto' : 'confirm',
      reminderDaysBefore: 3,
      endDate: '',
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (rule: RecurringRuleRecord) => {
    setEditingRule(rule);
    setAmount(String(rule.amount));
    setCategory(rule.category);
    setDescription(rule.description);
    setStartDate(rule.start_date);
    setNextDueDate(rule.next_due_date);
    setRecurringState({
      frequency: rule.frequency,
      executionMode: rule.execution_mode,
      reminderDaysBefore: rule.reminder_days_before,
      endDate: rule.end_date || '',
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingRule(null);
    setFormError(null);
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setFormError('Please enter a valid positive amount in ₹.');
      return;
    }
    if (!description.trim()) {
      setFormError('Please enter a description for this recurring schedule.');
      return;
    }
    if (!startDate) {
      setFormError('Please choose a start date.');
      return;
    }
    if (recurringState.endDate && recurringState.endDate < startDate) {
      setFormError('End date cannot be earlier than the start date.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingRule) {
        await fomoApi.updateRecurringRule(editingRule.id, {
          amount: numAmount,
          category,
          description: description.trim(),
          frequency: recurringState.frequency,
          start_date: startDate,
          end_date: recurringState.endDate || null,
          execution_mode: recurringState.executionMode,
          reminder_days_before: recurringState.reminderDaysBefore,
          next_due_date: nextDueDate || startDate,
        });
      } else {
        await fomoApi.addRecurringRule({
          type,
          amount: numAmount,
          category,
          description: description.trim(),
          frequency: recurringState.frequency,
          start_date: startDate,
          end_date: recurringState.endDate || null,
          execution_mode: recurringState.executionMode,
          reminder_days_before: recurringState.reminderDaysBefore,
          logFirstIfDueNow: recurringState.executionMode === 'auto',
        });
      }
      await onRefresh();
      closeModal();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save recurring schedule.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTogglePause = async (rule: RecurringRuleRecord) => {
    setBusyRuleId(rule.id);
    try {
      await fomoApi.toggleRecurringRuleStatus(
        rule.id,
        rule.status === 'active' ? 'paused' : 'active'
      );
      await onRefresh();
    } finally {
      setBusyRuleId(null);
    }
  };

  const handleSkipNext = async (ruleId: string) => {
    setBusyRuleId(ruleId);
    try {
      await fomoApi.skipNextRecurringOccurrence(ruleId);
      await onRefresh();
    } finally {
      setBusyRuleId(null);
    }
  };

  const handleDeleteRule = async (ruleId: string) => {
    setBusyRuleId(ruleId);
    try {
      await fomoApi.deleteRecurringRule(ruleId);
      await onRefresh();
    } finally {
      setBusyRuleId(null);
    }
  };

  const activeCount = rules.filter((r) => r.status === 'active').length;

  return (
    <div
      data-testid={`recurring-panel-${type}`}
      className="bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DED6CA]/10 pb-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              type === 'income'
                ? 'bg-[#2B6145]/20 text-[#63A681]'
                : 'bg-[#A35233]/20 text-[#D48262]'
            }`}
          >
            <Repeat className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-display font-extrabold text-[#DED6CA]">
              Recurring {type === 'income' ? 'Income' : 'Expense'} Schedules ({rules.length})
            </h2>
            <p className="text-xs text-[#948C82]">
              {activeCount} active schedule{activeCount === 1 ? '' : 's'} · Automatic posting or confirmation reminders
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid={`new-recurring-${type}-btn`}
          onClick={openCreateModal}
          className="px-4 py-2.5 rounded-2xl bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] border border-[#DED6CA]/15 text-xs font-display font-bold flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Recurring Schedule</span>
        </button>
      </div>

      {rules.length > 0 ? (
        <div className="divide-y divide-[#DED6CA]/10">
          {rules.map((rule) => {
            const reminderLabel =
              REMINDER_LEAD_OPTIONS.find((o) => o.value === rule.reminder_days_before)?.label ||
              '3 days before';
            const pendingCount = rule.pending_due_dates?.length || 0;
            const isBusy = busyRuleId === rule.id;

            return (
              <div
                key={rule.id}
                className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-2 rounded-2xl hover:bg-[#2A2622]/70 transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-display font-bold text-[#DED6CA] truncate">
                      {rule.description}
                    </p>
                    {rule.status === 'paused' && (
                      <span className="text-[11px] font-semibold text-[#D49653]">
                        · Paused
                      </span>
                    )}
                    {rule.status === 'completed' && (
                      <span className="text-[11px] font-semibold text-[#948C82]">
                        · Ended
                      </span>
                    )}
                    {pendingCount > 0 && (
                      <span className="text-[11px] font-bold text-[#D48262]">
                        · {pendingCount} awaiting confirmation
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#948C82] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>{rule.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{FREQUENCY_LABELS[rule.frequency]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{rule.execution_mode === 'auto' ? 'Auto-post' : 'Ask first'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Bell className="w-3 h-3" />
                      {reminderLabel}
                    </span>
                    {rule.status !== 'completed' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-medium text-[#B3AAA0]">
                          <CalendarClock className="w-3 h-3" />
                          Next:{' '}
                          <span className="font-mono-num">{formatIndianDate(rule.next_due_date)}</span>
                        </span>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 shrink-0">
                  <span
                    className={`text-base font-mono-num font-extrabold ${
                      type === 'income' ? 'text-[#63A681]' : 'text-[#DED6CA]'
                    }`}
                  >
                    {type === 'income' ? '+' : '-'}
                    {formatINR(rule.amount)}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {rule.status !== 'completed' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleTogglePause(rule)}
                          title={rule.status === 'active' ? 'Pause schedule' : 'Resume schedule'}
                          aria-label={
                            rule.status === 'active'
                              ? `Pause ${rule.description}`
                              : `Resume ${rule.description}`
                          }
                          className="p-2 rounded-xl bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] border border-[#DED6CA]/10 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {rule.status === 'active' ? (
                            <Pause className="w-4 h-4" />
                          ) : (
                            <Play className="w-4 h-4" />
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={isBusy || rule.status !== 'active'}
                          onClick={() => handleSkipNext(rule.id)}
                          title="Skip next occurrence"
                          aria-label={`Skip next occurrence for ${rule.description}`}
                          className="p-2 rounded-xl bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] border border-[#DED6CA]/10 transition-colors cursor-pointer disabled:opacity-40"
                        >
                          <SkipForward className="w-4 h-4" />
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openEditModal(rule)}
                      title="Edit schedule"
                      aria-label={`Edit schedule ${rule.description}`}
                      className="p-2 rounded-xl bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] border border-[#DED6CA]/10 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeleteRule(rule.id)}
                      title="Delete schedule"
                      aria-label={`Delete schedule ${rule.description}`}
                      className="p-2 rounded-xl bg-[#9E3529]/20 hover:bg-[#9E3529]/30 text-[#DF7366] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-6 rounded-2xl bg-[#181614] border border-[#DED6CA]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-display font-bold text-[#DED6CA]">
              No recurring {type === 'income' ? 'income sources' : 'bills or expenses'} scheduled yet
            </p>
            <p className="text-xs text-[#948C82]">
              {type === 'income'
                ? 'Schedule monthly salaries, stipends, or allowances for automatic logging and advance reminders.'
                : 'Schedule house rent, EMIs, Wi-Fi, or utility bills so FOMO reminds you before every due date.'}
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-2xl bg-[#A35233] hover:bg-[#8C452A] text-[#F0E9DF] text-xs font-display font-bold cursor-pointer whitespace-nowrap shrink-0"
          >
            Schedule First {type === 'income' ? 'Income' : 'Bill'}
          </button>
        </div>
      )}

      {/* Create / Edit Recurring Schedule Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={`recurring-modal-title-${type}`}
          className="fixed inset-0 z-50 bg-[#0C0B0A]/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-[#201E1B] rounded-[32px] max-w-md w-full p-6 sm:p-7 border border-[#DED6CA]/15 shadow-2xl space-y-5 my-auto">
            <div className="flex items-center justify-between">
              <h3
                id={`recurring-modal-title-${type}`}
                className="text-xl font-display font-extrabold text-[#DED6CA]"
              >
                {editingRule
                  ? `Edit Recurring ${type === 'income' ? 'Income' : 'Expense'}`
                  : `New Recurring ${type === 'income' ? 'Income' : 'Expense'}`}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="p-2 rounded-full bg-[#2A2622] text-[#DED6CA] hover:bg-[#35302B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="p-3 rounded-2xl bg-[#9E3529]/20 border border-[#DF7366]/25 text-[#DF7366] text-xs font-medium"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveRule} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor={`sched-amount-${type}`}
                  className="block text-xs font-semibold text-[#DED6CA] mb-1"
                >
                  Amount (₹ / INR)
                </label>
                <input
                  id={`sched-amount-${type}`}
                  type="number"
                  min="1"
                  step="any"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={type === 'income' ? 'e.g., 65000' : 'e.g., 18000'}
                  required
                  className="w-full px-4 py-3 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-sm font-mono-num text-[#DED6CA] placeholder:text-[#948C82] focus:outline-none focus:border-[#D48262]"
                />
              </div>

              <div>
                <label
                  htmlFor={`sched-category-${type}`}
                  className="block text-xs font-semibold text-[#DED6CA] mb-1"
                >
                  Category
                </label>
                <select
                  id={`sched-category-${type}`}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-sm text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor={`sched-desc-${type}`}
                  className="block text-xs font-semibold text-[#DED6CA] mb-1"
                >
                  Description
                </label>
                <input
                  id={`sched-desc-${type}`}
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    type === 'income'
                      ? 'e.g., Monthly Salary Credit'
                      : 'e.g., Apartment Rent or Fiber Broadband'
                  }
                  required
                  className="w-full px-4 py-3 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-sm text-[#DED6CA] placeholder:text-[#948C82] focus:outline-none focus:border-[#D48262]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor={`sched-start-${type}`}
                    className="block text-xs font-semibold text-[#DED6CA] mb-1"
                  >
                    Start Date
                  </label>
                  <input
                    id={`sched-start-${type}`}
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (!editingRule) setNextDueDate(e.target.value);
                    }}
                    required
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-xs font-mono-num text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                  />
                </div>

                {editingRule && (
                  <div>
                    <label
                      htmlFor={`sched-next-${type}`}
                      className="block text-xs font-semibold text-[#DED6CA] mb-1"
                    >
                      Next Due Date
                    </label>
                    <input
                      id={`sched-next-${type}`}
                      type="date"
                      value={nextDueDate}
                      onChange={(e) => setNextDueDate(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-xs font-mono-num text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                    />
                  </div>
                )}
              </div>

              <RecurringFormFields
                type={type}
                startDate={editingRule ? nextDueDate : startDate}
                state={recurringState}
                onChange={setRecurringState}
              />

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-5 py-2.5 rounded-2xl bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] border border-[#DED6CA]/12 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-2xl bg-[#A35233] hover:bg-[#8C452A] text-[#F0E9DF] text-xs font-display font-bold cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting
                    ? 'Saving...'
                    : editingRule
                    ? 'Update Schedule'
                    : 'Save Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
