import {
  BudgetRecord,
  CategoryBudgetProgress,
  DashboardSummary,
  ExpenseRecord,
  FinancialInsightItem,
  GovernmentSchemeRecord,
  IncomeRecord,
  SavingsGoalRecord,
} from '../types/finance';

/**
 * Formats a number in the Indian numbering system (e.g., ₹1,25,000)
 */
export function formatINR(amount: number, showDecimals = false): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const isNegative = safeAmount < 0;
  const absAmount = Math.abs(safeAmount);

  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(absAmount);

  return `${isNegative ? '-' : ''}₹${formatted}`;
}

/**
 * Formats a YYYY-MM-DD date string into Indian format (e.g. 25 Nov 2026)
 */
export function formatIndianDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (monthIdx < 0 || monthIdx > 11 || Number.isNaN(day) || Number.isNaN(year)) {
    return dateStr;
  }
  return `${String(day).padStart(2, '0')} ${months[monthIdx]} ${year}`;
}

/**
 * Extracts year and 1-indexed month from a YYYY-MM-DD date string
 */
export function getYearMonth(dateStr: string): { year: number; month: number } {
  const parts = (dateStr || '').split('-');
  return {
    year: Number(parts[0]) || new Date().getFullYear(),
    month: Number(parts[1]) || new Date().getMonth() + 1,
  };
}

/**
 * Computes financial overview totals from user income, expenses, and savings goals
 */
export function computeFinancialTotals(
  incomes: IncomeRecord[],
  expenses: ExpenseRecord[],
  goals: SavingsGoalRecord[],
  targetMonth: number,
  targetYear: number
) {
  const totalIncome = incomes.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const totalExpenses = expenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const availableBalance = totalIncome - totalExpenses;
  const totalSavings = goals.reduce((sum, g) => sum + Number(g.current_amount || 0), 0);

  const monthlyIncome = incomes
    .filter((i) => {
      const ym = getYearMonth(i.transaction_date);
      return ym.month === targetMonth && ym.year === targetYear;
    })
    .reduce((sum, i) => sum + Number(i.amount || 0), 0);

  const monthlyExpenses = expenses
    .filter((e) => {
      const ym = getYearMonth(e.transaction_date);
      return ym.month === targetMonth && ym.year === targetYear;
    })
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  return {
    totalIncome,
    totalExpenses,
    availableBalance,
    totalSavings,
    monthlyIncome,
    monthlyExpenses,
  };
}

/**
 * Computes category-wise expense breakdown for a given set of expenses
 */
