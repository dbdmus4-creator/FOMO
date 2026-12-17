import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Lightbulb,
  PiggyBank,
  TrendingUp,
} from 'lucide-react';
import { DashboardSummary, NavigationSection } from '../types/finance';
import { formatINR } from '../utils/financeCalculations';
import { FinancialCharts } from './FinancialCharts';

interface FinancialInsightsViewProps {
  dashboard: DashboardSummary;
  onNavigate: (section: NavigationSection) => void;
}

export const FinancialInsightsView: React.FC<FinancialInsightsViewProps> = ({
  dashboard,
  onNavigate,
}) => {
  const {
    totals,
    budgetOverview,
    categoryExpenseBreakdown,
    activeGoals,
    insights,
    monthlyTrend,
  } = dashboard;

  const netMonthlySavings = totals.monthlyIncome - totals.monthlyExpenses;
  const savingsRatePercent =
    totals.monthlyIncome > 0
      ? Math.round((netMonthlySavings / totals.monthlyIncome) * 1000) / 10
      : 0;

  // Compare latest 2 months in trend
  const currMonthTrend = monthlyTrend[monthlyTrend.length - 1] || {
    label: 'Current',
    income: 0,
    expenses: 0,
  };
  const prevMonthTrend = monthlyTrend[monthlyTrend.length - 2] || {
    label: 'Previous',
    income: 0,
    expenses: 0,
  };

  const expenseMoMDiff = currMonthTrend.expenses - prevMonthTrend.expenses;

  return (
    <div className="space-y-7 pb-10">
      {/* Header */}
      <div className="bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10 space-y-1.5">
        <span className="text-xs font-semibold text-[#D48262]">
          100% Data-Driven Financial Habits Analysis
        </span>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#DED6CA]">
          Intelligent Financial Insights
        </h1>
        <p className="text-xs text-[#948C82] max-w-2xl">
          Every insight below is dynamically calculated from your recorded income, expenses,
          category budgets, and savings goals.
        </p>
      </div>

      {/* Top Key Habit Ratios */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-[#12110F] text-[#DED6CA] rounded-[28px] p-6 border border-[#DED6CA]/12 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#B3AAA0]">Monthly Savings Rate</span>
            <PiggyBank className="w-5 h-5 text-[#D48262]" />
          </div>
          <p className="text-3xl font-display font-extrabold font-mono-num">
            {savingsRatePercent}%
          </p>
          <p className="text-xs text-[#948C82]">
            Net monthly cash surplus: {formatINR(netMonthlySavings)}
          </p>
        </div>

        <div className="bg-[#201E1B] rounded-[28px] p-6 border border-[#DED6CA]/10 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#B3AAA0]">
              Month-to-Month Expense Change
            </span>
            <TrendingUp className="w-5 h-5 text-[#D48262]" />
          </div>
          <p
            className={`text-3xl font-display font-extrabold font-mono-num ${
              expenseMoMDiff > 0 ? 'text-[#DF7366]' : 'text-[#63A681]'
            }`}
          >
            {expenseMoMDiff >= 0 ? '+' : ''}
            {formatINR(expenseMoMDiff)}
          </p>
          <p className="text-xs text-[#948C82]">
            {currMonthTrend.label} ({formatINR(currMonthTrend.expenses)}) vs.{' '}
            {prevMonthTrend.label} ({formatINR(prevMonthTrend.expenses)})
          </p>
        </div>

        <div className="bg-[#2A2622] rounded-[28px] p-6 border border-[#DED6CA]/12 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#D48262]">
              Budget Performance Score
            </span>
            <BarChart3 className="w-5 h-5 text-[#DED6CA]" />
          </div>
          <p className="text-3xl font-display font-extrabold font-mono-num text-[#DED6CA]">
            {budgetOverview.utilizationPercent}% Used
          </p>
          <p className="text-xs text-[#B3AAA0]">
            {formatINR(budgetOverview.remainingBudget)} remaining of{' '}
            {formatINR(budgetOverview.totalBudget)} limit
          </p>
        </div>
      </div>

      {/* Personalized Natural-Language Insights Feed */}
      <div className="bg-[#201E1B] rounded-[32px] p-6 sm:p-7 border border-[#DED6CA]/10 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-display font-extrabold text-[#DED6CA]">
              Personalized Observations & Saving Suggestions ({insights.length})
            </h2>
            <p className="text-xs text-[#948C82]">
              Derived automatically from your current month activity
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {insights.map((ins) => {
            const Icon =
              ins.type === 'alert' || ins.type === 'warning'
                ? AlertTriangle
                : ins.type === 'positive'
                ? CheckCircle2
                : Lightbulb;

            const accentColor =
              ins.type === 'alert'
                ? 'text-[#DF7366] bg-[#9E3529]/20'
                : ins.type === 'warning'
                ? 'text-[#D49653] bg-[#B57630]/18'
                : ins.type === 'positive'
                ? 'text-[#63A681] bg-[#2B6145]/20'
                : 'text-[#D48262] bg-[#A35233]/20';

            return (
              <div
                key={ins.id}
                className="p-5 rounded-3xl bg-[#181614] border border-[#DED6CA]/10 flex items-start gap-4"
              >
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${accentColor}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-display font-bold text-[#DED6CA]">
                      {ins.title}
                    </h3>
                    {ins.metric && (
                      <span className="text-xs font-mono-num font-bold text-[#DED6CA]">
                        {ins.metric}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#B3AAA0] leading-relaxed">{ins.message}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Reusable FinancialCharts Component receiving data props */}
      <FinancialCharts
        monthlyData={monthlyTrend}
        categoryData={categoryExpenseBreakdown}
        barTitle="6-Month Income vs. Expenses Comparison"
        barSubtitle="Monthly Cash Flow Trajectory"
        pieTitle="Categorized Expense Share"
        pieSubtitle="Current Spending Breakdown"
      />

      {/* Category & Goal Performance Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-display font-extrabold text-[#DED6CA]">
              Category-Wise Spending Concentration
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="text-xs font-semibold text-[#D48262] flex items-center gap-1 cursor-pointer"
            >
              <span>Inspect Ledger</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {categoryExpenseBreakdown.length > 0 ? (
            <div className="space-y-3">
              {categoryExpenseBreakdown.map((cat) => (
                <div key={cat.category} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-[#DED6CA]">{cat.category}</span>
                    <span className="font-mono-num text-[#B3AAA0]">
                      {formatINR(cat.amount)} ({cat.percentage}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#171513] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#A35233] rounded-full"
                      style={{ width: `${Math.min(100, cat.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#948C82]">No expenses recorded yet.</p>
          )}
        </div>

        <div className="lg:col-span-6 bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-display font-extrabold text-[#DED6CA]">
              Savings Goals Trajectory
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="text-xs font-semibold text-[#63A681] flex items-center gap-1 cursor-pointer"
            >
              <span>Manage Goals</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeGoals.length > 0 ? (
            <div className="space-y-3">
              {activeGoals.map((g) => (
                <div
                  key={g.id}
                  className="p-3.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/10 flex items-center justify-between gap-4"
                >
                  <div className="space-y-1 flex-1">
                    <p className="text-xs font-display font-bold text-[#DED6CA]">
                      {g.goal_name}
                    </p>
                    <div className="w-full h-2 bg-[#12110F] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#3B7D5A] rounded-full"
                        style={{ width: `${g.progressPercent}%` }}
                      />
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-mono-num font-bold text-[#63A681]">
                      {g.progressPercent}%
                    </p>
                    <p className="text-[11px] font-mono-num text-[#948C82]">
                      {formatINR(g.current_amount)} / {formatINR(g.target_amount)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#948C82]">No active savings goals yet.</p>
          )}
        </div>
      </div>
    </div>
  );
};
