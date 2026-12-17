export type NavigationSection =
  | 'overview'
  | 'smart-detection'
  | 'income'
  | 'expenses'
  | 'budgets'
  | 'goals'
  | 'household'
  | 'schemes'
  | 'insights'
  | 'profile';

export type WorkspaceMode = 'personal' | 'household';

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
  id: string;
  name: string;
  email: string;
  created_at: string;
  profile_picture: string;
  preferred_currency: string;
  occupation: string;
  family_size: number;
  active_household_id?: string | null;
  notification_preferences: {
    budget_alerts: boolean;
    goal_reminders: boolean;
    scheme_updates: boolean;
    monthly_summary: boolean;
    recurring_reminders?: boolean;
  };
}

export interface IncomeRecord {
  id: string;
  user_id: string;
  amount: number;
  category: string;
  description: string;
  transaction_date: string; // YYYY-MM-DD
  recurring_rule_id?: string | null;
  statement_ref?: string | null;
  added_by_uid?: string;
  added_by_name?: string;
  created_at: string;
}

export interface ExpenseRecord {
  id: string;
  user_id: string;
  amount: number;
  category: string;
  description: string;
  transaction_date: string; // YYYY-MM-DD
  recurring_rule_id?: string | null;
  statement_ref?: string | null;
  added_by_uid?: string;
  added_by_name?: string;
  created_at: string;
}

export interface BudgetRecord {
  id: string;
  user_id: string;
  category: string; // 'Overall' or one of EXPENSE_CATEGORIES
  allocated_amount: number;
  month: number; // 1-12
  year: number;
  added_by_uid?: string;
  added_by_name?: string;
  created_at: string;
}

export interface SavingsGoalRecord {
  id: string;
  user_id: string;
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
  id?: string;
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
    recordId: string;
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
  id: string;
  user_id: string;
  direction: DetectedTransactionDirection; // 'outgoing' | 'incoming' | 'refund'
  amount: number;
  merchant_or_sender: string;
  suggested_category: string;
  payment_method: string; // 'UPI' | 'IMPS' | 'NEFT' | 'Debit Card' | 'Bank Alert'
  reference_id: string;
  transaction_datetime: string; // ISO or YYYY-MM-DD HH:mm
  transaction_date: string; // YYYY-MM-DD
  source_app: string;
  sanitized_snippet: string; // Masked preview with no raw personal conversation
  status: DetectedTransactionStatus; // 'pending' | 'confirmed' | 'ignored'
  linked_record_type?: 'income' | 'expense' | null;
  linked_record_id?: string | null;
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

export type RecurringFrequency =
  | 'daily'
  | 'weekly'
  | 'biweekly'
  | 'monthly'
  | 'quarterly'
  | 'yearly';

export type RecurringExecutionMode = 'auto' | 'confirm';

export type RecurringRuleStatus = 'active' | 'paused' | 'completed';

export type RecurringReminderLeadDays = 0 | 1 | 3 | 7;

export interface RecurringRuleRecord {
  id: string;
  user_id: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  description: string;
  frequency: RecurringFrequency;
  start_date: string; // YYYY-MM-DD
  end_date: string | null; // YYYY-MM-DD | null
  day_of_month: number; // 1..31
  execution_mode: RecurringExecutionMode;
  reminder_days_before: RecurringReminderLeadDays;
  status: RecurringRuleStatus;
  next_due_date: string; // YYYY-MM-DD
  last_posted_date: string | null; // YYYY-MM-DD | null
  pending_due_dates: string[]; // YYYY-MM-DD[]
  created_at: string;
}

export interface RecurringReminderItem {
  id: string;
  rule: RecurringRuleRecord;
  dueDate: string; // YYYY-MM-DD
  daysUntil: number; // <0 overdue, 0 due today, >0 upcoming
  kind: 'due_confirmation' | 'upcoming_reminder';
}

export interface AutoPostedRecurringSummaryItem {
  ruleId: string;
  type: 'income' | 'expense';
  description: string;
  amount: number;
  transaction_date: string;
}

export interface HouseholdRecord {
  id: string;
  name: string;
  invite_code: string;
  owner_uid: string;
  created_at: string;
}

export interface HouseholdMemberRecord {
  uid: string;
  household_id: string;
  name: string;
  email: string;
  role: 'owner' | 'member';
  joined_at: string;
}

export interface SplitParticipant {
  name: string;
  share_amount: number;
  settled: boolean;
  settled_at?: string | null;
}

export interface SplitExpenseRecord {
  id: string;
  user_id: string;
  title: string;
  total_amount: number;
  my_share_amount: number;
  category: string;
  transaction_date: string; // YYYY-MM-DD
  paid_by: 'you' | 'other';
  payer_name: string;
  split_type: 'equal' | 'exact';
  participants: SplitParticipant[];
  include_my_share_in_expenses: boolean;
  linked_expense_id?: string | null;
  status: 'open' | 'settled';
  notes: string;
  created_at: string;
}

export interface StatementCandidateRow {
  tempId: string;
  transaction_date: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  description: string;
  reference_id: string;
  payment_method: string;
  isDuplicate: boolean;
  duplicateReason?: string;
  selected: boolean;
  rawLine: string;
}

export interface StatementParseResult {
  fileName: string;
  format: 'csv' | 'pdf' | 'text';
  rows: StatementCandidateRow[];
  skippedRowsCount: number;
  duplicateCount: number;
  warnings: string[];
}

