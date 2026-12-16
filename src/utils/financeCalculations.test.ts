import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatINR,
  formatIndianDate,
  computeFinancialTotals,
  computeBudgetOverview,
  generateDataDrivenInsights,
  computeExpensePeriodSummaries,
} from './financeCalculations';
import {
  BudgetRecord,
  ExpenseRecord,
  IncomeRecord,
  SavingsGoalRecord,
} from '../types/finance';

test('formatINR formats numbers using the Indian numbering system', () => {
  assert.equal(formatINR(0), '₹0');
  assert.equal(formatINR(5000), '₹5,000');
  assert.equal(formatINR(125000), '₹1,25,000');
  assert.equal(formatINR(1500000), '₹15,00,000');
  assert.equal(formatINR(-4500), '-₹4,500');
});

test('formatIndianDate formats YYYY-MM-DD into DD MMM YYYY', () => {
  assert.equal(formatIndianDate('2026-11-25'), '25 Nov 2026');
  assert.equal(formatIndianDate('2026-01-05'), '05 Jan 2026');
});

test('computeFinancialTotals accurately derives income, expenses, balance, and savings', () => {
  const incomes: IncomeRecord[] = [
    { id: '1', user_id: 'u1', amount: 65000, category: 'Salary', description: 'Monthly salary', transaction_date: '2026-11-01', created_at: '' },
    { id: '2', user_id: 'u1', amount: 15000, category: 'Freelancing', description: 'UI design gig', transaction_date: '2026-11-12', created_at: '' },
    { id: '3', user_id: 'u1', amount: 60000, category: 'Salary', description: 'Oct salary', transaction_date: '2026-10-01', created_at: '' },
  ];
  const expenses: ExpenseRecord[] = [
    { id: '1', user_id: 'u1', amount: 18000, category: 'Housing', description: 'Rent', transaction_date: '2026-11-03', created_at: '' },
    { id: '2', user_id: 'u1', amount: 4500, category: 'Food', description: 'Groceries', transaction_date: '2026-11-10', created_at: '' },
    { id: '3', user_id: 'u1', amount: 17500, category: 'Housing', description: 'Oct Rent', transaction_date: '2026-10-03', created_at: '' },
  ];
  const goals: SavingsGoalRecord[] = [
    { id: '1', user_id: 'u1', goal_name: 'Emergency fund', target_amount: 100000, current_amount: 45000, target_date: '2027-06-01', created_at: '' },
    { id: '2', user_id: 'u1', goal_name: 'New laptop', target_amount: 75000, current_amount: 30000, target_date: '2027-03-01', created_at: '' },
  ];

  const totals = computeFinancialTotals(incomes, expenses, goals, 11, 2026);
  assert.equal(totals.totalIncome, 140000);
  assert.equal(totals.totalExpenses, 40000);
  assert.equal(totals.availableBalance, 100000);
  assert.equal(totals.totalSavings, 75000);
  assert.equal(totals.monthlyIncome, 80000);
  assert.equal(totals.monthlyExpenses, 22500);
});

test('computeBudgetOverview calculates category utilization and warning/exceeded statuses', () => {
  const budgets: BudgetRecord[] = [
    { id: '1', user_id: 'u1', category: 'Overall', allocated_amount: 20000, month: 11, year: 2026, created_at: '' },
    { id: '2', user_id: 'u1', category: 'Food', allocated_amount: 5000, month: 11, year: 2026, created_at: '' },
    { id: '3', user_id: 'u1', category: 'Transportation', allocated_amount: 2000, month: 11, year: 2026, created_at: '' },
    { id: '4', user_id: 'u1', category: 'Shopping', allocated_amount: 3000, month: 11, year: 2026, created_at: '' },
  ];
  const expenses: ExpenseRecord[] = [
    { id: '1', user_id: 'u1', amount: 2500, category: 'Food', description: 'Vegetables & ration', transaction_date: '2026-11-05', created_at: '' },
    { id: '2', user_id: 'u1', amount: 1700, category: 'Transportation', description: 'Metro card & auto', transaction_date: '2026-11-14', created_at: '' },
    { id: '3', user_id: 'u1', amount: 3600, category: 'Shopping', description: 'Festive clothes', transaction_date: '2026-11-18', created_at: '' },
  ];

  const overview = computeBudgetOverview(budgets, expenses, 11, 2026);
  assert.equal(overview.totalBudget, 20000);
  assert.equal(overview.totalSpent, 7800);
  assert.equal(overview.remainingBudget, 12200);
  assert.equal(overview.utilizationPercent, 39);

  const shopping = overview.categoryProgress.find((c) => c.category === 'Shopping');
  assert.ok(shopping);
  assert.equal(shopping.status, 'exceeded');
  assert.equal(shopping.utilizationPercent, 120);

  const transport = overview.categoryProgress.find((c) => c.category === 'Transportation');
  assert.ok(transport);
  assert.equal(transport.status, 'warning');
  assert.equal(transport.utilizationPercent, 85);

  const food = overview.categoryProgress.find((c) => c.category === 'Food');
  assert.ok(food);
  assert.equal(food.status, 'safe');
  assert.equal(food.utilizationPercent, 50);
});

