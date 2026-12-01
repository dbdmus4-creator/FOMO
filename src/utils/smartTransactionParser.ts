import {
  DetectedTransactionDirection,
  DetectedTransactionRecord,
  ParsedSmsCandidate,
} from '../types/finance';

/**
 * Checks if a message contains an OTP, verification code, password, or PIN
 * that must NEVER be collected or transmitted by FOMO Smart Transaction Detection.
 */
export function isOtpOrSensitiveMessage(rawMessage: string): {
  blocked: boolean;
  reason?: string;
} {
  const text = (rawMessage || '').trim();
  if (!text) {
    return { blocked: true, reason: 'Empty message' };
  }

  const otpPatterns = [
    /\b(?:otp|one[\s-]*time[\s-]*password|verification[\s-]*code|auth[\s-]*code|security[\s-]*code|mpin|upipin|atm[\s-]*pin|cvv)\b/i,
    /\bdo\s+not\s+share\s+(?:this\s+)?(?:otp|code|pin|password)\b/i,
    /\b\d{4,8}\s+is\s+your\s+(?:otp|verification|login|secret)/i,
  ];

  for (const regex of otpPatterns) {
    if (regex.test(text)) {
      return {
        blocked: true,
        reason:
          'Privacy Guard: Message contains an OTP, PIN, or security verification code and was discarded on-device.',
      };
    }
  }

  return { blocked: false };
}

/**
 * Infers the most likely FOMO Expense or Income category from the merchant/sender name and transaction direction.
 */
export function inferTransactionCategory(
  merchantOrSender: string,
  direction: DetectedTransactionDirection,
  rawText = ''
): string {
  const combined = `${merchantOrSender} ${rawText}`.toLowerCase();

  if (direction === 'incoming') {
    if (/(salary|payroll|stipend|infosys|tcs|wipro|techcorp|employer)/i.test(combined)) {
      return 'Salary';
    }
    if (/(scholarship|nsp|fellowship|grant)/i.test(combined)) {
      return 'Scholarship';
    }
    if (/(dividend|interest|mutual\s*fund|zerodha|groww|fd\s+credit)/i.test(combined)) {
      return 'Investments or returns';
    }
    if (/(freelance|consulting|upwork|client|invoice)/i.test(combined)) {
      return 'Freelancing';
    }
    return 'Other income';
  }

  if (direction === 'refund') {
    return 'Other income';
  }

  // Outgoing expense category inference
  if (
    /(zomato|swiggy|blinkit|zepto|bigbasket|dmart|kirana|cafe|restaurant|food|bakery|dairy|starbucks|mcdonald)/i.test(
      combined
    )
  ) {
    return 'Food';
  }
  if (
    /(uber|ola|rapido|namma\s*metro|bmrc|dmrc|irctc|indian\s*oil|hpcl|bpcl|petrol|fuel|fastag|redbus)/i.test(
      combined
    )
  ) {
    return 'Transportation';
  }
  if (
    /(bescom|electricity|airtel|jio|vi\s|vodafone|act\s*fibernet|broadband|water\s*bill|gas\s*agency|indane|bharatgas|tata\s*play|recharge)/i.test(
      combined
    )
  ) {
    return 'Bills and utilities';
  }
  if (
    /(apollo|pharmeasy|1mg|medplus|hospital|clinic|pharmacy|dental|diagnostic|health)/i.test(
      combined
    )
  ) {
    return 'Healthcare';
  }
  if (
    /(udemy|coursera|byju|unacademy|college|university|school|tuition|book\s*store|crossword)/i.test(
      combined
    )
  ) {
    return 'Education';
  }
  if (
    /(amazon|flipkart|myntra|ajio|nykaa|meesho|tata\s*cliq|reliance\s*trends|lifestyle|zara|decathlon)/i.test(
      combined
    )
  ) {
    return 'Shopping';
  }
  if (
    /(bookmyshow|pvr|inox|netflix|spotify|prime\s*video|hotstar|sony\s*liv|gaming)/i.test(
      combined
    )
  ) {
    return 'Entertainment';
  }
  if (/(rent|nobroker|society\s*maintenance|mygate|housing|landlord)/i.test(combined)) {
    return 'Housing';
  }

  return 'Personal expenses';
}

/**
 * Extracts structured financial metadata from an Indian bank SMS or UPI app notification string
 * strictly on-device, masking account numbers.
 */