export function computeCategoryBreakdown(expenses: ExpenseRecord[]) {
  const total = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const byCategory = new Map<string, number>();

  for (const exp of expenses) {
    const prev = byCategory.get(exp.category) || 0;
    byCategory.set(exp.category, prev + Number(exp.amount || 0));
  }

  return Array.from(byCategory.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      percentage: total > 0 ? Math.round((amount / total) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

/**
 * Computes monthly budget progress and category budget progress for a specific month & year
 */
export function computeBudgetOverview(
  budgets: BudgetRecord[],
  expenses: ExpenseRecord[],
  month: number,
  year: number
) {
  const monthBudgets = budgets.filter((b) => b.month === month && b.year === year);
  const monthExpenses = expenses.filter((e) => {
    const ym = getYearMonth(e.transaction_date);
    return ym.month === month && ym.year === year;
  });

  const overallRecord = monthBudgets.find((b) => b.category === 'Overall');
  const categoryBudgets = monthBudgets.filter((b) => b.category !== 'Overall');

  const sumCategoryAllocations = categoryBudgets.reduce(
    (sum, b) => sum + Number(b.allocated_amount || 0),
    0
  );

  const totalBudget = overallRecord
    ? Math.max(Number(overallRecord.allocated_amount), sumCategoryAllocations)
    : sumCategoryAllocations;

  const totalSpent = monthExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const remainingBudget = totalBudget - totalSpent;
  const utilizationPercent =
    totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 1000) / 10 : 0;

  const spentByCategory = new Map<string, number>();
  for (const exp of monthExpenses) {
    spentByCategory.set(
      exp.category,
      (spentByCategory.get(exp.category) || 0) + Number(exp.amount || 0)
    );
  }

  const categoryProgress: CategoryBudgetProgress[] = categoryBudgets.map((b) => {
    const allocated = Number(b.allocated_amount || 0);
    const spent = spentByCategory.get(b.category) || 0;
    const remaining = allocated - spent;
    const pct = allocated > 0 ? Math.round((spent / allocated) * 1000) / 10 : 0;
    let status: 'safe' | 'warning' | 'exceeded' = 'safe';
    if (pct > 100) status = 'exceeded';
    else if (pct >= 80) status = 'warning';

    return {
      id: b.id,
      category: b.category,
      allocated,
      spent,
      remaining,
      utilizationPercent: pct,
      status,
    };
  });

  return {
    month,
    year,
    totalBudget,
    totalSpent,
    remainingBudget,
    utilizationPercent,
    categoryProgress: categoryProgress.sort((a, b) => b.utilizationPercent - a.utilizationPercent),
  };
}

/**
 * Generates data-driven financial insights strictly derived from the user's actual records
 */
export function generateDataDrivenInsights(
  incomes: IncomeRecord[],
  expenses: ExpenseRecord[],
  budgets: BudgetRecord[],
  goals: SavingsGoalRecord[],
  currentMonth: number,
  currentYear: number
): FinancialInsightItem[] {
  const insights: FinancialInsightItem[] = [];

  if (incomes.length === 0 && expenses.length === 0 && goals.length === 0) {
    insights.push({
      id: 'empty-data',
      type: 'info',
      title: 'Start logging your transactions',
      message:
        'Add your first income or expense record so FOMO can compute personalized spending trends and savings suggestions.',
    });
    return insights;
  }

  const totals = computeFinancialTotals(incomes, expenses, goals, currentMonth, currentYear);
  const budgetOverview = computeBudgetOverview(budgets, expenses, currentMonth, currentYear);

  // 1. Monthly Income vs Expense balance check
  if (totals.monthlyExpenses > totals.monthlyIncome && totals.monthlyExpenses > 0) {
    const deficit = totals.monthlyExpenses - totals.monthlyIncome;
    insights.push({
      id: 'monthly-deficit',
      type: 'alert',
      title: 'Monthly expenses exceed monthly income',
      message: `Your expenses this month (${formatINR(totals.monthlyExpenses)}) are higher than your recorded monthly income (${formatINR(totals.monthlyIncome)}) by ${formatINR(deficit)}.`,
      metric: `-${formatINR(deficit)}`,
    });
  } else if (totals.monthlyIncome > 0) {
    const surplus = totals.monthlyIncome - totals.monthlyExpenses;
    const savingsRate = Math.round((surplus / totals.monthlyIncome) * 100);
    insights.push({
      id: 'monthly-surplus',
      type: savingsRate >= 20 ? 'positive' : 'info',
      title: savingsRate >= 20 ? 'Healthy monthly savings rate' : 'Positive monthly cash flow',
      message: `You have retained ${savingsRate}% (${formatINR(surplus)}) of your monthly income after covering ${formatINR(totals.monthlyExpenses)} in expenses.`,
      metric: `${savingsRate}% saved`,
    });
  }

  // 2. Category budget warnings & overruns
  for (const cat of budgetOverview.categoryProgress) {
    if (cat.status === 'exceeded') {
      insights.push({
        id: `budget-exceeded-${cat.category}`,
        type: 'alert',
        title: `${cat.category} budget exceeded`,
        message: `You have spent ${formatINR(cat.spent)} on ${cat.category}, exceeding your monthly limit of ${formatINR(cat.allocated)} by ${formatINR(Math.abs(cat.remaining))}.`,
        metric: `${cat.utilizationPercent}%`,
        category: cat.category,
      });
    } else if (cat.status === 'warning') {
      insights.push({
        id: `budget-warning-${cat.category}`,
        type: 'warning',
        title: `Approaching ${cat.category} budget limit`,
        message: `You have used ${cat.utilizationPercent}% (${formatINR(cat.spent)} of ${formatINR(cat.allocated)}) of your monthly ${cat.category.toLowerCase()} budget.`,
        metric: `${cat.utilizationPercent}%`,
        category: cat.category,
      });
    }
  }

  // 3. Month-over-Month category spending comparison
  const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
  const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear;

  const currMonthExpenses = expenses.filter((e) => {
    const ym = getYearMonth(e.transaction_date);
    return ym.month === currentMonth && ym.year === currentYear;
  });
  const prevMonthExpenses = expenses.filter((e) => {
    const ym = getYearMonth(e.transaction_date);
    return ym.month === prevMonth && ym.year === prevYear;
  });

  if (currMonthExpenses.length > 0 && prevMonthExpenses.length > 0) {
    const currByCat = computeCategoryBreakdown(currMonthExpenses);
    const prevMap = new Map<string, number>();
    for (const e of prevMonthExpenses) {
      prevMap.set(e.category, (prevMap.get(e.category) || 0) + Number(e.amount || 0));
    }

    for (const item of currByCat.slice(0, 3)) {
      const prevAmt = prevMap.get(item.category) || 0;
      if (prevAmt > 0) {
        const diff = item.amount - prevAmt;
        const pctChange = Math.round((diff / prevAmt) * 100);
        if (pctChange >= 15) {
          insights.push({
            id: `mom-increase-${item.category}`,
            type: 'warning',
            title: `Higher ${item.category.toLowerCase()} spending this month`,
            message: `You spent ${pctChange}% more (${formatINR(item.amount)} vs ${formatINR(prevAmt)}) on ${item.category.toLowerCase()} this month compared with last month.`,
            metric: `+${pctChange}%`,
            category: item.category,
          });
        } else if (pctChange <= -15) {
          insights.push({
            id: `mom-decrease-${item.category}`,
            type: 'positive',
            title: `Reduced ${item.category.toLowerCase()} spending`,
            message: `You spent ${Math.abs(pctChange)}% less (${formatINR(item.amount)} vs ${formatINR(prevAmt)}) on ${item.category.toLowerCase()} compared with last month.`,
            metric: `${pctChange}%`,
            category: item.category,
          });
        }
      }
    }
  }

  // 4. Savings Goals milestone check
  for (const goal of goals) {
    const target = Number(goal.target_amount || 0);
    const current = Number(goal.current_amount || 0);
    if (target > 0) {
      const pct = Math.round((current / target) * 100);
      if (pct >= 100) {
        insights.push({
          id: `goal-completed-${goal.id}`,
          type: 'positive',
          title: `Goal achieved: ${goal.goal_name}`,
          message: `Congratulations! You have reached 100% of your ${formatINR(target)} target for ${goal.goal_name}.`,
          metric: '100%',
        });
      } else if (pct >= 70) {
        insights.push({
          id: `goal-near-${goal.id}`,
          type: 'positive',
          title: `Getting closer to ${goal.goal_name}`,
          message: `You have saved ${formatINR(current)} (${pct}%) toward ${goal.goal_name}. Only ${formatINR(target - current)} remaining!`,
          metric: `${pct}%`,
        });
      }
    }
  }

  // 5. Top expense concentration check
  const allMonthBreakdown = computeCategoryBreakdown(currMonthExpenses);
  if (allMonthBreakdown.length > 0 && totals.monthlyExpenses > 0) {
    const top = allMonthBreakdown[0];
    if (top.percentage >= 35) {
      insights.push({
        id: `top-category-${top.category}`,
        type: 'info',
        title: `${top.category} is your largest expense driver`,
        message: `${top.category} accounts for ${top.percentage}% (${formatINR(top.amount)}) of your total monthly spending. Reviewing recurring expenses here can boost monthly savings.`,
        metric: `${top.percentage}% share`,
        category: top.category,
      });
    }
  }

  return insights;
}

/**
 * Computes expense summaries across Daily, Weekly, Monthly, and Yearly windows relative to a reference date (YYYY-MM-DD)
 */
export function computeExpensePeriodSummaries(
  expenses: ExpenseRecord[],
  referenceDateStr: string
) {
  const refDate = new Date(`${referenceDateStr}T00:00:00`);
  const refYear = refDate.getFullYear();
  const refMonth = refDate.getMonth() + 1;

  // 7 days back inclusive
  const sevenDaysAgo = new Date(refDate);
  sevenDaysAgo.setDate(refDate.getDate() - 6);

  let dailyTotal = 0;
  let weeklyTotal = 0;
  let monthlyTotal = 0;
  let yearlyTotal = 0;

  for (const exp of expenses) {
    const amt = Number(exp.amount || 0);
    if (exp.transaction_date === referenceDateStr) {
      dailyTotal += amt;
    }

    const expDate = new Date(`${exp.transaction_date}T00:00:00`);
    if (expDate >= sevenDaysAgo && expDate <= refDate) {
      weeklyTotal += amt;
    }

    const ym = getYearMonth(exp.transaction_date);
    if (ym.year === refYear && ym.month === refMonth) {
      monthlyTotal += amt;
    }
    if (ym.year === refYear) {
      yearlyTotal += amt;
    }
  }

  return {
    dailyTotal,
    weeklyTotal,
    monthlyTotal,
    yearlyTotal,
  };
}

/**
 * Builds the complete DashboardSummary client-side from user Firestore collections
 */
export function buildDashboardSummary(
  incomes: IncomeRecord[],
  expenses: ExpenseRecord[],
  budgets: BudgetRecord[],
  goals: SavingsGoalRecord[],
  schemes: GovernmentSchemeRecord[],
  queryMonth?: number,
  queryYear?: number
): DashboardSummary {
  const now = new Date();
  const month = queryMonth || now.getMonth() + 1;
  const year = queryYear || now.getFullYear();

  const totals = computeFinancialTotals(incomes, expenses, goals, month, year);
  const budgetOverview = computeBudgetOverview(budgets, expenses, month, year);

  const monthExpenses = expenses.filter((e) => {
    const ym = getYearMonth(e.transaction_date);
    return ym.month === month && ym.year === year;
  });

  const categoryExpenseBreakdown = computeCategoryBreakdown(
    monthExpenses.length > 0 ? monthExpenses : expenses
  );

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthlyTrend = [];
  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(year, month - 1 - offset, 1);
    const m = d.getMonth() + 1;
    const y = d.getFullYear();
    const incSum = incomes
      .filter((i) => {
        const ym = getYearMonth(i.transaction_date);
        return ym.month === m && ym.year === y;
      })
      .reduce((s, i) => s + Number(i.amount || 0), 0);

    const expSum = expenses
      .filter((e) => {
        const ym = getYearMonth(e.transaction_date);
        return ym.month === m && ym.year === y;
      })
      .reduce((s, e) => s + Number(e.amount || 0), 0);

    monthlyTrend.push({
      label: `${monthNames[m - 1]} ${String(y).slice(2)}`,
      month: m,
      year: y,
      income: incSum,
      expenses: expSum,
    });
  }

  const recentTransactions = [
    ...incomes.map((i) => ({
      id: `inc-${i.id}`,
      recordId: i.id,
      type: 'income' as const,
      amount: Number(i.amount),
      category: i.category,
      description: i.description,
      transaction_date: i.transaction_date,
    })),
    ...expenses.map((e) => ({
      id: `exp-${e.id}`,
      recordId: e.id,
      type: 'expense' as const,
      amount: Number(e.amount),
      category: e.category,
      description: e.description,
      transaction_date: e.transaction_date,
    })),
  ]
    .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date))
    .slice(0, 8);

  const activeGoals = goals.map((g) => {
    const target = Number(g.target_amount || 0);
    const current = Number(g.current_amount || 0);
    const remainingAmount = Math.max(0, target - current);
    const progressPercent = target > 0 ? Math.min(100, Math.round((current / target) * 1000) / 10) : 0;
    return {
      ...g,
      remainingAmount,
      progressPercent,
    };
  });

  const insights = generateDataDrivenInsights(incomes, expenses, budgets, goals, month, year);

  return {
    totals,
    budgetOverview,
    categoryExpenseBreakdown,
    monthlyTrend,
    recentTransactions,
    activeGoals,
    insights,
    recommendedSchemes: schemes.slice(0, 3),
  };
}
