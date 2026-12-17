import {
  signInWithPopup,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  AutoPostedRecurringSummaryItem,
  BudgetRecord,
  DashboardSummary,
  DetectedTransactionDirection,
  DetectedTransactionRecord,
  ExpenseRecord,
  GovernmentSchemeRecord,
  HouseholdMemberRecord,
  HouseholdRecord,
  IncomeRecord,
  RecurringExecutionMode,
  RecurringFrequency,
  RecurringReminderLeadDays,
  RecurringRuleRecord,
  RecurringRuleStatus,
  SavingsGoalRecord,
  SmartDetectionSettings,
  SplitExpenseRecord,
  SplitParticipant,
  StatementCandidateRow,
  UserProfile,
} from '../types/finance';
import { buildDashboardSummary } from './financeCalculations';
import {
  isDuplicateDetectedTransaction,
  parseFinancialMessage,
} from './smartTransactionParser';
import {
  advanceRecurringDate,
  getLocalTodayIso,
  parseIsoParts,
} from './recurringScheduler';

export interface FinancialContextPayload {
  name?: string;
  occupation?: string;
  familySize?: number;
  monthlyIncome?: number;
  totalIncome?: number;
  monthlyExpenses?: number;
  totalSavings?: number;
  topExpenseCategories?: string;
  activeGoals?: string;
}

const DEFAULT_NOTIFICATIONS = {
  budget_alerts: true,
  goal_reminders: true,
  scheme_updates: true,
  monthly_summary: true,
  recurring_reminders: true,
};

const DEFAULT_SMART_SETTINGS: SmartDetectionSettings = {
  enabled: true,
  sms_permission_granted: true,
  notification_listener_granted: true,
  auto_ignore_otps: true,
  on_device_only_mode: true,
};

const ALLOWED_AVATARS = new Set([
  'avatar-orange',
  'avatar-black',
  'avatar-green',
  'avatar-gold',
]);

function requireCurrentUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Please sign in with Google to access your financial workspace.');
  }
  return uid;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) {
    return val;
  }
  return new Date().toISOString();
}

function clampString(val: string, minLen: number, maxLen: number, fallback: string): string {
  const trimmed = (val || '').trim();
  if (trimmed.length < minLen) return fallback.slice(0, maxLen);
  return trimmed.slice(0, maxLen);
}

function toValidDateString(val?: string): string {
  if (val && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
    return val;
  }
  return getLocalTodayIso();
}

function mapUserDocToProfile(
  uid: string,
  data: Record<string, unknown>
): { profile: UserProfile; smartSettings: SmartDetectionSettings } {
  const rawNotifs = (data.notification_preferences || {}) as Record<string, unknown>;
  const rawSmart = (data.smart_detection_settings || {}) as Record<string, unknown>;

  const profile: UserProfile = {
    id: uid,
    name: String(data.name || 'FOMO User'),
    email: String(data.email || ''),
    created_at: toIsoString(data.createdAt),
    profile_picture: ALLOWED_AVATARS.has(String(data.profile_picture || ''))
      ? String(data.profile_picture)
      : 'avatar-orange',
    preferred_currency: 'INR',
    occupation: String(data.occupation || 'Working Professional'),
    family_size: Math.min(20, Math.max(1, Number(data.family_size) || 1)),
    active_household_id: data.active_household_id ? String(data.active_household_id) : null,
    notification_preferences: {
      budget_alerts:
        rawNotifs.budget_alerts !== undefined ? Boolean(rawNotifs.budget_alerts) : true,
      goal_reminders:
        rawNotifs.goal_reminders !== undefined ? Boolean(rawNotifs.goal_reminders) : true,
      scheme_updates:
        rawNotifs.scheme_updates !== undefined ? Boolean(rawNotifs.scheme_updates) : true,
      monthly_summary:
        rawNotifs.monthly_summary !== undefined ? Boolean(rawNotifs.monthly_summary) : true,
      recurring_reminders:
        rawNotifs.recurring_reminders !== undefined
          ? Boolean(rawNotifs.recurring_reminders)
          : true,
    },
  };

  const smartSettings: SmartDetectionSettings = {
    enabled: rawSmart.enabled !== undefined ? Boolean(rawSmart.enabled) : true,
    sms_permission_granted:
      rawSmart.sms_permission_granted !== undefined
        ? Boolean(rawSmart.sms_permission_granted)
        : true,
    notification_listener_granted:
      rawSmart.notification_listener_granted !== undefined
        ? Boolean(rawSmart.notification_listener_granted)
        : true,
    auto_ignore_otps:
      rawSmart.auto_ignore_otps !== undefined ? Boolean(rawSmart.auto_ignore_otps) : true,
    on_device_only_mode:
      rawSmart.on_device_only_mode !== undefined ? Boolean(rawSmart.on_device_only_mode) : true,
  };

  return { profile, smartSettings };
}

async function fetchPublicSchemes(): Promise<GovernmentSchemeRecord[]> {
  try {
    const res = await fetch('/api/schemes');
    if (!res.ok) return [];
    const data = (await res.json()) as { schemes?: GovernmentSchemeRecord[] };
    return Array.isArray(data.schemes) ? data.schemes : [];
  } catch {
    return [];
  }
}