export function parseFinancialMessage(
  rawMessage: string,
  fallbackDateStr?: string
): ParsedSmsCandidate {
  const defaultDate = fallbackDateStr || new Date().toISOString().slice(0, 10);
  const text = (rawMessage || '').trim();

  // 1. Privacy Guard: Immediately block OTPs, PINs, or passwords
  const otpCheck = isOtpOrSensitiveMessage(text);
  if (otpCheck.blocked) {
    return {
      isFinancialTransaction: false,
      isIgnoredOtpOrSensitive: true,
      ignoreReason: otpCheck.reason,
      direction: 'outgoing',
      amount: 0,
      merchant_or_sender: '',
      suggested_category: 'Other expenses',
      payment_method: 'Unknown',
      reference_id: '',
      transaction_date: defaultDate,
      sanitized_snippet: '[Discarded by On-Device Privacy Filter — OTP/Sensitive Message]',
    };
  }

  // 2. Extract Amount in INR (Rs., INR, ₹)
  const amountMatch = text.match(
    /(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.[0-9]{1,2})?)/i
  );
  if (!amountMatch) {
    return {
      isFinancialTransaction: false,
      isIgnoredOtpOrSensitive: false,
      ignoreReason:
        'Privacy Guard: Unrelated personal message (no ₹/INR transaction pattern detected).',
      direction: 'outgoing',
      amount: 0,
      merchant_or_sender: '',
      suggested_category: 'Other expenses',
      payment_method: 'Unknown',
      reference_id: '',
      transaction_date: defaultDate,
      sanitized_snippet: '[Discarded — Non-financial personal message]',
    };
  }

  const cleanAmount = Number(amountMatch[1].replace(/,/g, ''));

  // 3. Determine Direction: outgoing, incoming, or refund
  let direction: DetectedTransactionDirection = 'outgoing';
  const hasDebitKeyword = /\b(?:debited|spent|paid|sent|withdrawn|purchase|charged|dr\.?)\b/i.test(
    text
  );
  const hasCreditKeyword = /\b(?:credited|received|deposited|salary|cr\.?)\b/i.test(text);
  const hasRefundKeyword = /\b(?:refund|refunded|reversal|cashback)\b/i.test(text);

  if (hasRefundKeyword) {
    direction = 'refund';
  } else if (hasCreditKeyword && !hasDebitKeyword) {
    direction = 'incoming';
  } else if (hasDebitKeyword) {
    direction = 'outgoing';
  } else {
    return {
      isFinancialTransaction: false,
      isIgnoredOtpOrSensitive: false,
      ignoreReason: 'Message mentions an amount but has no debit/credit transaction verb.',
      direction: 'outgoing',
      amount: 0,
      merchant_or_sender: '',
      suggested_category: 'Other expenses',
      payment_method: 'Unknown',
      reference_id: '',
      transaction_date: defaultDate,
      sanitized_snippet: '',
    };
  }

  // 4. Identify Payment Method
  let paymentMethod = 'Bank Alert';
  if (/\bupi\b|@[a-z]+/i.test(text)) paymentMethod = 'UPI';
  else if (/\bimps\b/i.test(text)) paymentMethod = 'IMPS';
  else if (/\bneft\b/i.test(text)) paymentMethod = 'NEFT';
  else if (/\b(?:debit\s*card|pos|card\s*ending|visa|rupay|mastercard)\b/i.test(text)) {
    paymentMethod = 'Debit Card';
  } else if (/\b(?:netbanking|auto[\s-]*debit|nach|ecs)\b/i.test(text)) {
    paymentMethod = 'Auto-Debit / NACH';
  }

  // 5. Extract Transaction Reference / UTR (if available)
  let referenceId = '';
  const refMatch =
    text.match(/(?:upi\s*ref(?:\s*no\.?)?|ref(?:\s*no\.?)?|utr|txn\s*id)[:\s#-]*([A-Za-z0-9]{6,22})/i) ||
    text.match(/\b(\d{12})\b/);
  if (refMatch) {
    referenceId = refMatch[1].toUpperCase();
  } else {
    // Deterministic fallback hash fragment if no explicit UTR
    referenceId = `SIM-${Math.abs(
      text.split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 7)
    )
      .toString(16)
      .toUpperCase()
      .slice(0, 8)}`;
  }

  // 6. Extract Merchant or Sender
  let merchant = '';
  const toFromPatterns = [
    /(?:to|at|towards|for|vpa)\s+([A-Za-z0-9@._&\s-]{3,35}?)(?:\s+on\b|\s+via\b|\s+ref\b|\s+upi\b|\.|,|$)/i,
    /(?:from|by)\s+([A-Za-z0-9@._&\s-]{3,35}?)(?:\s+on\b|\s+via\b|\s+ref\b|\s+upi\b|\.|,|$)/i,
    /info[:\s-]+([A-Za-z0-9@._&\s/-]{3,35}?)(?:\.|,|$)/i,
  ];

  for (const pat of toFromPatterns) {
    const m = text.match(pat);
    if (m && m[1]) {
      const candidate = m[1]
        .replace(/\b(?:a\/c|acct|account|xx+\d+)\b/gi, '')
        .trim();
      if (candidate.length >= 2) {
        merchant = candidate;
        break;
      }
    }
  }

  if (!merchant) {
    merchant =
      direction === 'incoming'
        ? 'Bank / UPI Sender'
        : direction === 'refund'
        ? 'Merchant Refund'
        : 'UPI / POS Merchant';
  }

  // 7. Suggest Category
  const suggestedCategory = inferTransactionCategory(merchant, direction, text);

  // 8. Mask sensitive account numbers in sanitized snippet
  const sanitizedSnippet = text
    .replace(/\b\d{9,16}\b/g, (match) =>
      match === referenceId ? match : `XX${match.slice(-4)}`
    )
    .slice(0, 180);

  return {
    isFinancialTransaction: true,
    isIgnoredOtpOrSensitive: false,
    direction,
    amount: cleanAmount,
    merchant_or_sender: merchant,
    suggested_category: suggestedCategory,
    payment_method: paymentMethod,
    reference_id: referenceId,
    transaction_date: defaultDate,
    sanitized_snippet: sanitizedSnippet,
  };
}

/**
 * Checks whether a newly parsed transaction candidate is a duplicate of an existing detected record.
 * Matches by reference_id (when non-empty) OR identical amount + merchant + date + direction.
 */
export function isDuplicateDetectedTransaction(
  candidate: {
    reference_id: string;
    amount: number;
    merchant_or_sender: string;
    transaction_date: string;
    direction: DetectedTransactionDirection;
  },
  existingRecords: Pick<
    DetectedTransactionRecord,
    'reference_id' | 'amount' | 'merchant_or_sender' | 'transaction_date' | 'direction'
  >[]
): boolean {
  const cleanRef = (candidate.reference_id || '').trim().toUpperCase();
  const cleanMerchant = (candidate.merchant_or_sender || '').trim().toLowerCase();

  return existingRecords.some((rec) => {
    const existingRef = (rec.reference_id || '').trim().toUpperCase();
    if (cleanRef && !cleanRef.startsWith('SIM-') && cleanRef === existingRef) {
      return true;
    }
    return (
      Number(rec.amount) === Number(candidate.amount) &&
      rec.transaction_date === candidate.transaction_date &&
      rec.direction === candidate.direction &&
      (rec.merchant_or_sender || '').trim().toLowerCase() === cleanMerchant
    );
  });
}

/**
 * Sample Indian Bank SMS & UPI Notification Presets for realistic demonstration
 * (includes outgoing UPI, incoming salary/freelance, refund, and a blocked OTP message to test privacy guards)
 */
export const DEMO_ANDROID_NOTIFICATION_PRESETS = [
  {
    id: 'upi-zomato',
    label: 'Outgoing UPI · Zomato Food Order (₹485)',
    source_app: 'Google Pay Notification (Android Demo)',
    raw_message:
      'Rs. 485.00 debited from A/c XX4821 on 01-12-26 to Zomato Foods via UPI. UPI Ref No 633518294012.',
  },
  {
    id: 'upi-metro',
    label: 'Outgoing UPI · Namma Metro Recharge (₹600)',
    source_app: 'HDFC Bank SMS (Android Demo)',
    raw_message:
      'INR 600.00 paid to BMRCL Namma Metro via UPI from A/c XX4821. Ref 633599104518.',
  },
  {
    id: 'incoming-freelance',
    label: 'Incoming IMPS · Client Design Milestone (₹12,500)',
    source_app: 'SBI Bank SMS (Android Demo)',
    raw_message:
      'Your A/c XX4821 is credited with Rs. 12,500.00 on 01-12-26 from Studio Lotus Client Consulting via IMPS Ref 633577231904.',
  },
  {
    id: 'refund-amazon',
    label: 'Incoming Refund · Amazon Order Reversal (₹1,299)',
    source_app: 'ICICI Bank SMS (Android Demo)',
    raw_message:
      'Refund of Rs. 1,299.00 credited to A/c XX4821 from Amazon Pay India. UTR 633544019283.',
  },
  {
    id: 'privacy-otp-test',
    label: 'Privacy Guard Test · Bank OTP Message (Auto-Blocked)',
    source_app: 'Axis Bank SMS (Android Demo)',
    raw_message:
      '748291 is your OTP for transaction of Rs. 4,500.00 at Flipkart. Do not share this OTP with anyone.',
  },
];
