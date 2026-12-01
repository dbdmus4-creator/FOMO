import React, { useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  PiggyBank,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { GOAL_SUGGESTIONS, SavingsGoalRecord } from '../types/finance';
import { fomoApi } from '../utils/api';
import { formatINR, formatIndianDate } from '../utils/financeCalculations';

interface SavingsGoalsViewProps {
  goals: SavingsGoalRecord[];
  onRefresh: () => Promise<void>;
}

export const SavingsGoalsView: React.FC<SavingsGoalsViewProps> = ({
  goals,
  onRefresh,
}) => {
  const [filterTab, setFilterTab] = useState<'all' | 'active' | 'completed'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoalRecord | null>(null);

  const [goalName, setGoalName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('');
  const [targetDate, setTargetDate] = useState(
    `${new Date().getFullYear() + 1}-06-30`
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Quick deposit state
  const [contributingGoal, setContributingGoal] = useState<SavingsGoalRecord | null>(null);
  const [depositAmount, setDepositAmount] = useState('');

  const openCreateModal = (presetName = '') => {
    setEditingGoal(null);
    setGoalName(presetName);
    setTargetAmount('');
    setCurrentAmount('0');
    setTargetDate(`${new Date().getFullYear() + 1}-06-30`);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (goal: SavingsGoalRecord) => {
    setEditingGoal(goal);
    setGoalName(goal.goal_name);
    setTargetAmount(String(goal.target_amount));
    setCurrentAmount(String(goal.current_amount));
    setTargetDate(goal.target_date);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!goalName.trim()) {
      setFormError('Please enter a goal name.');
      return;
    }
    const numTarget = Number(targetAmount);
    const numCurrent = Number(currentAmount || 0);
    if (!Number.isFinite(numTarget) || numTarget <= 0) {
      setFormError('Target amount must be greater than ₹0.');
      return;
    }
    if (!Number.isFinite(numCurrent) || numCurrent < 0) {
      setFormError('Current saved amount cannot be negative.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingGoal) {
        await fomoApi.updateGoal(editingGoal.id, {
          goal_name: goalName.trim(),
          target_amount: numTarget,
          current_amount: numCurrent,
          target_date: targetDate,
        });
      } else {
        await fomoApi.addGoal({
          goal_name: goalName.trim(),
          target_amount: numTarget,
          current_amount: numCurrent,
          target_date: targetDate,
        });
      }
      await onRefresh();
      setIsModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save goal.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contributingGoal) return;
    const addAmt = Number(depositAmount);
    if (!Number.isFinite(addAmt) || addAmt <= 0) return;

    setIsSubmitting(true);
    try {
      await fomoApi.updateGoal(contributingGoal.id, {
        current_amount: Number(contributingGoal.current_amount || 0) + addAmt,
      });
      await onRefresh();
      setContributingGoal(null);
      setDepositAmount('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteGoal = async (id: number) => {
    try {
      await fomoApi.deleteGoal(id);
      await onRefresh();
    } catch (err) {
      console.error('Failed to delete goal:', err);
    }
  };

  const enrichedGoals = goals.map((g) => {
    const target = Number(g.target_amount || 0);
    const current = Number(g.current_amount || 0);
    const remaining = Math.max(0, target - current);
    const pct = target > 0 ? Math.min(100, Math.round((current / target) * 1000) / 10) : 0;
    const isCompleted = current >= target && target > 0;
    return {
      ...g,
      remaining,
      pct,
      isCompleted,
    };
  });

  const filteredGoals = enrichedGoals.filter((g) => {
    if (filterTab === 'active') return !g.isCompleted;
    if (filterTab === 'completed') return g.isCompleted;
    return true;
  });

  const totalSavedAll = enrichedGoals.reduce((s, g) => s + Number(g.current_amount), 0);
  const totalTargetAll = enrichedGoals.reduce((s, g) => s + Number(g.target_amount), 0);

  return (
    <div className="space-y-7 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF5EE] rounded-[32px] p-6 border border-[#292725]/10">
        <div>
          <span className="text-xs font-semibold text-[#2F6F4E]">
            Milestone Habit Builder · ₹ (INR)
          </span>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#292725]">
            Savings Goals
          </h1>
          <p className="text-xs text-[#78716A] mt-0.5">
            Build your emergency fund, save for a new laptop, education, travel, or vehicle.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateModal('')}
          className="px-5 py-3 rounded-2xl bg-[#B85C38] hover:bg-[#9B492A] text-[#FAF5EE] font-display font-bold text-xs flex items-center gap-2 transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>Create Savings Goal</span>
        </button>
      </div>

      {/* Overview Strip + Suggested Presets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#292725] text-[#F5EBDD] rounded-[32px] p-6 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#EADBC8]">Total Accumulated Savings</span>
            <div className="w-10 h-10 rounded-2xl bg-[#2F6F4E] text-[#FAF5EE] flex items-center justify-center">
              <PiggyBank className="w-5 h-5" />
            </div>
          </div>
          <div>
            <p className="text-3xl font-display font-extrabold font-mono-num">
              {formatINR(totalSavedAll)}
            </p>
            <p className="text-xs text-[#EADBC8]/80 mt-1">
              Target across {goals.length} goals: {formatINR(totalTargetAll)}
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#EADBC8] rounded-[32px] p-6 border border-[#292725]/10 flex flex-col justify-between space-y-3">
          <div>
            <span className="text-xs font-semibold text-[#B85C38]">Quick Goal Ideas</span>
            <h2 className="text-base font-display font-extrabold text-[#292725]">
              Tap a preset to launch a new goal
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {GOAL_SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => openCreateModal(suggestion)}
                className="px-3.5 py-2 rounded-xl bg-[#FAF5EE] hover:bg-[#292725] hover:text-[#F5EBDD] text-[#292725] text-xs font-semibold border border-[#292725]/10 transition-colors cursor-pointer"
              >
                + {suggestion}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Filter Tabs */}
      <div className="flex items-center gap-2 p-1 bg-[#EADBC8] rounded-2xl w-fit">
        {[
          { id: 'all', label: `All Goals (${enrichedGoals.length})` },
          {
            id: 'active',
            label: `Active (${enrichedGoals.filter((g) => !g.isCompleted).length})`,
          },
          {
            id: 'completed',
            label: `Completed (${enrichedGoals.filter((g) => g.isCompleted).length})`,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterTab(tab.id as 'all' | 'active' | 'completed')}
            className={`px-4 py-2 rounded-xl text-xs font-display font-bold transition-all cursor-pointer ${
              filterTab === tab.id
                ? 'bg-[#292725] text-[#F5EBDD] shadow-sm'
                : 'text-[#4A4642] hover:text-[#292725]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Visual Progress Cards */}
      {filteredGoals.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredGoals.map((goal) => (
            <div
              key={goal.id}
              className="bg-[#FAF5EE] rounded-[32px] p-6 sm:p-7 border border-[#292725]/10 flex flex-col justify-between space-y-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-semibold ${
                        goal.isCompleted ? 'text-[#2F6F4E]' : 'text-[#B85C38]'
                      }`}
                    >
                      {goal.isCompleted ? 'Completed Milestone' : 'Active Savings Goal'}
                    </span>
                    {goal.isCompleted && <CheckCircle2 className="w-4 h-4 text-[#2F6F4E]" />}
                  </div>
                  <h3 className="text-xl font-display font-extrabold text-[#292725] mt-0.5">
                    {goal.goal_name}
                  </h3>
                  <p className="text-xs text-[#78716A] mt-0.5">
                    Target Date: {formatIndianDate(goal.target_date)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditModal(goal)}
                    aria-label={`Edit goal ${goal.goal_name}`}
                    className="p-2 rounded-xl bg-[#F5EBDD] hover:bg-[#EADBC8] text-[#292725] cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteGoal(goal.id)}
                    aria-label={`Delete goal ${goal.goal_name}`}
                    className="p-2 rounded-xl bg-[#B93829]/10 hover:bg-[#B93829]/20 text-[#B93829] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-[#F5EBDD]">
                <div>
                  <p className="text-[11px] text-[#78716A]">Current Saved</p>
                  <p className="text-sm sm:text-base font-mono-num font-extrabold text-[#2F6F4E] mt-0.5">
                    {formatINR(goal.current_amount)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#78716A]">Target Amount</p>
                  <p className="text-sm sm:text-base font-mono-num font-extrabold text-[#292725] mt-0.5">
                    {formatINR(goal.target_amount)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#78716A]">Remaining</p>
                  <p className="text-sm sm:text-base font-mono-num font-extrabold text-[#B85C38] mt-0.5">
                    {formatINR(goal.remaining)}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono-num font-bold">
                  <span className="text-[#4A4642]">Progress</span>
                  <span className="text-[#292725]">{goal.pct}%</span>
                </div>
                <div className="w-full h-3 bg-[#EADBC8] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      goal.isCompleted ? 'bg-[#2F6F4E]' : 'bg-[#B85C38]'
                    }`}
                    style={{ width: `${goal.pct}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setContributingGoal(goal);
                    setDepositAmount('2000');
                  }}
                  className="px-4 py-2.5 rounded-2xl bg-[#292725] hover:bg-[#3D3A37] text-[#F5EBDD] text-xs font-semibold transition-colors cursor-pointer"
                >
                  + Update Saved Amount
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-10 text-center rounded-3xl bg-[#FAF5EE] border border-[#292725]/10 space-y-3">
          <p className="text-base font-display font-bold text-[#292725]">
            No savings goals in this view
          </p>
          <p className="text-xs text-[#78716A]">
            Create a goal to start tracking your progress toward future milestones.
          </p>
        </div>
      )}

      {/* Quick Deposit Modal */}
      {contributingGoal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#292725]/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-[#FAF5EE] rounded-[32px] max-w-sm w-full p-6 border border-[#292725]/15 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-display font-extrabold text-[#292725]">
                Add Savings to Goal
              </h3>
              <button
                type="button"
                onClick={() => setContributingGoal(null)}
                className="p-1.5 rounded-full bg-[#F5EBDD] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#4A4642]">
              Goal: <strong>{contributingGoal.goal_name}</strong> (Current:{' '}
              {formatINR(contributingGoal.current_amount)})
            </p>
            <form onSubmit={handleQuickDeposit} className="space-y-4">
              <div>
                <label
                  htmlFor="quick-deposit-input"
                  className="block text-xs font-semibold text-[#292725] mb-1"
                >
                  Amount to Add (₹)
                </label>
                <input
                  id="quick-deposit-input"
                  type="number"
                  min="1"
                  step="any"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  required
                  className="w-full px-4 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm font-mono-num"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setContributingGoal(null)}
                  className="px-4 py-2 rounded-xl bg-[#EADBC8] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#2F6F4E] text-[#FAF5EE] text-xs font-bold cursor-pointer"
                >
                  {isSubmitting ? 'Updating...' : 'Add to Savings'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Goal Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="goal-modal-title"
          className="fixed inset-0 z-50 bg-[#292725]/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-[#FAF5EE] rounded-[32px] max-w-md w-full p-6 sm:p-7 border border-[#292725]/15 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h3
                id="goal-modal-title"
                className="text-xl font-display font-extrabold text-[#292725]"
              >
                {editingGoal ? 'Edit Savings Goal' : 'Create Savings Goal'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="p-2 rounded-full bg-[#F5EBDD] text-[#292725] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="p-3 rounded-2xl bg-[#B93829]/10 text-[#B93829] text-xs font-medium"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveGoal} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="goal-name"
                  className="block text-xs font-semibold text-[#292725] mb-1"
                >
                  Goal Name
                </label>
                <input
                  id="goal-name"
                  type="text"
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  placeholder="e.g., Emergency fund or New laptop"
                  required
                  className="w-full px-4 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm text-[#292725]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="goal-target"
                    className="block text-xs font-semibold text-[#292725] mb-1"
                  >
                    Target Amount (₹)
                  </label>
                  <input
                    id="goal-target"
                    type="number"
                    min="1"
                    step="any"
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    placeholder="100000"
                    required
                    className="w-full px-4 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm font-mono-num text-[#292725]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="goal-current"
                    className="block text-xs font-semibold text-[#292725] mb-1"
                  >
                    Current Saved (₹)
                  </label>
                  <input
                    id="goal-current"
                    type="number"
                    min="0"
                    step="any"
                    value={currentAmount}
                    onChange={(e) => setCurrentAmount(e.target.value)}
                    placeholder="25000"
                    required
                    className="w-full px-4 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm font-mono-num text-[#292725]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="goal-date"
                  className="block text-xs font-semibold text-[#292725] mb-1"
                >
                  Target Completion Date
                </label>
                <input
                  id="goal-date"
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  required
                  className="w-full px-4 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm font-mono-num text-[#292725]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-2xl bg-[#EADBC8] text-[#292725] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-2xl bg-[#B85C38] hover:bg-[#9B492A] text-[#FAF5EE] text-xs font-display font-bold cursor-pointer"
                >
                  {isSubmitting ? 'Saving...' : editingGoal ? 'Update Goal' : 'Create Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
