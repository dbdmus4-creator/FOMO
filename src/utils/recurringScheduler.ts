import {
  RecurringFrequency,
  RecurringReminderItem,
  RecurringRuleRecord,
} from '../types/finance';

export const FREQUENCY_LABELS: Record<RecurringFrequency, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  biweekly: 'Every 2 Weeks',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
};

export const REMINDER_LEAD_OPTIONS: { value: 0 | 1 | 3 | 7; label: string }[] = [
  { value: 0, label: 'On due date' },
  { value: 1, label: '1 day before' },
  { value: 3, label: '3 days before' },
  { value: 7, label: '7 days before' },
];

export function getLocalTodayIso(referenceNow = new Date()): string {
  const y = referenceNow.getFullYear();
  const m = String(referenceNow.getMonth() + 1).padStart(2, '0');
  const d = String(referenceNow.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoParts(dateStr: string): { year: number; month: number; day: number } {
  const [yStr, mStr, dStr] = (dateStr || '').split('-');
  const now = new Date();
  const year = Number(yStr) || now.getFullYear();
  const month = Math.min(12, Math.max(1, Number(mStr) || now.getMonth() + 1));
  const maxDay = new Date(year, month, 0).getDate();
  const day = Math.min(maxDay, Math.max(1, Number(dStr) || 1));
  return { year, month, day };
}

export function formatIsoParts(year: number, month: number, day: number): string {
  const maxDay = new Date(year, month, 0).getDate();
  const safeDay = Math.min(maxDay, Math.max(1, day));
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

export function addDaysIso(dateStr: string, days: number): string {
  const { year, month, day } = parseIsoParts(dateStr);
  const dt = new Date(year, month - 1, day + days);
  return getLocalTodayIso(dt);
}

export function diffDaysIso(fromDateStr: string, toDateStr: string): number {
  const a = parseIsoParts(fromDateStr);
  const b = parseIsoParts(toDateStr);
  const utcA = Date.UTC(a.year, a.month - 1, a.day);
  const utcB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((utcB - utcA) / (1000 * 60 * 60 * 24));
}

export function advanceRecurringDate(
  currentDateStr: string,
  frequency: RecurringFrequency,
  anchorDayOfMonth: number
): string {
  const { year, month, day } = parseIsoParts(currentDateStr);
  const anchorDay = Math.min(31, Math.max(1, anchorDayOfMonth || day));

  switch (frequency) {
    case 'daily':
      return addDaysIso(currentDateStr, 1);
    case 'weekly':
      return addDaysIso(currentDateStr, 7);
    case 'biweekly':
      return addDaysIso(currentDateStr, 14);
    case 'monthly': {
      const totalMonths = year * 12 + (month - 1) + 1;
      const nextYear = Math.floor(totalMonths / 12);
      const nextMonth = (totalMonths % 12) + 1;
      return formatIsoParts(nextYear, nextMonth, anchorDay);
    }
    case 'quarterly': {
      const totalMonths = year * 12 + (month - 1) + 3;
      const nextYear = Math.floor(totalMonths / 12);
      const nextMonth = (totalMonths % 12) + 1;
      return formatIsoParts(nextYear, nextMonth, anchorDay);
    }
    case 'yearly':
      return formatIsoParts(year + 1, month, anchorDay);
    default:
      return formatIsoParts(year, month + 1, anchorDay);
  }
}

export function computeUpcomingRecurringReminders(
  rules: RecurringRuleRecord[],
  todayIso = getLocalTodayIso()
): RecurringReminderItem[] {
  const reminders: RecurringReminderItem[] = [];

  for (const rule of rules) {
    // 1. Due items queued in confirm mode always surface first
    for (const dueDate of rule.pending_due_dates || []) {
      reminders.push({
        id: `confirm-${rule.id}-${dueDate}`,
        rule,
        dueDate,
        daysUntil: diffDaysIso(todayIso, dueDate),
        kind: 'due_confirmation',
      });
    }

    // 2. Upcoming active schedule within its configured reminder lead window
    if (rule.status === 'active') {
      const daysUntil = diffDaysIso(todayIso, rule.next_due_date);
      const withinLeadWindow =
        daysUntil >= 0 && daysUntil <= Number(rule.reminder_days_before ?? 3);
      const alreadyPending = (rule.pending_due_dates || []).includes(rule.next_due_date);
      const beforeEnd = !rule.end_date || rule.next_due_date <= rule.end_date;

      if (withinLeadWindow && !alreadyPending && beforeEnd) {
        reminders.push({
          id: `upcoming-${rule.id}-${rule.next_due_date}`,
          rule,
          dueDate: rule.next_due_date,
          daysUntil,
          kind: 'upcoming_reminder',
        });
      }
    }
  }

  return reminders.sort((a, b) => {
    if (a.kind !== b.kind) {
      return a.kind === 'due_confirmation' ? -1 : 1;
    }
    return a.dueDate.localeCompare(b.dueDate);
  });
}

const NOTIFIED_CACHE_KEY = 'fomo_notified_recurring_v1';

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

export function triggerRecurringBrowserNotifications(
  reminders: RecurringReminderItem[],
  enabledInProfile = true
): number {
  if (!enabledInProfile || !isBrowserNotificationSupported()) return 0;
  if (Notification.permission !== 'granted' || reminders.length === 0) return 0;

  let notifiedKeys: string[] = [];
  try {
    const raw = window.localStorage.getItem(NOTIFIED_CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) {
      notifiedKeys = parsed.filter((x): x is string => typeof x === 'string');
    }
  } catch {
    notifiedKeys = [];
  }

  const seenSet = new Set(notifiedKeys);
  let sentCount = 0;

  for (const item of reminders) {
    const key = `${item.rule.id}:${item.dueDate}:${item.kind}`;
    if (seenSet.has(key)) continue;

    const timingText =
      item.daysUntil < 0
        ? `Overdue by ${Math.abs(item.daysUntil)} day${Math.abs(item.daysUntil) === 1 ? '' : 's'}`
        : item.daysUntil === 0
        ? 'Due today'
        : `Due in ${item.daysUntil} day${item.daysUntil === 1 ? '' : 's'}`;

    const actionVerb =
      item.kind === 'due_confirmation'
        ? 'Needs your confirmation'
        : item.rule.execution_mode === 'auto'
        ? 'Auto-posts on due date'
        : 'Upcoming recurring item';

    const title = `${item.rule.type === 'income' ? 'Recurring Income' : 'Recurring Expense'}: ${
      item.rule.description
    }`;
    const body = `₹${Number(item.rule.amount).toLocaleString('en-IN')} · ${timingText} · ${actionVerb}`;

    try {
      new Notification(title, {
        body,
        tag: key,
      });
      seenSet.add(key);
      sentCount += 1;
    } catch {
      // Ignore browser notification errors in restricted contexts
    }
  }

  if (sentCount > 0) {
    try {
      const trimmed = Array.from(seenSet).slice(-100);
      window.localStorage.setItem(NOTIFIED_CACHE_KEY, JSON.stringify(trimmed));
    } catch {
      // ignore storage quota errors
    }
  }

  return sentCount;
}
