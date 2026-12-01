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
      <div className="bg-[#FAF5EE] rounded-[32px] p-6 border border-[#292725]/10 space-y-1.5">
        <span className="text-xs font-semibold text-[#B85C38]">
          100% Data-Driven Financial Habits Analysis
        </span>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#292725]">
          Intelligent Financial Insights
        </h1>
        <p className="text-xs text-[#78716A] max-w-2xl">
          Every insight below is dynamically calculated from your recorded income, expenses,
          category budgets, and savings goals.
        </p>
      </div>

      {/* Top Key Habit Ratios */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-[#292725] text-[#F5EBDD] rounded-[28px] p-6 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#EADBC8]">Monthly Savings Rate</span>
            <PiggyBank className="w-5 h-5 text-[#B85C38]" />
          </div>
          <p className="text-3xl font-display font-extrabold font-mono-num">
            {savingsRatePercent}%
          </p>
          <p className="text-xs text-[#EADBC8]/80">
            Net monthly cash surplus: {formatINR(netMonthlySavings)}
          </p>
        </div>

        <div className="bg-[#FAF5EE] rounded-[28px] p-6 border border-[#292725]/10 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#4A4642]">
              Month-to-Month Expense Change
            </span>
            <TrendingUp className="w-5 h-5 text-[#B85C38]" />
          </div>
          <p
            className={`text-3xl font-display font-extrabold font-mono-num ${
              expenseMoMDiff > 0 ? 'text-[#B93829]' : 'text-[#2F6F4E]'
            }`}
          >
            {expenseMoMDiff >= 0 ? '+' : ''}
            {formatINR(expenseMoMDiff)}
          </p>
          <p className="text-xs text-[#78716A]">
            {currMonthTrend.label} ({formatINR(currMonthTrend.expenses)}) vs.{' '}
            {prevMonthTrend.label} ({formatINR(prevMonthTrend.expenses)})
          </p>
        </div>

        <div className="bg-[#EADBC8] rounded-[28px] p-6 border border-[#292725]/10 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#B85C38]">
              Budget Performance Score
            </span>
            <BarChart3 className="w-5 h-5 text-[#292725]" />
          </div>
          <p className="text-3xl font-display font-extrabold font-mono-num text-[#292725]">
            {budgetOverview.utilizationPercent}% Used
          </p>
          <p className="text-xs text-[#4A4642]">
            {formatINR(budgetOverview.remainingBudget)} remaining of{' '}
            {formatINR(budgetOverview.totalBudget)} limit
          </p>
        </div>
      </div>

      {/* Personalized Natural-Language Insights Feed */}
      <div className="bg-[#FAF5EE] rounded-[32px] p-6 sm:p-7 border border-[#292725]/10 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-display font-extrabold text-[#292725]">
              Personalized Observations & Saving Suggestions ({insights.length})
            </h2>
            <p className="text-xs text-[#78716A]">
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
                ? 'text-[#B93829] bg-[#B93829]/10'
                : ins.type === 'warning'
                ? 'text-[#C97A2B] bg-[#C97A2B]/15'
                : ins.type === 'positive'
                ? 'text-[#2F6F4E] bg-[#2F6F4E]/15'
                : 'text-[#B85C38] bg-[#B85C38]/15';

            return (
              <div
                key={ins.id}
                className="p-5 rounded-3xl bg-[#F5EBDD] border border-[#292725]/10 flex items-start gap-4"
              >
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${accentColor}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-display font-bold text-[#292725]">
                      {ins.title}
                    </h3>
                    {ins.metric && (
                      <span className="text-xs font-mono-num font-bold text-[#292725]">
                        {ins.metric}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#4A4642] leading-relaxed">{ins.message}</p>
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
        <div className="lg:col-span-6 bg-[#FAF5EE] rounded-[32px] p-6 border border-[#292725]/10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-display font-extrabold text-[#292725]">
              Category-Wise Spending Concentration
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="text-xs font-semibold text-[#B85C38] flex items-center gap-1 cursor-pointer"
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
                    <span className="font-semibold text-[#292725]">{cat.category}</span>
                    <span className="font-mono-num text-[#4A4642]">
                      {formatINR(cat.amount)} ({cat.percentage}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#F5EBDD] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#B85C38] rounded-full"
                      style={{ width: `${Math.min(100, cat.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#78716A]">No expenses recorded yet.</p>
          )}
        </div>

        <div className="lg:col-span-6 bg-[#FAF5EE] rounded-[32px] p-6 border border-[#292725]/10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-display font-extrabold text-[#292725]">
              Savings Goals Trajectory
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="text-xs font-semibold text-[#2F6F4E] flex items-center gap-1 cursor-pointer"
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
                  className="p-3.5 rounded-2xl bg-[#F5EBDD] flex items-center justify-between gap-4"
                >
                  <div className="space-y-1 flex-1">
                    <p className="text-xs font-display font-bold text-[#292725]">
                      {g.goal_name}
                    </p>
                    <div className="w-full h-2 bg-[#FAF5EE] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#2F6F4E] rounded-full"
                        style={{ width: `${g.progressPercent}%` }}
                      />
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-mono-num font-bold text-[#2F6F4E]">
                      {g.progressPercent}%
                    </p>
                    <p className="text-[11px] font-mono-num text-[#78716A]">
                      {formatINR(g.current_amount)} / {formatINR(g.target_amount)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#78716A]">No active savings goals yet.</p>
          )}
        </div>
      </div>
    </div>
  );
};
