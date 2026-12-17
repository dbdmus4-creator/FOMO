import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  DetectedTransactionRecord,
  ExpenseRecord,
  IncomeRecord,
  StatementCandidateRow,
  StatementParseResult,
} from '../types/finance';
import { inferTransactionCategory } from './smartTransactionParser';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

export const SAMPLE_INDIAN_BANK_CSV = [
  'Date,Narration,Chq./Ref.No.,Withdrawal Amt.,Deposit Amt.,Closing Balance',
  '05/12/2026,NEFT CR-TECHCORP INDIA SALARY-DEC26,UTR409912340011,,78500.00,142500.00',
  '07/12/2026,UPI/DR/434122198810/SWIGGY/HDFC/DINNER,434122198810,685.00,,141815.00',
  '09/12/2026,UPI/DR/434309811245/BESCOM BILL/ELECTRICITY,434309811245,2140.00,,139675.00',
  '11/12/2026,UPI/DR/434519820012/DMART GROCERIES/KIRANA,434519820012,3420.50,,136254.50',
  '14/12/2026,UPI/CR/434810029931/FREELANCE DESIGN INVOICE,434810029931,,15000.00,151254.50',
  '16/12/2026,POS/DR/UBER INDIA TRIP/88210044,88210044,412.00,,150842.50',
].join('\n');

