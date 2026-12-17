import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  FileSpreadsheet,
  FileText,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DetectedTransactionRecord,
  EXPENSE_CATEGORIES,
  ExpenseRecord,
  HouseholdRecord,
  INCOME_CATEGORIES,
  IncomeRecord,
  StatementCandidateRow,
  StatementParseResult,
  UserProfile,
} from '../types/finance';
import { fomoApi } from '../utils/api';
import { formatINR, formatIndianDate } from '../utils/financeCalculations';
import {
  parseCsvStatementText,
  parsePdfStatementFile,
  parsePlainStatementText,
  SAMPLE_INDIAN_BANK_CSV,
} from '../utils/statementParser';

interface StatementImportSectionProps {
  user: UserProfile;
  existingIncomes: IncomeRecord[];
  existingExpenses: ExpenseRecord[];
  existingDetections: DetectedTransactionRecord[];
  activeHousehold: HouseholdRecord | null;
  onRefresh: () => Promise<void>;
}

export const StatementImportSection: React.FC<StatementImportSectionProps> = ({
  user,
  existingIncomes,
  existingExpenses,
  existingDetections,
  activeHousehold,
  onRefresh,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [parseResult, setParseResult] = useState<StatementParseResult | null>(null);
  const [rows, setRows] = useState<StatementCandidateRow[]>([]);
  const [rawPasteText, setRawPasteText] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [targetLedger, setTargetLedger] = useState<'personal' | 'household'>('personal');
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const selectedStats = useMemo(() => {
    const selected = rows.filter((r) => r.selected);
    const incomeTotal = selected
      .filter((r) => r.type === 'income')
      .reduce((s, r) => s + r.amount, 0);
    const expenseTotal = selected
      .filter((r) => r.type === 'expense')
      .reduce((s, r) => s + r.amount, 0);
    return {
      count: selected.length,
      incomeCount: selected.filter((r) => r.type === 'income').length,
      expenseCount: selected.filter((r) => r.type === 'expense').length,
      incomeTotal,
      expenseTotal,
    };
  }, [rows]);

  const applyParseResult = (res: StatementParseResult) => {
    setParseResult(res);
    setRows(res.rows);
    if (res.warnings.length > 0 && res.rows.length === 0) {
      setFeedback({ type: 'err', text: res.warnings[0] });
    } else {
      setFeedback(null);
    }
  };

  const handleFileSelected = async (file: File) => {
    setIsParsing(true);
    setFeedback(null);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.pdf')) {
        const res = await parsePdfStatementFile(
          file,
          existingIncomes,
          existingExpenses,
          existingDetections
        );
        applyParseResult(res);
      } else {
        const text = await file.text();
        const res = parseCsvStatementText(
          text,
          file.name,
          existingIncomes,
          existingExpenses,
          existingDetections
        );
        applyParseResult(res);
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? `Failed to read ${file.name}: ${err.message}`
            : `Failed to parse ${file.name}.`,
      });
    } finally {
      setIsParsing(false);
    }
  };

  const handleLoadSampleCsv = () => {
    const res = parseCsvStatementText(
      SAMPLE_INDIAN_BANK_CSV,
      'sample_indian_bank_statement.csv',
      existingIncomes,
      existingExpenses,
      existingDetections
    );
    applyParseResult(res);
  };

  const handleDownloadSampleCsv = () => {
    const blob = new Blob([SAMPLE_INDIAN_BANK_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fomo_sample_bank_statement.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleParsePastedText = () => {
    if (!rawPasteText.trim()) return;
    const isLikelyCsv = rawPasteText.includes(',') && rawPasteText.split('\n').length >= 2;
    const res = isLikelyCsv
      ? parseCsvStatementText(
          rawPasteText,
          'pasted_statement.csv',
          existingIncomes,
          existingExpenses,
          existingDetections
        )
      : parsePlainStatementText(
          rawPasteText,
          'pasted_statement.txt',
          'text',
          existingIncomes,
          existingExpenses,
          existingDetections
        );
    applyParseResult(res);
  };

  const handleImportSelected = async () => {
    if (selectedStats.count === 0) return;
    setIsImporting(true);
    setFeedback(null);
    try {
      const res = await fomoApi.bulkImportTransactions({
        rows,
        target: targetLedger,
        householdId: activeHousehold?.id || null,
        actorName: user.name,
      });
      await onRefresh();
      setParseResult(null);
      setRows([]);
      setRawPasteText('');
      setFeedback({
        type: 'ok',
        text: `Imported ${res.importedIncomeCount} income and ${res.importedExpenseCount} expense entries into ${
          targetLedger === 'household' && activeHousehold
            ? `${activeHousehold.name} (Household)`
            : 'Personal Ledger'
        }.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Bulk import failed.',
      });
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs font-medium border flex items-center justify-between gap-3 ${
            feedback.type === 'ok'
              ? 'bg-[#2B6145]/20 border-[#63A681]/35 text-[#DED6CA]'
              : 'bg-[#9E3529]/20 border-[#DF7366]/35 text-[#DF7366]'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Upload & Sample Statement Card */}
      <div className="bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-display font-extrabold text-[#DED6CA]">
              Bulk Bank & UPI Statement Import (CSV / PDF)
            </h2>
            <p className="text-xs text-[#B3AAA0]">
              Upload monthly statements from HDFC, SBI, ICICI, Axis, Kotak, PhonePe, or Google Pay. Parsing runs directly in your browser with automatic duplicate checking.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleLoadSampleCsv}
              className="px-3.5 py-2 rounded-full bg-[#2A2622] hover:bg-[#35302B] border border-[#DED6CA]/12 text-[#DED6CA] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D48262]" />
              <span>Preview Sample CSV</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSampleCsv}
              className="px-3.5 py-2 rounded-full bg-[#2A2622] hover:bg-[#35302B] border border-[#DED6CA]/12 text-[#B3AAA0] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Sample CSV</span>
            </button>
          </div>
        </div>

        {/* Dropzone */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files?.[0];
            if (file) handleFileSelected(file);
          }}
          className="rounded-[24px] border border-dashed border-[#DED6CA]/20 bg-[#181614] p-7 text-center space-y-3"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.pdf,.txt,text/csv,application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileSelected(file);
              e.target.value = '';
            }}
          />

          <div className="w-12 h-12 rounded-2xl bg-[#2A2622] text-[#D48262] flex items-center justify-center mx-auto">
            {isParsing ? (
              <FileText className="w-6 h-6 animate-pulse" />
            ) : (
              <Upload className="w-6 h-6" />
            )}
          </div>

          <div className="space-y-1">
            <p className="text-sm font-display font-bold text-[#DED6CA]">
              {isParsing
                ? 'Extracting transactions on-device...'
                : 'Drop your .CSV or .PDF bank statement here'}
            </p>
            <p className="text-xs text-[#948C82]">
              Supports Date + Debit/Credit columns or digital PDF statement tables (up to 25 pages)
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={isParsing}
              onClick={() => fileInputRef.current?.click()}
              className="px-5 py-2.5 rounded-full bg-[#A35233] hover:bg-[#8C452A] text-[#F0E9DF] text-xs font-display font-bold flex items-center gap-2 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Choose CSV or PDF File</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPasteBox((v) => !v)}
              className="px-4 py-2.5 rounded-full bg-[#2A2622] hover:bg-[#35302B] border border-[#DED6CA]/12 text-[#DED6CA] text-xs font-semibold cursor-pointer"
            >
              {showPasteBox ? 'Hide Paste Box' : 'Paste Statement Rows'}
            </button>
          </div>
        </div>

        {showPasteBox && (
          <div className="space-y-3 bg-[#181614] rounded-2xl p-4 border border-[#DED6CA]/10">
            <textarea
              rows={5}
              value={rawPasteText}
              onChange={(e) => setRawPasteText(e.target.value)}
              placeholder="Paste CSV rows or copied lines from your bank/UPI PDF statement..."
              className="w-full p-3 rounded-xl bg-[#12110F] border border-[#DED6CA]/12 text-xs font-mono-num text-[#DED6CA] placeholder:text-[#948C82] focus:outline-none focus:border-[#D48262]"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleParsePastedText}
                className="px-4 py-2 rounded-full bg-[#2B6145] hover:bg-[#235039] text-[#EEF2EE] text-xs font-display font-bold cursor-pointer"
              >
                Parse Pasted Text
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Staged Review Table */}
      {parseResult && (
        <div className="bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#DED6CA]/10 pb-4">
            <div className="space-y-1">
              <h3 className="text-base font-display font-extrabold text-[#DED6CA]">
                Review Extracted Transactions · {parseResult.fileName}
              </h3>
              <p className="text-xs text-[#948C82]">
                Found {rows.length} rows · {parseResult.duplicateCount} possible duplicates auto-unchecked ·{' '}
                {selectedStats.count} selected ({formatINR(selectedStats.incomeTotal)} in,{' '}
                {formatINR(selectedStats.expenseTotal)} out)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {activeHousehold && (
                <select
                  value={targetLedger}
                  onChange={(e) =>
                    setTargetLedger(e.target.value === 'household' ? 'household' : 'personal')
                  }
                  aria-label="Destination ledger"
                  className="px-3.5 py-2 rounded-full bg-[#181614] border border-[#DED6CA]/15 text-xs font-semibold text-[#DED6CA]"
                >
                  <option value="personal">Import to Personal Ledger</option>
                  <option value="household">Import to {activeHousehold.name} (Household)</option>
                </select>
              )}

              <button
                type="button"
                onClick={() =>
                  setRows((prev) => prev.map((r) => ({ ...r, selected: !r.isDuplicate })))
                }
                className="px-3.5 py-2 rounded-full bg-[#2A2622] hover:bg-[#35302B] text-[#DED6CA] text-xs font-semibold cursor-pointer"
              >
                Select Non-Duplicates
              </button>

              <button
                type="button"
                onClick={() => {
                  setParseResult(null);
                  setRows([]);
                }}
                className="p-2 rounded-full bg-[#2A2622] hover:bg-[#9E3529] text-[#B3AAA0] hover:text-[#DED6CA] cursor-pointer"
                title="Clear staged rows"
              >
                <Trash2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                disabled={isImporting || selectedStats.count === 0}
                onClick={handleImportSelected}
                className="px-5 py-2.5 rounded-full bg-[#2B6145] hover:bg-[#235039] disabled:opacity-50 text-[#EEF2EE] text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {isImporting
                    ? 'Importing...'
                    : `Import ${selectedStats.count} Selected`}
                </span>
              </button>
            </div>
          </div>

          {rows.length === 0 ? (
            <p className="text-xs text-[#948C82] py-6 text-center">
              No transactions extracted from this statement.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[720px]">
                <thead>
                  <tr className="border-b border-[#DED6CA]/10 text-[11px] font-semibold text-[#948C82]">
                    <th className="py-2.5 pr-3 w-10">Use</th>
                    <th className="py-2.5 pr-3">Date</th>
                    <th className="py-2.5 pr-3">Type</th>
                    <th className="py-2.5 pr-3">Description & Ref</th>
                    <th className="py-2.5 pr-3">Category</th>
                    <th className="py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DED6CA]/10 text-xs">
                  {rows.map((row) => {
                    const cats = row.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
                    return (
                      <tr
                        key={row.tempId}
                        className={row.selected ? 'bg-transparent' : 'opacity-60'}
                      >
                        <td className="py-3 pr-3 align-top">
                          <input
                            type="checkbox"
                            checked={row.selected}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((r) =>
                                  r.tempId === row.tempId
                                    ? { ...r, selected: e.target.checked }
                                    : r
                                )
                              )
                            }
                            className="accent-[#A35233] mt-1"
                          />
                        </td>
                        <td className="py-3 pr-3 align-top whitespace-nowrap font-mono-num text-[#B3AAA0]">
                          {formatIndianDate(row.transaction_date)}
                        </td>
                        <td className="py-3 pr-3 align-top">
                          <button
                            type="button"
                            onClick={() =>
                              setRows((prev) =>
                                prev.map((r) => {
                                  if (r.tempId !== row.tempId) return r;
                                  const nextType = r.type === 'income' ? 'expense' : 'income';
                                  return {
                                    ...r,
                                    type: nextType,
                                    category:
                                      nextType === 'income'
                                        ? 'Other income'
                                        : 'Other expenses',
                                  };
                                })
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                              row.type === 'income'
                                ? 'bg-[#2B6145]/25 text-[#63A681]'
                                : 'bg-[#A35233]/25 text-[#D48262]'
                            }`}
                          >
                            {row.type === 'income' ? 'Income' : 'Expense'}
                          </button>
                        </td>
                        <td className="py-3 pr-3 align-top space-y-1">
                          <input
                            type="text"
                            value={row.description}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((r) =>
                                  r.tempId === row.tempId
                                    ? { ...r, description: e.target.value }
                                    : r
                                )
                              )
                            }
                            className="w-full px-2.5 py-1 rounded-lg bg-[#181614] border border-[#DED6CA]/10 text-xs text-[#DED6CA]"
                          />
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#948C82]">
                            <span>{row.payment_method}</span>
                            <span>· Ref {row.reference_id}</span>
                            {row.isDuplicate && (
                              <span className="text-[#D49653] flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                {row.duplicateReason || 'Duplicate'}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 pr-3 align-top">
                          <select
                            value={row.category}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((r) =>
                                  r.tempId === row.tempId
                                    ? { ...r, category: e.target.value }
                                    : r
                                )
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-[#181614] border border-[#DED6CA]/12 text-xs text-[#DED6CA]"
                          >
                            {cats.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td
                          className={`py-3 text-right align-top font-mono-num font-bold whitespace-nowrap ${
                            row.type === 'income' ? 'text-[#63A681]' : 'text-[#DF7366]'
                          }`}
                        >
                          {row.type === 'income' ? '+' : '-'}
                          {formatINR(row.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
