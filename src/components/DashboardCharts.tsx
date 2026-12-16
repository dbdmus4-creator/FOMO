import React, { useEffect, useState } from 'react';
import { auth } from '../firebase';
import { fomoApi } from '../utils/api';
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
 * Container wrapper that renders dashboard analytics from Firestore-backed props
 * and supports manual refresh from Cloud Firestore.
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

  const fetchChartDataFromCloud = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await fomoApi.loadAllUserData(uid);
      setMonthlyTrend(data.dashboard.monthlyTrend);
      setCategoryBreakdown(data.dashboard.categoryExpenseBreakdown);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load chart data from Cloud Firestore.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!monthlyTrendProp || refreshTrigger > 0) {
      fetchChartDataFromCloud();
    }
  }, [refreshTrigger]);

  useEffect(() => {
    if (monthlyTrendProp) {
      setMonthlyTrend(monthlyTrendProp);
      setIsLoading(false);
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
      barSubtitle="Chart.js Analytics · Live Cloud Sync"
      pieTitle="Expense Categories (Pie Chart)"
      pieSubtitle="Category Distribution"
      isLoading={isLoading}
      error={error}
      onRefresh={fetchChartDataFromCloud}
    />
  );
};
