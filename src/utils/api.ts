import {
  BudgetRecord,
  DashboardSummary,
  ExpenseRecord,
  GovernmentSchemeRecord,
  IncomeRecord,
  SavingsGoalRecord,
  UserProfile,
} from '../types/finance';

const TOKEN_STORAGE_KEY = 'fomo_auth_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(endpoint, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }
  return data as T;
}

export const fomoApi = {
  // Auth
  register: (payload: { name: string; email: string; password: string; occupation?: string }) =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  loginDemo: () =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/demo', {
      method: 'POST',
    }),

  logout: () =>
    apiRequest<{ message: string }>('/api/auth/logout', {
      method: 'POST',
    }),

  getMe: () => apiRequest<{ user: UserProfile }>('/api/auth/me'),

  // Profile
  updateProfile: (payload: Partial<UserProfile>) =>
    apiRequest<{ user: UserProfile; message: string }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  updatePassword: (payload: { currentPassword: string; newPassword: string }) =>
    apiRequest<{ message: string }>('/api/auth/password', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Dashboard & Insights
  getDashboard: (month?: number, year?: number) => {
    const params = new URLSearchParams();
    if (month) params.set('month', String(month));
    if (year) params.set('year', String(year));
    const qs = params.toString() ? `?${params.toString()}` : '';
    return apiRequest<DashboardSummary>(`/api/dashboard${qs}`);
  },

  // Income
  getIncome: () => apiRequest<{ income: IncomeRecord[] }>('/api/income'),
  addIncome: (payload: {
    amount: number;
    category: string;
    description: string;
    transaction_date: string;
  }) =>
    apiRequest<{ record: IncomeRecord }>('/api/income', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateIncome: (
    id: number,
    payload: {
      amount: number;
      category: string;
      description: string;
      transaction_date: string;
    }
  ) =>
    apiRequest<{ record: IncomeRecord }>(`/api/income/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteIncome: (id: number) =>
    apiRequest<{ deletedId: number }>(`/api/income/${id}`, {
      method: 'DELETE',
    }),

  // Expenses
  getExpenses: () => apiRequest<{ expenses: ExpenseRecord[] }>('/api/expenses'),
  addExpense: (payload: {
    amount: number;
    category: string;
    description: string;
    transaction_date: string;
  }) =>
    apiRequest<{ record: ExpenseRecord }>('/api/expenses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateExpense: (
    id: number,
    payload: {
      amount: number;
      category: string;
      description: string;
      transaction_date: string;
    }
  ) =>
    apiRequest<{ record: ExpenseRecord }>(`/api/expenses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteExpense: (id: number) =>
    apiRequest<{ deletedId: number }>(`/api/expenses/${id}`, {
      method: 'DELETE',
    }),

  // Budgets
  getBudgets: () => apiRequest<{ budgets: BudgetRecord[] }>('/api/budgets'),
  saveBudget: (payload: {
    category: string;
    allocated_amount: number;
    month: number;
    year: number;
  }) =>
    apiRequest<{ record: BudgetRecord }>('/api/budgets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateBudget: (id: number, payload: { allocated_amount: number; category?: string }) =>
    apiRequest<{ record: BudgetRecord }>(`/api/budgets/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteBudget: (id: number) =>
    apiRequest<{ deletedId: number }>(`/api/budgets/${id}`, {
      method: 'DELETE',
    }),

  // Savings Goals
  getGoals: () => apiRequest<{ goals: SavingsGoalRecord[] }>('/api/goals'),
  addGoal: (payload: {
    goal_name: string;
    target_amount: number;
    current_amount: number;
    target_date: string;
  }) =>
    apiRequest<{ record: SavingsGoalRecord }>('/api/goals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateGoal: (
    id: number,
    payload: Partial<{
      goal_name: string;
      target_amount: number;
      current_amount: number;
      target_date: string;
    }>
  ) =>
    apiRequest<{ record: SavingsGoalRecord }>(`/api/goals/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteGoal: (id: number) =>
    apiRequest<{ deletedId: number }>(`/api/goals/${id}`, {
      method: 'DELETE',
    }),

  // Government Schemes & AI Personalization
  getSchemes: () => apiRequest<{ schemes: GovernmentSchemeRecord[] }>('/api/schemes'),

  personalizeSchemesAI: (payload: {
    state?: string;
    ageGroup?: string;
    employmentStatus?: string;
    priorityCategory?: string;
  }) =>
    apiRequest<{
      recommendationText: string;
      sources: { uri: string; title: string }[];
      profileSummaryUsed: string;
    }>('/api/schemes/ai-personalize', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  chatSchemesAI: (payload: {
    messages: { role: 'user' | 'model'; text: string }[];
    state?: string;
    ageGroup?: string;
    employmentStatus?: string;
  }) =>
    apiRequest<{
      reply: string;
      sources: { uri: string; title: string }[];
    }>('/api/schemes/ai-chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