test('generateDataDrivenInsights detects budget warnings, goal proximity, and month-over-month rises', () => {
  const incomes: IncomeRecord[] = [
    { id: '1', user_id: 'u1', amount: 50000, category: 'Salary', description: 'Nov Salary', transaction_date: '2026-11-01', created_at: '' },
  ];
  const expenses: ExpenseRecord[] = [
    { id: '1', user_id: 'u1', amount: 4000, category: 'Food', description: 'Oct Food', transaction_date: '2026-10-10', created_at: '' },
    { id: '2', user_id: 'u1', amount: 5500, category: 'Food', description: 'Nov Food', transaction_date: '2026-11-10', created_at: '' },
    { id: '3', user_id: 'u1', amount: 1650, category: 'Transportation', description: 'Metro & fuel', transaction_date: '2026-11-12', created_at: '' },
  ];
  const budgets: BudgetRecord[] = [
    { id: '1', user_id: 'u1', category: 'Transportation', allocated_amount: 2000, month: 11, year: 2026, created_at: '' },
  ];
  const goals: SavingsGoalRecord[] = [
    { id: '1', user_id: 'u1', goal_name: 'New laptop', target_amount: 60000, current_amount: 48000, target_date: '2027-02-01', created_at: '' },
  ];

  const insights = generateDataDrivenInsights(incomes, expenses, budgets, goals, 11, 2026);
  assert.ok(insights.some((i) => i.id === 'budget-warning-Transportation'));
  assert.ok(insights.some((i) => i.id === 'mom-increase-Food'));
  assert.ok(insights.some((i) => i.id === 'goal-near-1'));
});

test('computeExpensePeriodSummaries computes daily, weekly, monthly, and yearly expense totals', () => {
  const expenses: ExpenseRecord[] = [
    { id: '1', user_id: 'u1', amount: 450, category: 'Food', description: 'Today lunch', transaction_date: '2026-11-25', created_at: '' },
    { id: '2', user_id: 'u1', amount: 1200, category: 'Transportation', description: '3 days ago', transaction_date: '2026-11-22', created_at: '' },
    { id: '3', user_id: 'u1', amount: 3000, category: 'Shopping', description: 'Earlier in Nov', transaction_date: '2026-11-04', created_at: '' },
    { id: '4', user_id: 'u1', amount: 8000, category: 'Education', description: 'Earlier in 2026', transaction_date: '2026-04-15', created_at: '' },
  ];

  const summary = computeExpensePeriodSummaries(expenses, '2026-11-25');
  assert.equal(summary.dailyTotal, 450);
  assert.equal(summary.weeklyTotal, 1650);
  assert.equal(summary.monthlyTotal, 4650);
  assert.equal(summary.yearlyTotal, 12650);
});

import {
  isOtpOrSensitiveMessage,
  parseFinancialMessage,
  isDuplicateDetectedTransaction,
} from './smartTransactionParser';

test('Smart Transaction Privacy Guard blocks OTPs, PINs, and non-financial personal messages', () => {
  const otpResult = parseFinancialMessage(
    '839201 is your OTP for transaction of Rs. 2,500 at Amazon. Do not share this OTP.'
  );
  assert.equal(otpResult.isFinancialTransaction, false);
  assert.equal(otpResult.isIgnoredOtpOrSensitive, true);

  const personalSms = parseFinancialMessage('Hey Aarav, are we meeting for coffee at 6 PM today?');
  assert.equal(personalSms.isFinancialTransaction, false);
  assert.equal(isOtpOrSensitiveMessage('Your UPI PIN is required').blocked, true);
});

test('parseFinancialMessage extracts outgoing, incoming, and refund details from Indian bank/UPI messages', () => {
  const outgoing = parseFinancialMessage(
    'Rs. 485.00 debited from A/c XX4821 on 01-12-26 to Zomato Foods via UPI. UPI Ref No 633518294012.',
    '2026-12-01'
  );
  assert.equal(outgoing.isFinancialTransaction, true);
  assert.equal(outgoing.direction, 'outgoing');
  assert.equal(outgoing.amount, 485);
  assert.equal(outgoing.payment_method, 'UPI');
  assert.equal(outgoing.reference_id, '633518294012');
  assert.equal(outgoing.suggested_category, 'Food');

  const incoming = parseFinancialMessage(
    'Your A/c XX4821 is credited with INR 18,500.00 from Freelance Client Consulting via IMPS Ref 998877665544.',
    '2026-12-01'
  );
  assert.equal(incoming.isFinancialTransaction, true);
  assert.equal(incoming.direction, 'incoming');
  assert.equal(incoming.amount, 18500);
  assert.equal(incoming.payment_method, 'IMPS');
  assert.equal(incoming.suggested_category, 'Freelancing');

  const refund = parseFinancialMessage(
    'Refund of Rs. 1,299.00 credited to A/c XX4821 from Amazon Pay India. UTR 633544019283.',
    '2026-12-01'
  );
  assert.equal(refund.isFinancialTransaction, true);
  assert.equal(refund.direction, 'refund');
  assert.equal(refund.amount, 1299);
});

test('isDuplicateDetectedTransaction prevents duplicate UTR references or identical transactions', () => {
  const existing = [
    {
      reference_id: '633518294012',
      amount: 485,
      merchant_or_sender: 'Zomato Foods',
      transaction_date: '2026-12-01',
      direction: 'outgoing' as const,
    },
  ];

  // Duplicate by reference_id
  assert.equal(
    isDuplicateDetectedTransaction(
      {
        reference_id: '633518294012',
        amount: 485,
        merchant_or_sender: 'Zomato',
        transaction_date: '2026-12-01',
        direction: 'outgoing',
      },
      existing
    ),
    true
  );

  // Distinct transaction
  assert.equal(
    isDuplicateDetectedTransaction(
      {
        reference_id: '633599999999',
        amount: 600,
        merchant_or_sender: 'BMRCL Namma Metro',
        transaction_date: '2026-12-01',
        direction: 'outgoing',
      },
      existing
    ),
    false
  );
});

