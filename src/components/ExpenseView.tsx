import React, { useState } from 'react';
import {
  Calendar,
  Edit3,
  Filter,
  Plus,
  Repeat,
  Search,
  Trash2,
  TrendingDown,
  Upload,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  ExpenseRecord,
  RecurringExecutionMode,
  RecurringFrequency,
  RecurringReminderLeadDays,
  RecurringRuleRecord,
  WorkspaceMode,
} from '../types/finance';
import { fomoApi } from '../utils/api';
import {
  computeCategoryBreakdown,
  computeExpensePeriodSummaries,
  formatINR,
  formatIndianDate,
} from '../utils/financeCalculations';
import { getLocalTodayIso } from '../utils/recurringScheduler';
import {
  RecurringFormFields,
  RecurringSchedulesPanel,
} from './RecurringSchedulesSection';

interface ExpenseViewProps {
  expenses: ExpenseRecord[];
  recurringRules: RecurringRuleRecord[];
  workspaceMode?: WorkspaceMode;
  householdId?: string | null;
  householdName?: string;
  actorName?: string;
  onRefresh: () => Promise<void>;
  onOpenStatementImport?: () => void;
  initialOpenModal?: boolean;
  onModalClosed?: () => void;
}

export const ExpenseView: React.FC<ExpenseViewProps> = ({
  expenses,
  recurringRules,
  workspaceMode = 'personal',
  householdId = null,
  householdName,
  actorName,
  onRefresh,
  onOpenStatementImport,
  initialOpenModal = false,
  onModalClosed,
}) => {
  const isHousehold = workspaceMode === 'household' && Boolean(householdId);
  const todayIso = getLocalTodayIso();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedDateFilter, setSelectedDateFilter] = useState<string>('All');

  const [isModalOpen, setIsModalOpen] = useState(initialOpenModal);
  const [editingRecord, setEditingRecord] = useState<ExpenseRecord | null>(null);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [transactionDate, setTransactionDate] = useState(todayIso);
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringState, setRecurringState] = useState<{
    frequency: RecurringFrequency;
    executionMode: RecurringExecutionMode;
    reminderDaysBefore: RecurringReminderLeadDays;
    endDate: string;
  }>({
    frequency: 'monthly',
    executionMode: 'confirm',
    reminderDaysBefore: 3,
    endDate: '',
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const openAddModal = () => {
    setEditingRecord(null);
    setAmount('');
    setCategory(EXPENSE_CATEGORIES[0]);
    setDescription('');
    setTransactionDate(todayIso);
    setIsRecurring(false);
    setRecurringState({
      frequency: 'monthly',
      executionMode: 'confirm',
      reminderDaysBefore: 3,
      endDate: '',
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (rec: ExpenseRecord) => {
    setEditingRecord(rec);
    setAmount(String(rec.amount));
    setCategory(rec.category);
    setDescription(rec.description);
    setTransactionDate(rec.transaction_date);
    setIsRecurring(false);
    setFormError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingRecord(null);
    setIsRecurring(false);
    setFormError(null);
    if (onModalClosed) onModalClosed();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setFormError('Please enter a valid positive expense amount in ₹.');
      return;
    }
    if (!description.trim()) {
      setFormError('Please enter a short description for this expense.');
      return;
    }
    if (!transactionDate) {
      setFormError('Please select a transaction date.');
      return;
    }
    if (!editingRecord && isRecurring && recurringState.endDate && recurringState.endDate < transactionDate) {
      setFormError('Recurring end date cannot be earlier than the start date.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isHousehold && householdId) {
        if (editingRecord) {
          await fomoApi.updateHouseholdExpense(householdId, editingRecord.id, {
            amount: numAmount,
            category,
            description: description.trim(),
            transaction_date: transactionDate,
          });
        } else {
          await fomoApi.addHouseholdExpense(householdId, actorName || 'Member', {
            amount: numAmount,
            category,
            description: description.trim(),
            transaction_date: transactionDate,
          });
        }
      } else if (editingRecord) {
        await fomoApi.updateExpense(editingRecord.id, {
          amount: numAmount,
          category,
          description: description.trim(),
          transaction_date: transactionDate,
        });
      } else if (isRecurring) {
        await fomoApi.addRecurringRule({
          type: 'expense',
          amount: numAmount,
          category,
          description: description.trim(),
          frequency: recurringState.frequency,
          start_date: transactionDate,
          end_date: recurringState.endDate || null,
          execution_mode: recurringState.executionMode,
          reminder_days_before: recurringState.reminderDaysBefore,
          logFirstIfDueNow: true,
        });
      } else {
        await fomoApi.addExpense({
          amount: numAmount,
          category,
          description: description.trim(),
          transaction_date: transactionDate,
        });
      }
      await onRefresh();
      closeModal();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save expense.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      if (isHousehold && householdId) {
        await fomoApi.deleteHouseholdExpense(householdId, id);
      } else {
        await fomoApi.deleteExpense(id);
      }
      await onRefresh();
    } catch (err) {
      console.error('Failed to delete expense:', err);
    }
  };

  // Use latest transaction date or today for Daily/Weekly/Monthly/Yearly summary
  const referenceDate =
    expenses.length > 0
      ? expenses.reduce(
          (max, e) => (e.transaction_date > max ? e.transaction_date : max),
          expenses[0].transaction_date
        )
      : todayIso;

  const periodSummary = computeExpensePeriodSummaries(expenses, referenceDate);
  const categoryBreakdown = computeCategoryBreakdown(expenses);

  const availableMonths = Array.from(
    new Set(expenses.map((e) => e.transaction_date.slice(0, 7)))
  ).sort((a, b) => b.localeCompare(a));

  const filteredExpenses = expenses.filter((rec) => {
    if (selectedCategory !== 'All' && rec.category !== selectedCategory) return false;
    if (selectedDateFilter !== 'All' && !rec.transaction_date.startsWith(selectedDateFilter)) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        rec.description.toLowerCase().includes(q) ||
        rec.category.toLowerCase().includes(q) ||
        String(rec.amount).includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-7 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10">
        <div>
          <span className="text-xs font-semibold text-[#D48262]">
            {isHousehold
              ? `Shared Household Outflow · ${householdName || 'Family'} · ₹ (INR)`
              : 'Household Outflow Tracker · ₹ (INR)'}
          </span>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#DED6CA]">
            {isHousehold ? `${householdName || 'Family'} Expenses` : 'Expense Management'}
          </h1>
          <p className="text-xs text-[#948C82] mt-0.5">
            Monitor daily, weekly, monthly, and yearly household spending across all 10 categories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {onOpenStatementImport && (
            <button
              type="button"
              onClick={onOpenStatementImport}
              className="px-4 py-3 rounded-2xl bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] border border-[#DED6CA]/12 font-display font-bold text-xs flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-4 h-4 text-[#D48262]" />
              <span>Import CSV / PDF</span>
            </button>
          )}
          <button
            type="button"
            onClick={openAddModal}
            className="px-5 py-3 rounded-2xl bg-[#A35233] hover:bg-[#8C452A] text-[#F0E9DF] font-display font-bold text-xs flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Expense</span>
          </button>
        </div>
      </div>

      {/* Daily, Weekly, Monthly, Yearly Expense Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#201E1B] rounded-[28px] p-5 border border-[#DED6CA]/10">
          <p className="text-xs font-semibold text-[#948C82]">
            Daily Summary ({formatIndianDate(referenceDate)})
          </p>
          <p className="text-2xl font-display font-extrabold font-mono-num text-[#DED6CA] mt-1">
            {formatINR(periodSummary.dailyTotal)}
          </p>
          <p className="text-[11px] text-[#B3AAA0] mt-1">Latest active day outflow</p>
        </div>

        <div className="bg-[#201E1B] rounded-[28px] p-5 border border-[#DED6CA]/10">
          <p className="text-xs font-semibold text-[#948C82]">Weekly Summary (7 Days)</p>
          <p className="text-2xl font-display font-extrabold font-mono-num text-[#DED6CA] mt-1">
            {formatINR(periodSummary.weeklyTotal)}
          </p>
          <p className="text-[11px] text-[#B3AAA0] mt-1">Rolling 7-day expenditure</p>
        </div>

        <div className="bg-[#2A2622] rounded-[28px] p-5 border border-[#DED6CA]/12">
          <p className="text-xs font-semibold text-[#D48262]">Monthly Summary</p>
          <p className="text-2xl font-display font-extrabold font-mono-num text-[#DED6CA] mt-1">
            {formatINR(periodSummary.monthlyTotal)}
          </p>
          <p className="text-[11px] text-[#B3AAA0] mt-1">Current month household spend</p>
        </div>

        <div className="bg-[#12110F] text-[#DED6CA] rounded-[28px] p-5 border border-[#DED6CA]/12">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#B3AAA0]">Yearly Summary</p>
            <TrendingDown className="w-4 h-4 text-[#D48262]" />
          </div>
          <p className="text-2xl font-display font-extrabold font-mono-num text-[#DED6CA] mt-1">
            {formatINR(periodSummary.yearlyTotal)}
          </p>
          <p className="text-[11px] text-[#948C82] mt-1">
            Across {expenses.length} recorded transactions
          </p>
        </div>
      </div>

      {/* Category-Wise Breakdown */}
      <div className="bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-display font-extrabold text-[#DED6CA]">
              Where Your Money Is Going
            </h2>
            <p className="text-xs text-[#948C82]">Category-wise breakdown & spending share</p>
          </div>
          <span className="text-xs font-mono-num font-semibold text-[#D48262]">
            {categoryBreakdown.length} active categories
          </span>
        </div>

        {categoryBreakdown.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {categoryBreakdown.map((item) => (
              <div
                key={item.category}
                className="p-4 rounded-2xl bg-[#181614] border border-[#DED6CA]/10 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display font-bold text-[#DED6CA]">{item.category}</span>
                  <span className="font-mono-num font-bold text-[#D48262]">
                    {formatINR(item.amount)} · {item.percentage}%
                  </span>
                </div>
                <div className="w-full h-2 bg-[#12110F] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#A35233] rounded-full"
                    style={{ width: `${Math.min(100, item.percentage)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#948C82]">No expenses recorded yet.</p>
        )}
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-[#201E1B] rounded-[28px] p-5 border border-[#DED6CA]/10 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#948C82] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search expenses by description, category, or amount..."
            aria-label="Search expense transactions"
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/12 text-xs text-[#DED6CA] placeholder:text-[#948C82] focus:outline-none focus:border-[#D48262]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-[#948C82]" />
            <select
              aria-label="Filter expenses by category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3.5 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/12 text-xs font-medium text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
            >
              <option value="All">All Categories</option>
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-[#948C82]" />
            <select
              aria-label="Filter expenses by month"
              value={selectedDateFilter}
              onChange={(e) => setSelectedDateFilter(e.target.value)}
              className="px-3.5 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/12 text-xs font-medium text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
            >
              <option value="All">All Months</option>
              {availableMonths.map((ym) => (
                <option key={ym} value={ym}>
                  {ym}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Expense History List */}
      <div className="bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-display font-extrabold text-[#DED6CA]">
            Expense History ({filteredExpenses.length})
          </h2>
          <span className="text-xs font-mono-num font-bold text-[#DED6CA]">
            Filtered Total:{' '}
            {formatINR(filteredExpenses.reduce((s, r) => s + Number(r.amount || 0), 0))}
          </span>
        </div>

        {filteredExpenses.length > 0 ? (
          <div className="divide-y divide-[#DED6CA]/10">
            {filteredExpenses.map((rec) => (
              <div
                key={rec.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#2A2622]/70 px-3 rounded-2xl transition-colors"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-display font-bold text-[#DED6CA]">
                    {rec.description}
                  </p>
                  <p className="text-xs text-[#948C82]">
                    {rec.category} · {formatIndianDate(rec.transaction_date)}
                    {rec.added_by_name ? ` · Added by ${rec.added_by_name}` : ''}
                    {rec.recurring_rule_id ? ' · Scheduled' : ''}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <span className="text-base font-mono-num font-extrabold text-[#DED6CA]">
                    -{formatINR(rec.amount)}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(rec)}
                      aria-label={`Edit expense ${rec.description}`}
                      className="p-2 rounded-xl bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] border border-[#DED6CA]/10 transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(rec.id)}
                      aria-label={`Delete expense ${rec.description}`}
                      className="p-2 rounded-xl bg-[#9E3529]/20 hover:bg-[#9E3529]/30 text-[#DF7366] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-10 text-center rounded-3xl bg-[#181614] border border-[#DED6CA]/10 space-y-3">
            <p className="text-base font-display font-bold text-[#DED6CA]">
              No expense records match your search
            </p>
            <p className="text-xs text-[#948C82] max-w-md mx-auto">
              Record your groceries, metro fare, rent, or utility bills to see daily, weekly, and monthly breakdowns.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="px-5 py-2.5 rounded-2xl bg-[#A35233] hover:bg-[#8C452A] text-[#F0E9DF] text-xs font-semibold cursor-pointer"
            >
              Add Expense Entry
            </button>
          </div>
        )}
      </div>

      {/* Recurring Expense Schedules Management */}
      {!isHousehold && (
        <RecurringSchedulesPanel
          type="expense"
          rules={recurringRules}
          onRefresh={onRefresh}
        />
      )}

      {/* Add / Edit Expense Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="expense-modal-title"
          className="fixed inset-0 z-50 bg-[#0C0B0A]/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-[#201E1B] rounded-[32px] max-w-md w-full p-6 sm:p-7 border border-[#DED6CA]/15 shadow-2xl space-y-5 my-auto">
            <div className="flex items-center justify-between">
              <h3
                id="expense-modal-title"
                className="text-xl font-display font-extrabold text-[#DED6CA]"
              >
                {editingRecord ? 'Edit Expense Entry' : 'Add Expense Entry'}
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

            <form onSubmit={handleSave} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="expense-amount"
                  className="block text-xs font-semibold text-[#DED6CA] mb-1"
                >
                  Amount (₹ / INR)
                </label>
                <input
                  id="expense-amount"
                  type="number"
                  min="1"
                  step="any"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g., 2500"
                  required
                  className="w-full px-4 py-3 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-sm font-mono-num text-[#DED6CA] placeholder:text-[#948C82] focus:outline-none focus:border-[#D48262]"
                />
              </div>

              <div>
                <label
                  htmlFor="expense-category"
                  className="block text-xs font-semibold text-[#DED6CA] mb-1"
                >
                  Expense Category
                </label>
                <select
                  id="expense-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-sm text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="expense-description"
                  className="block text-xs font-semibold text-[#DED6CA] mb-1"
                >
                  Description
                </label>
                <input
                  id="expense-description"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g., Kirana groceries, Metro recharge, or Electricity bill"
                  required
                  className="w-full px-4 py-3 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-sm text-[#DED6CA] placeholder:text-[#948C82] focus:outline-none focus:border-[#D48262]"
                />
              </div>

              <div>
                <label
                  htmlFor="expense-date"
                  className="block text-xs font-semibold text-[#DED6CA] mb-1"
                >
                  {isRecurring ? 'Start Date' : 'Transaction Date'}
                </label>
                <input
                  id="expense-date"
                  type="date"
                  value={transactionDate}
                  onChange={(e) => setTransactionDate(e.target.value)}
                  required
                  className="w-full px-4 py-3 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-sm font-mono-num text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                />
              </div>

              {!editingRecord && !isHousehold && (
                <div className="space-y-3">
                  <label className="flex items-center justify-between p-3.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/12 cursor-pointer">
                    <span className="flex items-center gap-2 text-xs font-semibold text-[#DED6CA]">
                      <Repeat className="w-4 h-4 text-[#D48262]" />
                      <span>Make this a recurring expense</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={isRecurring}
                      onChange={(e) => setIsRecurring(e.target.checked)}
                      className="w-4 h-4 accent-[#D48262] cursor-pointer"
                    />
                  </label>

                  {isRecurring && (
                    <RecurringFormFields
                      type="expense"
                      startDate={transactionDate}
                      state={recurringState}
                      onChange={setRecurringState}
                    />
                  )}
                </div>
              )}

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
                    : editingRecord
                    ? 'Update Expense'
                    : isRecurring
                    ? 'Save Recurring Expense'
                    : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
