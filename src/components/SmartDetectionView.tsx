import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Check,
  CheckCircle2,
  Code2,
  Edit3,
  EyeOff,
  Lock,
  MessageSquare,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DetectedTransactionDirection,
  DetectedTransactionRecord,
  EXPENSE_CATEGORIES,
  ExpenseRecord,
  HouseholdRecord,
  INCOME_CATEGORIES,
  IncomeRecord,
  NavigationSection,
  SmartDetectionSettings,
  UserProfile,
} from '../types/finance';
import { fomoApi } from '../utils/api';
import { formatINR, formatIndianDate } from '../utils/financeCalculations';
import { StatementImportSection } from './StatementImportSection';

interface SmartDetectionViewProps {
  user: UserProfile;
  settings: SmartDetectionSettings;
  transactions: DetectedTransactionRecord[];
  existingIncomes: IncomeRecord[];
  existingExpenses: ExpenseRecord[];
  activeHousehold: HouseholdRecord | null;
  initialModuleTab?: 'live' | 'import';
  onRefresh: () => Promise<void>;
  onNavigate: (section: NavigationSection) => void;
}

export const SmartDetectionView: React.FC<SmartDetectionViewProps> = ({
  user,
  settings,
  transactions,
  existingIncomes,
  existingExpenses,
  activeHousehold,
  initialModuleTab = 'live',
  onRefresh,
  onNavigate,
}) => {
  const [moduleTab, setModuleTab] = useState<'live' | 'import'>(initialModuleTab);
  useEffect(() => {
    setModuleTab(initialModuleTab);
  }, [initialModuleTab]);
  const [activeTab, setActiveTab] = useState<'pending' | 'confirmed' | 'ignored'>('pending');
  const [customMessage, setCustomMessage] = useState<string>('');
  const [customSourceApp, setCustomSourceApp] = useState<string>('Bank SMS / UPI App');

  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Live notification toast banner for newly detected transaction
  const [latestDetectedPrompt, setLatestDetectedPrompt] =
    useState<DetectedTransactionRecord | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'warning' | 'blocked';
    title: string;
    message: string;
  } | null>(null);

  // Edit & Correct Category Modal state
  const [editingTx, setEditingTx] = useState<DetectedTransactionRecord | null>(null);
  const [editAmount, setEditAmount] = useState<string>('');
  const [editMerchant, setEditMerchant] = useState<string>('');
  const [editDirection, setEditDirection] =
    useState<DetectedTransactionDirection>('outgoing');
  const [editCategory, setEditCategory] = useState<string>('Food');
  const [editDate, setEditDate] = useState<string>('');
  const [editDescription, setEditDescription] = useState<string>('');

  // Android Companion Technical Spec toggle
  const [showAndroidSpec, setShowAndroidSpec] = useState(false);

  const pendingList = transactions.filter((t) => t.status === 'pending');
  const confirmedList = transactions.filter((t) => t.status === 'confirmed');
  const ignoredList = transactions.filter((t) => t.status === 'ignored');

  const handleToggleSetting = async (
    key: keyof SmartDetectionSettings,
    value: boolean
  ) => {
    setIsUpdatingSettings(true);
    setFeedbackBanner(null);
    try {
      await fomoApi.updateSmartDetectionSettings({ [key]: value });
      await onRefresh();
    } catch (err) {
      setFeedbackBanner({
        type: 'warning',
        title: 'Failed to update setting',
        message: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setIsUpdatingSettings(false);
    }
  };

  const handleSimulateDetection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customMessage.trim()) return;

    setIsSimulating(true);
    setFeedbackBanner(null);
    setLatestDetectedPrompt(null);

    try {
      const res = await fomoApi.simulateSmartDetection({
        raw_message: customMessage.trim(),
        source_app: customSourceApp.trim() || 'Bank SMS / UPI App',
      });
      await onRefresh();
      setLatestDetectedPrompt(res.detected);
      setCustomMessage('');
      setActiveTab('pending');
      setFeedbackBanner({
        type: 'success',
        title: 'Potential Transaction Detected',
        message: `Extracted ${formatINR(res.detected.amount)} (${res.detected.direction.toUpperCase()}) at ${res.detected.merchant_or_sender} via ${res.detected.payment_method}. Review and confirm below to record it.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not parse message.';
      const isBlockedOtp =
        msg.toLowerCase().includes('otp') || msg.toLowerCase().includes('privacy guard');
      setFeedbackBanner({
        type: isBlockedOtp ? 'blocked' : 'warning',
        title: isBlockedOtp
          ? 'On-Device Privacy Guard Blocked Sensitive Message'
          : 'Detection Notice',
        message: msg,
      });
    } finally {
      setIsSimulating(false);
    }
  };

  const handleConfirmTransaction = async (tx: DetectedTransactionRecord) => {
    setProcessingId(tx.id);
    setFeedbackBanner(null);
    try {
      const res = await fomoApi.confirmDetectedTransaction(tx.id);
      if (latestDetectedPrompt?.id === tx.id) {
        setLatestDetectedPrompt(null);
      }
      await onRefresh();
      setFeedbackBanner({
        type: 'success',
        title: 'Transaction Confirmed & Added to Ledger',
        message: `${formatINR(tx.amount)} (${tx.merchant_or_sender}) was added to your ${
          res.linkedType === 'expense' ? 'Expenses' : 'Income'
        } ledger. Dashboard totals, budgets, charts, and insights have been automatically updated.`,
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'warning',
        title: 'Confirmation Failed',
        message: err instanceof Error ? err.message : 'Unable to confirm transaction.',
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleIgnoreTransaction = async (tx: DetectedTransactionRecord) => {
    setProcessingId(tx.id);
    setFeedbackBanner(null);
    try {
      await fomoApi.ignoreDetectedTransaction(tx.id);
      if (latestDetectedPrompt?.id === tx.id) {
        setLatestDetectedPrompt(null);
      }
      await onRefresh();
      setFeedbackBanner({
        type: 'warning',
        title: 'Transaction Ignored',
        message: `${tx.merchant_or_sender} (${formatINR(tx.amount)}) was moved to Ignored and will not affect your financial totals.`,
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'warning',
        title: 'Action Failed',
        message: err instanceof Error ? err.message : 'Unable to ignore transaction.',
      });
    } finally {
      setProcessingId(null);
    }
  };

  const openEditModal = (tx: DetectedTransactionRecord) => {
    setEditingTx(tx);
    setEditAmount(String(tx.amount));
    setEditMerchant(tx.merchant_or_sender);
    setEditDirection(tx.direction);
    setEditCategory(tx.suggested_category);
    setEditDate(tx.transaction_date);
    setEditDescription(
      `${tx.merchant_or_sender} (${tx.payment_method} Ref: ${tx.reference_id})`
    );
  };

  const handleDirectionChangeInEdit = (newDir: DetectedTransactionDirection) => {
    setEditDirection(newDir);
    if (newDir === 'outgoing') {
      if (!EXPENSE_CATEGORIES.includes(editCategory as never)) {
        setEditCategory('Food');
      }
    } else {
      if (!INCOME_CATEGORIES.includes(editCategory as never)) {
        setEditCategory('Other Income');
      }
    }
  };

  const handleSaveEditedAndConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    const numericAmount = Number(editAmount);
    if (!numericAmount || numericAmount <= 0) return;

    setProcessingId(editingTx.id);
    try {
      const res = await fomoApi.confirmDetectedTransaction(editingTx.id, {
        amount: numericAmount,
        merchant_or_sender: editMerchant.trim() || editingTx.merchant_or_sender,
        category: editCategory,
        direction: editDirection,
        transaction_date: editDate,
        description: editDescription.trim(),
      });
      if (latestDetectedPrompt?.id === editingTx.id) {
        setLatestDetectedPrompt(null);
      }
      setEditingTx(null);
      await onRefresh();
      setFeedbackBanner({
        type: 'success',
        title: 'Edited Transaction Confirmed & Saved',
        message: `${formatINR(numericAmount)} under category "${editCategory}" was saved to your ${
          res.linkedType === 'expense' ? 'Expenses' : 'Income'
        } section.`,
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'warning',
        title: 'Could not save transaction',
        message: err instanceof Error ? err.message : 'Please check your inputs.',
      });
    } finally {
      setProcessingId(null);
    }
  };

  const getDirectionBadge = (direction: DetectedTransactionDirection) => {
    if (direction === 'outgoing') {
      return {
        label: 'Outgoing Payment · Expense',
        bg: 'bg-[#9E3529]/20 text-[#DF7366]',
        icon: ArrowDownRight,
      };
    }
    if (direction === 'refund') {
      return {
        label: 'Refund Credit · Income',
        bg: 'bg-[#2B6145]/20 text-[#63A681]',
        icon: RefreshCw,
      };
    }
    return {
      label: 'Incoming Credit · Income',
      bg: 'bg-[#2B6145]/20 text-[#63A681]',
      icon: ArrowUpRight,
    };
  };

  const displayedList =
    activeTab === 'pending'
      ? pendingList
      : activeTab === 'confirmed'
      ? confirmedList
      : ignoredList;

  return (
    <div className="space-y-7 pb-12">
      {/* Header & Android Companion Architecture Notice */}
      <div className="bg-[#201E1B] rounded-[32px] p-6 sm:p-7 border border-[#DED6CA]/10 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-display font-bold text-[#D48262]">
              <Smartphone className="w-3.5 h-3.5" />
              <span>Android Companion Module</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#DED6CA]">
              FOMO Smart Transaction Detection
            </h1>
            <p className="text-xs sm:text-sm text-[#B3AAA0] max-w-3xl leading-relaxed">
              Detect potential outgoing payments, incoming credits, and refunds from supported
              Indian bank SMS alerts and UPI app notifications—while keeping you in 100% control of
              every transaction before it touches your ledger.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start">
            <div className="flex items-center gap-1 p-1 bg-[#181614] rounded-full border border-[#DED6CA]/12">
              <button
                type="button"
                onClick={() => setModuleTab('live')}
                className={`px-3.5 py-2 rounded-full text-xs font-display font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  moduleTab === 'live'
                    ? 'bg-[#A35233] text-[#F0E9DF]'
                    : 'text-[#B3AAA0] hover:text-[#DED6CA]'
                }`}
              >
                SMS & UPI Queue ({pendingList.length})
              </button>
              <button
                type="button"
                onClick={() => setModuleTab('import')}
                className={`px-3.5 py-2 rounded-full text-xs font-display font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  moduleTab === 'import'
                    ? 'bg-[#A35233] text-[#F0E9DF]'
                    : 'text-[#B3AAA0] hover:text-[#DED6CA]'
                }`}
              >
                Bulk CSV / PDF Import
              </button>
            </div>

            {moduleTab === 'live' && (
              <button
                type="button"
                onClick={() => setShowAndroidSpec(!showAndroidSpec)}
                className="px-4 py-2.5 rounded-full bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] border border-[#DED6CA]/15 text-xs font-display font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Code2 className="w-4 h-4 text-[#D48262]" />
                <span>{showAndroidSpec ? 'Hide Android Architecture' : 'Android Companion Spec'}</span>
              </button>
            )}
          </div>
        </div>

        {moduleTab === 'live' && (
        <>
        {/* Web vs. Native Android Explanation Notice */}
        <div className="p-4 rounded-2xl bg-[#2A2622] border border-[#D48262]/25 flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-[#A35233] text-[#F0E9DF] flex items-center justify-center shrink-0 mt-0.5">
            <Shield className="w-4 h-4" />
          </div>
          <div className="space-y-1 text-xs text-[#DED6CA]">
            <p className="font-display font-bold">
              Android Companion Integration & Browser Note
            </p>
            <p className="text-[#B3AAA0] leading-relaxed">
              Web browsers cannot directly access your Android SMS inbox or system notification
              tray. On Android, this module connects to the{' '}
              <span className="font-semibold text-[#DED6CA]">
                FOMO Android Companion Service
              </span>{' '}
              (using Android&apos;s <code className="font-mono-num">NotificationListenerService</code>{' '}
              and on-device filtering). Here on the web, your review queue starts completely clean
              and you can paste any payment alert text below to parse and record it.
            </p>
          </div>
        </div>

        {/* Collapsible Native Android Companion Kotlin Specification */}
        {showAndroidSpec && (
          <div className="p-5 rounded-3xl bg-[#12110F] text-[#DED6CA] space-y-3 border border-[#DED6CA]/12">
            <div className="flex items-center justify-between">
              <span className="text-xs font-display font-bold text-[#DED6CA]">
                Android Companion Architecture (On-Device NotificationListenerService → Cloud Firestore)
              </span>
              <span className="text-[11px] font-mono-num text-[#D48262]">
                Google Play Policy Compliant
              </span>
            </div>
            <p className="text-xs text-[#B3AAA0] leading-relaxed">
              1. The Android companion listens only to whitelisted banking/UPI package names
              (<code className="font-mono-num">com.google.android.apps.nbu.paisa.user</code>,{' '}
              <code className="font-mono-num">com.phonepe.app</code>,{' '}
              <code className="font-mono-num">net.one97.paytm</code>, and verified bank SMS
              headers). 2. Messages containing OTPs, MPINs, or passwords are discarded immediately
              in memory on-device. 3. Only structured transaction candidates are queued for your
              explicit confirmation.
            </p>
            <pre className="text-[11px] font-mono-num bg-[#11100E] border border-[#DED6CA]/10 p-3.5 rounded-2xl overflow-x-auto text-[#DED6CA]">
{`// Android Companion On-Device Filter & REST Sync
class FomoTransactionNotificationService : NotificationListenerService() {
    override fun onNotificationPosted(sbn: StatusBarNotification) {
        val text = sbn.notification.extras.getCharSequence(Notification.EXTRA_TEXT)?.toString() ?: return
        if (OnDevicePrivacyGuard.isOtpOrSensitive(text)) return // Immediately drop OTPs on-device
        val candidate = OnDeviceIndianBankParser.parse(text, sbn.packageName) ?: return
        FomoLocalNotificationPrompt.askUserToConfirm(applicationContext, candidate)
    }
}`}
            </pre>
          </div>
        )}
        </>
        )}
      </div>

      {moduleTab === 'import' ? (
        <StatementImportSection
          user={user}
          existingIncomes={existingIncomes}
          existingExpenses={existingExpenses}
          existingDetections={transactions}
          activeHousehold={activeHousehold}
          onRefresh={onRefresh}
        />
      ) : (
        <>

      {/* Live Interactive Notification Prompt Banner when a new transaction is detected */}
      {latestDetectedPrompt && latestDetectedPrompt.status === 'pending' && (
        <div
          data-testid="detected-notification-prompt"
          className="bg-[#12110F] text-[#DED6CA] rounded-[28px] p-5 sm:p-6 shadow-xl border-2 border-[#A35233] flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#A35233] text-[#F0E9DF] flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-display font-bold uppercase tracking-wider text-[#B3AAA0]">
                  New Payment Notification Detected
                </span>
                <span className="text-[11px] font-mono-num text-[#D48262] bg-[#2A2622] px-2 py-0.5 rounded-full">
                  {latestDetectedPrompt.payment_method}
                </span>
              </div>
              <p className="text-base font-display font-extrabold">
                Add {formatINR(latestDetectedPrompt.amount)} at{' '}
                {latestDetectedPrompt.merchant_or_sender} to your{' '}
                {latestDetectedPrompt.direction === 'outgoing' ? 'Expenses' : 'Income'}?
              </p>
              <p className="text-xs text-[#948C82]">
                Suggested Category:{' '}
                <span className="font-semibold text-[#DED6CA]">
                  {latestDetectedPrompt.suggested_category}
                </span>{' '}
                · Ref: {latestDetectedPrompt.reference_id} · {latestDetectedPrompt.source_app}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={processingId === latestDetectedPrompt.id}
              onClick={() => handleConfirmTransaction(latestDetectedPrompt)}
              className="px-4 py-2.5 rounded-full bg-[#2B6145] hover:bg-[#235039] text-[#EEF2EE] text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Confirm & Save</span>
            </button>
            <button
              type="button"
              onClick={() => openEditModal(latestDetectedPrompt)}
              className="px-3.5 py-2.5 rounded-full bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] border border-[#DED6CA]/15 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Category</span>
            </button>
            <button
              type="button"
              disabled={processingId === latestDetectedPrompt.id}
              onClick={() => handleIgnoreTransaction(latestDetectedPrompt)}
              className="px-3.5 py-2.5 rounded-full bg-[#9E3529]/25 hover:bg-[#9E3529] text-[#DF7366] hover:text-[#F0E9DF] text-xs font-semibold cursor-pointer"
            >
              Ignore
            </button>
          </div>
        </div>
      )}

      {/* Status / Privacy Guard Feedback Alert */}
      {feedbackBanner && (
        <div
          data-testid="smart-detection-feedback"
          className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
            feedbackBanner.type === 'success'
              ? 'bg-[#2B6145]/20 border-[#63A681]/30 text-[#DED6CA]'
              : feedbackBanner.type === 'blocked'
              ? 'bg-[#9E3529]/20 border-[#DF7366]/35 text-[#DED6CA]'
              : 'bg-[#B57630]/18 border-[#D49653]/35 text-[#DED6CA]'
          }`}
        >
          <div className="flex items-start gap-3">
            {feedbackBanner.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-[#63A681] shrink-0 mt-0.5" />
            ) : feedbackBanner.type === 'blocked' ? (
              <ShieldAlert className="w-5 h-5 text-[#DF7366] shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-[#D49653] shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5 text-xs">
              <p className="font-display font-bold">{feedbackBanner.title}</p>
              <p className="text-[#B3AAA0] leading-relaxed">{feedbackBanner.message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-xs text-[#948C82] hover:text-[#DED6CA] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Grid: 1) User Controls & Android Permissions  2) Android Notification & SMS Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 5 Cols: User Controls, Android Permissions & Privacy Protections */}
        <div className="lg:col-span-5 bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-display font-extrabold text-[#DED6CA]">
                  Detection Controls & Permissions
                </h2>
                <p className="text-xs text-[#948C82]">
                  Grant or revoke simulated Android companion permissions at any time
                </p>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-display font-bold ${
                  settings.enabled
                    ? 'bg-[#2B6145]/20 text-[#63A681]'
                    : 'bg-[#2A2622] text-[#948C82]'
                }`}
              >
                {settings.enabled ? 'Active' : 'Paused'}
              </span>
            </div>

            {/* Control Toggles */}
            <div className="space-y-3">
              {/* 1. Master Toggle */}
              <div className="p-3.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/10 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-display font-bold text-[#DED6CA]">
                    Smart Transaction Detection
                  </p>
                  <p className="text-[11px] text-[#948C82]">
                    Master switch for queuing incoming bank & UPI alerts
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.enabled}
                  data-testid="toggle-smart-detection-enabled"
                  disabled={isUpdatingSettings}
                  onClick={() => handleToggleSetting('enabled', !settings.enabled)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-display font-bold transition-colors cursor-pointer ${
                    settings.enabled
                      ? 'bg-[#A35233] text-[#F0E9DF]'
                      : 'bg-[#2A2622] text-[#DED6CA] border border-[#DED6CA]/15'
                  }`}
                >
                  {settings.enabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              {/* 2. Android Bank SMS Permission */}
              <div className="p-3.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/10 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-display font-bold text-[#DED6CA]">
                    Android SMS Permission (READ_SMS)
                  </p>
                  <p className="text-[11px] text-[#948C82]">
                    Detect alerts from 6-character Indian bank sender IDs (HDFCBK, SBIINB)
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isUpdatingSettings}
                  onClick={() =>
                    handleToggleSetting(
                      'sms_permission_granted',
                      !settings.sms_permission_granted
                    )
                  }
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    settings.sms_permission_granted
                      ? 'bg-[#2B6145] text-[#EEF2EE]'
                      : 'bg-[#9E3529]/20 text-[#DF7366]'
                  }`}
                >
                  {settings.sms_permission_granted ? 'Granted' : 'Revoked'}
                </button>
              </div>

              {/* 3. Android UPI Notification Listener Permission */}
              <div className="p-3.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/10 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-display font-bold text-[#DED6CA]">
                    UPI App Notifications Permission
                  </p>
                  <p className="text-[11px] text-[#948C82]">
                    Detect payment alerts from GPay, PhonePe, Paytm & BHIM
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isUpdatingSettings}
                  onClick={() =>
                    handleToggleSetting(
                      'notification_listener_granted',
                      !settings.notification_listener_granted
                    )
                  }
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    settings.notification_listener_granted
                      ? 'bg-[#2B6145] text-[#EEF2EE]'
                      : 'bg-[#9E3529]/20 text-[#DF7366]'
                  }`}
                >
                  {settings.notification_listener_granted ? 'Granted' : 'Revoked'}
                </button>
              </div>

              {/* 4. On-Device OTP & Password Blocker */}
              <div className="p-3.5 rounded-2xl bg-[#2A2622] border border-[#DED6CA]/12 flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#63A681] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-display font-bold text-[#DED6CA]">
                      Strict OTP & Personal SMS Exclusion
                    </p>
                    <p className="text-[11px] text-[#B3AAA0]">
                      Never collect OTPs, MPINs, passwords, or private conversations
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-display font-bold text-[#63A681] shrink-0">
                  Always Enforced
                </span>
              </div>
            </div>
          </div>

          {/* Privacy Guarantee Footer */}
          <div className="p-4 rounded-2xl bg-[#181614] border border-[#DED6CA]/10 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-display font-bold text-[#DED6CA]">
              <ShieldCheck className="w-4 h-4 text-[#63A681]" />
              <span>Zero Auto-Recording & On-Device Privacy</span>
            </div>
            <p className="text-[11px] text-[#948C82] leading-relaxed">
              FOMO never records any transaction without your confirmation, never uploads full SMS
              conversations to the backend, and masks account numbers before queuing.
            </p>
          </div>
        </div>

        {/* Right 7 Cols: Paste Bank SMS / UPI Notification Parser */}
        <div className="lg:col-span-7 bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10 flex flex-col space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold text-[#D48262]">
                  On-Device Message Parser
                </span>
                <h2 className="text-lg font-display font-extrabold text-[#DED6CA]">
                  Parse Bank SMS or UPI Notification
                </h2>
              </div>
              <span className="text-[11px] font-mono-num bg-[#181614] px-3 py-1 rounded-full border border-[#DED6CA]/12 text-[#B3AAA0]">
                Extracts ₹ Amount · Merchant · Method · UTR · Category
              </span>
            </div>

            <p className="text-xs text-[#B3AAA0]">
              Paste a bank transaction alert or UPI payment notification below to extract structured
              details, prevent duplicates, and automatically block OTP or sensitive security
              messages.
            </p>
          </div>

          <form onSubmit={handleSimulateDetection} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#DED6CA] mb-1">
                  Source App / SMS Sender
                </label>
                <input
                  type="text"
                  value={customSourceApp}
                  onChange={(e) => setCustomSourceApp(e.target.value)}
                  placeholder="e.g. HDFC Bank SMS, Google Pay"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-xs text-[#DED6CA] placeholder:text-[#948C82] focus:outline-none focus:border-[#D48262]"
                />
              </div>
              <div className="flex items-end">
                <div className="w-full p-2.5 rounded-2xl bg-[#2A2622] border border-[#DED6CA]/12 text-[11px] text-[#B3AAA0]">
                  Duplicate Guard active: identical UTR reference numbers or same-day merchant
                  amounts are automatically prevented.
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="simulated-sms-input"
                className="block text-xs font-semibold text-[#DED6CA] mb-1"
              >
                Bank SMS or UPI Notification Text
              </label>
              <textarea
                id="simulated-sms-input"
                rows={4}
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                placeholder="Paste a bank debit/credit SMS or UPI payment alert here..."
                className="w-full p-3.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-xs font-mono-num text-[#DED6CA] placeholder:text-[#948C82] focus:outline-none focus:border-[#D48262]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-[#948C82] flex items-center gap-1.5">
                <EyeOff className="w-3.5 h-3.5 text-[#D48262]" />
                <span>OTPs & personal texts are rejected before database storage</span>
              </span>

              <button
                type="submit"
                data-testid="simulate-detection-btn"
                disabled={isSimulating || !settings.enabled || !customMessage.trim()}
                className="px-5 py-2.5 rounded-full bg-[#A35233] hover:bg-[#8C452A] disabled:opacity-50 text-[#F0E9DF] text-xs font-display font-bold flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {isSimulating ? 'Running On-Device Parser...' : 'Parse & Queue Transaction'}
                </span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Detected Transactions Queue: Pending Review | Previously Confirmed | Ignored */}
      <div className="bg-[#201E1B] rounded-[32px] p-6 sm:p-7 border border-[#DED6CA]/10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DED6CA]/10 pb-4">
          <div>
            <h2 className="text-xl font-display font-extrabold text-[#DED6CA]">
              Detected Transactions Queue
            </h2>
            <p className="text-xs text-[#948C82]">
              Review extracted details, edit suggested categories, and confirm to update your FOMO
              ledger
            </p>
          </div>

          {/* Queue Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('pending')}
              data-testid="tab-pending-detections"
              className={`px-4 py-2 rounded-full text-xs font-display font-bold transition-colors cursor-pointer ${
                activeTab === 'pending'
                  ? 'bg-[#A35233] text-[#F0E9DF]'
                  : 'bg-[#2A2622] text-[#DED6CA] hover:bg-[#35302B]'
              }`}
            >
              Awaiting Confirmation ({pendingList.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('confirmed')}
              data-testid="tab-confirmed-detections"
              className={`px-4 py-2 rounded-full text-xs font-display font-bold transition-colors cursor-pointer ${
                activeTab === 'confirmed'
                  ? 'bg-[#2B6145] text-[#EEF2EE]'
                  : 'bg-[#2A2622] text-[#DED6CA] hover:bg-[#35302B]'
              }`}
            >
              Previously Confirmed ({confirmedList.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('ignored')}
              data-testid="tab-ignored-detections"
              className={`px-4 py-2 rounded-full text-xs font-display font-bold transition-colors cursor-pointer ${
                activeTab === 'ignored'
                  ? 'bg-[#35302B] text-[#DED6CA] border border-[#DED6CA]/20'
                  : 'bg-[#2A2622] text-[#DED6CA] hover:bg-[#35302B]'
              }`}
            >
              Ignored ({ignoredList.length})
            </button>
          </div>
        </div>

        {/* Transaction Cards */}
        {displayedList.length > 0 ? (
          <div className="space-y-4">
            {displayedList.map((tx) => {
              const badge = getDirectionBadge(tx.direction);
              const BadgeIcon = badge.icon;
              return (
                <div
                  key={tx.id}
                  data-testid={`detected-tx-card-${tx.id}`}
                  className="p-5 rounded-3xl bg-[#181614] border border-[#DED6CA]/10 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                >
                  <div className="space-y-2.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-display font-bold flex items-center gap-1.5 ${badge.bg}`}
                      >
                        <BadgeIcon className="w-3.5 h-3.5" />
                        <span>{badge.label}</span>
                      </span>

                      <span className="px-3 py-1 rounded-full bg-[#201E1B] text-[#DED6CA] text-xs font-semibold border border-[#DED6CA]/12">
                        Category: <strong className="text-[#D48262]">{tx.suggested_category}</strong>
                      </span>

                      <span className="px-2.5 py-1 rounded-full bg-[#2A2622] text-[#DED6CA] text-[11px] font-mono-num font-semibold">
                        {tx.payment_method}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-baseline justify-between gap-4">
                      <div>
                        <h3 className="text-lg font-display font-extrabold text-[#DED6CA]">
                          {tx.merchant_or_sender}
                        </h3>
                        <p className="text-xs text-[#948C82]">
                          {formatIndianDate(tx.transaction_date)} ({tx.transaction_datetime}) · Ref/UTR:{' '}
                          <span className="font-mono-num font-semibold text-[#DED6CA]">
                            {tx.reference_id}
                          </span>{' '}
                          · Source: {tx.source_app}
                        </p>
                      </div>

                      <p
                        className={`text-2xl font-display font-extrabold font-mono-num ${
                          tx.direction === 'outgoing' ? 'text-[#DF7366]' : 'text-[#63A681]'
                        }`}
                      >
                        {tx.direction === 'outgoing' ? '-' : '+'}
                        {formatINR(tx.amount)}
                      </p>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[#201E1B] border border-[#DED6CA]/10 text-[11px] font-mono-num text-[#B3AAA0] flex items-center gap-2">
                      <MessageSquare className="w-3.5 h-3.5 text-[#D48262] shrink-0" />
                      <span className="truncate">{tx.sanitized_snippet}</span>
                    </div>
                  </div>

                  {/* Action Buttons for Pending vs Confirmed vs Ignored */}
                  {tx.status === 'pending' ? (
                    <div className="flex flex-wrap lg:flex-col items-stretch gap-2 shrink-0 lg:w-48">
                      <button
                        type="button"
                        data-testid={`confirm-detected-btn-${tx.id}`}
                        disabled={processingId === tx.id}
                        onClick={() => handleConfirmTransaction(tx)}
                        className="px-4 py-2.5 rounded-2xl bg-[#2B6145] hover:bg-[#235039] text-[#EEF2EE] text-xs font-display font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        <span>
                          Confirm & Add to {tx.direction === 'outgoing' ? 'Expenses' : 'Income'}
                        </span>
                      </button>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          data-testid={`edit-detected-btn-${tx.id}`}
                          onClick={() => openEditModal(tx)}
                          className="px-3 py-2 rounded-xl bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] border border-[#DED6CA]/15 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          data-testid={`ignore-detected-btn-${tx.id}`}
                          disabled={processingId === tx.id}
                          onClick={() => handleIgnoreTransaction(tx)}
                          className="px-3 py-2 rounded-xl bg-[#9E3529]/20 hover:bg-[#9E3529]/30 text-[#DF7366] border border-[#DF7366]/20 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Ignore</span>
                        </button>
                      </div>
                    </div>
                  ) : tx.status === 'confirmed' ? (
                    <div className="flex flex-col items-end justify-center gap-2 shrink-0">
                      <span className="px-3.5 py-1.5 rounded-full bg-[#2B6145]/20 text-[#63A681] text-xs font-display font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          Saved to {tx.linked_record_type === 'expense' ? 'Expenses' : 'Income'}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(tx.linked_record_type === 'expense' ? 'expenses' : 'income')
                        }
                        className="text-xs font-semibold text-[#D48262] hover:underline cursor-pointer"
                      >
                        View in Ledger →
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-3 py-1.5 rounded-full bg-[#2A2622] text-[#948C82] text-xs font-semibold">
                        Ignored · Not Recorded
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-10 text-center rounded-3xl bg-[#181614] border border-[#DED6CA]/10 space-y-2">
            <p className="text-base font-display font-bold text-[#DED6CA]">
              {activeTab === 'pending'
                ? 'No pending detected transactions'
                : activeTab === 'confirmed'
                ? 'No confirmed smart transactions yet'
                : 'No ignored transactions'}
            </p>
            <p className="text-xs text-[#948C82] max-w-md mx-auto">
              {activeTab === 'pending'
                ? 'Paste a bank SMS or UPI notification above or sync via the Android Companion service to review detected transactions.'
                : 'Confirm a pending transaction to automatically add it to your income or expense ledger.'}
            </p>
          </div>
        )}
      </div>

      {/* Edit & Correct Category Modal */}
      {editingTx && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#0C0B0A]/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-[#201E1B] w-full max-w-lg rounded-[32px] p-6 sm:p-7 border border-[#DED6CA]/15 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-[#D48262]">
                  Review & Customize Before Saving
                </span>
                <h3 className="text-xl font-display font-extrabold text-[#DED6CA]">
                  Edit Detected Transaction
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="p-2 rounded-full bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedAndConfirm} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#DED6CA] mb-1">
                    Transaction Type
                  </label>
                  <select
                    value={editDirection}
                    onChange={(e) =>
                      handleDirectionChangeInEdit(
                        e.target.value as DetectedTransactionDirection
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-xs text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                  >
                    <option value="outgoing">Outgoing Payment (Expense)</option>
                    <option value="incoming">Incoming Payment (Income)</option>
                    <option value="refund">Refund Credit (Income)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#DED6CA] mb-1">
                    Amount (₹ INR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-xs font-mono-num font-bold text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#DED6CA] mb-1">
                    Merchant or Recipient
                  </label>
                  <input
                    type="text"
                    required
                    value={editMerchant}
                    onChange={(e) => setEditMerchant(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-xs text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#DED6CA] mb-1">
                    Category ({editDirection === 'outgoing' ? 'Expense' : 'Income'})
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-xs text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                  >
                    {(editDirection === 'outgoing'
                      ? EXPENSE_CATEGORIES
                      : INCOME_CATEGORIES
                    ).map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#DED6CA] mb-1">
                    Transaction Date
                  </label>
                  <input
                    type="date"
                    required
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-xs text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#DED6CA] mb-1">
                    Ledger Note / Reference
                  </label>
                  <input
                    type="text"
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-xs text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingTx(null)}
                  className="px-4 py-2.5 rounded-full bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] border border-[#DED6CA]/12 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-full bg-[#2B6145] hover:bg-[#235039] text-[#EEF2EE] text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Confirm & Save to Ledger</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};