async function listUserCollection(uid: string, subcollection: string) {
  const path = `users/${uid}/${subcollection}`;
  try {
    const colRef = collection(db, 'users', uid, subcollection);
    const q = query(colRef, where('userId', '==', uid), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      data: d.data() as Record<string, unknown>,
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

async function listHouseholdCollection(householdId: string, subcollection: string) {
  const path = `households/${householdId}/${subcollection}`;
  try {
    const colRef = collection(db, 'households', householdId, subcollection);
    const q = query(colRef, where('householdId', '==', householdId), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      data: d.data() as Record<string, unknown>,
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `FM-${suffix}`;
}

export const fomoApi = {
  // ============================================================================
  // 1. GOOGLE SIGN-IN & PROFILE BOOTSTRAPPING
  // ============================================================================
  signInWithGoogle: async (): Promise<FirebaseUser> => {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  },

  logout: async (): Promise<void> => {
    await signOut(auth);
  },

  ensureUserProfile: async (
    firebaseUser: FirebaseUser
  ): Promise<{ profile: UserProfile; smartSettings: SmartDetectionSettings }> => {
    const uid = firebaseUser.uid;
    const path = `users/${uid}`;
    const userRef = doc(db, 'users', uid);

    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        return mapUserDocToProfile(uid, snap.data() as Record<string, unknown>);
      }

      const email = firebaseUser.email || '';
      const rawDisplayName =
        firebaseUser.displayName || email.split('@')[0] || 'FOMO User';
      const safeName = clampString(rawDisplayName, 2, 100, 'FOMO User');

      const newProfileDoc = {
        uid,
        name: safeName,
        email: email.slice(0, 254),
        profile_picture: 'avatar-orange',
        preferred_currency: 'INR',
        occupation: 'Working Professional',
        family_size: 1,
        notification_preferences: { ...DEFAULT_NOTIFICATIONS },
        smart_detection_settings: { ...DEFAULT_SMART_SETTINGS },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(userRef, newProfileDoc);
      const createdSnap = await getDoc(userRef);
      if (createdSnap.exists()) {
        return mapUserDocToProfile(uid, createdSnap.data() as Record<string, unknown>);
      }
      return mapUserDocToProfile(uid, newProfileDoc);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  // ============================================================================
  // 2. LOAD COMPLETE USER WORKSPACE FROM FIRESTORE
  // ============================================================================
  loadHouseholdWorkspace: async (
    householdId: string,
    schemesCache?: GovernmentSchemeRecord[]
  ): Promise<{
    household: HouseholdRecord;
    members: HouseholdMemberRecord[];
    incomes: IncomeRecord[];
    expenses: ExpenseRecord[];
    budgets: BudgetRecord[];
    dashboard: DashboardSummary;
  }> => {
    const hhRef = doc(db, 'households', householdId);
    const hhSnap = await getDoc(hhRef);
    if (!hhSnap.exists()) {
      throw new Error('Household space no longer exists or access was revoked.');
    }
    const hhData = hhSnap.data() as Record<string, unknown>;
    const household: HouseholdRecord = {
      id: hhSnap.id,
      name: String(hhData.name || 'Family Household'),
      invite_code: String(hhData.invite_code || ''),
      owner_uid: String(hhData.owner_uid || ''),
      created_at: toIsoString(hhData.createdAt),
    };

    const [rawMembers, rawIncomes, rawExpenses, rawBudgets, schemes] = await Promise.all([
      listHouseholdCollection(householdId, 'members'),
      listHouseholdCollection(householdId, 'incomes'),
      listHouseholdCollection(householdId, 'expenses'),
      listHouseholdCollection(householdId, 'budgets'),
      schemesCache ? Promise.resolve(schemesCache) : fetchPublicSchemes(),
    ]);

    const members: HouseholdMemberRecord[] = rawMembers
      .map(({ id, data }) => ({
        uid: String(data.uid || id),
        household_id: householdId,
        name: String(data.name || 'Member'),
        email: String(data.email || ''),
        role: (String(data.role || 'member') === 'owner' ? 'owner' : 'member') as 'owner' | 'member',
        joined_at: toIsoString(data.joinedAt),
      }))
      .sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === 'owner' ? -1 : 1));

    const incomes: IncomeRecord[] = rawIncomes
      .map(({ id, data }) => ({
        id,
        user_id: String(data.added_by_uid || ''),
        added_by_uid: String(data.added_by_uid || ''),
        added_by_name: String(data.added_by_name || 'Member'),
        amount: Number(data.amount || 0),
        category: String(data.category || 'Other income'),
        description: String(data.description || ''),
        transaction_date: String(data.transaction_date || ''),
        statement_ref: data.statement_ref ? String(data.statement_ref) : null,
        created_at: toIsoString(data.createdAt),
      }))
      .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));

    const expenses: ExpenseRecord[] = rawExpenses
      .map(({ id, data }) => ({
        id,
        user_id: String(data.added_by_uid || ''),
        added_by_uid: String(data.added_by_uid || ''),
        added_by_name: String(data.added_by_name || 'Member'),
        amount: Number(data.amount || 0),
        category: String(data.category || 'Other expenses'),
        description: String(data.description || ''),
        transaction_date: String(data.transaction_date || ''),
        statement_ref: data.statement_ref ? String(data.statement_ref) : null,
        created_at: toIsoString(data.createdAt),
      }))
      .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));

    const budgets: BudgetRecord[] = rawBudgets
      .map(({ id, data }) => ({
        id,
        user_id: String(data.added_by_uid || ''),
        added_by_uid: String(data.added_by_uid || ''),
        added_by_name: String(data.added_by_name || 'Member'),
        category: String(data.category || 'Overall'),
        allocated_amount: Number(data.allocated_amount || 0),
        month: Number(data.month || new Date().getMonth() + 1),
        year: Number(data.year || new Date().getFullYear()),
        created_at: toIsoString(data.createdAt),
      }))
      .sort((a, b) => b.year - a.year || b.month - a.month || a.category.localeCompare(b.category));

    const dashboard = buildDashboardSummary(incomes, expenses, budgets, [], schemes);

    return {
      household,
      members,
      incomes,
      expenses,
      budgets,
      dashboard,
    };
  },

  loadAllUserData: async (
    uid: string
  ): Promise<{
    dashboard: DashboardSummary;
    incomes: IncomeRecord[];
    expenses: ExpenseRecord[];
    budgets: BudgetRecord[];
    goals: SavingsGoalRecord[];
    schemes: GovernmentSchemeRecord[];
    smartSettings: SmartDetectionSettings;
    detectedTransactions: DetectedTransactionRecord[];
    recurringRules: RecurringRuleRecord[];
    autoPostedSummary: AutoPostedRecurringSummaryItem[];
    splitExpenses: SplitExpenseRecord[];
    householdWorkspace: {
      household: HouseholdRecord;
      members: HouseholdMemberRecord[];
      incomes: IncomeRecord[];
      expenses: ExpenseRecord[];
      budgets: BudgetRecord[];
      dashboard: DashboardSummary;
    } | null;
  }> => {
    const userPath = `users/${uid}`;
    let smartSettings = { ...DEFAULT_SMART_SETTINGS };
    let activeHouseholdId: string | null = null;

    try {
      const userSnap = await getDoc(doc(db, 'users', uid));
      if (userSnap.exists()) {
        const userData = userSnap.data() as Record<string, unknown>;
        smartSettings = mapUserDocToProfile(uid, userData).smartSettings;
        activeHouseholdId = userData.active_household_id
          ? String(userData.active_household_id)
          : null;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, userPath);
    }

    let [
      rawIncomes,
      rawExpenses,
      rawBudgets,
      rawGoals,
      rawDetected,
      rawRecurring,
      rawSplits,
      schemes,
    ] = await Promise.all([
      listUserCollection(uid, 'incomes'),
      listUserCollection(uid, 'expenses'),
      listUserCollection(uid, 'budgets'),
      listUserCollection(uid, 'goals'),
      listUserCollection(uid, 'detected_transactions'),
      listUserCollection(uid, 'recurring_rules'),
      listUserCollection(uid, 'split_expenses'),
      fetchPublicSchemes(),
    ]);

    const mapRule = ({ id, data }: { id: string; data: Record<string, unknown> }): RecurringRuleRecord => ({
      id,
      user_id: uid,
      type: String(data.type || 'expense') === 'income' ? 'income' : 'expense',
      amount: Number(data.amount || 0),
      category: String(data.category || 'Other expenses'),
      description: String(data.description || ''),
      frequency: String(data.frequency || 'monthly') as RecurringFrequency,
      start_date: String(data.start_date || getLocalTodayIso()),
      end_date: data.end_date ? String(data.end_date) : null,
      day_of_month: Number(data.day_of_month || 1),
      execution_mode: String(data.execution_mode || 'confirm') === 'auto' ? 'auto' : 'confirm',
      reminder_days_before: ([0, 1, 3, 7].includes(Number(data.reminder_days_before))
        ? Number(data.reminder_days_before)
        : 3) as RecurringReminderLeadDays,
      status: String(data.status || 'active') as RecurringRuleStatus,
      next_due_date: String(data.next_due_date || getLocalTodayIso()),
      last_posted_date: data.last_posted_date ? String(data.last_posted_date) : null,
      pending_due_dates: Array.isArray(data.pending_due_dates)
        ? data.pending_due_dates.filter((d): d is string => typeof d === 'string').slice(0, 12)
        : [],
      created_at: toIsoString(data.createdAt),
    });

    let recurringRules: RecurringRuleRecord[] = rawRecurring.map(mapRule);
    const todayIso = getLocalTodayIso();
    const autoPostedSummary: AutoPostedRecurringSummaryItem[] = [];
    const batch = writeBatch(db);
    let hasRuleSyncWrites = false;
    let postedIncomeCount = 0;
    let postedExpenseCount = 0;

    recurringRules = recurringRules.map((rule) => {
      if (rule.status !== 'active') return rule;

      let cursorDate = rule.next_due_date;
      let nextLastPosted = rule.last_posted_date;
      let nextStatus: RecurringRuleStatus = rule.status;
      const nextPending = [...rule.pending_due_dates];
      let cyclesProcessed = 0;

      while (
        cursorDate <= todayIso &&
        (!rule.end_date || cursorDate <= rule.end_date) &&
        cyclesProcessed < 12
      ) {
        const alreadyPosted = Boolean(nextLastPosted && cursorDate <= nextLastPosted);

        if (rule.execution_mode === 'auto') {
          if (!alreadyPosted) {
            const targetSub = rule.type === 'income' ? 'incomes' : 'expenses';
            const ledgerRef = doc(collection(db, 'users', uid, targetSub));
            batch.set(ledgerRef, {
              userId: uid,
              amount: Math.min(1000000000, Math.max(0.01, Number(rule.amount))),
              category: rule.category,
              description: rule.description,
              transaction_date: cursorDate,
              recurring_rule_id: rule.id,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            nextLastPosted = cursorDate;
            if (rule.type === 'income') postedIncomeCount += 1;
            else postedExpenseCount += 1;
            autoPostedSummary.push({
              ruleId: rule.id,
              type: rule.type,
              description: rule.description,
              amount: rule.amount,
              transaction_date: cursorDate,
            });
          }
        } else {
          if (!alreadyPosted && !nextPending.includes(cursorDate) && nextPending.length < 12) {
            nextPending.push(cursorDate);
          }
        }

        cyclesProcessed += 1;
        const followingDate = advanceRecurringDate(cursorDate, rule.frequency, rule.day_of_month);
        cursorDate = followingDate;
        if (rule.end_date && followingDate > rule.end_date) {
          nextStatus = 'completed';
          break;
        }
      }

      const changed =
        cursorDate !== rule.next_due_date ||
        nextLastPosted !== rule.last_posted_date ||
        nextPending.length !== rule.pending_due_dates.length ||
        nextStatus !== rule.status;

      if (changed) {
        hasRuleSyncWrites = true;
        batch.update(doc(db, 'users', uid, 'recurring_rules', rule.id), {
          next_due_date: cursorDate,
          last_posted_date: nextLastPosted,
          pending_due_dates: nextPending.slice(0, 12),
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        return {
          ...rule,
          next_due_date: cursorDate,
          last_posted_date: nextLastPosted,
          pending_due_dates: nextPending.slice(0, 12),
          status: nextStatus,
        };
      }

      return rule;
    });

    if (hasRuleSyncWrites) {
      try {
        await batch.commit();
        if (postedIncomeCount > 0 || postedExpenseCount > 0) {
          const [refreshedIncomes, refreshedExpenses] = await Promise.all([
            postedIncomeCount > 0 ? listUserCollection(uid, 'incomes') : Promise.resolve(rawIncomes),
            postedExpenseCount > 0 ? listUserCollection(uid, 'expenses') : Promise.resolve(rawExpenses),
          ]);
          rawIncomes = refreshedIncomes;
          rawExpenses = refreshedExpenses;
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/recurring_rules`);
      }
    }

    recurringRules.sort((a, b) => a.next_due_date.localeCompare(b.next_due_date));

    const incomes: IncomeRecord[] = rawIncomes
      .map(({ id, data }) => ({
        id,
        user_id: uid,
        amount: Number(data.amount || 0),
        category: String(data.category || 'Other income'),
        description: String(data.description || ''),
        transaction_date: String(data.transaction_date || ''),
        recurring_rule_id: data.recurring_rule_id ? String(data.recurring_rule_id) : null,
        statement_ref: data.statement_ref ? String(data.statement_ref) : null,
        created_at: toIsoString(data.createdAt),
      }))
      .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));

    const expenses: ExpenseRecord[] = rawExpenses
      .map(({ id, data }) => ({
        id,
        user_id: uid,
        amount: Number(data.amount || 0),
        category: String(data.category || 'Other expenses'),
        description: String(data.description || ''),
        transaction_date: String(data.transaction_date || ''),
        recurring_rule_id: data.recurring_rule_id ? String(data.recurring_rule_id) : null,
        statement_ref: data.statement_ref ? String(data.statement_ref) : null,
        created_at: toIsoString(data.createdAt),
      }))
      .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));

    const budgets: BudgetRecord[] = rawBudgets
      .map(({ id, data }) => ({
        id,
        user_id: uid,
        category: String(data.category || 'Overall'),
        allocated_amount: Number(data.allocated_amount || 0),
        month: Number(data.month || new Date().getMonth() + 1),
        year: Number(data.year || new Date().getFullYear()),
        created_at: toIsoString(data.createdAt),
      }))
      .sort((a, b) => b.year - a.year || b.month - a.month || a.category.localeCompare(b.category));

    const goals: SavingsGoalRecord[] = rawGoals
      .map(({ id, data }) => ({
        id,
        user_id: uid,
        goal_name: String(data.goal_name || ''),
        target_amount: Number(data.target_amount || 0),
        current_amount: Number(data.current_amount || 0),
        target_date: String(data.target_date || ''),
        created_at: toIsoString(data.createdAt),
      }))
      .sort((a, b) => a.target_date.localeCompare(b.target_date));

    const detectedTransactions: DetectedTransactionRecord[] = rawDetected
      .map(({ id, data }) => ({
        id,
        user_id: uid,
        direction: String(data.direction || 'outgoing') as DetectedTransactionDirection,
        amount: Number(data.amount || 0),
        merchant_or_sender: String(data.merchant_or_sender || ''),
        suggested_category: String(data.suggested_category || 'Other expenses'),
        payment_method: String(data.payment_method || 'UPI'),
        reference_id: String(data.reference_id || ''),
        transaction_datetime: String(data.transaction_datetime || ''),
        transaction_date: String(data.transaction_date || ''),
        source_app: String(data.source_app || 'Bank SMS / UPI App'),
        sanitized_snippet: String(data.sanitized_snippet || ''),
        status: String(data.status || 'pending') as 'pending' | 'confirmed' | 'ignored',
        linked_record_type: data.linked_record_type
          ? (String(data.linked_record_type) as 'income' | 'expense')
          : null,
        linked_record_id: data.linked_record_id ? String(data.linked_record_id) : null,
        created_at: toIsoString(data.createdAt),
      }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));

    const splitExpenses: SplitExpenseRecord[] = rawSplits
      .map(({ id, data }) => ({
        id,
        user_id: uid,
        title: String(data.title || 'Shared Expense'),
        total_amount: Number(data.total_amount || 0),
        my_share_amount: Number(data.my_share_amount || 0),
        category: String(data.category || 'Other expenses'),
        transaction_date: String(data.transaction_date || getLocalTodayIso()),
        paid_by: (String(data.paid_by || 'you') === 'other' ? 'other' : 'you') as 'you' | 'other',
        payer_name: String(data.payer_name || 'You'),
        split_type: (String(data.split_type || 'equal') === 'exact' ? 'exact' : 'equal') as
          | 'equal'
          | 'exact',
        participants: Array.isArray(data.participants)
          ? data.participants.slice(0, 10).map((p: unknown) => {
              const obj = (p || {}) as Record<string, unknown>;
              return {
                name: String(obj.name || 'Friend'),
                share_amount: Number(obj.share_amount || 0),
                settled: Boolean(obj.settled),
                settled_at: obj.settled_at ? String(obj.settled_at) : null,
              };
            })
          : [],
        include_my_share_in_expenses: Boolean(data.include_my_share_in_expenses),
        linked_expense_id: data.linked_expense_id ? String(data.linked_expense_id) : null,
        status: (String(data.status || 'open') === 'settled' ? 'settled' : 'open') as
          | 'open'
          | 'settled',
        notes: String(data.notes || ''),
        created_at: toIsoString(data.createdAt),
      }))
      .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));

    let householdWorkspace: {
      household: HouseholdRecord;
      members: HouseholdMemberRecord[];
      incomes: IncomeRecord[];
      expenses: ExpenseRecord[];
      budgets: BudgetRecord[];
      dashboard: DashboardSummary;
    } | null = null;

    if (activeHouseholdId) {
      try {
        householdWorkspace = await fomoApi.loadHouseholdWorkspace(activeHouseholdId, schemes);
      } catch (err) {
        console.warn('Clearing unavailable active household membership:', err);
        try {
          await updateDoc(doc(db, 'users', uid), {
            active_household_id: null,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // ignore cleanup failure
        }
      }
    }

    const dashboard = buildDashboardSummary(incomes, expenses, budgets, goals, schemes);

    return {
      dashboard,
      incomes,
      expenses,
      budgets,
      goals,
      schemes,
      smartSettings,
      detectedTransactions,
      recurringRules,
      autoPostedSummary,
      splitExpenses,
      householdWorkspace,
    };
  },

  // ============================================================================
  // 3. PROFILE & SETTINGS
  // ============================================================================
  updateProfile: async (payload: Partial<UserProfile>): Promise<{ user: UserProfile; message: string }> => {
    const uid = requireCurrentUid();
    const path = `users/${uid}`;
    const userRef = doc(db, 'users', uid);

    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        throw new Error('User profile not found.');
      }
      const existing = mapUserDocToProfile(uid, snap.data() as Record<string, unknown>).profile;

      const updatedName = clampString(
        payload.name !== undefined ? payload.name : existing.name,
        2,
        100,
        existing.name
      );
      const updatedOccupation = clampString(
        payload.occupation !== undefined ? payload.occupation : existing.occupation,
        1,
        100,
        'Working Professional'
      );
      const updatedFamilySize = Math.min(
        20,
        Math.max(1, Number(payload.family_size ?? existing.family_size) || 1)
      );
      const updatedPicture =
        payload.profile_picture && ALLOWED_AVATARS.has(payload.profile_picture)
          ? payload.profile_picture
          : existing.profile_picture;

      const nextNotifs = payload.notification_preferences
        ? {
            budget_alerts: Boolean(payload.notification_preferences.budget_alerts),
            goal_reminders: Boolean(payload.notification_preferences.goal_reminders),
            scheme_updates: Boolean(payload.notification_preferences.scheme_updates),
            monthly_summary: Boolean(payload.notification_preferences.monthly_summary),
            recurring_reminders:
              payload.notification_preferences.recurring_reminders !== undefined
                ? Boolean(payload.notification_preferences.recurring_reminders)
                : Boolean(existing.notification_preferences.recurring_reminders ?? true),
          }
        : existing.notification_preferences;

      await updateDoc(userRef, {
        name: updatedName,
        occupation: updatedOccupation,
        family_size: updatedFamilySize,
        preferred_currency: 'INR',
        profile_picture: updatedPicture,
        notification_preferences: nextNotifs,
        updatedAt: serverTimestamp(),
      });

      const refreshed = await getDoc(userRef);
      const mapped = mapUserDocToProfile(
        uid,
        (refreshed.data() || snap.data()) as Record<string, unknown>
      );
      return {
        user: mapped.profile,
        message: 'Profile and notification preferences saved to cloud.',
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  // ============================================================================
  // 4. INCOME CRUD
  // ============================================================================
  addIncome: async (payload: {
    amount: number;
    category: string;
    description: string;
    transaction_date: string;
  }): Promise<{ recordId: string }> => {
    const uid = requireCurrentUid();
    const colRef = collection(db, 'users', uid, 'incomes');
    const newRef = doc(colRef);
    const path = `users/${uid}/incomes/${newRef.id}`;

    try {
      const category = clampString(payload.category, 1, 60, 'Other income');
      const description = clampString(payload.description, 1, 200, `${category} receipt`);
      await setDoc(newRef, {
        userId: uid,
        amount: Math.min(1000000000, Math.max(0.01, Number(payload.amount))),
        category,
        description,
        transaction_date: toValidDateString(payload.transaction_date),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { recordId: newRef.id };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  updateIncome: async (
    id: string,
    payload: {
      amount: number;
      category: string;
      description: string;
      transaction_date: string;
    }
  ): Promise<void> => {
    const uid = requireCurrentUid();
    const path = `users/${uid}/incomes/${id}`;
    try {
      const category = clampString(payload.category, 1, 60, 'Other income');
      const description = clampString(payload.description, 1, 200, `${category} receipt`);
      await updateDoc(doc(db, 'users', uid, 'incomes', id), {
        amount: Math.min(1000000000, Math.max(0.01, Number(payload.amount))),
        category,
        description,
        transaction_date: toValidDateString(payload.transaction_date),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  deleteIncome: async (id: string): Promise<void> => {
    const uid = requireCurrentUid();
    const path = `users/${uid}/incomes/${id}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'incomes', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  // ============================================================================
  // 5. EXPENSE CRUD
  // ============================================================================
  addExpense: async (payload: {
    amount: number;
    category: string;
    description: string;
    transaction_date: string;
  }): Promise<{ recordId: string }> => {
    const uid = requireCurrentUid();
    const colRef = collection(db, 'users', uid, 'expenses');
    const newRef = doc(colRef);
    const path = `users/${uid}/expenses/${newRef.id}`;

    try {
      const category = clampString(payload.category, 1, 60, 'Other expenses');
      const description = clampString(payload.description, 1, 200, `${category} expense`);
      await setDoc(newRef, {
        userId: uid,
        amount: Math.min(1000000000, Math.max(0.01, Number(payload.amount))),
        category,
        description,
        transaction_date: toValidDateString(payload.transaction_date),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { recordId: newRef.id };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  updateExpense: async (
    id: string,
    payload: {
      amount: number;
      category: string;
      description: string;
      transaction_date: string;
    }
  ): Promise<void> => {
    const uid = requireCurrentUid();
    const path = `users/${uid}/expenses/${id}`;
    try {
      const category = clampString(payload.category, 1, 60, 'Other expenses');
      const description = clampString(payload.description, 1, 200, `${category} expense`);
      await updateDoc(doc(db, 'users', uid, 'expenses', id), {
        amount: Math.min(1000000000, Math.max(0.01, Number(payload.amount))),
        category,
        description,
        transaction_date: toValidDateString(payload.transaction_date),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  deleteExpense: async (id: string): Promise<void> => {
    const uid = requireCurrentUid();
    const path = `users/${uid}/expenses/${id}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'expenses', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  // ============================================================================
  // 6. BUDGETS CRUD (Deterministic Document ID per Category + Month + Year)
  // ============================================================================
  saveBudget: async (payload: {
    category: string;
    allocated_amount: number;
    month: number;
    year: number;
  }): Promise<void> => {
    const uid = requireCurrentUid();
    const cleanCat = clampString(payload.category, 1, 60, 'Overall');
    const month = Math.min(12, Math.max(1, Math.round(Number(payload.month) || 1)));
    const year = Math.min(2100, Math.max(2000, Math.round(Number(payload.year) || new Date().getFullYear())));
    const amount = Math.min(1000000000, Math.max(0.01, Number(payload.allocated_amount)));

    const slug = cleanCat.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'budget';
    const docId = `budget_${year}_${month}_${slug}`.slice(0, 128);
    const budgetRef = doc(db, 'users', uid, 'budgets', docId);
    const path = `users/${uid}/budgets/${docId}`;

    try {
      const existingSnap = await getDoc(budgetRef);
      if (existingSnap.exists()) {
        await updateDoc(budgetRef, {
          category: cleanCat,
          allocated_amount: amount,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(budgetRef, {
          userId: uid,
          category: cleanCat,
          allocated_amount: amount,
          month,
          year,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  deleteBudget: async (id: string): Promise<void> => {
    const uid = requireCurrentUid();
    const path = `users/${uid}/budgets/${id}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'budgets', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  // ============================================================================
  // 7. SAVINGS GOALS CRUD
  // ============================================================================
  addGoal: async (payload: {
    goal_name: string;
    target_amount: number;
    current_amount: number;
    target_date: string;
  }): Promise<void> => {
    const uid = requireCurrentUid();
    const colRef = collection(db, 'users', uid, 'goals');
    const newRef = doc(colRef);
    const path = `users/${uid}/goals/${newRef.id}`;

    try {
      await setDoc(newRef, {
        userId: uid,
        goal_name: clampString(payload.goal_name, 1, 100, 'Personal savings'),
        target_amount: Math.min(1000000000, Math.max(1, Number(payload.target_amount))),
        current_amount: Math.min(1000000000, Math.max(0, Number(payload.current_amount || 0))),
        target_date: toValidDateString(payload.target_date),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  updateGoal: async (
    id: string,
    payload: Partial<{
      goal_name: string;
      target_amount: number;
      current_amount: number;
      target_date: string;
    }>
  ): Promise<void> => {
    const uid = requireCurrentUid();
    const goalRef = doc(db, 'users', uid, 'goals', id);
    const path = `users/${uid}/goals/${id}`;

    try {
      const snap = await getDoc(goalRef);
      if (!snap.exists()) {
        throw new Error('Savings goal not found.');
      }
      const existing = snap.data() as Record<string, unknown>;

      await updateDoc(goalRef, {
        goal_name: clampString(
          payload.goal_name !== undefined ? payload.goal_name : String(existing.goal_name || ''),
          1,
          100,
          'Savings goal'
        ),
        target_amount: Math.min(
          1000000000,
          Math.max(1, Number(payload.target_amount ?? existing.target_amount))
        ),
        current_amount: Math.min(
          1000000000,
          Math.max(0, Number(payload.current_amount ?? existing.current_amount ?? 0))
        ),
        target_date: toValidDateString(
          payload.target_date !== undefined
            ? payload.target_date
            : String(existing.target_date || '')
        ),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  deleteGoal: async (id: string): Promise<void> => {
    const uid = requireCurrentUid();
    const path = `users/${uid}/goals/${id}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'goals', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  // ============================================================================
  // 8. SMART TRANSACTION DETECTION (Firestore + On-Device Parser)
  // ============================================================================
  updateSmartDetectionSettings: async (
    payload: Partial<SmartDetectionSettings>
  ): Promise<SmartDetectionSettings> => {
    const uid = requireCurrentUid();
    const userRef = doc(db, 'users', uid);
    const path = `users/${uid}`;

    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        throw new Error('User profile not found.');
      }
      const current = mapUserDocToProfile(
        uid,
        snap.data() as Record<string, unknown>
      ).smartSettings;

      const updated: SmartDetectionSettings = {
        enabled: payload.enabled !== undefined ? Boolean(payload.enabled) : current.enabled,
        sms_permission_granted:
          payload.sms_permission_granted !== undefined
            ? Boolean(payload.sms_permission_granted)
            : current.sms_permission_granted,
        notification_listener_granted:
          payload.notification_listener_granted !== undefined
            ? Boolean(payload.notification_listener_granted)
            : current.notification_listener_granted,
        auto_ignore_otps:
          payload.auto_ignore_otps !== undefined
            ? Boolean(payload.auto_ignore_otps)
            : current.auto_ignore_otps,
        on_device_only_mode:
          payload.on_device_only_mode !== undefined
            ? Boolean(payload.on_device_only_mode)
            : current.on_device_only_mode,
      };

      await updateDoc(userRef, {
        smart_detection_settings: updated,
        updatedAt: serverTimestamp(),
      });

      return updated;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  simulateSmartDetection: async (payload: {
    raw_message: string;
    source_app?: string;
    transaction_date?: string;
  }): Promise<{ detected: DetectedTransactionRecord }> => {
    const uid = requireCurrentUid();
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (userSnap.exists()) {
      const settings = mapUserDocToProfile(
        uid,
        userSnap.data() as Record<string, unknown>
      ).smartSettings;
      if (!settings.enabled) {
        throw new Error(
          'Smart Transaction Detection is currently disabled. Enable it in controls to detect transactions.'
        );
      }
    }

    const dateStr = toValidDateString(payload.transaction_date);
    const parsed = parseFinancialMessage(payload.raw_message || '', dateStr);

    if (parsed.isIgnoredOtpOrSensitive) {
      throw new Error(
        parsed.ignoreReason ||
          'Privacy Guard: OTP, PIN, or security code detected and discarded without saving.'
      );
    }

    if (!parsed.isFinancialTransaction) {
      throw new Error(
        parsed.ignoreReason ||
          'Privacy Guard: Message does not match a bank or UPI payment notification.'
      );
    }

    const existingRaw = await listUserCollection(uid, 'detected_transactions');
    const existingList = existingRaw.map(({ id, data }) => ({
      id,
      reference_id: String(data.reference_id || ''),
      amount: Number(data.amount || 0),
      merchant_or_sender: String(data.merchant_or_sender || ''),
      transaction_date: String(data.transaction_date || ''),
      direction: String(data.direction || 'outgoing') as DetectedTransactionDirection,
    }));

    if (
      isDuplicateDetectedTransaction(
        {
          reference_id: parsed.reference_id,
          amount: parsed.amount,
          merchant_or_sender: parsed.merchant_or_sender,
          transaction_date: parsed.transaction_date,
          direction: parsed.direction,
        },
        existingList
      )
    ) {
      throw new Error(
        `Duplicate transaction prevented: Reference ${parsed.reference_id} (${parsed.merchant_or_sender} · ₹${parsed.amount}) has already been detected.`
      );
    }

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    const colRef = collection(db, 'users', uid, 'detected_transactions');
    const newRef = doc(colRef);
    const path = `users/${uid}/detected_transactions/${newRef.id}`;

    const safeRecord = {
      userId: uid,
      direction: parsed.direction,
      amount: Math.min(1000000000, Math.max(0.01, Number(parsed.amount))),
      merchant_or_sender: clampString(parsed.merchant_or_sender, 1, 120, 'UPI Merchant'),
      suggested_category: clampString(parsed.suggested_category, 1, 60, 'Other expenses'),
      payment_method: clampString(parsed.payment_method, 1, 40, 'UPI'),
      reference_id: clampString(parsed.reference_id, 1, 80, 'REF-UNKNOWN'),
      transaction_datetime: clampString(`${parsed.transaction_date} ${timeStr}`, 10, 30, parsed.transaction_date),
      transaction_date: toValidDateString(parsed.transaction_date),
      source_app: clampString(payload.source_app || 'Bank SMS / UPI App', 1, 80, 'Bank SMS / UPI App'),
      sanitized_snippet: clampString(parsed.sanitized_snippet, 1, 280, 'Payment notification'),
      status: 'pending' as const,
      linked_record_type: null,
      linked_record_id: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(newRef, safeRecord);
      return {
        detected: {
          id: newRef.id,
          user_id: uid,
          direction: safeRecord.direction,
          amount: safeRecord.amount,
          merchant_or_sender: safeRecord.merchant_or_sender,
          suggested_category: safeRecord.suggested_category,
          payment_method: safeRecord.payment_method,
          reference_id: safeRecord.reference_id,
          transaction_datetime: safeRecord.transaction_datetime,
          transaction_date: safeRecord.transaction_date,
          source_app: safeRecord.source_app,
          sanitized_snippet: safeRecord.sanitized_snippet,
          status: 'pending',
          linked_record_type: null,
          linked_record_id: null,
          created_at: now.toISOString(),
        },
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  confirmDetectedTransaction: async (
    id: string,
    payload?: {
      amount?: number;
      merchant_or_sender?: string;
      category?: string;
      direction?: string;
      transaction_date?: string;
      description?: string;
    }
  ): Promise<{
    message: string;
    linkedType: 'income' | 'expense';
    linkedId: string;
  }> => {
    const uid = requireCurrentUid();
    const detectRef = doc(db, 'users', uid, 'detected_transactions', id);
    const path = `users/${uid}/detected_transactions/${id}`;

    try {
      const snap = await getDoc(detectRef);
      if (!snap.exists()) {
        throw new Error('Detected transaction not found.');
      }
      const existing = snap.data() as Record<string, unknown>;
      if (existing.status === 'confirmed') {
        throw new Error('This transaction has already been confirmed and saved.');
      }

      const finalAmount = Math.min(
        1000000000,
        Math.max(
          0.01,
          payload?.amount !== undefined ? Number(payload.amount) : Number(existing.amount)
        )
      );
      const finalMerchant = clampString(
        payload?.merchant_or_sender !== undefined
          ? payload.merchant_or_sender
          : String(existing.merchant_or_sender || ''),
        1,
        120,
        'UPI Merchant'
      );
      const finalCategory = clampString(
        payload?.category !== undefined
          ? payload.category
          : String(existing.suggested_category || ''),
        1,
        60,
        'Other expenses'
      );
      const rawDir =
        payload?.direction !== undefined
          ? payload.direction
          : String(existing.direction || 'outgoing');
      const finalDirection: DetectedTransactionDirection =
        rawDir === 'incoming' || rawDir === 'refund' ? rawDir : 'outgoing';
      const finalDate = toValidDateString(
        payload?.transaction_date !== undefined
          ? payload.transaction_date
          : String(existing.transaction_date || '')
      );

      const defaultDesc = `${finalMerchant} (${String(existing.payment_method || 'UPI')} · Ref ${String(
        existing.reference_id || ''
      )})`;
      const recordDesc = clampString(
        payload?.description !== undefined && payload.description.trim()
          ? payload.description
          : defaultDesc,
        1,
        200,
        finalMerchant
      );

      const linkedType: 'income' | 'expense' =
        finalDirection === 'incoming' || finalDirection === 'refund' ? 'income' : 'expense';
      const targetSubcollection = linkedType === 'income' ? 'incomes' : 'expenses';
      const ledgerRef = doc(collection(db, 'users', uid, targetSubcollection));

      const batch = writeBatch(db);
      batch.set(ledgerRef, {
        userId: uid,
        amount: finalAmount,
        category: finalCategory,
        description: recordDesc,
        transaction_date: finalDate,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.update(detectRef, {
        amount: finalAmount,
        merchant_or_sender: finalMerchant,
        suggested_category: finalCategory,
        direction: finalDirection,
        transaction_date: finalDate,
        status: 'confirmed',
        linked_record_type: linkedType,
        linked_record_id: ledgerRef.id,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();

      return {
        message: `Confirmed and added to ${linkedType === 'income' ? 'Income' : 'Expenses'}.`,
        linkedType,
        linkedId: ledgerRef.id,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  ignoreDetectedTransaction: async (id: string): Promise<void> => {
    const uid = requireCurrentUid();
    const path = `users/${uid}/detected_transactions/${id}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'detected_transactions', id), {
        status: 'ignored',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  // ============================================================================
  // 8B. RECURRING INCOME & EXPENSE SCHEDULES
  // ============================================================================
  addRecurringRule: async (payload: {
    type: 'income' | 'expense';
    amount: number;
    category: string;
    description: string;
    frequency: RecurringFrequency;
    start_date: string;
    end_date?: string | null;
    execution_mode: RecurringExecutionMode;
    reminder_days_before: RecurringReminderLeadDays;
    logFirstIfDueNow?: boolean;
  }): Promise<{ ruleId: string; loggedImmediately: boolean }> => {
    const uid = requireCurrentUid();
    const ruleCol = collection(db, 'users', uid, 'recurring_rules');
    const ruleRef = doc(ruleCol);
    const path = `users/${uid}/recurring_rules/${ruleRef.id}`;

    const todayIso = getLocalTodayIso();
    const startDate = toValidDateString(payload.start_date);
    const endDate =
      payload.end_date && /^\d{4}-\d{2}-\d{2}$/.test(payload.end_date) && payload.end_date >= startDate
        ? payload.end_date
        : null;
    const anchorDay = parseIsoParts(startDate).day;
    const category = clampString(
      payload.category,
      1,
      60,
      payload.type === 'income' ? 'Other income' : 'Other expenses'
    );
    const description = clampString(
      payload.description,
      1,
      200,
      `${category} recurring ${payload.type}`
    );
    const amount = Math.min(1000000000, Math.max(0.01, Number(payload.amount)));
    const reminderDays = ([0, 1, 3, 7].includes(Number(payload.reminder_days_before))
      ? Number(payload.reminder_days_before)
      : 3) as RecurringReminderLeadDays;

    const shouldLogImmediate = Boolean(payload.logFirstIfDueNow && startDate <= todayIso);
    const nextDue = shouldLogImmediate
      ? advanceRecurringDate(startDate, payload.frequency, anchorDay)
      : startDate;
    const status: RecurringRuleStatus =
      endDate && nextDue > endDate ? 'completed' : 'active';

    try {
      const batch = writeBatch(db);
      if (shouldLogImmediate) {
        const ledgerSub = payload.type === 'income' ? 'incomes' : 'expenses';
        const ledgerRef = doc(collection(db, 'users', uid, ledgerSub));
        batch.set(ledgerRef, {
          userId: uid,
          amount,
          category,
          description,
          transaction_date: startDate,
          recurring_rule_id: ruleRef.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(ruleRef, {
        userId: uid,
        type: payload.type,
        amount,
        category,
        description,
        frequency: payload.frequency,
        start_date: startDate,
        end_date: endDate,
        day_of_month: anchorDay,
        execution_mode: payload.execution_mode,
        reminder_days_before: reminderDays,
        status,
        next_due_date: nextDue,
        last_posted_date: shouldLogImmediate ? startDate : null,
        pending_due_dates: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      return { ruleId: ruleRef.id, loggedImmediately: shouldLogImmediate };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  updateRecurringRule: async (
    id: string,
    payload: {
      amount: number;
      category: string;
      description: string;
      frequency: RecurringFrequency;
      start_date: string;
      end_date?: string | null;
      execution_mode: RecurringExecutionMode;
      reminder_days_before: RecurringReminderLeadDays;
      next_due_date?: string;
    }
  ): Promise<void> => {
    const uid = requireCurrentUid();
    const ruleRef = doc(db, 'users', uid, 'recurring_rules', id);
    const path = `users/${uid}/recurring_rules/${id}`;

    try {
      const snap = await getDoc(ruleRef);
      if (!snap.exists()) {
        throw new Error('Recurring schedule not found.');
      }
      const existing = snap.data() as Record<string, unknown>;
      const ruleType = String(existing.type || 'expense') === 'income' ? 'income' : 'expense';
      const startDate = toValidDateString(payload.start_date);
      const endDate =
        payload.end_date && /^\d{4}-\d{2}-\d{2}$/.test(payload.end_date) && payload.end_date >= startDate
          ? payload.end_date
          : null;
      const anchorDay = parseIsoParts(startDate).day;
      const nextDueDate = toValidDateString(
        payload.next_due_date || String(existing.next_due_date || startDate)
      );
      const currentStatus = String(existing.status || 'active') as RecurringRuleStatus;
      const nextStatus: RecurringRuleStatus =
        endDate && nextDueDate > endDate
          ? 'completed'
          : currentStatus === 'completed'
          ? 'active'
          : currentStatus;

      const existingPending = Array.isArray(existing.pending_due_dates)
        ? existing.pending_due_dates.filter((d): d is string => typeof d === 'string').slice(0, 12)
        : [];

      await updateDoc(ruleRef, {
        amount: Math.min(1000000000, Math.max(0.01, Number(payload.amount))),
        category: clampString(
          payload.category,
          1,
          60,
          ruleType === 'income' ? 'Other income' : 'Other expenses'
        ),
        description: clampString(payload.description, 1, 200, 'Recurring item'),
        frequency: payload.frequency,
        start_date: startDate,
        end_date: endDate,
        day_of_month: anchorDay,
        execution_mode: payload.execution_mode,
        reminder_days_before: ([0, 1, 3, 7].includes(Number(payload.reminder_days_before))
          ? Number(payload.reminder_days_before)
          : 3) as RecurringReminderLeadDays,
        status: nextStatus,
        next_due_date: nextDueDate,
        pending_due_dates: existingPending,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  toggleRecurringRuleStatus: async (
    id: string,
    nextStatus: 'active' | 'paused'
  ): Promise<void> => {
    const uid = requireCurrentUid();
    const path = `users/${uid}/recurring_rules/${id}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'recurring_rules', id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  skipNextRecurringOccurrence: async (id: string): Promise<void> => {
    const uid = requireCurrentUid();
    const ruleRef = doc(db, 'users', uid, 'recurring_rules', id);
    const path = `users/${uid}/recurring_rules/${id}`;
    try {
      const snap = await getDoc(ruleRef);
      if (!snap.exists()) {
        throw new Error('Recurring schedule not found.');
      }
      const data = snap.data() as Record<string, unknown>;
      const frequency = String(data.frequency || 'monthly') as RecurringFrequency;
      const anchorDay = Number(data.day_of_month || 1);
      const currentNext = String(data.next_due_date || getLocalTodayIso());
      const endDate = data.end_date ? String(data.end_date) : null;
      const newNext = advanceRecurringDate(currentNext, frequency, anchorDay);
      const nextStatus: RecurringRuleStatus =
        endDate && newNext > endDate ? 'completed' : (String(data.status || 'active') as RecurringRuleStatus);

      await updateDoc(ruleRef, {
        next_due_date: newNext,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  confirmPendingRecurringOccurrence: async (
    ruleId: string,
    dueDate: string,
    overrideAmount?: number
  ): Promise<void> => {
    const uid = requireCurrentUid();
    const ruleRef = doc(db, 'users', uid, 'recurring_rules', ruleId);
    const path = `users/${uid}/recurring_rules/${ruleId}`;

    try {
      const snap = await getDoc(ruleRef);
      if (!snap.exists()) {
        throw new Error('Recurring schedule not found.');
      }
      const data = snap.data() as Record<string, unknown>;
      const ruleType = String(data.type || 'expense') === 'income' ? 'income' : 'expense';
      const pendingList = Array.isArray(data.pending_due_dates)
        ? data.pending_due_dates.filter((d): d is string => typeof d === 'string')
        : [];
      const remainingPending = pendingList.filter((d) => d !== dueDate).slice(0, 12);
      const finalAmount = Math.min(
        1000000000,
        Math.max(
          0.01,
          overrideAmount !== undefined && Number.isFinite(overrideAmount)
            ? Number(overrideAmount)
            : Number(data.amount || 0)
        )
      );
      const prevLastPosted = data.last_posted_date ? String(data.last_posted_date) : null;
      const nextLastPosted =
        !prevLastPosted || dueDate > prevLastPosted ? dueDate : prevLastPosted;

      const ledgerSub = ruleType === 'income' ? 'incomes' : 'expenses';
      const ledgerRef = doc(collection(db, 'users', uid, ledgerSub));

      const batch = writeBatch(db);
      batch.set(ledgerRef, {
        userId: uid,
        amount: finalAmount,
        category: String(data.category || (ruleType === 'income' ? 'Other income' : 'Other expenses')),
        description: String(data.description || 'Recurring entry'),
        transaction_date: toValidDateString(dueDate),
        recurring_rule_id: ruleId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(ruleRef, {
        pending_due_dates: remainingPending,
        last_posted_date: nextLastPosted,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  skipPendingRecurringOccurrence: async (
    ruleId: string,
    dueDate: string
  ): Promise<void> => {
    const uid = requireCurrentUid();
    const ruleRef = doc(db, 'users', uid, 'recurring_rules', ruleId);
    const path = `users/${uid}/recurring_rules/${ruleId}`;

    try {
      const snap = await getDoc(ruleRef);
      if (!snap.exists()) {
        throw new Error('Recurring schedule not found.');
      }
      const data = snap.data() as Record<string, unknown>;
      const pendingList = Array.isArray(data.pending_due_dates)
        ? data.pending_due_dates.filter((d): d is string => typeof d === 'string')
        : [];
      const remainingPending = pendingList.filter((d) => d !== dueDate).slice(0, 12);

      await updateDoc(ruleRef, {
        pending_due_dates: remainingPending,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  logEarlyRecurringOccurrence: async (ruleId: string): Promise<void> => {
    const uid = requireCurrentUid();
    const ruleRef = doc(db, 'users', uid, 'recurring_rules', ruleId);
    const path = `users/${uid}/recurring_rules/${ruleId}`;

    try {
      const snap = await getDoc(ruleRef);
      if (!snap.exists()) {
        throw new Error('Recurring schedule not found.');
      }
      const data = snap.data() as Record<string, unknown>;
      const ruleType = String(data.type || 'expense') === 'income' ? 'income' : 'expense';
      const frequency = String(data.frequency || 'monthly') as RecurringFrequency;
      const anchorDay = Number(data.day_of_month || 1);
      const currentNext = String(data.next_due_date || getLocalTodayIso());
      const endDate = data.end_date ? String(data.end_date) : null;
      const todayIso = getLocalTodayIso();
      const postDate = todayIso;
      const newNext = advanceRecurringDate(currentNext, frequency, anchorDay);
      const nextStatus: RecurringRuleStatus =
        endDate && newNext > endDate ? 'completed' : (String(data.status || 'active') as RecurringRuleStatus);

      const ledgerSub = ruleType === 'income' ? 'incomes' : 'expenses';
      const ledgerRef = doc(collection(db, 'users', uid, ledgerSub));

      const batch = writeBatch(db);
      batch.set(ledgerRef, {
        userId: uid,
        amount: Math.min(1000000000, Math.max(0.01, Number(data.amount || 0))),
        category: String(data.category || (ruleType === 'income' ? 'Other income' : 'Other expenses')),
        description: String(data.description || 'Recurring entry'),
        transaction_date: postDate,
        recurring_rule_id: ruleId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(ruleRef, {
        next_due_date: newNext,
        last_posted_date: postDate,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  deleteRecurringRule: async (id: string): Promise<void> => {
    const uid = requireCurrentUid();
    const path = `users/${uid}/recurring_rules/${id}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'recurring_rules', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  // ============================================================================
  // 8C. SHARED HOUSEHOLD SPACES, LEDGERS & BUDGETS
  // ============================================================================
  createHousehold: async (payload: {
    name: string;
    userProfile: UserProfile;
  }): Promise<{ householdId: string; inviteCode: string }> => {
    const uid = requireCurrentUid();
    const cleanName = clampString(payload.name, 2, 80, 'My Family Household');
    const inviteCode = generateInviteCode();
    const hhRef = doc(collection(db, 'households'));
    const inviteRef = doc(db, 'household_invites', inviteCode);
    const memberRef = doc(db, 'households', hhRef.id, 'members', uid);
    const userRef = doc(db, 'users', uid);

    try {
      const batch = writeBatch(db);
      batch.set(hhRef, {
        id: hhRef.id,
        name: cleanName,
        invite_code: inviteCode,
        owner_uid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(inviteRef, {
        invite_code: inviteCode,
        householdId: hhRef.id,
        household_name: cleanName,
        owner_uid: uid,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(memberRef, {
        householdId: hhRef.id,
        uid,
        name: clampString(payload.userProfile.name, 2, 100, 'Owner'),
        email: (payload.userProfile.email || auth.currentUser?.email || 'user@fomo.app').slice(0, 254),
        role: 'owner',
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(userRef, {
        active_household_id: hhRef.id,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return { householdId: hhRef.id, inviteCode };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `households/${hhRef.id}`);
    }
  },

  joinHouseholdByCode: async (payload: {
    inviteCode: string;
    userProfile: UserProfile;
  }): Promise<{ householdId: string; householdName: string }> => {
    const uid = requireCurrentUid();
    const normalized = payload.inviteCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '');
    if (normalized.length < 6 || normalized.length > 16) {
      throw new Error('Please enter a valid invite code (e.g., FM-XXXXXX).');
    }

    const invitePath = `household_invites/${normalized}`;
    try {
      const inviteSnap = await getDoc(doc(db, 'household_invites', normalized));
      if (!inviteSnap.exists()) {
        throw new Error('No household found for that invite code. Please check with your family owner.');
      }
      const inv = inviteSnap.data() as Record<string, unknown>;
      if (!inv.active) {
        throw new Error('This invite code is no longer active.');
      }
      const householdId = String(inv.householdId || '');
      const householdName = String(inv.household_name || 'Family Household');

      const memberRef = doc(db, 'households', householdId, 'members', uid);
      const userRef = doc(db, 'users', uid);

      const batch = writeBatch(db);
      batch.set(memberRef, {
        householdId,
        uid,
        name: clampString(payload.userProfile.name, 2, 100, 'Member'),
        email: (payload.userProfile.email || auth.currentUser?.email || 'member@fomo.app').slice(0, 254),
        role: 'member',
        invite_code: normalized,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(userRef, {
        active_household_id: householdId,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return { householdId, householdName };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, invitePath);
    }
  },

  renameHousehold: async (householdId: string, inviteCode: string, nextName: string): Promise<void> => {
    requireCurrentUid();
    const cleanName = clampString(nextName, 2, 80, 'Family Household');
    const path = `households/${householdId}`;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'households', householdId), {
        name: cleanName,
        updatedAt: serverTimestamp(),
      });
      if (inviteCode) {
        batch.update(doc(db, 'household_invites', inviteCode), {
          household_name: cleanName,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  leaveHousehold: async (householdId: string): Promise<void> => {
    const uid = requireCurrentUid();
    const path = `households/${householdId}/members/${uid}`;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'households', householdId, 'members', uid));
      batch.update(doc(db, 'users', uid), {
        active_household_id: null,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  removeHouseholdMember: async (householdId: string, memberUid: string): Promise<void> => {
    requireCurrentUid();
    const path = `households/${householdId}/members/${memberUid}`;
    try {
      await deleteDoc(doc(db, 'households', householdId, 'members', memberUid));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  addHouseholdIncome: async (
    householdId: string,
    actorName: string,
    payload: {
      amount: number;
      category: string;
      description: string;
      transaction_date: string;
    }
  ): Promise<{ recordId: string }> => {
    const uid = requireCurrentUid();
    const colRef = collection(db, 'households', householdId, 'incomes');
    const newRef = doc(colRef);
    const path = `households/${householdId}/incomes/${newRef.id}`;
    try {
      const category = clampString(payload.category, 1, 60, 'Other income');
      const description = clampString(payload.description, 1, 200, `${category} receipt`);
      await setDoc(newRef, {
        householdId,
        added_by_uid: uid,
        added_by_name: clampString(actorName, 1, 100, 'Member'),
        amount: Math.min(1000000000, Math.max(0.01, Number(payload.amount))),
        category,
        description,
        transaction_date: toValidDateString(payload.transaction_date),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { recordId: newRef.id };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  updateHouseholdIncome: async (
    householdId: string,
    id: string,
    payload: {
      amount: number;
      category: string;
      description: string;
      transaction_date: string;
    }
  ): Promise<void> => {
    requireCurrentUid();
    const path = `households/${householdId}/incomes/${id}`;
    try {
      const category = clampString(payload.category, 1, 60, 'Other income');
      const description = clampString(payload.description, 1, 200, `${category} receipt`);
      await updateDoc(doc(db, 'households', householdId, 'incomes', id), {
        amount: Math.min(1000000000, Math.max(0.01, Number(payload.amount))),
        category,
        description,
        transaction_date: toValidDateString(payload.transaction_date),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  deleteHouseholdIncome: async (householdId: string, id: string): Promise<void> => {
    requireCurrentUid();
    const path = `households/${householdId}/incomes/${id}`;
    try {
      await deleteDoc(doc(db, 'households', householdId, 'incomes', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  addHouseholdExpense: async (
    householdId: string,
    actorName: string,
    payload: {
      amount: number;
      category: string;
      description: string;
      transaction_date: string;
    }
  ): Promise<{ recordId: string }> => {
    const uid = requireCurrentUid();
    const colRef = collection(db, 'households', householdId, 'expenses');
    const newRef = doc(colRef);
    const path = `households/${householdId}/expenses/${newRef.id}`;
    try {
      const category = clampString(payload.category, 1, 60, 'Other expenses');
      const description = clampString(payload.description, 1, 200, `${category} expense`);
      await setDoc(newRef, {
        householdId,
        added_by_uid: uid,
        added_by_name: clampString(actorName, 1, 100, 'Member'),
        amount: Math.min(1000000000, Math.max(0.01, Number(payload.amount))),
        category,
        description,
        transaction_date: toValidDateString(payload.transaction_date),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { recordId: newRef.id };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  updateHouseholdExpense: async (
    householdId: string,
    id: string,
    payload: {
      amount: number;
      category: string;
      description: string;
      transaction_date: string;
    }
  ): Promise<void> => {
    requireCurrentUid();
    const path = `households/${householdId}/expenses/${id}`;
    try {
      const category = clampString(payload.category, 1, 60, 'Other expenses');
      const description = clampString(payload.description, 1, 200, `${category} expense`);
      await updateDoc(doc(db, 'households', householdId, 'expenses', id), {
        amount: Math.min(1000000000, Math.max(0.01, Number(payload.amount))),
        category,
        description,
        transaction_date: toValidDateString(payload.transaction_date),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  deleteHouseholdExpense: async (householdId: string, id: string): Promise<void> => {
    requireCurrentUid();
    const path = `households/${householdId}/expenses/${id}`;
    try {
      await deleteDoc(doc(db, 'households', householdId, 'expenses', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  saveHouseholdBudget: async (
    householdId: string,
    actorName: string,
    payload: {
      category: string;
      allocated_amount: number;
      month: number;
      year: number;
    }
  ): Promise<void> => {
    const uid = requireCurrentUid();
    const cleanCat = clampString(payload.category, 1, 60, 'Overall');
    const month = Math.min(12, Math.max(1, Math.round(Number(payload.month) || 1)));
    const year = Math.min(2100, Math.max(2000, Math.round(Number(payload.year) || new Date().getFullYear())));
    const amount = Math.min(1000000000, Math.max(0.01, Number(payload.allocated_amount)));
    const slug = cleanCat.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'budget';
    const docId = `hh_budget_${year}_${month}_${slug}`.slice(0, 128);
    const budgetRef = doc(db, 'households', householdId, 'budgets', docId);
    const path = `households/${householdId}/budgets/${docId}`;

    try {
      const existingSnap = await getDoc(budgetRef);
      if (existingSnap.exists()) {
        await updateDoc(budgetRef, {
          category: cleanCat,
          allocated_amount: amount,
          added_by_uid: uid,
          added_by_name: clampString(actorName, 1, 100, 'Member'),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(budgetRef, {
          householdId,
          added_by_uid: uid,
          added_by_name: clampString(actorName, 1, 100, 'Member'),
          category: cleanCat,
          allocated_amount: amount,
          month,
          year,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  deleteHouseholdBudget: async (householdId: string, id: string): Promise<void> => {
    requireCurrentUid();
    const path = `households/${householdId}/budgets/${id}`;
    try {
      await deleteDoc(doc(db, 'households', householdId, 'budgets', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  // ============================================================================
  // 8D. SPLIT EXPENSES & IOU LEDGER
  // ============================================================================
  addSplitExpense: async (payload: {
    title: string;
    total_amount: number;
    my_share_amount: number;
    category: string;
    transaction_date: string;
    paid_by: 'you' | 'other';
    payer_name: string;
    split_type: 'equal' | 'exact';
    participants: SplitParticipant[];
    include_my_share_in_expenses: boolean;
    notes?: string;
  }): Promise<{ splitId: string }> => {
    const uid = requireCurrentUid();
    const splitRef = doc(collection(db, 'users', uid, 'split_expenses'));
    const path = `users/${uid}/split_expenses/${splitRef.id}`;

    const cleanTitle = clampString(payload.title, 1, 140, 'Shared expense');
    const cleanCategory = clampString(payload.category, 1, 60, 'Other expenses');
    const cleanDate = toValidDateString(payload.transaction_date);
    const totalAmt = Math.min(1000000000, Math.max(0.01, Number(payload.total_amount)));
    const myShareAmt = Math.min(1000000000, Math.max(0, Number(payload.my_share_amount)));
    const cleanParticipants = payload.participants.slice(0, 10).map((p) => ({
      name: clampString(p.name, 1, 80, 'Friend'),
      share_amount: Math.min(1000000000, Math.max(0, Number(p.share_amount || 0))),
      settled: Boolean(p.settled),
      settled_at: p.settled ? p.settled_at || getLocalTodayIso() : null,
    }));

    if (cleanParticipants.length === 0) {
      throw new Error('Please add at least one person to split this expense with.');
    }

    const allSettled = cleanParticipants.every((p) => p.settled);
    const shouldLinkExpense = Boolean(payload.include_my_share_in_expenses && myShareAmt > 0);
    const linkedExpenseRef = shouldLinkExpense
      ? doc(collection(db, 'users', uid, 'expenses'))
      : null;

    try {
      const batch = writeBatch(db);
      if (linkedExpenseRef) {
        batch.set(linkedExpenseRef, {
          userId: uid,
          amount: myShareAmt,
          category: cleanCategory,
          description: clampString(`${cleanTitle} (My Split Share)`, 1, 200, cleanTitle),
          transaction_date: cleanDate,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(splitRef, {
        userId: uid,
        title: cleanTitle,
        total_amount: totalAmt,
        my_share_amount: myShareAmt,
        category: cleanCategory,
        transaction_date: cleanDate,
        paid_by: payload.paid_by === 'other' ? 'other' : 'you',
        payer_name: clampString(
          payload.paid_by === 'you' ? 'You' : payload.payer_name,
          1,
          80,
          'Friend'
        ),
        split_type: payload.split_type === 'exact' ? 'exact' : 'equal',
        participants: cleanParticipants,
        include_my_share_in_expenses: shouldLinkExpense,
        linked_expense_id: linkedExpenseRef ? linkedExpenseRef.id : null,
        status: allSettled ? 'settled' : 'open',
        notes: (payload.notes || '').trim().slice(0, 240),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      return { splitId: splitRef.id };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  toggleSplitParticipantSettled: async (
    splitId: string,
    participantIndex: number
  ): Promise<void> => {
    const uid = requireCurrentUid();
    const splitRef = doc(db, 'users', uid, 'split_expenses', splitId);
    const path = `users/${uid}/split_expenses/${splitId}`;

    try {
      const snap = await getDoc(splitRef);
      if (!snap.exists()) {
        throw new Error('Split expense record not found.');
      }
      const data = snap.data() as Record<string, unknown>;
      const rawParts = Array.isArray(data.participants) ? data.participants : [];
      const updatedParts = rawParts.slice(0, 10).map((p, idx) => {
        const obj = (p || {}) as Record<string, unknown>;
        const prevSettled = Boolean(obj.settled);
        const nextSettled = idx === participantIndex ? !prevSettled : prevSettled;
        return {
          name: clampString(String(obj.name || 'Friend'), 1, 80, 'Friend'),
          share_amount: Math.min(1000000000, Math.max(0, Number(obj.share_amount || 0))),
          settled: nextSettled,
          settled_at: nextSettled ? String(obj.settled_at || getLocalTodayIso()) : null,
        };
      });

      const allSettled = updatedParts.length > 0 && updatedParts.every((p) => p.settled);
      await updateDoc(splitRef, {
        participants: updatedParts,
        status: allSettled ? 'settled' : 'open',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  settleAllForPerson: async (personName: string, splitRecords: SplitExpenseRecord[]): Promise<void> => {
    const uid = requireCurrentUid();
    const targetLower = personName.trim().toLowerCase();
    const batch = writeBatch(db);
    let hasUpdates = false;
    const todayIso = getLocalTodayIso();

    for (const rec of splitRecords) {
      if (rec.status === 'settled') continue;
      let touched = false;
      const updatedParts = rec.participants.slice(0, 10).map((p) => {
        if (!p.settled && (p.name.trim().toLowerCase() === targetLower || (rec.paid_by === 'other' && rec.payer_name.trim().toLowerCase() === targetLower))) {
          touched = true;
          return { ...p, settled: true, settled_at: todayIso };
        }
        return p;
      });
      if (touched) {
        hasUpdates = true;
        const allSettled = updatedParts.every((p) => p.settled);
        batch.update(doc(db, 'users', uid, 'split_expenses', rec.id), {
          participants: updatedParts,
          status: allSettled ? 'settled' : 'open',
          updatedAt: serverTimestamp(),
        });
      }
    }

    if (hasUpdates) {
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/split_expenses`);
      }
    }
  },

  deleteSplitExpense: async (splitId: string, linkedExpenseId?: string | null): Promise<void> => {
    const uid = requireCurrentUid();
    const path = `users/${uid}/split_expenses/${splitId}`;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'users', uid, 'split_expenses', splitId));
      if (linkedExpenseId) {
        batch.delete(doc(db, 'users', uid, 'expenses', linkedExpenseId));
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  // ============================================================================
  // 8E. BULK BANK / UPI STATEMENT IMPORT
  // ============================================================================
  bulkImportTransactions: async (payload: {
    rows: StatementCandidateRow[];
    target: 'personal' | 'household';
    householdId?: string | null;
    actorName?: string;
  }): Promise<{ importedIncomeCount: number; importedExpenseCount: number }> => {
    const uid = requireCurrentUid();
    const selectedRows = payload.rows.filter((r) => r.selected && r.amount > 0);
    if (selectedRows.length === 0) {
      throw new Error('Please select at least one transaction to import.');
    }

    if (payload.target === 'household' && !payload.householdId) {
      throw new Error('No active household found for shared import.');
    }

    const CHUNK_SIZE = 400;
    let importedIncomeCount = 0;
    let importedExpenseCount = 0;

    for (let i = 0; i < selectedRows.length; i += CHUNK_SIZE) {
      const slice = selectedRows.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);

      for (const row of slice) {
        const isIncome = row.type === 'income';
        const sub = isIncome ? 'incomes' : 'expenses';
        const fallbackCat = isIncome ? 'Other income' : 'Other expenses';
        const category = clampString(row.category, 1, 60, fallbackCat);
        const description = clampString(row.description, 1, 200, `${category} statement entry`);
        const amount = Math.min(1000000000, Math.max(0.01, Number(row.amount)));
        const txDate = toValidDateString(row.transaction_date);
        const statementRef = row.reference_id ? row.reference_id.slice(0, 80) : null;

        if (payload.target === 'household' && payload.householdId) {
          const ref = doc(collection(db, 'households', payload.householdId, sub));
          batch.set(ref, {
            householdId: payload.householdId,
            added_by_uid: uid,
            added_by_name: clampString(payload.actorName || 'Member', 1, 100, 'Member'),
            amount,
            category,
            description,
            transaction_date: txDate,
            statement_ref: statementRef,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const ref = doc(collection(db, 'users', uid, sub));
          batch.set(ref, {
            userId: uid,
            amount,
            category,
            description,
            transaction_date: txDate,
            statement_ref: statementRef,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        if (isIncome) importedIncomeCount += 1;
        else importedExpenseCount += 1;
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          payload.target === 'household' && payload.householdId
            ? `households/${payload.householdId}`
            : `users/${uid}`
        );
      }
    }

    return { importedIncomeCount, importedExpenseCount };
  },

  // ============================================================================
  // 9. GOVERNMENT SCHEMES & GEMINI AI ADVISOR (Server Proxy)
  // ============================================================================
  getSchemes: async (): Promise<{ schemes: GovernmentSchemeRecord[] }> => {
    const schemes = await fetchPublicSchemes();
    return { schemes };
  },

  personalizeSchemesAI: async (payload: {
    state?: string;
    ageGroup?: string;
    employmentStatus?: string;
    priorityCategory?: string;
    financialContext?: FinancialContextPayload;
  }): Promise<{
    recommendationText: string;
    sources: { uri: string; title: string }[];
    profileSummaryUsed: string;
  }> => {
    const res = await fetch('/api/schemes/ai-personalize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed with status ${res.status}`);
    }
    return data;
  },

  chatSchemesAI: async (payload: {
    messages: { role: 'user' | 'model'; text: string }[];
    state?: string;
    ageGroup?: string;
    employmentStatus?: string;
    financialContext?: FinancialContextPayload;
  }): Promise<{
    reply: string;
    sources: { uri: string; title: string }[];
  }> => {
    const res = await fetch('/api/schemes/ai-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed with status ${res.status}`);
    }
    return data;
  },
};
