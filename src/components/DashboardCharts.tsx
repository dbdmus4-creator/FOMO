import React, { useEffect, useState } from 'react';
import { ExpenseRecord, IncomeRecord } from '../types/finance';
import { fomoApi } from '../utils/api';
import {
  computeCategoryBreakdown,
  getYearMonth,
} from '../utils/financeCalculations';
import {
  CategoryChartDatum,
  FinancialCharts,
  MonthlyChartDatum,
} from './FinancialCharts';

interface DashboardChartsProps {
  monthlyTrendProp?: MonthlyChartDatum[];
  categoryBreakdownProp?: CategoryChartDatum[];
  refreshTrigger?: number;
}

/**
 * Container wrapper that fetches live data from the API endpoints
 * and delegates rendering to the reusable FinancialCharts component.
 */
export const DashboardCharts: React.FC<DashboardChartsProps> = ({
  monthlyTrendProp,
  categoryBreakdownProp,
  refreshTrigger = 0,
}) => {
  const [monthlyTrend, setMonthlyTrend] = useState<MonthlyChartDatum[]>(
    monthlyTrendProp || []
  );
  const [categoryBreakdown, setCategoryBreakdown] = useState<CategoryChartDatum[]>(
    categoryBreakdownProp || []
  );
  const [isLoading, setIsLoading] = useState<boolean>(!monthlyTrendProp);
  const [error, setError] = useState<string | null>(null);

  const fetchChartDataFromApi = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [incomeRes, expenseRes] = await Promise.all([
        fomoApi.getIncome(),
        fomoApi.getExpenses(),
      ]);

      const incomes: IncomeRecord[] = incomeRes.income || [];
      const expenses: ExpenseRecord[] = expenseRes.expenses || [];

      const now = new Date();
      const currMonth = now.getMonth() + 1;
      const currYear = now.getFullYear();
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

      const computedTrend: MonthlyChartDatum[] = [];
      for (let offset = 5; offset >= 0; offset--) {
        const d = new Date(currYear, currMonth - 1 - offset, 1);
        const m = d.getMonth() + 1;
        const y = d.getFullYear();

        const incTotal = incomes
          .filter((i) => {
            const ym = getYearMonth(i.transaction_date);
            return ym.month === m && ym.year === y;
          })
          .reduce((sum, i) => sum + Number(i.amount || 0), 0);

        const expTotal = expenses
          .filter((e) => {
            const ym = getYearMonth(e.transaction_date);
            return ym.month === m && ym.year === y;
          })
          .reduce((sum, e) => sum + Number(e.amount || 0), 0);

        computedTrend.push({
          label: `${monthNames[m - 1]} ${String(y).slice(2)}`,
          month: m,
          year: y,
          income: incTotal,
          expenses: expTotal,
        });
      }

      const currMonthExpenses = expenses.filter((e) => {
        const ym = getYearMonth(e.transaction_date);
        return ym.month === currMonth && ym.year === currYear;
      });
      const breakdown = computeCategoryBreakdown(
        currMonthExpenses.length > 0 ? currMonthExpenses : expenses
      );

      setMonthlyTrend(computedTrend);
      setCategoryBreakdown(breakdown);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load chart data from API.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchChartDataFromApi();
  }, [refreshTrigger]);

  useEffect(() => {
    if (monthlyTrendProp && monthlyTrendProp.length > 0) {
      setMonthlyTrend(monthlyTrendProp);
    }
    if (categoryBreakdownProp) {
      setCategoryBreakdown(categoryBreakdownProp);
    }
  }, [monthlyTrendProp, categoryBreakdownProp]);

  return (
    <FinancialCharts
      monthlyData={monthlyTrend}
      categoryData={categoryBreakdown}
      barTitle="Monthly Income vs. Expenses (Bar Chart)"
      barSubtitle="Chart.js Analytics · Live API Data"
      pieTitle="Expense Categories (Pie Chart)"
      pieSubtitle="Category Distribution"
      isLoading={isLoading}
      error={error}
      onRefresh={fetchChartDataFromApi}
    />
  );
};
