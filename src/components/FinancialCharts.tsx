import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  ChartOptions,
} from 'chart.js';
import { Bar, Pie } from 'react-chartjs-2';
import { RefreshCw } from 'lucide-react';
import { formatINR } from '../utils/financeCalculations';

// Register Chart.js primitives
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

export interface MonthlyChartDatum {
  label: string;
  income: number;
  expenses: number;
  month?: number;
  year?: number;
}

export interface CategoryChartDatum {
  category: string;
  amount: number;
  percentage?: number;
}

export interface FinancialChartsProps {
  /**
   * Array of monthly income vs. expense objects for the BarChart
   */
  monthlyData: MonthlyChartDatum[];
  /**
   * Array of categorized expense objects for the PieChart
   */
  categoryData: CategoryChartDatum[];
  /**
   * Optional custom title for the Bar Chart card
   */
  barTitle?: string;
  /**
   * Optional custom subtitle for the Bar Chart card
   */
  barSubtitle?: string;
  /**
   * Optional custom title for the Pie Chart card
   */
  pieTitle?: string;
  /**
   * Optional custom subtitle for the Pie Chart card
   */
  pieSubtitle?: string;
  /**
   * Optional loading state
   */
  isLoading?: boolean;
  /**
   * Optional error message
   */
  error?: string | null;
  /**
   * Optional callback to trigger a live refresh from the parent or API
   */
  onRefresh?: () => void;
}

// Dimmed FOMO brand-aligned palette for categorized expenses
export const FOMO_CHART_COLORS = [
  '#C26D4C', // Dimmed Terracotta
  '#63A681', // Muted Sage Green
  '#C98C47', // Warm Muted Ochre
  '#8F857B', // Warm Pewter
  '#9E573B', // Deep Rust
  '#557D68', // Muted Pine
  '#B38D6D', // Warm Taupe
  '#C9685B', // Muted Clay Red
  '#746B62', // Umber Stone
  '#839C7B', // Soft Moss
];

/**
 * Reusable FinancialCharts component that accepts data props (`monthlyData` and `categoryData`)
 * and renders a Chart.js BarChart for monthly income vs. expenses and a PieChart for categorized expenses.
 */
