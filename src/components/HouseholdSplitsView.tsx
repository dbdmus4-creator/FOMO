import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  KeyRound,
  LogOut,
  Plus,
  Receipt,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  DashboardSummary,
  EXPENSE_CATEGORIES,
  ExpenseRecord,
  HouseholdMemberRecord,
  HouseholdRecord,
  IncomeRecord,
  NavigationSection,
  SplitExpenseRecord,
  SplitParticipant,
  UserProfile,
  WorkspaceMode,
} from '../types/finance';
import { fomoApi } from '../utils/api';
import { formatINR, formatIndianDate } from '../utils/financeCalculations';
import { getLocalTodayIso } from '../utils/recurringScheduler';

interface HouseholdSplitsViewProps {
  user: UserProfile;
  workspaceMode: WorkspaceMode;
  onChangeWorkspaceMode: (mode: WorkspaceMode) => void;
  householdWorkspace: {
    household: HouseholdRecord;
    members: HouseholdMemberRecord[];
    incomes: IncomeRecord[];
    expenses: ExpenseRecord[];
    dashboard: DashboardSummary;
  } | null;
  splitExpenses: SplitExpenseRecord[];
  onRefresh: () => Promise<void>;
  onNavigate: (section: NavigationSection) => void;
}

export const HouseholdSplitsView: React.FC<HouseholdSplitsViewProps> = ({
  user,
  workspaceMode,
  onChangeWorkspaceMode,
  householdWorkspace,
  splitExpenses,
  onRefresh,
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<'household' | 'splits'>('household');

  // Household Create / Join / Rename state
  const [newHouseholdName, setNewHouseholdName] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [hhBusy, setHhBusy] = useState(false);
  const [hhFeedback, setHhFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameInput, setRenameInput] = useState('');

  // Split Expenses state
  const [splitFilter, setSplitFilter] = useState<'all' | 'open' | 'settled'>('open');
  const [showSplitModal, setShowSplitModal] = useState(false);
  const [splitTitle, setSplitTitle] = useState('');
  const [splitTotal, setSplitTotal] = useState('');
  const [splitCategory, setSplitCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [splitDate, setSplitDate] = useState(getLocalTodayIso());
  const [paidBy, setPaidBy] = useState<'you' | 'other'>('you');
  const [payerName, setPayerName] = useState('');
  const [splitType, setSplitType] = useState<'equal' | 'exact'>('equal');
  const [includeMeInSplit, setIncludeMeInSplit] = useState(true);
  const [logMyShareToExpenses, setLogMyShareToExpenses] = useState(true);
  const [splitNotes, setSplitNotes] = useState('');
  const [participantDrafts, setParticipantDrafts] = useState<{ name: string; share: string }[]>([
    { name: '', share: '' },
  ]);
  const [myExactShare, setMyExactShare] = useState('');
  const [splitBusy, setSplitBusy] = useState(false);
  const [splitError, setSplitError] = useState('');

  const isOwner = householdWorkspace?.household.owner_uid === user.id;

  const memberContributions = useMemo(() => {
    if (!householdWorkspace) return new Map<string, { income: number; expense: number }>();
    const map = new Map<string, { income: number; expense: number }>();
    const now = new Date();
    const m = now.getMonth() + 1;
    const y = now.getFullYear();

    for (const inc of householdWorkspace.incomes) {
      const [iy, im] = inc.transaction_date.split('-').map(Number);
      if (iy === y && im === m) {
        const key = inc.added_by_uid || inc.user_id;
        const prev = map.get(key) || { income: 0, expense: 0 };
        prev.income += Number(inc.amount || 0);
        map.set(key, prev);
      }
    }
    for (const exp of householdWorkspace.expenses) {
      const [ey, em] = exp.transaction_date.split('-').map(Number);
      if (ey === y && em === m) {
        const key = exp.added_by_uid || exp.user_id;
        const prev = map.get(key) || { income: 0, expense: 0 };
        prev.expense += Number(exp.amount || 0);
        map.set(key, prev);
      }
    }
    return map;
  }, [householdWorkspace]);

  // Split IOU calculations
  const iouSummary = useMemo(() => {
    let owedToYou = 0;
    let youOwe = 0;
    const byPerson = new Map<string, { net: number; openCount: number }>();

    for (const rec of splitExpenses) {
      if (rec.paid_by === 'you') {
        for (const p of rec.participants) {
          if (!p.settled && p.share_amount > 0) {
            owedToYou += p.share_amount;
            const prev = byPerson.get(p.name) || { net: 0, openCount: 0 };
            prev.net += p.share_amount;
            prev.openCount += 1;
            byPerson.set(p.name, prev);
          }
        }
      } else {
        const unsettledSelf = rec.participants.some((p) => !p.settled);
        if (unsettledSelf && rec.my_share_amount > 0) {
          youOwe += rec.my_share_amount;
          const prev = byPerson.get(rec.payer_name) || { net: 0, openCount: 0 };
          prev.net -= rec.my_share_amount;
          prev.openCount += 1;
          byPerson.set(rec.payer_name, prev);
        }
      }
    }

    const personBalances = Array.from(byPerson.entries())
      .map(([person, info]) => ({ person, ...info }))
      .filter((item) => Math.abs(item.net) >= 0.01)
      .sort((a, b) => Math.abs(b.net) - Math.abs(a.net));

    return {
      owedToYou: Math.round(owedToYou * 100) / 100,
      youOwe: Math.round(youOwe * 100) / 100,
      netBalance: Math.round((owedToYou - youOwe) * 100) / 100,
      personBalances,
    };
  }, [splitExpenses]);

  const filteredSplits = useMemo(() => {
    if (splitFilter === 'all') return splitExpenses;
    return splitExpenses.filter((s) => s.status === splitFilter);
  }, [splitExpenses, splitFilter]);

  const handleCreateHousehold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHouseholdName.trim()) return;
    setHhBusy(true);
    setHhFeedback(null);
    try {
      const res = await fomoApi.createHousehold({
        name: newHouseholdName.trim(),
        userProfile: user,
      });
      setNewHouseholdName('');
      await onRefresh();
      onChangeWorkspaceMode('household');
      setHhFeedback({
        type: 'ok',
        text: `Family space created! Share invite code ${res.inviteCode} with household members.`,
      });
    } catch (err) {
      setHhFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to create family space.',
      });
    } finally {
      setHhBusy(false);
    }
  };

  const handleJoinHousehold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim()) return;
    setHhBusy(true);
    setHhFeedback(null);
    try {
      const res = await fomoApi.joinHouseholdByCode({
        inviteCode: joinCodeInput.trim(),
        userProfile: user,
      });
      setJoinCodeInput('');
      await onRefresh();
      onChangeWorkspaceMode('household');
      setHhFeedback({
        type: 'ok',
        text: `Joined "${res.householdName}". You can now view and add shared household entries.`,
      });
    } catch (err) {
      setHhFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to join household with that code.',
      });
    } finally {
      setHhBusy(false);
    }
  };

  const handleCopyInviteCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!householdWorkspace || !renameInput.trim()) return;
    setHhBusy(true);
    try {
      await fomoApi.renameHousehold(
        householdWorkspace.household.id,
        householdWorkspace.household.invite_code,
        renameInput.trim()
      );
      setIsRenaming(false);
      await onRefresh();
    } catch (err) {
      setHhFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to rename household.',
      });
    } finally {
      setHhBusy(false);
    }
  };

  const handleLeaveHousehold = async () => {
    if (!householdWorkspace) return;
    setHhBusy(true);
    try {
      await fomoApi.leaveHousehold(householdWorkspace.household.id);
      onChangeWorkspaceMode('personal');
      await onRefresh();
      setHhFeedback({
        type: 'ok',
        text: 'You left the shared household space and returned to your Personal workspace.',
      });
    } catch (err) {
      setHhFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to leave household.',
      });
    } finally {
      setHhBusy(false);
    }
  };

  const handleRemoveMember = async (memberUid: string) => {
    if (!householdWorkspace) return;
    setHhBusy(true);
    try {
      await fomoApi.removeHouseholdMember(householdWorkspace.household.id, memberUid);
      await onRefresh();
    } catch (err) {
      setHhFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to remove member.',
      });
    } finally {
      setHhBusy(false);
    }
  };

  // Computed equal share preview for Split Modal
  const validDraftParticipants = participantDrafts.filter((d) => d.name.trim().length > 0);
  const parsedTotal = Number(splitTotal) || 0;
  const equalHeadcount =
    paidBy === 'you'
      ? validDraftParticipants.length + (includeMeInSplit ? 1 : 0)
      : Math.max(2, validDraftParticipants.length + 1);
  const computedEqualShare =
    equalHeadcount > 0 && parsedTotal > 0
      ? Math.round((parsedTotal / equalHeadcount) * 100) / 100
      : 0;

  const computedMyShare =
    splitType === 'equal'
      ? paidBy === 'you'
        ? includeMeInSplit
          ? computedEqualShare
          : 0
        : computedEqualShare
      : Number(myExactShare) || 0;

  const resetSplitModal = () => {
    setSplitTitle('');
    setSplitTotal('');
    setSplitCategory(EXPENSE_CATEGORIES[0]);
    setSplitDate(getLocalTodayIso());
    setPaidBy('you');
    setPayerName('');
    setSplitType('equal');
    setIncludeMeInSplit(true);
    setLogMyShareToExpenses(true);
    setSplitNotes('');
    setParticipantDrafts([{ name: '', share: '' }]);
    setMyExactShare('');
    setSplitError('');
    setShowSplitModal(true);
  };

  const handleSaveSplit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSplitError('');
    if (parsedTotal <= 0) {
      setSplitError('Please enter a valid total bill amount.');
      return;
    }

    let participants: SplitParticipant[] = [];
    if (paidBy === 'you') {
      if (validDraftParticipants.length === 0) {
        setSplitError('Add at least one person who shares this expense.');
        return;
      }
      participants = validDraftParticipants.map((p) => ({
        name: p.name.trim(),
        share_amount:
          splitType === 'equal' ? computedEqualShare : Math.max(0, Number(p.share) || 0),
        settled: false,
        settled_at: null,
      }));
    } else {
      const cleanPayer = payerName.trim();
      if (!cleanPayer) {
        setSplitError('Enter who paid for this bill.');
        return;
      }
      const shareOwedByYou =
        splitType === 'equal' ? computedEqualShare : Math.max(0, Number(myExactShare) || 0);
      if (shareOwedByYou <= 0) {
        setSplitError('Your share amount must be greater than ₹0.');
        return;
      }
      participants = [
        {
          name: cleanPayer,
          share_amount: shareOwedByYou,
          settled: false,
          settled_at: null,
        },
      ];
    }

    setSplitBusy(true);
    try {
      await fomoApi.addSplitExpense({
        title: splitTitle.trim(),
        total_amount: parsedTotal,
        my_share_amount: computedMyShare,
        category: splitCategory,
        transaction_date: splitDate,
        paid_by: paidBy,
        payer_name: paidBy === 'you' ? 'You' : payerName.trim(),
        split_type: splitType,
        participants,
        include_my_share_in_expenses: logMyShareToExpenses,
        notes: splitNotes.trim(),
      });
      setShowSplitModal(false);
      await onRefresh();
    } catch (err) {
      setSplitError(err instanceof Error ? err.message : 'Unable to save split expense.');
    } finally {
      setSplitBusy(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header & Section Tabs */}
      <div className="bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#D48262]">
            Collaborative Finance & Shared Costs
          </p>
          <h1 className="text-2xl font-display font-extrabold text-[#DED6CA]">
            Family Space & Split Expenses
          </h1>
          <p className="text-xs text-[#B3AAA0]">
            Pool household budgets with family members or track split bills and IOUs without distorting your personal budget.
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-[#181614] rounded-2xl border border-[#DED6CA]/10 self-start md:self-center">
          <button
            type="button"
            onClick={() => setActiveTab('household')}
            className={`px-4 py-2 rounded-xl text-xs font-display font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'household'
                ? 'bg-[#A35233] text-[#F0E9DF]'
                : 'text-[#B3AAA0] hover:text-[#DED6CA]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Family Space</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('splits')}
            className={`px-4 py-2 rounded-xl text-xs font-display font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'splits'
                ? 'bg-[#A35233] text-[#F0E9DF]'
                : 'text-[#B3AAA0] hover:text-[#DED6CA]'
            }`}
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>Split Expenses & IOUs ({splitExpenses.filter((s) => s.status === 'open').length})</span>
          </button>
        </div>
      </div>

      {/* ======================================================================== */}
      {/* TAB 1: SHARED FAMILY HOUSEHOLD                                           */}
      {/* ======================================================================== */}
      {activeTab === 'household' && (
        <div className="space-y-6">
          {hhFeedback && (
            <div
              className={`rounded-2xl px-4 py-3 text-xs font-medium border flex items-center justify-between gap-3 ${
                hhFeedback.type === 'ok'
                  ? 'bg-[#2B6145]/20 border-[#63A681]/35 text-[#DED6CA]'
                  : 'bg-[#9E3529]/20 border-[#DF7366]/35 text-[#DF7366]'
              }`}
            >
              <span>{hhFeedback.text}</span>
              <button
                type="button"
                onClick={() => setHhFeedback(null)}
                className="text-[#B3AAA0] hover:text-[#DED6CA] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {!householdWorkspace ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
              {/* Create Household Card */}
              <form
                onSubmit={handleCreateHousehold}
                className="bg-[#201E1B] rounded-[32px] p-6 sm:p-7 border border-[#DED6CA]/10 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-2">
                  <div className="w-11 h-11 rounded-2xl bg-[#A35233]/20 text-[#D48262] flex items-center justify-center">
                    <Users className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-display font-extrabold text-[#DED6CA]">
                    Create a Family Space
                  </h2>
                  <p className="text-xs text-[#B3AAA0] leading-relaxed">
                    Start a shared workspace for your spouse, parents, or household members. Everyone gets access to combined budgets, shared income, and shared expenses in real time.
                  </p>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-[#B3AAA0] block mb-1.5">
                      Household Name
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={newHouseholdName}
                      onChange={(e) => setNewHouseholdName(e.target.value)}
                      placeholder="e.g., Sharma Household or Home Flat"
                      className="w-full px-4 py-3 rounded-2xl bg-[#181614] border border-[#DED6CA]/12 text-sm text-[#DED6CA] placeholder:text-[#948C82] focus:outline-none focus:border-[#D48262]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={hhBusy}
                    className="w-full py-3 rounded-full bg-[#A35233] hover:bg-[#8C452A] text-[#F0E9DF] text-xs font-display font-bold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {hhBusy ? 'Creating Space...' : 'Create Household & Generate Invite Code'}
                  </button>
                </div>
              </form>

              {/* Join Household Card */}
              <form
                onSubmit={handleJoinHousehold}
                className="bg-[#201E1B] rounded-[32px] p-6 sm:p-7 border border-[#DED6CA]/10 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-2">
                  <div className="w-11 h-11 rounded-2xl bg-[#2B6145]/25 text-[#63A681] flex items-center justify-center">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-display font-extrabold text-[#DED6CA]">
                    Join Existing Family Space
                  </h2>
                  <p className="text-xs text-[#B3AAA0] leading-relaxed">
                    Already invited by a family member? Enter their 9-character FOMO invite code to sync with their shared household budgets and transactions.
                  </p>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-[#B3AAA0] block mb-1.5">
                      Invite Code
                    </label>
                    <input
                      type="text"
                      required
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      placeholder="e.g., FM-7K9Q2M"
                      className="w-full px-4 py-3 rounded-2xl bg-[#181614] border border-[#DED6CA]/12 text-sm font-mono-num uppercase text-[#DED6CA] placeholder:text-[#948C82] focus:outline-none focus:border-[#63A681]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={hhBusy}
                    className="w-full py-3 rounded-full bg-[#2B6145] hover:bg-[#235039] text-[#EEF2EE] text-xs font-display font-bold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {hhBusy ? 'Joining...' : 'Join Household Space'}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Active Household Hero Banner */}
              <div className="bg-[#12110F] rounded-[32px] p-6 sm:p-7 border border-[#DED6CA]/12 space-y-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#D48262]">
                      <span>Shared Family Workspace</span>
                      <span aria-hidden="true">·</span>
                      <span>{householdWorkspace.members.length} Members</span>
                    </div>

                    {isRenaming ? (
                      <form onSubmit={handleRenameSubmit} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={renameInput}
                          onChange={(e) => setRenameInput(e.target.value)}
                          className="px-3.5 py-2 rounded-xl bg-[#201E1B] border border-[#DED6CA]/20 text-sm text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                        />
                        <button
                          type="submit"
                          disabled={hhBusy}
                          className="px-3.5 py-2 rounded-xl bg-[#A35233] text-[#F0E9DF] text-xs font-bold cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsRenaming(false)}
                          className="px-3 py-2 rounded-xl bg-[#2A2622] text-[#B3AAA0] text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-center gap-2.5">
                        <h2 className="text-2xl font-display font-extrabold text-[#DED6CA]">
                          {householdWorkspace.household.name}
                        </h2>
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => {
                              setRenameInput(householdWorkspace.household.name);
                              setIsRenaming(true);
                            }}
                            title="Rename Household"
                            className="p-1.5 rounded-lg bg-[#201E1B] text-[#B3AAA0] hover:text-[#DED6CA] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#B3AAA0]">
                      <span>Invite Code:</span>
                      <code className="font-mono-num font-bold text-[#DED6CA] bg-[#201E1B] px-2.5 py-1 rounded-lg border border-[#DED6CA]/10">
                        {householdWorkspace.household.invite_code}
                      </code>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyInviteCode(householdWorkspace.household.invite_code)
                        }
                        className="text-xs font-semibold text-[#D48262] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Active Workspace Mode Switcher + Actions */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <div className="flex items-center gap-1 p-1 bg-[#201E1B] rounded-2xl border border-[#DED6CA]/12">
                      <button
                        type="button"
                        onClick={() => onChangeWorkspaceMode('personal')}
                        className={`px-3.5 py-2 rounded-xl text-xs font-display font-bold cursor-pointer transition-colors whitespace-nowrap ${
                          workspaceMode === 'personal'
                            ? 'bg-[#DED6CA] text-[#161513]'
                            : 'text-[#B3AAA0] hover:text-[#DED6CA]'
                        }`}
                      >
                        Personal Mode
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeWorkspaceMode('household')}
                        className={`px-3.5 py-2 rounded-xl text-xs font-display font-bold cursor-pointer transition-colors whitespace-nowrap ${
                          workspaceMode === 'household'
                            ? 'bg-[#A35233] text-[#F0E9DF]'
                            : 'text-[#B3AAA0] hover:text-[#DED6CA]'
                        }`}
                      >
                        Household Mode
                      </button>
                    </div>

                    {!isOwner && (
                      <button
                        type="button"
                        disabled={hhBusy}
                        onClick={handleLeaveHousehold}
                        className="px-4 py-2.5 rounded-full bg-[#2A2622] hover:bg-[#9E3529] text-[#DED6CA] text-xs font-semibold flex items-center justify-center gap-1.5 border border-[#DED6CA]/10 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Leave</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Shared Household Monthly Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#DED6CA]/10">
                  <div>
                    <p className="text-xs text-[#948C82]">Shared Income (This Month)</p>
                    <p className="text-xl font-display font-extrabold font-mono-num text-[#63A681] mt-0.5">
                      {formatINR(householdWorkspace.dashboard.totals.monthlyIncome)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#948C82]">Shared Expenses (This Month)</p>
                    <p className="text-xl font-display font-extrabold font-mono-num text-[#DF7366] mt-0.5">
                      {formatINR(householdWorkspace.dashboard.totals.monthlyExpenses)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#948C82]">Shared Monthly Budget</p>
                    <p className="text-xl font-display font-extrabold font-mono-num text-[#DED6CA] mt-0.5">
                      {householdWorkspace.dashboard.budgetOverview.totalBudget > 0
                        ? `${formatINR(householdWorkspace.dashboard.budgetOverview.totalBudget)} (${householdWorkspace.dashboard.budgetOverview.utilizationPercent}% used)`
                        : 'Not set yet'}
                    </p>
                  </div>
                </div>

                {/* Quick Jump into Shared Views */}
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeWorkspaceMode('household');
                      onNavigate('overview');
                    }}
                    className="px-4 py-2 rounded-full bg-[#A35233] hover:bg-[#8C452A] text-[#F0E9DF] text-xs font-display font-bold cursor-pointer"
                  >
                    Open Household Overview
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeWorkspaceMode('household');
                      onNavigate('budgets');
                    }}
                    className="px-4 py-2 rounded-full bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] text-xs font-semibold border border-[#DED6CA]/12 cursor-pointer"
                  >
                    Manage Shared Budgets
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeWorkspaceMode('household');
                      onNavigate('expenses');
                    }}
                    className="px-4 py-2 rounded-full bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] text-xs font-semibold border border-[#DED6CA]/12 cursor-pointer"
                  >
                    View Shared Expenses
                  </button>
                </div>
              </div>

              {/* Members & Monthly Contributions */}
              <div className="bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10 space-y-4">
                <div className="flex items-center justify-between border-b border-[#DED6CA]/10 pb-3">
                  <div>
                    <h3 className="text-base font-display font-extrabold text-[#DED6CA]">
                      Household Members & Monthly Contributions
                    </h3>
                    <p className="text-xs text-[#948C82]">
                      Invite up to your whole family using code {householdWorkspace.household.invite_code}.
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-[#DED6CA]/10">
                  {householdWorkspace.members.map((member) => {
                    const contrib = memberContributions.get(member.uid) || {
                      income: 0,
                      expense: 0,
                    };
                    return (
                      <div
                        key={member.uid}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-display font-bold text-[#DED6CA]">
                              {member.name}
                            </span>
                            <span className="text-xs text-[#948C82]">
                              · {member.role === 'owner' ? 'Owner' : 'Member'}
                            </span>
                            {member.uid === user.id && (
                              <span className="text-xs text-[#D48262] font-semibold">· You</span>
                            )}
                          </div>
                          <p className="text-xs text-[#948C82]">{member.email}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-5">
                          <div className="text-right">
                            <p className="text-[11px] text-[#948C82]">Added Income</p>
                            <p className="text-xs font-mono-num font-bold text-[#63A681]">
                              +{formatINR(contrib.income)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-[11px] text-[#948C82]">Added Expenses</p>
                            <p className="text-xs font-mono-num font-bold text-[#DF7366]">
                              -{formatINR(contrib.expense)}
                            </p>
                          </div>

                          {isOwner && member.uid !== user.id && (
                            <button
                              type="button"
                              disabled={hhBusy}
                              onClick={() => handleRemoveMember(member.uid)}
                              title="Remove member"
                              className="p-2 rounded-xl bg-[#2A2622] hover:bg-[#9E3529] text-[#B3AAA0] hover:text-[#DED6CA] cursor-pointer"
                            >
                              <UserMinus className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================================================================== */}
      {/* TAB 2: SPLIT EXPENSES & IOUs                                             */}
      {/* ======================================================================== */}
      {activeTab === 'splits' && (
        <div className="space-y-6">
          {/* IOU Summary & Action Header */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-[#201E1B] rounded-[28px] p-5 border border-[#DED6CA]/10">
              <p className="text-xs text-[#B3AAA0]">Owed to You</p>
              <p className="text-2xl font-display font-extrabold font-mono-num text-[#63A681] mt-1">
                {formatINR(iouSummary.owedToYou)}
              </p>
            </div>
            <div className="bg-[#201E1B] rounded-[28px] p-5 border border-[#DED6CA]/10">
              <p className="text-xs text-[#B3AAA0]">You Owe</p>
              <p className="text-2xl font-display font-extrabold font-mono-num text-[#DF7366] mt-1">
                {formatINR(iouSummary.youOwe)}
              </p>
            </div>
            <div className="bg-[#201E1B] rounded-[28px] p-5 border border-[#DED6CA]/10">
              <p className="text-xs text-[#B3AAA0]">Net Balance</p>
              <p
                className={`text-2xl font-display font-extrabold font-mono-num mt-1 ${
                  iouSummary.netBalance > 0
                    ? 'text-[#63A681]'
                    : iouSummary.netBalance < 0
                    ? 'text-[#DF7366]'
                    : 'text-[#DED6CA]'
                }`}
              >
                {iouSummary.netBalance >= 0 ? '+' : ''}
                {formatINR(iouSummary.netBalance)}
              </p>
            </div>
            <div className="bg-[#2A2622] rounded-[28px] p-5 border border-[#DED6CA]/12 flex items-center justify-center">
              <button
                type="button"
                onClick={resetSplitModal}
                className="w-full py-3 px-4 rounded-full bg-[#A35233] hover:bg-[#8C452A] text-[#F0E9DF] text-xs font-display font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Split / IOU</span>
              </button>
            </div>
          </div>

          {/* Balances By Person */}
          {iouSummary.personBalances.length > 0 && (
            <div className="bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10 space-y-4">
              <div className="flex items-center justify-between border-b border-[#DED6CA]/10 pb-3">
                <h2 className="text-base font-display font-extrabold text-[#DED6CA]">
                  Open Balances by Person
                </h2>
                <span className="text-xs text-[#948C82]">
                  {iouSummary.personBalances.length} active
                </span>
              </div>

              <div className="divide-y divide-[#DED6CA]/10">
                {iouSummary.personBalances.map((item) => (
                  <div
                    key={item.person}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-display font-bold text-[#DED6CA]">
                        {item.person}
                      </p>
                      <p className="text-xs text-[#948C82]">
                        {item.net > 0
                          ? `Owes you across ${item.openCount} item${item.openCount === 1 ? '' : 's'}`
                          : `You owe across ${item.openCount} item${item.openCount === 1 ? '' : 's'}`}
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <span
                        className={`text-sm font-mono-num font-bold ${
                          item.net > 0 ? 'text-[#63A681]' : 'text-[#DF7366]'
                        }`}
                      >
                        {item.net > 0 ? '+' : '-'}
                        {formatINR(Math.abs(item.net))}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await fomoApi.settleAllForPerson(item.person, splitExpenses);
                          await onRefresh();
                        }}
                        className="px-3.5 py-2 rounded-full bg-[#2B6145] hover:bg-[#235039] text-[#EEF2EE] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Settle All</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Split Expenses List */}
          <div className="bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DED6CA]/10 pb-3.5">
              <h2 className="text-base font-display font-extrabold text-[#DED6CA]">
                Shared Bills & Splits
              </h2>

              <div className="flex items-center gap-1 p-1 bg-[#181614] rounded-xl border border-[#DED6CA]/10 self-start">
                {(['open', 'settled', 'all'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setSplitFilter(tab)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                      splitFilter === tab
                        ? 'bg-[#2A2622] text-[#DED6CA]'
                        : 'text-[#948C82] hover:text-[#DED6CA]'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {filteredSplits.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#2A2622] text-[#D48262] flex items-center justify-center mx-auto">
                  <Receipt className="w-6 h-6" />
                </div>
                <p className="text-sm font-display font-bold text-[#DED6CA]">
                  No {splitFilter === 'all' ? '' : splitFilter} split bills yet
                </p>
                <p className="text-xs text-[#948C82] max-w-md mx-auto">
                  Log shared dinners, flat rent, or group trips here. FOMO tracks who owes whom and optionally adds only your share to Personal Expenses.
                </p>
                <button
                  type="button"
                  onClick={resetSplitModal}
                  className="px-4 py-2 rounded-full bg-[#A35233] text-[#F0E9DF] text-xs font-display font-bold cursor-pointer"
                >
                  Log First Split Bill
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#DED6CA]/10">
                {filteredSplits.map((split) => (
                  <div key={split.id} className="py-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-display font-bold text-[#DED6CA]">
                            {split.title}
                          </span>
                          <span className="text-xs text-[#948C82]">
                            · {split.category} · {formatIndianDate(split.transaction_date)}
                          </span>
                          {split.include_my_share_in_expenses && (
                            <span className="text-xs text-[#63A681]">
                              · My share synced to Expenses
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#B3AAA0]">
                          Paid by <strong>{split.paid_by === 'you' ? 'You' : split.payer_name}</strong> · Total{' '}
                          <span className="font-mono-num">{formatINR(split.total_amount)}</span> · Your share{' '}
                          <span className="font-mono-num font-semibold text-[#DED6CA]">
                            {formatINR(split.my_share_amount)}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-3 self-start sm:self-center">
                        <span
                          className={`text-xs font-bold ${
                            split.status === 'settled' ? 'text-[#63A681]' : 'text-[#D49653]'
                          }`}
                        >
                          {split.status === 'settled' ? 'Settled' : 'Open'}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await fomoApi.deleteSplitExpense(split.id, split.linked_expense_id);
                            await onRefresh();
                          }}
                          title="Delete split"
                          className="p-1.5 rounded-lg bg-[#181614] hover:bg-[#9E3529] text-[#948C82] hover:text-[#DED6CA] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Participants settlement list */}
                    <div className="flex flex-wrap gap-2">
                      {split.participants.map((p, idx) => (
                        <button
                          key={`${split.id}-${idx}`}
                          type="button"
                          onClick={async () => {
                            await fomoApi.toggleSplitParticipantSettled(split.id, idx);
                            await onRefresh();
                          }}
                          className={`px-3 py-1.5 rounded-xl border text-xs flex items-center gap-2 transition-colors cursor-pointer ${
                            p.settled
                              ? 'bg-[#2B6145]/20 border-[#63A681]/30 text-[#63A681]'
                              : 'bg-[#181614] border-[#DED6CA]/12 text-[#DED6CA] hover:border-[#D48262]'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {split.paid_by === 'you'
                              ? `${p.name}: ${formatINR(p.share_amount)}`
                              : `Owe ${p.name}: ${formatINR(p.share_amount)}`}
                          </span>
                          <span className="text-[11px] opacity-75">
                            {p.settled ? 'Settled' : 'Mark settled'}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================================== */}
      {/* ADD SPLIT EXPENSE MODAL                                                  */}
      {/* ======================================================================== */}
      {showSplitModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#0C0B0A]/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-[#201E1B] border border-[#DED6CA]/15 rounded-[32px] max-w-lg w-full p-6 sm:p-7 space-y-5 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-display font-extrabold text-[#DED6CA]">
                Add Split Expense or IOU
              </h2>
              <button
                type="button"
                onClick={() => setShowSplitModal(false)}
                className="p-2 rounded-full bg-[#2A2622] text-[#DED6CA] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {splitError && (
              <div className="p-3 rounded-2xl bg-[#9E3529]/20 border border-[#DF7366]/35 text-xs text-[#DF7366]">
                {splitError}
              </div>
            )}

            <form onSubmit={handleSaveSplit} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-[#B3AAA0] block mb-1">
                  Description / Title
                </label>
                <input
                  type="text"
                  required
                  value={splitTitle}
                  onChange={(e) => setSplitTitle(e.target.value)}
                  placeholder="e.g., Flat Internet Bill, Goa Dinner"
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/12 text-sm text-[#DED6CA] placeholder:text-[#948C82] focus:outline-none focus:border-[#D48262]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#B3AAA0] block mb-1">
                    Total Bill (₹)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    step="0.01"
                    value={splitTotal}
                    onChange={(e) => setSplitTotal(e.target.value)}
                    placeholder="2400"
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/12 text-sm font-mono-num text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#B3AAA0] block mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={splitDate}
                    onChange={(e) => setSplitDate(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/12 text-sm text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#B3AAA0] block mb-1">
                    Category
                  </label>
                  <select
                    value={splitCategory}
                    onChange={(e) => setSplitCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/12 text-sm text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                  >
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#B3AAA0] block mb-1">
                    Paid By
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#181614] rounded-2xl border border-[#DED6CA]/12">
                    <button
                      type="button"
                      onClick={() => setPaidBy('you')}
                      className={`py-2 rounded-xl text-xs font-bold cursor-pointer ${
                        paidBy === 'you' ? 'bg-[#A35233] text-[#F0E9DF]' : 'text-[#B3AAA0]'
                      }`}
                    >
                      You
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaidBy('other')}
                      className={`py-2 rounded-xl text-xs font-bold cursor-pointer ${
                        paidBy === 'other' ? 'bg-[#A35233] text-[#F0E9DF]' : 'text-[#B3AAA0]'
                      }`}
                    >
                      Other
                    </button>
                  </div>
                </div>
              </div>

              {paidBy === 'other' && (
                <div>
                  <label className="text-xs font-semibold text-[#B3AAA0] block mb-1">
                    Who paid?
                  </label>
                  <input
                    type="text"
                    required
                    value={payerName}
                    onChange={(e) => setPayerName(e.target.value)}
                    placeholder="e.g., Rohan"
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/12 text-sm text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                  />
                </div>
              )}

              {/* Split Type */}
              <div className="flex items-center justify-between gap-3 bg-[#181614] p-3 rounded-2xl border border-[#DED6CA]/10">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSplitType('equal')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      splitType === 'equal' ? 'bg-[#2A2622] text-[#DED6CA]' : 'text-[#948C82]'
                    }`}
                  >
                    Split Equally
                  </button>
                  <button
                    type="button"
                    onClick={() => setSplitType('exact')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      splitType === 'exact' ? 'bg-[#2A2622] text-[#DED6CA]' : 'text-[#948C82]'
                    }`}
                  >
                    Exact Amounts
                  </button>
                </div>

                {paidBy === 'you' && splitType === 'equal' && (
                  <label className="flex items-center gap-2 text-xs text-[#B3AAA0] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeMeInSplit}
                      onChange={(e) => setIncludeMeInSplit(e.target.checked)}
                      className="accent-[#A35233]"
                    />
                    <span>Include me</span>
                  </label>
                )}
              </div>

              {/* Participants */}
              {paidBy === 'you' ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#B3AAA0]">
                      People who owe you ({validDraftParticipants.length})
                    </span>
                    {participantDrafts.length < 10 && (
                      <button
                        type="button"
                        onClick={() =>
                          setParticipantDrafts((prev) => [...prev, { name: '', share: '' }])
                        }
                        className="text-xs font-semibold text-[#D48262] flex items-center gap-1 cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Add Person</span>
                      </button>
                    )}
                  </div>

                  {participantDrafts.map((p, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder={`Person ${idx + 1} name`}
                        value={p.name}
                        onChange={(e) =>
                          setParticipantDrafts((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, name: e.target.value } : item
                            )
                          )
                        }
                        className="flex-1 px-3.5 py-2 rounded-xl bg-[#181614] border border-[#DED6CA]/12 text-xs text-[#DED6CA] placeholder:text-[#948C82]"
                      />
                      {splitType === 'exact' ? (
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          placeholder="₹ Share"
                          value={p.share}
                          onChange={(e) =>
                            setParticipantDrafts((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, share: e.target.value } : item
                              )
                            )
                          }
                          className="w-28 px-3 py-2 rounded-xl bg-[#181614] border border-[#DED6CA]/12 text-xs font-mono-num text-[#DED6CA]"
                        />
                      ) : (
                        <span className="w-24 text-right text-xs font-mono-num text-[#63A681]">
                          {formatINR(computedEqualShare)}
                        </span>
                      )}
                      {participantDrafts.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setParticipantDrafts((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-2 rounded-lg text-[#948C82] hover:text-[#DF7366] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : null}

              {(splitType === 'exact' || paidBy === 'other') && (
                <div>
                  <label className="text-xs font-semibold text-[#B3AAA0] block mb-1">
                    Your Personal Share (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    disabled={splitType === 'equal'}
                    value={splitType === 'equal' ? String(computedMyShare) : myExactShare}
                    onChange={(e) => setMyExactShare(e.target.value)}
                    placeholder="600"
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/12 text-sm font-mono-num text-[#DED6CA] disabled:opacity-75"
                  />
                </div>
              )}

              {/* Sync My Share Option */}
              <div className="p-3.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/10 space-y-1.5">
                <label className="flex items-start gap-2.5 text-xs text-[#DED6CA] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={logMyShareToExpenses}
                    onChange={(e) => setLogMyShareToExpenses(e.target.checked)}
                    className="mt-0.5 accent-[#A35233]"
                  />
                  <span>
                    Record only my share (
                    <strong className="font-mono-num text-[#D48262]">
                      {formatINR(computedMyShare)}
                    </strong>
                    ) in Personal Expenses so my monthly budget stays accurate
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSplitModal(false)}
                  className="px-4 py-2.5 rounded-full bg-[#2A2622] text-[#DED6CA] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={splitBusy}
                  className="px-5 py-2.5 rounded-full bg-[#A35233] hover:bg-[#8C452A] text-[#F0E9DF] text-xs font-display font-bold cursor-pointer disabled:opacity-60"
                >
                  {splitBusy ? 'Saving...' : 'Save Split Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
