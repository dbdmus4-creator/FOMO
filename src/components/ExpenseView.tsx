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
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  ExpenseRecord,
  RecurringExecutionMode,
  RecurringFrequency,
  RecurringReminderLeadDays,
  RecurringRuleRecord,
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
  onRefresh: () => Promise<void>;
  initialOpenModal?: boolean;
  onModalClosed?: () => void;
}

export const ExpenseView: React.FC<ExpenseViewProps> = ({
  expenses,
  recurringRules,
  onRefresh,
  initialOpenModal = false,
  onModalClosed,
}) => {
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
      if (editingRecord) {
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
      await fomoApi.deleteExpense(id);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF5EE] rounded-[32px] p-6 border border-[#292725]/10">
        <div>
          <span className="text-xs font-semibold text-[#B85C38]">
            Household Outflow Tracker · ₹ (INR)
          </span>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#292725]">
            Expense Management
          </h1>
          <p className="text-xs text-[#78716A] mt-0.5">
            Monitor daily, weekly, monthly, and yearly household spending across all 10 categories.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="px-5 py-3 rounded-2xl bg-[#B85C38] hover:bg-[#9B492A] text-[#FAF5EE] font-display font-bold text-xs flex items-center gap-2 transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Expense</span>
        </button>
      </div>

      {/* Daily, Weekly, Monthly, Yearly Expense Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#FAF5EE] rounded-[28px] p-5 border border-[#292725]/10">
          <p className="text-xs font-semibold text-[#78716A]">
            Daily Summary ({formatIndianDate(referenceDate)})
          </p>
          <p className="text-2xl font-display font-extrabold font-mono-num text-[#292725] mt-1">
            {formatINR(periodSummary.dailyTotal)}
          </p>
          <p className="text-[11px] text-[#4A4642] mt-1">Latest active day outflow</p>
        </div>

        <div className="bg-[#FAF5EE] rounded-[28px] p-5 border border-[#292725]/10">
          <p className="text-xs font-semibold text-[#78716A]">Weekly Summary (7 Days)</p>
          <p className="text-2xl font-display font-extrabold font-mono-num text-[#292725] mt-1">
            {formatINR(periodSummary.weeklyTotal)}
          </p>
          <p className="text-[11px] text-[#4A4642] mt-1">Rolling 7-day expenditure</p>
        </div>

        <div className="bg-[#EADBC8] rounded-[28px] p-5 border border-[#292725]/10">
          <p className="text-xs font-semibold text-[#B85C38]">Monthly Summary</p>
          <p className="text-2xl font-display font-extrabold font-mono-num text-[#292725] mt-1">
            {formatINR(periodSummary.monthlyTotal)}
          </p>
          <p className="text-[11px] text-[#4A4642] mt-1">Current month household spend</p>
        </div>

        <div className="bg-[#292725] text-[#F5EBDD] rounded-[28px] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#EADBC8]">Yearly Summary</p>
            <TrendingDown className="w-4 h-4 text-[#B85C38]" />
          </div>
          <p className="text-2xl font-display font-extrabold font-mono-num text-[#FAF5EE] mt-1">
            {formatINR(periodSummary.yearlyTotal)}
          </p>
          <p className="text-[11px] text-[#EADBC8]/75 mt-1">
            Across {expenses.length} recorded transactions
          </p>
        </div>
      </div>

      {/* Category-Wise Breakdown */}
      <div className="bg-[#FAF5EE] rounded-[32px] p-6 border border-[#292725]/10 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-display font-extrabold text-[#292725]">
              Where Your Money Is Going
            </h2>
            <p className="text-xs text-[#78716A]">Category-wise breakdown & spending share</p>
          </div>
          <span className="text-xs font-mono-num font-semibold text-[#B85C38]">
            {categoryBreakdown.length} active categories
          </span>
        </div>

        {categoryBreakdown.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {categoryBreakdown.map((item) => (
              <div
                key={item.category}
                className="p-4 rounded-2xl bg-[#F5EBDD] border border-[#292725]/10 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display font-bold text-[#292725]">{item.category}</span>
                  <span className="font-mono-num font-bold text-[#B85C38]">
                    {formatINR(item.amount)} · {item.percentage}%
                  </span>
                </div>
                <div className="w-full h-2 bg-[#FAF5EE] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#B85C38] rounded-full"
                    style={{ width: `${Math.min(100, item.percentage)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#78716A]">No expenses recorded yet.</p>
        )}
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-[#FAF5EE] rounded-[28px] p-5 border border-[#292725]/10 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#78716A] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search expenses by description, category, or amount..."
            aria-label="Search expense transactions"
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#F5EBDD] border border-[#292725]/10 text-xs text-[#292725] focus:outline-none focus:border-[#B85C38]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-[#78716A]" />
            <select
              aria-label="Filter expenses by category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3.5 py-2.5 rounded-2xl bg-[#F5EBDD] border border-[#292725]/10 text-xs font-medium text-[#292725] focus:outline-none focus:border-[#B85C38]"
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
            <Calendar className="w-3.5 h-3.5 text-[#78716A]" />
            <select
              aria-label="Filter expenses by month"
              value={selectedDateFilter}
              onChange={(e) => setSelectedDateFilter(e.target.value)}
              className="px-3.5 py-2.5 rounded-2xl bg-[#F5EBDD] border border-[#292725]/10 text-xs font-medium text-[#292725] focus:outline-none focus:border-[#B85C38]"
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
      <div className="bg-[#FAF5EE] rounded-[32px] p-6 border border-[#292725]/10 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-display font-extrabold text-[#292725]">
            Expense History ({filteredExpenses.length})
          </h2>
          <span className="text-xs font-mono-num font-bold text-[#292725]">
            Filtered Total:{' '}
            {formatINR(filteredExpenses.reduce((s, r) => s + Number(r.amount || 0), 0))}
          </span>
        </div>

        {filteredExpenses.length > 0 ? (
          <div className="divide-y divide-[#292725]/10">
            {filteredExpenses.map((rec) => (
              <div
                key={rec.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F5EBDD]/60 px-3 rounded-2xl transition-colors"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-display font-bold text-[#292725]">
                    {rec.description}
                  </p>
                  <p className="text-xs text-[#78716A]">
                    {rec.category} · {formatIndianDate(rec.transaction_date)}
                    {rec.recurring_rule_id ? ' · Scheduled' : ''}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <span className="text-base font-mono-num font-extrabold text-[#292725]">
                    -{formatINR(rec.amount)}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(rec)}
                      aria-label={`Edit expense ${rec.description}`}
                      className="p-2 rounded-xl bg-[#F5EBDD] hover:bg-[#EADBC8] text-[#292725] transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(rec.id)}
                      aria-label={`Delete expense ${rec.description}`}
                      className="p-2 rounded-xl bg-[#B93829]/10 hover:bg-[#B93829]/20 text-[#B93829] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-10 text-center rounded-3xl bg-[#F5EBDD] space-y-3">
            <p className="text-base font-display font-bold text-[#292725]">
              No expense records match your search
            </p>
            <p className="text-xs text-[#78716A] max-w-md mx-auto">
              Record your groceries, metro fare, rent, or utility bills to see daily, weekly, and monthly breakdowns.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="px-5 py-2.5 rounded-2xl bg-[#B85C38] text-[#FAF5EE] text-xs font-semibold cursor-pointer"
            >
              Add Expense Entry
            </button>
          </div>
        )}
      </div>

      {/* Recurring Expense Schedules Management */}
      <RecurringSchedulesPanel
        type="expense"
        rules={recurringRules}
        onRefresh={onRefresh}
      />

      {/* Add / Edit Expense Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="expense-modal-title"
          className="fixed inset-0 z-50 bg-[#292725]/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-[#FAF5EE] rounded-[32px] max-w-md w-full p-6 sm:p-7 border border-[#292725]/15 shadow-2xl space-y-5 my-auto">
            <div className="flex items-center justify-between">
              <h3
                id="expense-modal-title"
                className="text-xl font-display font-extrabold text-[#292725]"
              >
                {editingRecord ? 'Edit Expense Entry' : 'Add Expense Entry'}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="p-2 rounded-full bg-[#F5EBDD] text-[#292725] hover:bg-[#EADBC8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="p-3 rounded-2xl bg-[#B93829]/10 text-[#B93829] text-xs font-medium"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="expense-amount"
                  className="block text-xs font-semibold text-[#292725] mb-1"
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
                  className="w-full px-4 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm font-mono-num text-[#292725] focus:outline-none focus:border-[#B85C38]"
                />
              </div>

              <div>
                <label
                  htmlFor="expense-category"
                  className="block text-xs font-semibold text-[#292725] mb-1"
                >
                  Expense Category
                </label>
                <select
                  id="expense-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm text-[#292725] focus:outline-none focus:border-[#B85C38]"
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
                  className="block text-xs font-semibold text-[#292725] mb-1"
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
                  className="w-full px-4 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm text-[#292725] focus:outline-none focus:border-[#B85C38]"
                />
              </div>

              <div>
                <label
                  htmlFor="expense-date"
                  className="block text-xs font-semibold text-[#292725] mb-1"
                >
                  {isRecurring ? 'Start Date' : 'Transaction Date'}
                </label>
                <input
                  id="expense-date"
                  type="date"
                  value={transactionDate}
                  onChange={(e) => setTransactionDate(e.target.value)}
                  required
                  className="w-full px-4 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm font-mono-num text-[#292725] focus:outline-none focus:border-[#B85C38]"
                />
              </div>

              {!editingRecord && (
                <div className="space-y-3">
                  <label className="flex items-center justify-between p-3.5 rounded-2xl bg-[#F5EBDD] border border-[#292725]/10 cursor-pointer">
                    <span className="flex items-center gap-2 text-xs font-semibold text-[#292725]">
                      <Repeat className="w-4 h-4 text-[#B85C38]" />
                      <span>Make this a recurring expense</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={isRecurring}
                      onChange={(e) => setIsRecurring(e.target.checked)}
                      className="w-4 h-4 accent-[#B85C38] cursor-pointer"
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
                  className="px-5 py-2.5 rounded-2xl bg-[#EADBC8] text-[#292725] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-2xl bg-[#B85C38] hover:bg-[#9B492A] text-[#FAF5EE] text-xs font-display font-bold cursor-pointer disabled:opacity-60"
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