export const FinancialCharts: React.FC<FinancialChartsProps> = ({
  monthlyData = [],
  categoryData = [],
  barTitle = 'Monthly Income vs. Expenses',
  barSubtitle = 'Chart.js Analytics · ₹ (INR)',
  pieTitle = 'Categorized Expenses',
  pieSubtitle = 'Category Share Breakdown',
  isLoading = false,
  error = null,
  onRefresh,
}) => {
  const totalCategorySpend = categoryData.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );

  // Prepare Chart.js Bar Chart configuration
  const barChartData = {
    labels: monthlyData.map((d) => d.label),
    datasets: [
      {
        label: 'Monthly Income (₹)',
        data: monthlyData.map((d) => Number(d.income || 0)),
        backgroundColor: '#3B7D5A', // Dimmed Sage Green
        borderRadius: 8,
        barPercentage: 0.72,
        categoryPercentage: 0.7,
      },
      {
        label: 'Monthly Expenses (₹)',
        data: monthlyData.map((d) => Number(d.expenses || 0)),
        backgroundColor: '#B55D3B', // Dimmed Terracotta
        borderRadius: 8,
        barPercentage: 0.72,
        categoryPercentage: 0.7,
      },
    ],
  };

  const barChartOptions: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        align: 'end',
        labels: {
          color: '#DED6CA',
          usePointStyle: true,
          pointStyle: 'rectRounded',
          font: {
            family: "'DM Sans', sans-serif",
            size: 12,
            weight: 600,
          },
        },
      },
      tooltip: {
        backgroundColor: '#12110F',
        titleColor: '#DED6CA',
        bodyColor: '#B3AAA0',
        borderColor: 'rgba(222, 214, 202, 0.15)',
        borderWidth: 1,
        padding: 12,
        cornerRadius: 12,
        callbacks: {
          label: (context) => {
            const val = Number(context.parsed.y || 0);
            return `${context.dataset.label}: ${formatINR(val)}`;
          },
        },
      },
    },
    scales: {
      x: {
        grid: {
          display: false,
        },
        ticks: {
          color: '#948C82',
          font: {
            family: "'JetBrains Mono', monospace",
            size: 11,
          },
        },
      },
      y: {
        beginAtZero: true,
        grid: {
          color: 'rgba(222, 214, 202, 0.08)',
        },
        ticks: {
          color: '#948C82',
          font: {
            family: "'JetBrains Mono', monospace",
            size: 11,
          },
          callback: (value) => formatINR(Number(value)),
        },
      },
    },
  };

  // Prepare Chart.js Pie Chart configuration
  const pieChartData = {
    labels: categoryData.map((item) => item.category),
    datasets: [
      {
        label: 'Expense Share (₹)',
        data: categoryData.map((item) => Number(item.amount || 0)),
        backgroundColor: categoryData.map(
          (_, idx) => FOMO_CHART_COLORS[idx % FOMO_CHART_COLORS.length]
        ),
        borderColor: '#201E1B',
        borderWidth: 2,
        hoverOffset: 6,
      },
    ],
  };

  const pieChartOptions: ChartOptions<'pie'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'right',
        labels: {
          color: '#DED6CA',
          usePointStyle: true,
          pointStyle: 'circle',
          padding: 12,
          font: {
            family: "'DM Sans', sans-serif",
            size: 11,
            weight: 500,
          },
        },
      },
      tooltip: {
        backgroundColor: '#12110F',
        titleColor: '#DED6CA',
        bodyColor: '#B3AAA0',
        borderColor: 'rgba(222, 214, 202, 0.15)',
        borderWidth: 1,
        padding: 12,
        cornerRadius: 12,
        callbacks: {
          label: (context) => {
            const val = Number(context.parsed || 0);
            const item = categoryData[context.dataIndex];
            const pct =
              item?.percentage !== undefined
                ? item.percentage
                : totalCategorySpend > 0
                ? Math.round((val / totalCategorySpend) * 1000) / 10
                : 0;
            return `${context.label}: ${formatINR(val)} (${pct}%)`;
          },
        },
      },
    },
  };

  return (
    <div
      data-testid="financial-charts-component"
      className="grid grid-cols-1 lg:grid-cols-12 gap-6"
    >
      {/* Bar Chart Card: Monthly Income vs. Expenses */}
      <div className="lg:col-span-7 bg-[#201E1B] rounded-[32px] p-6 sm:p-7 border border-[#DED6CA]/10 flex flex-col justify-between space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold text-[#D48262]">
              {barSubtitle}
            </span>
            <h3 className="text-lg font-display font-extrabold text-[#DED6CA]">
              {barTitle}
            </h3>
          </div>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              aria-label="Refresh chart data"
              className="p-2.5 rounded-full bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] border border-[#DED6CA]/10 transition-colors cursor-pointer"
              title="Refresh chart data"
            >
              <RefreshCw
                className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}
              />
            </button>
          )}
        </div>

        {error ? (
          <div className="p-4 rounded-2xl bg-[#9E3529]/20 text-[#DF7366] text-xs">
            {error}
          </div>
        ) : monthlyData.length > 0 ? (
          <div
            className="h-64 w-full relative"
            data-testid="financial-charts-bar"
          >
            <Bar data={barChartData} options={barChartOptions} />
          </div>
        ) : (
          <div className="h-64 flex flex-col items-center justify-center text-center p-6 rounded-2xl bg-[#181614] border border-[#DED6CA]/10">
            <p className="text-sm font-display font-bold text-[#DED6CA]">
              No Monthly Comparison Data
            </p>
            <p className="text-xs text-[#948C82] mt-1">
              Log income or expense entries to compare monthly cash flow.
            </p>
          </div>
        )}
      </div>

      {/* Pie Chart Card: Categorized Expenses */}
      <div className="lg:col-span-5 bg-[#201E1B] rounded-[32px] p-6 sm:p-7 border border-[#DED6CA]/10 flex flex-col justify-between space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-xs font-semibold text-[#63A681]">
              {pieSubtitle}
            </span>
            <h3 className="text-lg font-display font-extrabold text-[#DED6CA]">
              {pieTitle}
            </h3>
          </div>
          {totalCategorySpend > 0 && (
            <span className="text-xs font-mono-num font-bold text-[#DED6CA]">
              {formatINR(totalCategorySpend)}
            </span>
          )}
        </div>

        {categoryData.length > 0 ? (
          <div
            className="h-64 w-full relative"
            data-testid="financial-charts-pie"
          >
            <Pie data={pieChartData} options={pieChartOptions} />
          </div>
        ) : (
          <div className="h-64 flex flex-col items-center justify-center text-center p-6 rounded-2xl bg-[#181614] border border-[#DED6CA]/10">
            <p className="text-sm font-display font-bold text-[#DED6CA]">
              No Categorized Expenses Yet
            </p>
            <p className="text-xs text-[#948C82] mt-1">
              Add an expense record to populate the category pie chart.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default FinancialCharts;
