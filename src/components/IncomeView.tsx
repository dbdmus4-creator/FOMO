import React, { useState } from 'react';
import {
  Calendar,
  Edit3,
  Filter,
  Plus,
  Repeat,
  Search,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import {
  INCOME_CATEGORIES,
  IncomeRecord,
  RecurringExecutionMode,
  RecurringFrequency,
  RecurringReminderLeadDays,
  RecurringRuleRecord,
  WorkspaceMode,
} from '../types/finance';
import { fomoApi } from '../utils/api';
import {
  computeCategoryBreakdown,
  formatINR,
  formatIndianDate,
  getYearMonth,
} from '../utils/financeCalculations';
import { getLocalTodayIso } from '../utils/recurringScheduler';
import {
  RecurringFormFields,
  RecurringSchedulesPanel,
} from './RecurringSchedulesSection';

interface IncomeViewProps {
  incomes: IncomeRecord[];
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

export const IncomeView: React.FC<IncomeViewProps> = ({
  incomes,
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
  const [selectedMonthFilter, setSelectedMonthFilter] = useState<string>('All');

  const [isModalOpen, setIsModalOpen] = useState(initialOpenModal);
  const [editingRecord, setEditingRecord] = useState<IncomeRecord | null>(null);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>(INCOME_CATEGORIES[0]);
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
    executionMode: 'auto',
    reminderDaysBefore: 3,
    endDate: '',
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const openAddModal = () => {
    setEditingRecord(null);
    setAmount('');
    setCategory(INCOME_CATEGORIES[0]);
    setDescription('');
    setTransactionDate(todayIso);
    setIsRecurring(false);
    setRecurringState({
      frequency: 'monthly',
      executionMode: 'auto',
      reminderDaysBefore: 3,
      endDate: '',
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (rec: IncomeRecord) => {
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
      setFormError('Please enter a valid positive income amount in ₹.');
      return;
    }
    if (!description.trim()) {
      setFormError('Please enter a short description for this income entry.');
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
          await fomoApi.updateHouseholdIncome(householdId, editingRecord.id, {
            amount: numAmount,
            category,
            description: description.trim(),
            transaction_date: transactionDate,
          });
        } else {
          await fomoApi.addHouseholdIncome(householdId, actorName || 'Member', {
            amount: numAmount,
            category,
            description: description.trim(),
            transaction_date: transactionDate,
          });
        }
      } else if (editingRecord) {
        await fomoApi.updateIncome(editingRecord.id, {
          amount: numAmount,
          category,
          description: description.trim(),
          transaction_date: transactionDate,
        });
      } else if (isRecurring) {
        await fomoApi.addRecurringRule({
          type: 'income',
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
        await fomoApi.addIncome({
          amount: numAmount,
          category,
          description: description.trim(),
          transaction_date: transactionDate,
        });
      }
      await onRefresh();
      closeModal();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save income record.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      if (isHousehold && householdId) {
        await fomoApi.deleteHouseholdIncome(householdId, id);
      } else {
        await fomoApi.deleteIncome(id);
      }
      await onRefresh();
    } catch (err) {
      console.error('Failed to delete income:', err);
    }
  };

  const now = new Date();
  const currMonth = now.getMonth() + 1;
  const currYear = now.getFullYear();

  const totalIncome = incomes.reduce((sum, i) => sum + Number(i.amount || 0), 0);
  const monthlyIncome = incomes
    .filter((i) => {
      const ym = getYearMonth(i.transaction_date);
      return ym.month === currMonth && ym.year === currYear;
    })
    .reduce((sum, i) => sum + Number(i.amount || 0), 0);

  // Category-wise breakdown reusing logic
  const categoryBreakdown = computeCategoryBreakdown(
    incomes.map((i) => ({ ...i }))
  );

  // Unique YYYY-MM options for date filter
  const availableMonths = Array.from(
    new Set(incomes.map((i) => i.transaction_date.slice(0, 7)))
  ).sort((a, b) => b.localeCompare(a));

  const filteredIncomes = incomes.filter((rec) => {
    if (selectedCategory !== 'All' && rec.category !== selectedCategory) return false;
    if (
      selectedMonthFilter !== 'All' &&
      !rec.transaction_date.startsWith(selectedMonthFilter)
    ) {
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
          <span className="text-xs font-semibold text-[#63A681]">
            {isHousehold
              ? `Shared Household Inflow · ${householdName || 'Family'} · ₹ (INR)`
              : 'Cash Inflow Ledger · ₹ (INR)'}
          </span>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#DED6CA]">
            {isHousehold ? `${householdName || 'Family'} Income` : 'Income Management'}
          </h1>
          <p className="text-xs text-[#948C82] mt-0.5">
            Track salary, freelancing, business earnings, scholarships, allowances, and investment returns.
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
            <span>Add New Income</span>
          </button>
        </div>
      </div>

      {/* Summary Cards & Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
          <div className="bg-[#12110F] text-[#DED6CA] rounded-[28px] p-6 border border-[#DED6CA]/12 flex items-center justify-between">
            <div>
              <p className="text-xs text-[#B3AAA0]">Total Recorded Income</p>
              <p className="text-3xl font-display font-extrabold font-mono-num mt-1">
                {formatINR(totalIncome)}
              </p>
              <p className="text-xs text-[#948C82] mt-1">
                Across {incomes.length} income entries
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#2B6145] text-[#EEF2EE] flex items-center justify-center">
              <TrendingUp className="w-6 h-6" />
            </div>
          </div>

          <div className="bg-[#2A2622] rounded-[28px] p-6 border border-[#DED6CA]/12">
            <p className="text-xs font-semibold text-[#D48262]">Current Month Income</p>
            <p className="text-2xl font-display font-extrabold font-mono-num text-[#DED6CA] mt-1">
              {formatINR(monthlyIncome)}
            </p>
            <p className="text-xs text-[#B3AAA0] mt-1">
              Filtered total:{' '}
              <span className="font-mono-num font-bold text-[#DED6CA]">
                {formatINR(filteredIncomes.reduce((s, r) => s + Number(r.amount), 0))}
              </span>
            </p>
          </div>
        </div>

        {/* Category-Wise Income Breakdown */}
        <div className="lg:col-span-7 bg-[#201E1B] rounded-[28px] p-6 border border-[#DED6CA]/10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-display font-extrabold text-[#DED6CA]">
              Category-Wise Income Breakdown
            </h2>
            <span className="text-xs text-[#948C82]">{categoryBreakdown.length} categories</span>
          </div>

          {categoryBreakdown.length > 0 ? (
            <div className="space-y-3">
              {categoryBreakdown.map((item) => (
                <div key={item.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#DED6CA]">{item.category}</span>
                    <span className="font-mono-num font-bold text-[#63A681]">
                      {formatINR(item.amount)} ({item.percentage}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#171513] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#3B7D5A] rounded-full"
                      style={{ width: `${Math.min(100, item.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#948C82]">
              No income sources recorded yet. Click "Add New Income" to start.
            </p>
          )}
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-[#201E1B] rounded-[28px] p-5 border border-[#DED6CA]/10 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#948C82] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search income by description, category, or amount..."
            aria-label="Search income records"
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/12 text-xs text-[#DED6CA] placeholder:text-[#948C82] focus:outline-none focus:border-[#D48262]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-[#948C82]" />
            <select
              aria-label="Filter income by category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3.5 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/12 text-xs font-medium text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
            >
              <option value="All">All Categories</option>
              {INCOME_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-[#948C82]" />
            <select
              aria-label="Filter income by month"
              value={selectedMonthFilter}
              onChange={(e) => setSelectedMonthFilter(e.target.value)}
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

      {/* Income History List */}
      <div className="bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-display font-extrabold text-[#DED6CA]">
            Income History ({filteredIncomes.length})
          </h2>
        </div>

        {filteredIncomes.length > 0 ? (
          <div className="divide-y divide-[#DED6CA]/10">
            {filteredIncomes.map((rec) => (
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
                  <span className="text-base font-mono-num font-extrabold text-[#63A681]">
                    +{formatINR(rec.amount)}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(rec)}
                      aria-label={`Edit income ${rec.description}`}
                      className="p-2 rounded-xl bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] border border-[#DED6CA]/10 transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(rec.id)}
                      aria-label={`Delete income ${rec.description}`}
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
              No income records match your filter
            </p>
            <p className="text-xs text-[#948C82] max-w-md mx-auto">
              Add your salary, freelance income, scholarship, or allowance to start tracking your cash inflows.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="px-5 py-2.5 rounded-2xl bg-[#A35233] hover:bg-[#8C452A] text-[#F0E9DF] text-xs font-semibold cursor-pointer"
            >
              Add First Income Entry
            </button>
          </div>
        )}
      </div>

      {/* Recurring Income Schedules Management */}
      {!isHousehold && (
        <RecurringSchedulesPanel
          type="income"
          rules={recurringRules}
          onRefresh={onRefresh}
        />
      )}

      {/* Add / Edit Income Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="income-modal-title"
          className="fixed inset-0 z-50 bg-[#0C0B0A]/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-[#201E1B] rounded-[32px] max-w-md w-full p-6 sm:p-7 border border-[#DED6CA]/15 shadow-2xl space-y-5 my-auto">
            <div className="flex items-center justify-between">
              <h3
                id="income-modal-title"
                className="text-xl font-display font-extrabold text-[#DED6CA]"
              >
                {editingRecord ? 'Edit Income Entry' : 'Add Income Entry'}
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
                  htmlFor="income-amount"
                  className="block text-xs font-semibold text-[#DED6CA] mb-1"
                >
                  Amount (₹ / INR)
                </label>
                <input
                  id="income-amount"
                  type="number"
                  min="1"
                  step="any"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g., 55000"
                  required
                  className="w-full px-4 py-3 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-sm font-mono-num text-[#DED6CA] placeholder:text-[#948C82] focus:outline-none focus:border-[#D48262]"
                />
              </div>

              <div>
                <label
                  htmlFor="income-category"
                  className="block text-xs font-semibold text-[#DED6CA] mb-1"
                >
                  Income Category
                </label>
                <select
                  id="income-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-sm text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                >
                  {INCOME_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="income-description"
                  className="block text-xs font-semibold text-[#DED6CA] mb-1"
                >
                  Description
                </label>
                <input
                  id="income-description"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g., Monthly salary credit or UI freelance project"
                  required
                  className="w-full px-4 py-3 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-sm text-[#DED6CA] placeholder:text-[#948C82] focus:outline-none focus:border-[#D48262]"
                />
              </div>

              <div>
                <label
                  htmlFor="income-date"
                  className="block text-xs font-semibold text-[#DED6CA] mb-1"
                >
                  {isRecurring ? 'Start Date' : 'Transaction Date'}
                </label>
                <input
                  id="income-date"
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
                      <Repeat className="w-4 h-4 text-[#63A681]" />
                      <span>Make this a recurring income</span>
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
                      type="income"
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
                    ? 'Update Income'
                    : isRecurring
                    ? 'Save Recurring Income'
                    : 'Save Income'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
