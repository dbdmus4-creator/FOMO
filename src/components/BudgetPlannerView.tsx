import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  BudgetRecord,
  EXPENSE_CATEGORIES,
  ExpenseRecord,
  WorkspaceMode,
} from '../types/finance';
import { fomoApi } from '../utils/api';
import {
  computeBudgetOverview,
  formatINR,
} from '../utils/financeCalculations';

interface BudgetPlannerViewProps {
  budgets: BudgetRecord[];
  expenses: ExpenseRecord[];
  workspaceMode?: WorkspaceMode;
  householdId?: string | null;
  householdName?: string;
  actorName?: string;
  onRefresh: () => Promise<void>;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const BudgetPlannerView: React.FC<BudgetPlannerViewProps> = ({
  budgets,
  expenses,
  workspaceMode = 'personal',
  householdId = null,
  householdName,
  actorName,
  onRefresh,
}) => {
  const isHousehold = workspaceMode === 'household' && Boolean(householdId);
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [category, setCategory] = useState<string>('Overall');
  const [allocatedAmount, setAllocatedAmount] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const overview = computeBudgetOverview(
    budgets,
    expenses,
    selectedMonth,
    selectedYear
  );

  const openModalForCategory = (catName: string, currentLimit = 0) => {
    setCategory(catName);
    setAllocatedAmount(currentLimit > 0 ? String(currentLimit) : '');
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const numAmt = Number(allocatedAmount);
    if (!Number.isFinite(numAmt) || numAmt <= 0) {
      setFormError('Please enter a budget limit greater than ₹0.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isHousehold && householdId) {
        await fomoApi.saveHouseholdBudget(householdId, actorName || 'Member', {
          category,
          allocated_amount: numAmt,
          month: selectedMonth,
          year: selectedYear,
        });
      } else {
        await fomoApi.saveBudget({
          category,
          allocated_amount: numAmt,
          month: selectedMonth,
          year: selectedYear,
        });
      }
      await onRefresh();
      setIsModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save budget.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteBudget = async (id?: string) => {
    if (!id) return;
    try {
      if (isHousehold && householdId) {
        await fomoApi.deleteHouseholdBudget(householdId, id);
      } else {
        await fomoApi.deleteBudget(id);
      }
      await onRefresh();
    } catch (err) {
      console.error('Failed to delete budget:', err);
    }
  };

  //Quick template loader matching prompt example (₹20,000 monthly budget)
  const handleApplyStarterTemplate = async () => {
    setIsSubmitting(true);
    try {
      const starterItems = [
        { category: 'Overall', allocated_amount: 20000 },
        { category: 'Food', allocated_amount: 5000 },
        { category: 'Transportation', allocated_amount: 2000 },
        { category: 'Education', allocated_amount: 4000 },
        { category: 'Shopping', allocated_amount: 3000 },
        { category: 'Entertainment', allocated_amount: 2000 },
        { category: 'Other expenses', allocated_amount: 4000 },
      ];
      for (const item of starterItems) {
        if (isHousehold && householdId) {
          await fomoApi.saveHouseholdBudget(householdId, actorName || 'Member', {
            ...item,
            month: selectedMonth,
            year: selectedYear,
          });
        } else {
          await fomoApi.saveBudget({
            ...item,
            month: selectedMonth,
            year: selectedYear,
          });
        }
      }
      await onRefresh();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-7 pb-10">
      {/* Header & Month/Year Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10">
        <div>
          <span className="text-xs font-semibold text-[#D48262]">
            {isHousehold
              ? `Shared Household Budgets · ${householdName || 'Family'} · ₹ (INR)`
              : 'Monthly Spending Limits & Utilization · ₹ (INR)'}
          </span>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#DED6CA]">
            {isHousehold ? `${householdName || 'Family'} Budget Planner` : 'Interactive Budget Planner'}
          </h1>
          <p className="text-xs text-[#948C82] mt-0.5">
            Set overall and category-wise spending limits. Derived in real time from your expense records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select budget month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="px-3.5 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-xs font-semibold text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
          >
            {MONTH_NAMES.map((m, idx) => (
              <option key={m} value={idx + 1}>
                {m}
              </option>
            ))}
          </select>

          <select
            aria-label="Select budget year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="px-3.5 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-xs font-mono-num font-semibold text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
          >
            {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => openModalForCategory(EXPENSE_CATEGORIES[0], 0)}
            className="px-5 py-2.5 rounded-2xl bg-[#A35233] hover:bg-[#8C452A] text-[#F0E9DF] font-display font-bold text-xs flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Set Category Limit</span>
          </button>
        </div>
      </div>

      {/* Overall Monthly Budget Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#12110F] text-[#DED6CA] rounded-[32px] p-6 sm:p-7 border border-[#DED6CA]/12 flex flex-col justify-between space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-semibold text-[#D48262]">
                {MONTH_NAMES[selectedMonth - 1]} {selectedYear} Master Budget
              </span>
              <h2 className="text-3xl font-display font-extrabold font-mono-num mt-1">
                {formatINR(overview.totalBudget)}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => openModalForCategory('Overall', overview.totalBudget)}
              className="px-4 py-2 rounded-full bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] border border-[#DED6CA]/15 text-xs font-semibold flex items-center gap-1.5 self-start cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Monthly Limit</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-2 border-t border-[#DED6CA]/12">
            <div>
              <p className="text-xs text-[#948C82]">Total Spent</p>
              <p className="text-lg sm:text-xl font-display font-bold font-mono-num text-[#DED6CA] mt-0.5">
                {formatINR(overview.totalSpent)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#948C82]">Remaining</p>
              <p
                className={`text-lg sm:text-xl font-display font-bold font-mono-num mt-0.5 ${
                  overview.remainingBudget < 0 ? 'text-[#DF7366]' : 'text-[#63A681]'
                }`}
              >
                {formatINR(overview.remainingBudget)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#948C82]">Utilization</p>
              <p className="text-lg sm:text-xl font-display font-bold font-mono-num text-[#D48262] mt-0.5">
                {overview.utilizationPercent}%
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="w-full h-3 bg-[#26231F] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  overview.utilizationPercent > 100
                    ? 'bg-[#C45144]'
                    : overview.utilizationPercent >= 80
                    ? 'bg-[#B57630]'
                    : 'bg-[#A35233]'
                }`}
                style={{ width: `${Math.min(100, overview.utilizationPercent)}%` }}
              />
            </div>
            <p className="text-xs text-[#B3AAA0]">
              {overview.utilizationPercent > 100
                ? 'Alert: Your monthly expenses have exceeded your planned monthly budget.'
                : overview.utilizationPercent >= 80
                ? 'Warning: You have utilized over 80% of your monthly budget.'
                : 'Your overall monthly spending is well within your planned limit.'}
            </p>
          </div>
        </div>

        {/* Starter Preset & Status Legend */}
        <div className="lg:col-span-5 bg-[#2A2622] rounded-[32px] p-6 border border-[#DED6CA]/12 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#D48262]">Quick Budget Preset</span>
            <h3 className="text-lg font-display font-extrabold text-[#DED6CA]">
              ₹20,000 Standard Starter Plan
            </h3>
            <p className="text-xs text-[#B3AAA0] leading-relaxed">
              Apply the recommended Indian starter allocation: Food (₹5,000), Education (₹4,000),
              Shopping (₹3,000), Transportation (₹2,000), Entertainment (₹2,000), and Other
              Expenses (₹4,000).
            </p>
          </div>

          <div className="space-y-2 text-xs text-[#DED6CA]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#63A681]" />
              <span>Under 80% · Safe spending zone</span>
            </div>
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#D49653]" />
              <span>80% to 100% · Approaching category limit</span>
            </div>
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#DF7366]" />
              <span>Over 100% · Budget exceeded alert</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleApplyStarterTemplate}
            disabled={isSubmitting}
            className="w-full py-3 px-4 rounded-2xl bg-[#181614] hover:bg-[#12110F] text-[#DED6CA] border border-[#DED6CA]/15 text-xs font-display font-bold transition-colors cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? 'Applying...' : 'Apply ₹20,000 Starter Template to This Month'}
          </button>
        </div>
      </div>

      {/* Category-Wise Budget Progress Cards */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-display font-extrabold text-[#DED6CA]">
            Category-Specific Budgets ({overview.categoryProgress.length})
          </h2>
        </div>

        {overview.categoryProgress.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {overview.categoryProgress.map((cat) => (
              <div
                key={cat.category}
                className="bg-[#201E1B] rounded-[28px] p-6 border border-[#DED6CA]/10 flex flex-col justify-between space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-display font-extrabold text-[#DED6CA]">
                      {cat.category}
                    </h3>
                    <p className="text-xs text-[#948C82] mt-0.5">
                      Allocated:{' '}
                      <span className="font-mono-num font-semibold text-[#DED6CA]">
                        {formatINR(cat.allocated)}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openModalForCategory(cat.category, cat.allocated)}
                      aria-label={`Edit ${cat.category} budget`}
                      className="p-2 rounded-xl bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] border border-[#DED6CA]/10 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {cat.id && (
                      <button
                        type="button"
                        onClick={() => handleDeleteBudget(cat.id)}
                        aria-label={`Delete ${cat.category} budget`}
                        className="p-2 rounded-xl bg-[#9E3529]/20 hover:bg-[#9E3529]/30 text-[#DF7366] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#B3AAA0]">
                      Spent:{' '}
                      <strong className="font-mono-num text-[#DED6CA]">
                        {formatINR(cat.spent)}
                      </strong>
                    </span>
                    <span
                      className={`font-mono-num font-bold ${
                        cat.status === 'exceeded'
                          ? 'text-[#DF7366]'
                          : cat.status === 'warning'
                          ? 'text-[#D49653]'
                          : 'text-[#63A681]'
                      }`}
                    >
                      {cat.utilizationPercent}%
                    </span>
                  </div>

                  <div className="w-full h-2.5 bg-[#171513] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        cat.status === 'exceeded'
                          ? 'bg-[#C45144]'
                          : cat.status === 'warning'
                          ? 'bg-[#B57630]'
                          : 'bg-[#3B7D5A]'
                      }`}
                      style={{ width: `${Math.min(100, cat.utilizationPercent)}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-[#948C82]">
                      {cat.remaining >= 0
                        ? `Remaining: ${formatINR(cat.remaining)}`
                        : `Overspent by ${formatINR(Math.abs(cat.remaining))}`}
                    </span>
                    <span
                      className={`font-semibold ${
                        cat.status === 'exceeded'
                          ? 'text-[#DF7366]'
                          : cat.status === 'warning'
                          ? 'text-[#D49653]'
                          : 'text-[#63A681]'
                      }`}
                    >
                      {cat.status === 'exceeded'
                        ? 'Exceeded'
                        : cat.status === 'warning'
                        ? 'Near Limit'
                        : 'On Track'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-10 text-center rounded-3xl bg-[#201E1B] border border-[#DED6CA]/10 space-y-3">
            <p className="text-base font-display font-bold text-[#DED6CA]">
              No category budgets set for {MONTH_NAMES[selectedMonth - 1]} {selectedYear}
            </p>
            <p className="text-xs text-[#948C82] max-w-md mx-auto">
              Create individual category limits or click "Apply ₹20,000 Starter Template" above to get started in one click.
            </p>
          </div>
        )}
      </div>

      {/* Add / Edit Budget Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="budget-modal-title"
          className="fixed inset-0 z-50 bg-[#0C0B0A]/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-[#201E1B] rounded-[32px] max-w-md w-full p-6 sm:p-7 border border-[#DED6CA]/15 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h3
                id="budget-modal-title"
                className="text-xl font-display font-extrabold text-[#DED6CA]"
              >
                Set Monthly Budget Limit
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="p-2 rounded-full bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] cursor-pointer"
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

            <form onSubmit={handleSaveBudget} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="budget-category"
                  className="block text-xs font-semibold text-[#DED6CA] mb-1"
                >
                  Budget Category ({MONTH_NAMES[selectedMonth - 1]} {selectedYear})
                </label>
                <select
                  id="budget-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-sm text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                >
                  <option value="Overall">Overall Monthly Budget</option>
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="budget-amount"
                  className="block text-xs font-semibold text-[#DED6CA] mb-1"
                >
                  Monthly Spending Limit (₹ / INR)
                </label>
                <input
                  id="budget-amount"
                  type="number"
                  min="1"
                  step="any"
                  value={allocatedAmount}
                  onChange={(e) => setAllocatedAmount(e.target.value)}
                  placeholder="e.g., 5000"
                  required
                  className="w-full px-4 py-3 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-sm font-mono-num text-[#DED6CA] placeholder:text-[#948C82] focus:outline-none focus:border-[#D48262]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-2xl bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] border border-[#DED6CA]/12 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-2xl bg-[#A35233] hover:bg-[#8C452A] text-[#F0E9DF] text-xs font-display font-bold cursor-pointer"
                >
                  {isSubmitting ? 'Saving...' : 'Save Budget Limit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