function normalizeDateToIso(raw: string): string | null {
  const s = (raw || '').trim();
  if (!s) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (y >= 2000 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD/MM/YY or DD-MM-YY
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (m) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    if (y >= 2000 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // DD MMM YYYY or DD-MMM-YYYY or DD MMM YY
  m = s.match(/^(\d{1,2})[\s-]+([A-Za-z]{3,9})[\s-]+(\d{2,4})/);
  if (m) {
    const d = Number(m[1]);
    const mo = MONTH_MAP[m[2].toLowerCase()];
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    if (mo && y >= 2000 && y <= 2100 && d >= 1 && d <= 31) {
      return `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  return null;
}

function parseAmountNumber(raw: string): number {
  const cleaned = (raw || '')
    .replace(/[₹,\s]/g, '')
    .replace(/^(?:rs\.?|inr)/i, '')
    .replace(/(?:dr\.?|cr\.?)$/i, '')
    .replace(/^\((.+)\)$/, '$1');
  if (!cleaned || !/^-?\d+(?:\.\d+)?$/.test(cleaned)) return 0;
  const val = Math.abs(Number(cleaned));
  return Number.isFinite(val) ? Math.round(val * 100) / 100 : 0;
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function detectPaymentMethod(text: string): string {
  if (/\bupi\b|@[a-z]+/i.test(text)) return 'UPI';
  if (/\bimps\b/i.test(text)) return 'IMPS';
  if (/\bneft\b/i.test(text)) return 'NEFT';
  if (/\brtgs\b/i.test(text)) return 'RTGS';
  if (/\b(?:pos|debit|credit|visa|rupay|mastercard|card)\b/i.test(text)) return 'Card';
  if (/\b(?:nach|ecs|auto[\s-]*debit)\b/i.test(text)) return 'Auto-Debit';
  return 'Bank Transfer';
}

function extractRefToken(text: string, fallbackSeed: string): string {
  const explicit =
    text.match(/(?:utr|ref(?:\s*no\.?)?|chq\.?|txn(?:\s*id)?)[:\s#/-]*([A-Za-z0-9]{6,24})/i) ||
    text.match(/\b(\d{10,16})\b/);
  if (explicit && explicit[1]) {
    return explicit[1].toUpperCase();
  }
  let hash = 7;
  for (let i = 0; i < fallbackSeed.length; i += 1) {
    hash = (hash * 31 + fallbackSeed.charCodeAt(i)) | 0;
  }
  return `STMT-${Math.abs(hash).toString(16).toUpperCase().slice(0, 8)}`;
}

function cleanNarrationDescription(raw: string): string {
  const cleaned = (raw || '')
    .replace(/\s+/g, ' ')
    .replace(/\b\d{10,16}\b/g, (m) => `..${m.slice(-4)}`)
    .trim();
  return cleaned.slice(0, 140) || 'Bank / UPI Statement Entry';
}

function markDuplicates(
  rows: Omit<StatementCandidateRow, 'isDuplicate' | 'duplicateReason' | 'selected'>[],
  existingIncomes: IncomeRecord[],
  existingExpenses: ExpenseRecord[],
  existingDetections: DetectedTransactionRecord[]
): StatementCandidateRow[] {
  const existingRefs = new Set<string>();
  for (const inc of existingIncomes) {
    if (inc.statement_ref) existingRefs.add(inc.statement_ref.trim().toUpperCase());
  }
  for (const exp of existingExpenses) {
    if (exp.statement_ref) existingRefs.add(exp.statement_ref.trim().toUpperCase());
  }
  for (const det of existingDetections) {
    if (det.reference_id && !det.reference_id.startsWith('SIM-')) {
      existingRefs.add(det.reference_id.trim().toUpperCase());
    }
  }

  return rows.map((row) => {
    const refUpper = row.reference_id.trim().toUpperCase();
    let isDuplicate = false;
    let duplicateReason: string | undefined;

    if (refUpper && !refUpper.startsWith('STMT-') && existingRefs.has(refUpper)) {
      isDuplicate = true;
      duplicateReason = `Reference ${refUpper} already exists`;
    } else {
      const targetList = row.type === 'income' ? existingIncomes : existingExpenses;
      const rowDescLower = row.description.toLowerCase();
      const matched = targetList.find((existing) => {
        if (existing.transaction_date !== row.transaction_date) return false;
        if (Math.abs(Number(existing.amount) - Number(row.amount)) > 0.01) return false;
        const exDesc = existing.description.toLowerCase();
        return (
          exDesc === rowDescLower ||
          exDesc.includes(rowDescLower.slice(0, 14)) ||
          rowDescLower.includes(exDesc.slice(0, 14))
        );
      });
      if (matched) {
        isDuplicate = true;
        duplicateReason = `Matches existing entry on ${row.transaction_date}`;
      }
    }

    return {
      ...row,
      isDuplicate,
      duplicateReason,
      selected: !isDuplicate,
    };
  });
}

export function parseCsvStatementText(
  csvText: string,
  fileName: string,
  existingIncomes: IncomeRecord[],
  existingExpenses: ExpenseRecord[],
  existingDetections: DetectedTransactionRecord[]
): StatementParseResult {
  const lines = (csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const warnings: string[] = [];
  if (lines.length === 0) {
    return {
      fileName,
      format: 'csv',
      rows: [],
      skippedRowsCount: 0,
      duplicateCount: 0,
      warnings: ['The uploaded CSV file is empty.'],
    };
  }

  // Locate header row within the first 25 lines (Indian bank CSVs often have account metadata above headers)
  let headerIdx = -1;
  let headers: string[] = [];
  for (let i = 0; i < Math.min(25, lines.length); i += 1) {
    const cols = splitCsvLine(lines[i]).map((c) => c.toLowerCase());
    const hasDate = cols.some((c) => /(date|dt\b|txn\s*date|value\s*dt)/i.test(c));
    const hasAmountOrNarration = cols.some((c) =>
      /(narration|description|particular|remark|debit|credit|withdrawal|deposit|amount)/i.test(c)
    );
    if (hasDate && hasAmountOrNarration && cols.length >= 3) {
      headerIdx = i;
      headers = cols;
      break;
    }
  }

  if (headerIdx === -1) {
    // Fallback to raw line parsing
    return parsePlainStatementText(
      csvText,
      fileName,
      'csv',
      existingIncomes,
      existingExpenses,
      existingDetections
    );
  }

  const findCol = (regex: RegExp) => headers.findIndex((h) => regex.test(h));
  const dateCol = findCol(/(txn\s*date|transaction\s*date|^date$|value\s*date)/i);
  const descCol = findCol(/(narration|description|particulars|remarks|merchant|details)/i);
  const refCol = findCol(/(ref|chq|utr|reference|txn\s*id)/i);
  const debitCol = findCol(/(withdrawal|debit|dr\.?\s*amt|^dr$)/i);
  const creditCol = findCol(/(deposit|credit|cr\.?\s*amt|^cr$)/i);
  const amountCol = findCol(/(^amount$|txn\s*amount|transaction\s*amount)/i);
  const typeCol = findCol(/(^type$|dr\/cr|cr\/dr|direction|d\/c)/i);

  const parsedCandidates: Omit<
    StatementCandidateRow,
    'isDuplicate' | 'duplicateReason' | 'selected'
  >[] = [];
  let skippedRowsCount = 0;

  for (let i = headerIdx + 1; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i]);
    if (cols.length < 2) {
      skippedRowsCount += 1;
      continue;
    }

    const rawDate = dateCol >= 0 ? cols[dateCol] || '' : cols[0] || '';
    const isoDate = normalizeDateToIso(rawDate);
    if (!isoDate) {
      skippedRowsCount += 1;
      continue;
    }

    const narrationRaw =
      (descCol >= 0 ? cols[descCol] : '') || cols.slice(1).join(' ');
    if (/^(?:opening|closing)\s+balance/i.test(narrationRaw)) {
      skippedRowsCount += 1;
      continue;
    }

    let type: 'income' | 'expense' = 'expense';
    let amount = 0;

    const debitAmt = debitCol >= 0 ? parseAmountNumber(cols[debitCol] || '') : 0;
    const creditAmt = creditCol >= 0 ? parseAmountNumber(cols[creditCol] || '') : 0;

    if (debitAmt > 0) {
      type = 'expense';
      amount = debitAmt;
    } else if (creditAmt > 0) {
      type = 'income';
      amount = creditAmt;
    } else if (amountCol >= 0) {
      const rawAmtStr = cols[amountCol] || '';
      amount = parseAmountNumber(rawAmtStr);
      const rawTypeStr = (typeCol >= 0 ? cols[typeCol] || '' : '') + ' ' + rawAmtStr + ' ' + narrationRaw;
      if (/\b(?:cr|credit|received|deposit|salary|refund)\b/i.test(rawTypeStr)) {
        type = 'income';
      } else {
        type = 'expense';
      }
    }

    if (amount <= 0) {
      skippedRowsCount += 1;
      continue;
    }

    const refRaw = refCol >= 0 ? (cols[refCol] || '').trim() : '';
    const reference_id = refRaw
      ? refRaw.toUpperCase().slice(0, 40)
      : extractRefToken(narrationRaw, `${isoDate}|${amount}|${narrationRaw}`);
    const description = cleanNarrationDescription(narrationRaw);
    const direction = type === 'income' ? 'incoming' : 'outgoing';
    const category = inferTransactionCategory(description, direction, narrationRaw);

    parsedCandidates.push({
      tempId: `csv-${i}-${reference_id}`,
      transaction_date: isoDate,
      type,
      amount,
      category,
      description,
      reference_id,
      payment_method: detectPaymentMethod(narrationRaw),
      rawLine: lines[i].slice(0, 180),
    });
  }

  if (parsedCandidates.length === 0) {
    warnings.push(
      'No valid transaction rows matched standard Date + Debit/Credit/Amount columns in this CSV.'
    );
  }

  const rows = markDuplicates(
    parsedCandidates,
    existingIncomes,
    existingExpenses,
    existingDetections
  );

  return {
    fileName,
    format: 'csv',
    rows,
    skippedRowsCount,
    duplicateCount: rows.filter((r) => r.isDuplicate).length,
    warnings,
  };
}

export function parsePlainStatementText(
  rawText: string,
  fileName: string,
  format: 'csv' | 'pdf' | 'text',
  existingIncomes: IncomeRecord[],
  existingExpenses: ExpenseRecord[],
  existingDetections: DetectedTransactionRecord[]
): StatementParseResult {
  const lines = (rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const parsedCandidates: Omit<
    StatementCandidateRow,
    'isDuplicate' | 'duplicateReason' | 'selected'
  >[] = [];
  let skippedRowsCount = 0;

  const dateStartRegex =
    /^(\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[\s-]+[A-Za-z]{3,9}[\s-]+\d{2,4})\b/;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const dm = line.match(dateStartRegex);
    if (!dm) {
      continue;
    }
    const isoDate = normalizeDateToIso(dm[1]);
    if (!isoDate) {
      skippedRowsCount += 1;
      continue;
    }

    const rest = line.slice(dm[0].length).trim();
    if (/^(?:opening|closing|brought\s+forward|carried\s+forward)/i.test(rest)) {
      skippedRowsCount += 1;
      continue;
    }

    // Extract money tokens (decimals like 1,250.00 or ₹685 or 685.00)
    const moneyMatches = Array.from(
      rest.matchAll(/(?:₹|rs\.?|inr)?\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})|[0-9]+\.[0-9]{2})\b/gi)
    );
    if (moneyMatches.length === 0) {
      skippedRowsCount += 1;
      continue;
    }

    // Heuristic: When 2+ numbers appear at the end of a bank PDF row, the last is often Closing Balance
    // and the second-to-last is the Transaction Amount (Debit or Credit). If 1 number, use it directly.
    const txToken =
      moneyMatches.length >= 2
        ? moneyMatches[moneyMatches.length - 2][1]
        : moneyMatches[0][1];
    const amount = parseAmountNumber(txToken);
    if (amount <= 0) {
      skippedRowsCount += 1;
      continue;
    }

    const isCredit =
      /\b(?:cr|credit|credited|deposit|salary|received|refund|cashback)\b/i.test(rest) &&
      !/\b(?:dr|debit|debited|withdrawal|paid\s+to)\b/i.test(rest);
    const type: 'income' | 'expense' = isCredit ? 'income' : 'expense';

    const narrationOnly = rest
      .replace(/(?:₹|rs\.?|inr)?\s*[0-9,]+\.[0-9]{2}/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const reference_id = extractRefToken(rest, `${isoDate}|${amount}|${narrationOnly}`);
    const description = cleanNarrationDescription(narrationOnly || rest);
    const category = inferTransactionCategory(
      description,
      type === 'income' ? 'incoming' : 'outgoing',
      rest
    );

    parsedCandidates.push({
      tempId: `txt-${i}-${reference_id}`,
      transaction_date: isoDate,
      type,
      amount,
      category,
      description,
      reference_id,
      payment_method: detectPaymentMethod(rest),
      rawLine: line.slice(0, 180),
    });
  }

  const warnings: string[] = [];
  if (parsedCandidates.length === 0) {
    warnings.push(
      format === 'pdf'
        ? 'No structured transaction rows could be extracted from this PDF. If it is a scanned image PDF, export a CSV or digital statement from your bank app.'
        : 'No structured transaction rows were found in the text.'
    );
  }

  const rows = markDuplicates(
    parsedCandidates,
    existingIncomes,
    existingExpenses,
    existingDetections
  );

  return {
    fileName,
    format,
    rows,
    skippedRowsCount,
    duplicateCount: rows.filter((r) => r.isDuplicate).length,
    warnings,
  };
}

export async function parsePdfStatementFile(
  file: File,
  existingIncomes: IncomeRecord[],
  existingExpenses: ExpenseRecord[],
  existingDetections: DetectedTransactionRecord[]
): Promise<StatementParseResult> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const allLines: string[] = [];
  const maxPages = Math.min(pdf.numPages, 25);

  for (let pageNum = 1; pageNum <= maxPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const items = textContent.items as {
      str?: string;
      transform?: number[];
    }[];

    // Group items into horizontal lines using rounded Y position
    const lineBuckets = new Map<number, { x: number; text: string }[]>();
    for (const item of items) {
      const str = (item.str || '').trim();
      if (!str || !Array.isArray(item.transform)) continue;
      const x = Number(item.transform[4] || 0);
      const y = Math.round(Number(item.transform[5] || 0) / 4) * 4;
      const bucket = lineBuckets.get(y) || [];
      bucket.push({ x, text: str });
      lineBuckets.set(y, bucket);
    }

    const sortedY = Array.from(lineBuckets.keys()).sort((a, b) => b - a);
    for (const y of sortedY) {
      const rowItems = (lineBuckets.get(y) || []).sort((a, b) => a.x - b.x);
      const lineStr = rowItems.map((r) => r.text).join(' ').replace(/\s+/g, ' ').trim();
      if (lineStr) allLines.push(lineStr);
    }
  }

  return parsePlainStatementText(
    allLines.join('\n'),
    file.name,
    'pdf',
    existingIncomes,
    existingExpenses,
    existingDetections
  );
}
