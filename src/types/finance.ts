export type NavigationSection =
  | 'overview'
  | 'smart-detection'
  | 'income'
  | 'expenses'
  | 'budgets'
  | 'goals'
  | 'schemes'
  | 'insights'
  | 'profile';

export const INCOME_CATEGORIES = [
  'Salary',
  'Freelancing',
  'Business',
  'Scholarship',
  'Allowance',
  'Investments or returns',
  'Other income',
] as const;

export const EXPENSE_CATEGORIES = [
  'Food',
  'Transportation',
  'Education',
  'Shopping',
  'Healthcare',
  'Housing',
  'Bills and utilities',
  'Entertainment',
  'Personal expenses',
  'Other expenses',
] as const;

export const SCHEME_CATEGORIES = [
  'Education scholarships',
  'Student assistance',
  'Government welfare schemes',
  'Subsidies',
  'Employment assistance',
  'Small business support',
  'Financial assistance programmes',
  'Other public welfare programmes',
] as const;

export const GOAL_SUGGESTIONS = [
  'Emergency fund',
  'New laptop',
  'Education',
  'Travel',
  'New vehicle',
  'Personal savings',
] as const;

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  is_demo?: boolean;
  created_at: string;
  profile_picture: string;
  preferred_currency: string;
  occupation: string;
  family_size: number;
  notification_preferences: {
    budget_alerts: boolean;
    goal_reminders: boolean;
    scheme_updates: boolean;
    monthly_summary: boolean;
  };
}

export interface IncomeRecord {
  id: number;
  user_id: number;
  amount: number;
  category: string;
  description: string;
  transaction_date: string; // YYYY-MM-DD
  created_at: string;
}

export interface ExpenseRecord {
  id: number;
  user_id: number;
  amount: number;
  category: string;
  description: string;
  transaction_date: string; // YYYY-MM-DD
  created_at: string;
}

export interface BudgetRecord {
  id: number;
  user_id: number;
  category: string; // 'Overall' or one of EXPENSE_CATEGORIES
  allocated_amount: number;
  month: number; // 1-12
  year: number;
  created_at: string;
}

export interface SavingsGoalRecord {
  id: number;
  user_id: number;
  goal_name: string;
  target_amount: number;
  current_amount: number;
  target_date: string; // YYYY-MM-DD
  created_at: string;
}

export interface GovernmentSchemeRecord {
  id: number;
  scheme_name: string;
  category: string;
  overview: string;
  description: string;
  eligibility: string;
  benefits: string;
  required_documents: string;
  application_process: string;
  official_link: string;
  deadline: string;
  last_verified: string;
  is_placeholder: boolean;
}

export interface FinancialInsightItem {
  id: string;
  type: 'positive' | 'warning' | 'alert' | 'info';
  title: string;
  message: string;
  metric?: string;
  category?: string;
}

export interface CategoryBudgetProgress {
  id?: number;
  category: string;
  allocated: number;
  spent: number;
  remaining: number;
  utilizationPercent: number;
  status: 'safe' | 'warning' | 'exceeded';
}

export interface DashboardSummary {
  totals: {
    totalIncome: number;
    totalExpenses: number;
    availableBalance: number;
    totalSavings: number;
    monthlyIncome: number;
    monthlyExpenses: number;
  };
  budgetOverview: {
    month: number;
    year: number;
    totalBudget: number;
    totalSpent: number;
    remainingBudget: number;
    utilizationPercent: number;
    categoryProgress: CategoryBudgetProgress[];
  };
  categoryExpenseBreakdown: {
    category: string;
    amount: number;
    percentage: number;
  }[];
  monthlyTrend: {
    label: string;
    month: number;
    year: number;
    income: number;
    expenses: number;
  }[];
  recentTransactions: {
    id: string;
    recordId: number;
    type: 'income' | 'expense';
    amount: number;
    category: string;
    description: string;
    transaction_date: string;
  }[];
  activeGoals: (SavingsGoalRecord & {
    remainingAmount: number;
    progressPercent: number;
  })[];
  insights: FinancialInsightItem[];
  recommendedSchemes: GovernmentSchemeRecord[];
}

export interface GroundingSource {
  uri: string;
  title: string;
}

export interface SchemeChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  sources?: GroundingSource[];
  timestamp: string;
}

export type DetectedTransactionDirection = 'outgoing' | 'incoming' | 'refund';

export type DetectedTransactionStatus = 'pending' | 'confirmed' | 'ignored';

export interface SmartDetectionSettings {
  enabled: boolean;
  sms_permission_granted: boolean;
  notification_listener_granted: boolean;
  auto_ignore_otps: boolean;
  on_device_only_mode: boolean;
}

export interface DetectedTransactionRecord {
  id: number;
  user_id: number;
  direction: DetectedTransactionDirection; // 'outgoing' | 'incoming' | 'refund'
  amount: number;
  merchant_or_sender: string;
  suggested_category: string;
  payment_method: string; // 'UPI' | 'IMPS' | 'NEFT' | 'Debit Card' | 'Bank Alert'
  reference_id: string;
  transaction_datetime: string; // ISO or YYYY-MM-DD HH:mm
  transaction_date: string; // YYYY-MM-DD
  source_app: string; // e.g., 'HDFC Bank SMS (Demo)', 'Google Pay Notification (Demo)'
  sanitized_snippet: string; // Masked preview with no raw personal conversation
  status: DetectedTransactionStatus; // 'pending' | 'confirmed' | 'ignored'
  linked_record_type?: 'income' | 'expense' | null;
  linked_record_id?: number | null;
  is_demo_simulation: boolean;
  created_at: string;
}

export interface ParsedSmsCandidate {
  isFinancialTransaction: boolean;
  isIgnoredOtpOrSensitive: boolean;
  ignoreReason?: string;
  direction: DetectedTransactionDirection;
  amount: number;
  merchant_or_sender: string;
  suggested_category: string;
  payment_method: string;
  reference_id: string;
  transaction_date: string;
  sanitized_snippet: string;
}


