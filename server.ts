import express, { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import {
  computeBudgetOverview,
  computeCategoryBreakdown,
  computeFinancialTotals,
  generateDataDrivenInsights,
  getYearMonth,
} from './src/utils/financeCalculations';
import {
  BudgetRecord,
  ExpenseRecord,
  GovernmentSchemeRecord,
  IncomeRecord,
  SavingsGoalRecord,
} from './src/types/finance';

const PORT = 3000;
const DB_PATH = path.resolve(process.cwd(), 'fomo.db');
const db = new DatabaseSync(DB_PATH);

// Enable foreign keys
db.exec('PRAGMA foreign_keys = ON;');

// Initialize relational database tables matching Section 6 specification
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    is_demo INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    profile_picture TEXT DEFAULT 'avatar-1',
    preferred_currency TEXT DEFAULT 'INR',
    occupation TEXT DEFAULT 'Working Professional',
    family_size INTEGER DEFAULT 3,
    notification_preferences TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS income (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    transaction_date TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    transaction_date TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS budgets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    category TEXT NOT NULL,
    allocated_amount REAL NOT NULL,
    month INTEGER NOT NULL,
    year INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS savings_goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    goal_name TEXT NOT NULL,
    target_amount REAL NOT NULL,
    current_amount REAL NOT NULL,
    target_date TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS government_schemes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    scheme_name TEXT NOT NULL,
    category TEXT NOT NULL,
    overview TEXT NOT NULL,
    description TEXT NOT NULL,
    eligibility TEXT NOT NULL,
    benefits TEXT NOT NULL,
    required_documents TEXT NOT NULL,
    application_process TEXT NOT NULL,
    official_link TEXT NOT NULL,
    deadline TEXT NOT NULL,
    last_verified TEXT NOT NULL,
    is_placeholder INTEGER DEFAULT 1
  );
`);

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHash] = parts;
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(originalHash, 'hex'));
}

function seedGovernmentSchemes() {
  const countRow = db.prepare('SELECT COUNT(*) as count FROM government_schemes').get() as { count: number };
  if (countRow.count > 0) return;

  const placeholderSchemes: Omit<GovernmentSchemeRecord, 'id'>[] = [
    {
      scheme_name: '[PLACEHOLDER TEMPLATE] Higher Education Merit & Means Scholarship',
      category: 'Education scholarships',
      overview: 'Sample placeholder entry for central/state undergraduate & postgraduate academic scholarship templates.',
      description: 'This is a clearly marked placeholder template for academic scholarship programmes. Before production use, populate with verified scheme details from the National Scholarship Portal (NSP) or respective State Higher Education department.',
      eligibility: 'Placeholder Criteria: Students enrolled in recognized degree/diploma institutions meeting verified annual family income thresholds (to be verified from official notification).',
      benefits: 'Placeholder Benefit: Annual tuition fee waiver and maintenance allowance (verify exact rupee disbursement schedule from official gazette).',
      required_documents: 'Aadhaar Card / Student ID, Previous Academic Marksheets, Verified Family Income Certificate, Bank Passbook with IFSC, Bonafide Student Certificate.',
      application_process: '1. Verify official notification on National Scholarship Portal. 2. Complete One-Time Registration (OTR). 3. Upload scanned academic & income certificates. 4. Submit for institute-level verification.',
      official_link: 'https://scholarships.gov.in (Verify specific scheme portal before applying)',
      deadline: 'Placeholder Deadline — Refer to current academic year official notification',
      last_verified: 'Placeholder Template — Pending Official Verification',
      is_placeholder: true,
    },
    {
      scheme_name: '[PLACEHOLDER TEMPLATE] Student Hostel & Book Bank Assistance Grant',
      category: 'Student assistance',
      overview: 'Sample placeholder entry for student living stipend, textbook grant, and digital learning device support.',
      description: 'Placeholder record representing student welfare and learning material assistance programmes administered by central or state welfare boards.',
      eligibility: 'Placeholder Criteria: Full-time students from eligible socio-economic categories enrolled in technical, vocational, or university courses.',
      benefits: 'Placeholder Benefit: Reimbursement for hostel boarding, book allowance, or learning equipment subsidy (subject to official government verification).',
      required_documents: 'College Admission Receipt, Hostel Allotment Letter, Income & Category Certificate, Aadhaar-linked Bank Account.',
      application_process: '1. Obtain application form from state student welfare portal. 2. Attach principal attestation. 3. Submit online before semester cutoff date.',
      official_link: 'https://www.india.gov.in (Official portal link pending verification)',
      deadline: 'Placeholder Deadline — Check current semester schedule',
      last_verified: 'Placeholder Template — Pending Official Verification',
      is_placeholder: true,
    },
    {
      scheme_name: '[PLACEHOLDER TEMPLATE] Household Healthcare & Social Security Cover',
      category: 'Government welfare schemes',
      overview: 'Sample placeholder entry for family health protection, maternity support, and social welfare coverage.',
      description: 'Clearly marked development placeholder for public household welfare and family health assurance programmes.',
      eligibility: 'Placeholder Criteria: Eligible low- and middle-income households listed in verified socio-economic or ration databases.',
      benefits: 'Placeholder Benefit: Cashless hospitalization coverage at empaneled public/private hospitals or direct benefit transfer welfare support.',
      required_documents: 'Family Ration Card / Household ID, Aadhaar Cards of family members, Domicile Certificate, Active Mobile Number.',
      application_process: '1. Check household eligibility at nearest Common Service Centre (CSC) or official welfare portal. 2. Complete e-KYC verification. 3. Download beneficiary card.',
      official_link: 'https://www.myscheme.gov.in (Verify exact welfare portal)',
      deadline: 'Open throughout the year (Subject to official scheme rules)',
      last_verified: 'Placeholder Template — Pending Official Verification',
      is_placeholder: true,
    },
    {
      scheme_name: '[PLACEHOLDER TEMPLATE] Domestic Clean Cooking & Solar Rooftop Subsidy',
      category: 'Subsidies',
      overview: 'Sample placeholder entry for household energy, clean cooking fuel, and residential utility subsidies.',
      description: 'Clearly marked development placeholder representing direct benefit transfer (DBT) subsidies for household utilities and renewable energy adoption.',
      eligibility: 'Placeholder Criteria: Adult household members with active utility connections and Aadhaar-seeded bank accounts for Direct Benefit Transfer.',
      benefits: 'Placeholder Benefit: Direct subsidy credited to linked bank account per eligible refill or capital subsidy on approved residential installation.',
      required_documents: 'Aadhaar Card, Electricity Bill / Consumer Connection Number, Bank Account with DBT enabled, Proof of Address.',
      application_process: '1. Register consumer connection on official ministry portal. 2. Complete Aadhaar e-KYC and bank mandate. 3. Track DBT credit status online.',
      official_link: 'https://dbtbharat.gov.in (Verify specific ministry portal)',
      deadline: 'Placeholder Deadline — Refer to current financial year circular',
      last_verified: 'Placeholder Template — Pending Official Verification',
      is_placeholder: true,
    },
    {
      scheme_name: '[PLACEHOLDER TEMPLATE] Youth Skill Certification & Apprenticeship Stipend',
      category: 'Employment assistance',
      overview: 'Sample placeholder entry for vocational skill training, apprenticeship stipends, and job placement assistance.',
      description: 'Placeholder template for government-backed youth employability, digital upskilling, and industrial apprenticeship programmes.',
      eligibility: 'Placeholder Criteria: Unemployed youth, recent graduates, or school leavers aged 18–35 years seeking certified vocational training.',
      benefits: 'Placeholder Benefit: Free accredited skill training, assessment certification, and monthly apprenticeship stipend during on-the-job training.',
      required_documents: 'Educational Certificates, Aadhaar Card, Passport-size Photographs, Bank Account Details.',
      application_process: '1. Select training sector on official skill development portal. 2. Enroll at an accredited training partner centre. 3. Complete assessment and placement registration.',
      official_link: 'https://www.ncs.gov.in (Verify official skill/employment portal)',
      deadline: 'Rolling batch admissions (Verify batch schedule officially)',
      last_verified: 'Placeholder Template — Pending Official Verification',
      is_placeholder: true,
    },
    {
      scheme_name: '[PLACEHOLDER TEMPLATE] Micro-Enterprise Collateral-Free Working Capital Scheme',
      category: 'Small business support',
      overview: 'Sample placeholder entry for MSME credit support, street vendor working capital, and artisan toolkits.',
      description: 'Clearly marked placeholder for small business credit guarantee, micro-unit working capital loans, and entrepreneurship subsidy schemes.',
      eligibility: 'Placeholder Criteria: Non-corporate small/micro business owners, self-employed artisans, retail shopkeepers, or service enterprises.',
      benefits: 'Placeholder Benefit: Collateral-free institutional credit facility or interest subvention on prompt repayment (verify exact slabs from official lending guidelines).',
      required_documents: 'Udyam Registration / Trade License, KYC Documents of Proprietor, Last 6 Months Bank Statement, Business Plan or Quotation.',
      application_process: '1. Prepare business activity summary. 2. Apply via official digital lending portal or designated public sector bank branch. 3. Complete verification with credit officer.',
      official_link: 'https://msme.gov.in (Verify official scheme guidelines)',
      deadline: 'Placeholder Deadline — Subject to annual banking allocation',
      last_verified: 'Placeholder Template — Pending Official Verification',
      is_placeholder: true,
    },
    {
      scheme_name: '[PLACEHOLDER TEMPLATE] Micro-Savings Pension & Accident Insurance Programme',
      category: 'Financial assistance programmes',
      overview: 'Sample placeholder entry for accessible micro-insurance, pension co-contribution, and financial inclusion schemes.',
      description: 'Placeholder record for financial inclusion schemes designed for unorganized sector workers, homemakers, and low-income earners.',
      eligibility: 'Placeholder Criteria: Savings bank account holders within the eligible age bracket defined by the respective pension or insurance scheme.',
      benefits: 'Placeholder Benefit: Assured monthly pension after age 60 or renewable accidental/life cover at nominal annual premium (verify official tariff tables).',
      required_documents: 'Aadhaar Card, Active Savings Bank or Post Office Account, Nominee Details, Auto-debit Consent Form.',
      application_process: '1. Contact home bank branch or net-banking portal. 2. Submit enrollment & auto-debit mandate. 3. Retain acknowledgment certificate.',
      official_link: 'https://financialservices.gov.in (Verify official notification)',
      deadline: 'Annual renewal cycle (Verify exact cutoff dates officially)',
      last_verified: 'Placeholder Template — Pending Official Verification',
      is_placeholder: true,
    },
    {
      scheme_name: '[PLACEHOLDER TEMPLATE] Senior Citizen & Differently-Abled Assistive Living Grant',
      category: 'Other public welfare programmes',
      overview: 'Sample placeholder entry for senior citizen pension support, assistive devices, and community welfare grants.',
      description: 'Clearly marked placeholder for public social assistance programmes supporting senior citizens, widows, and persons with disabilities.',
      eligibility: 'Placeholder Criteria: Senior citizens aged 60+ or persons with certified disability meeting household income guidelines.',
      benefits: 'Placeholder Benefit: Monthly social security pension credit and free assistive mobility/hearing aids through verified distribution camps.',
      required_documents: 'Age Proof / Disability Certificate (UDID), Income Certificate, Aadhaar Card, Bank Passbook.',
      application_process: '1. Submit application at District Social Welfare Office or state e-District portal. 2. Complete document verification. 3. Receive sanction order.',
      official_link: 'https://socialjustice.gov.in (Verify official state/central portal)',
      deadline: 'Open year-round (Verify state portal timelines)',
      last_verified: 'Placeholder Template — Pending Official Verification',
      is_placeholder: true,
    },
  ];

  const insertStmt = db.prepare(`
    INSERT INTO government_schemes (
      scheme_name, category, overview, description, eligibility, benefits,
      required_documents, application_process, official_link, deadline, last_verified, is_placeholder
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const s of placeholderSchemes) {
    insertStmt.run(
      s.scheme_name,
      s.category,
      s.overview,
      s.description,
      s.eligibility,
      s.benefits,
      s.required_documents,
      s.application_process,
      s.official_link,
      s.deadline,
      s.last_verified,
      s.is_placeholder ? 1 : 0
    );
  }
}

function seedDemoAccountIfMissing() {
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get('demo@fomo.in') as { id: number } | undefined;
  if (existing) return existing.id;

  const now = new Date().toISOString();
  const res = db
    .prepare(
      'INSERT INTO users (name, email, password_hash, is_demo, created_at) VALUES (?, ?, ?, ?, ?)'
    )
    .run('Aarav Sharma (Demo)', 'demo@fomo.in', hashPassword('Demo@1234'), 1, now);

  const userId = Number(res.lastInsertRowid);

  db.prepare(
    `INSERT INTO profiles (user_id, profile_picture, preferred_currency, occupation, family_size, notification_preferences)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    userId,
    'avatar-orange',
    'INR',
    'Product Designer & Household Lead',
    3,
    JSON.stringify({
      budget_alerts: true,
      goal_reminders: true,
      scheme_updates: true,
      monthly_summary: true,
    })
  );

  // Use current year & month so demo records always match the active dashboard month
  const today = new Date();
  const currYear = today.getFullYear();
  const currMonth = today.getMonth() + 1;
  const prevMonth = currMonth === 1 ? 12 : currMonth - 1;
  const prevYear = currMonth === 1 ? currYear - 1 : currYear;

  const pad = (n: number) => String(n).padStart(2, '0');
  // Build 6-month prefix helpers so all 6 months on the Chart.js Bar Chart are populated
  const getMonthPrefix = (monthsAgo: number) => {
    const d = new Date(currYear, currMonth - 1 - monthsAgo, 1);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  };

  const m0 = getMonthPrefix(0); // Current month
  const m1 = getMonthPrefix(1);
  const m2 = getMonthPrefix(2);
  const m3 = getMonthPrefix(3);
  const m4 = getMonthPrefix(4);
  const m5 = getMonthPrefix(5);

  const sampleIncomes = [
    { amount: 68000, category: 'Salary', description: 'Monthly salary credit (TechCorp India)', date: `${m0}-01` },
    { amount: 14500, category: 'Freelancing', description: 'UI design consultation for Bengaluru startup', date: `${m0}-11` },
    { amount: 3500, category: 'Investments or returns', description: 'Quarterly mutual fund dividend & FD interest', date: `${m0}-18` },
    { amount: 68000, category: 'Salary', description: 'Monthly salary credit', date: `${m1}-01` },
    { amount: 9000, category: 'Freelancing', description: 'Brand identity sprint project', date: `${m1}-16` },
    { amount: 65000, category: 'Salary', description: 'Monthly salary credit', date: `${m2}-01` },
    { amount: 7500, category: 'Freelancing', description: 'Mobile app audit consultation', date: `${m2}-19` },
    { amount: 65000, category: 'Salary', description: 'Monthly salary credit', date: `${m3}-01` },
    { amount: 4000, category: 'Investments or returns', description: 'NIFTY 50 index fund dividend', date: `${m3}-21` },
    { amount: 65000, category: 'Salary', description: 'Monthly salary credit', date: `${m4}-01` },
    { amount: 62000, category: 'Salary', description: 'Monthly salary credit', date: `${m5}-01` },
    { amount: 6000, category: 'Freelancing', description: 'Design system workshop', date: `${m5}-15` },
  ];

  const insertIncome = db.prepare(
    'INSERT INTO income (user_id, amount, category, description, transaction_date, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  for (const inc of sampleIncomes) {
    insertIncome.run(userId, inc.amount, inc.category, inc.description, inc.date, now);
  }

  const sampleExpenses = [
    { amount: 16500, category: 'Housing', description: 'Monthly apartment rent & society maintenance', date: `${m0}-02` },
    { amount: 4200, category: 'Food', description: 'Monthly kirana groceries, fresh produce & milk', date: `${m0}-05` },
    { amount: 2450, category: 'Bills and utilities', description: 'BESCOM electricity, fiber broadband & mobile bill', date: `${m0}-07` },
    { amount: 1750, category: 'Transportation', description: 'Namma Metro smartcard top-up & auto commutes', date: `${m0}-12` },
    { amount: 3200, category: 'Education', description: 'Online certification course & reference books', date: `${m0}-15` },
    { amount: 2800, category: 'Shopping', description: 'Festive kurta set & home essentials', date: `${m0}-19` },
    { amount: 1450, category: 'Food', description: 'Weekend family dinner at South Indian cafe', date: `${m0}-23` },
    { amount: 1200, category: 'Healthcare', description: 'Pharmacy essentials & routine dental check', date: `${m0}-24` },
    { amount: 1100, category: 'Entertainment', description: 'Cinema tickets & OTT annual family plan share', date: `${m0}-25` },
    // 1 month ago
    { amount: 16500, category: 'Housing', description: 'Monthly apartment rent', date: `${m1}-02` },
    { amount: 4600, category: 'Food', description: 'Groceries & dining', date: `${m1}-10` },
    { amount: 1500, category: 'Transportation', description: 'Metro & fuel', date: `${m1}-14` },
    { amount: 2300, category: 'Bills and utilities', description: 'Electricity & wifi', date: `${m1}-08` },
    { amount: 3100, category: 'Shopping', description: 'Household appliances & cookware', date: `${m1}-20` },
    // 2 months ago
    { amount: 16500, category: 'Housing', description: 'Monthly apartment rent', date: `${m2}-02` },
    { amount: 4900, category: 'Food', description: 'Kirana & fresh vegetables', date: `${m2}-09` },
    { amount: 2100, category: 'Bills and utilities', description: 'Electricity & water bill', date: `${m2}-11` },
    { amount: 2800, category: 'Education', description: 'Technical books & workshop fee', date: `${m2}-17` },
    // 3 months ago
    { amount: 16500, category: 'Housing', description: 'Monthly apartment rent', date: `${m3}-02` },
    { amount: 4400, category: 'Food', description: 'Monthly groceries & dairy', date: `${m3}-06` },
    { amount: 1850, category: 'Transportation', description: 'Metro card & cab rides', date: `${m3}-15` },
    { amount: 2200, category: 'Healthcare', description: 'Annual health checkup package', date: `${m3}-22` },
    // 4 months ago
    { amount: 16000, category: 'Housing', description: 'Monthly apartment rent', date: `${m4}-02` },
    { amount: 4750, category: 'Food', description: 'Household groceries & snacks', date: `${m4}-08` },
    { amount: 2050, category: 'Bills and utilities', description: 'Broadband & electricity bill', date: `${m4}-12` },
    { amount: 1950, category: 'Entertainment', description: 'Family outing & music concert', date: `${m4}-19` },
    // 5 months ago
    { amount: 16000, category: 'Housing', description: 'Monthly apartment rent', date: `${m5}-02` },
    { amount: 4300, category: 'Food', description: 'Monthly kirana groceries', date: `${m5}-07` },
    { amount: 1700, category: 'Transportation', description: 'Commute & rail tickets', date: `${m5}-14` },
    { amount: 2400, category: 'Shopping', description: 'Monsoon essentials & footwear', date: `${m5}-21` },
  ];

  const insertExpense = db.prepare(
    'INSERT INTO expenses (user_id, amount, category, description, transaction_date, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  for (const exp of sampleExpenses) {
    insertExpense.run(userId, exp.amount, exp.category, exp.description, exp.date, now);
  }

  // Monthly budgets matching user prompt example + realistic household allocations
  const sampleBudgets = [
    { category: 'Overall', allocated_amount: 40000, month: currMonth, year: currYear },
    { category: 'Housing', allocated_amount: 17000, month: currMonth, year: currYear },
    { category: 'Food', allocated_amount: 6000, month: currMonth, year: currYear },
    { category: 'Transportation', allocated_amount: 2000, month: currMonth, year: currYear },
    { category: 'Education', allocated_amount: 4000, month: currMonth, year: currYear },
    { category: 'Shopping', allocated_amount: 3000, month: currMonth, year: currYear },
    { category: 'Bills and utilities', allocated_amount: 3000, month: currMonth, year: currYear },
    { category: 'Entertainment', allocated_amount: 2000, month: currMonth, year: currYear },
    { category: 'Healthcare', allocated_amount: 2000, month: currMonth, year: currYear },
  ];

  const insertBudget = db.prepare(
    'INSERT INTO budgets (user_id, category, allocated_amount, month, year, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  for (const b of sampleBudgets) {
    insertBudget.run(userId, b.category, b.allocated_amount, b.month, b.year, now);
  }

  const sampleGoals = [
    {
      goal_name: 'Emergency fund (6 Months)',
      target_amount: 150000,
      current_amount: 112500,
      target_date: `${currYear + 1}-06-30`,
    },
    {
      goal_name: 'New laptop for freelance work',
      target_amount: 85000,
      current_amount: 68000,
      target_date: `${currYear + 1}-03-15`,
    },
    {
      goal_name: 'Family trip to Coorg & Mysuru',
      target_amount: 35000,
      current_amount: 35000,
      target_date: `${currYear}-12-20`,
    },
    {
      goal_name: 'Higher Education Upskilling Fund',
      target_amount: 60000,
      current_amount: 24000,
      target_date: `${currYear + 1}-08-01`,
    },
  ];

  const insertGoal = db.prepare(
    'INSERT INTO savings_goals (user_id, goal_name, target_amount, current_amount, target_date, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  for (const g of sampleGoals) {
    insertGoal.run(userId, g.goal_name, g.target_amount, g.current_amount, g.target_date, now);
  }

  return userId;
}

seedGovernmentSchemes();
seedDemoAccountIfMissing();

interface AuthenticatedRequest extends Request {
  userId?: number;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please log in to access your financial records.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const session = db.prepare('SELECT user_id FROM sessions WHERE token = ?').get(token) as { user_id: number } | undefined;
  if (!session) {
    res.status(401).json({ error: 'Invalid or expired session token. Please log in again.' });
    return;
  }
  req.userId = session.user_id;
  next();
}

function getFullUserProfile(userId: number) {
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.is_demo, u.created_at,
              p.profile_picture, p.preferred_currency, p.occupation, p.family_size, p.notification_preferences
       FROM users u
       LEFT JOIN profiles p ON u.id = p.user_id
       WHERE u.id = ?`
    )
    .get(userId) as Record<string, unknown> | undefined;

  if (!row) return null;
  let prefs = {
    budget_alerts: true,
    goal_reminders: true,
    scheme_updates: true,
    monthly_summary: true,
  };
  try {
    if (typeof row.notification_preferences === 'string') {
      prefs = JSON.parse(row.notification_preferences);
    }
  } catch {
    // keep default prefs
  }

  return {
    id: Number(row.id),
    name: String(row.name),
    email: String(row.email),
    is_demo: Boolean(row.is_demo),
    created_at: String(row.created_at),
    profile_picture: String(row.profile_picture || 'avatar-orange'),
    preferred_currency: String(row.preferred_currency || 'INR'),
    occupation: String(row.occupation || 'Working Professional'),
    family_size: Number(row.family_size || 1),
    notification_preferences: prefs,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // ============================================================================
  // 1. AUTHENTICATION ENDPOINTS (/api/auth/*)
  // ============================================================================
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const { name, email, password, occupation } = req.body || {};
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    if (!cleanName || cleanName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (rawPassword.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long for account security.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in instead.' });
      return;
    }

    const now = new Date().toISOString();
    const insertUser = db
      .prepare('INSERT INTO users (name, email, password_hash, is_demo, created_at) VALUES (?, ?, ?, 0, ?)')
      .run(cleanName, cleanEmail, hashPassword(rawPassword), now);
    const userId = Number(insertUser.lastInsertRowid);

    db.prepare(
      `INSERT INTO profiles (user_id, profile_picture, preferred_currency, occupation, family_size, notification_preferences)
       VALUES (?, ?, 'INR', ?, 1, ?)`
    ).run(
      userId,
      'avatar-orange',
      String(occupation || 'Working Professional').trim(),
      JSON.stringify({
        budget_alerts: true,
        goal_reminders: true,
        scheme_updates: true,
        monthly_summary: true,
      })
    );

    const token = crypto.randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(token, userId, now);

    res.status(201).json({
      token,
      user: getFullUserProfile(userId),
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { email, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    if (!cleanEmail || !rawPassword) {
      res.status(400).json({ error: 'Please enter both your email address and password.' });
      return;
    }

    const userRow = db
      .prepare('SELECT id, password_hash FROM users WHERE email = ?')
      .get(cleanEmail) as { id: number; password_hash: string } | undefined;

    if (!userRow || !verifyPassword(rawPassword, userRow.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password. Please verify your credentials.' });
      return;
    }

    const token = crypto.randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(
      token,
      userRow.id,
      new Date().toISOString()
    );

    res.json({
      token,
      user: getFullUserProfile(userRow.id),
    });
  });

  app.post('/api/auth/demo', (_req: Request, res: Response) => {
    const demoId = seedDemoAccountIfMissing();
    const token = crypto.randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(
      token,
      demoId,
      new Date().toISOString()
    );
    res.json({
      token,
      user: getFullUserProfile(demoId),
    });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.slice(7).trim();
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    res.json({ message: 'Logged out successfully.' });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const profile = getFullUserProfile(req.userId!);
    if (!profile) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    res.json({ user: profile });
  });

  // ============================================================================
  // 2. PROFILE & SETTINGS ENDPOINTS (/api/profile, /api/auth/password)
  // ============================================================================
  app.put('/api/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const {
      name,
      occupation,
      family_size,
      preferred_currency,
      profile_picture,
      notification_preferences,
    } = req.body || {};

    if (name !== undefined) {
      const cleanName = String(name).trim();
      if (cleanName.length < 2) {
        res.status(400).json({ error: 'Name must be at least 2 characters.' });
        return;
      }
      db.prepare('UPDATE users SET name = ? WHERE id = ?').run(cleanName, req.userId!);
    }

    const current = getFullUserProfile(req.userId!);
    if (!current) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    db.prepare(
      `UPDATE profiles
       SET occupation = ?, family_size = ?, preferred_currency = ?, profile_picture = ?, notification_preferences = ?
       WHERE user_id = ?`
    ).run(
      occupation !== undefined ? String(occupation).trim() : current.occupation,
      family_size !== undefined ? Math.max(1, Number(family_size) || 1) : current.family_size,
      preferred_currency !== undefined ? String(preferred_currency) : current.preferred_currency,
      profile_picture !== undefined ? String(profile_picture) : current.profile_picture,
      JSON.stringify(notification_preferences || current.notification_preferences),
      req.userId!
    );

    res.json({ user: getFullUserProfile(req.userId!), message: 'Profile and preferences updated.' });
  });

  app.put('/api/auth/password', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters long.' });
      return;
    }

    const userRow = db
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .get(req.userId!) as { password_hash: string } | undefined;

    if (!userRow || !verifyPassword(String(currentPassword), userRow.password_hash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
      hashPassword(String(newPassword)),
      req.userId!
    );

    res.json({ message: 'Password updated securely.' });
  });

  // ============================================================================
  // 3. INCOME ENDPOINTS (/api/income)
  // ============================================================================
  app.get('/api/income', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM income WHERE user_id = ? ORDER BY transaction_date DESC, id DESC')
      .all(req.userId!) as unknown as IncomeRecord[];
    res.json({ income: rows });
  });

  app.post('/api/income', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const { amount, category, description, transaction_date } = req.body || {};
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      res.status(400).json({ error: 'Please provide a valid positive amount in ₹.' });
      return;
    }
    if (!category || !String(category).trim()) {
      res.status(400).json({ error: 'Please select an income category.' });
      return;
    }
    if (!transaction_date || !/^\d{4}-\d{2}-\d{2}$/.test(String(transaction_date))) {
      res.status(400).json({ error: 'Please select a valid transaction date (YYYY-MM-DD).' });
      return;
    }

    const now = new Date().toISOString();
    const result = db
      .prepare(
        'INSERT INTO income (user_id, amount, category, description, transaction_date, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(
        req.userId!,
        numAmount,
        String(category).trim(),
        String(description || '').trim() || `${category} receipt`,
        String(transaction_date),
        now
      );

    const created = db
      .prepare('SELECT * FROM income WHERE id = ? AND user_id = ?')
      .get(Number(result.lastInsertRowid), req.userId!);
    res.status(201).json({ record: created });
  });

  app.put('/api/income/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const recordId = Number(req.params.id);
    const existing = db
      .prepare('SELECT id FROM income WHERE id = ? AND user_id = ?')
      .get(recordId, req.userId!);
    if (!existing) {
      res.status(404).json({ error: 'Income record not found or access denied.' });
      return;
    }

    const { amount, category, description, transaction_date } = req.body || {};
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      res.status(400).json({ error: 'Please provide a valid positive amount in ₹.' });
      return;
    }

    db.prepare(
      'UPDATE income SET amount = ?, category = ?, description = ?, transaction_date = ? WHERE id = ? AND user_id = ?'
    ).run(
      numAmount,
      String(category).trim(),
      String(description || '').trim(),
      String(transaction_date),
      recordId,
      req.userId!
    );

    const updated = db
      .prepare('SELECT * FROM income WHERE id = ? AND user_id = ?')
      .get(recordId, req.userId!);
    res.json({ record: updated });
  });

  app.delete('/api/income/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const recordId = Number(req.params.id);
    const result = db
      .prepare('DELETE FROM income WHERE id = ? AND user_id = ?')
      .run(recordId, req.userId!);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Income record not found or unauthorized.' });
      return;
    }
    res.json({ deletedId: recordId });
  });

  // ============================================================================
  // 4. EXPENSE ENDPOINTS (/api/expenses)
  // ============================================================================
  app.get('/api/expenses', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM expenses WHERE user_id = ? ORDER BY transaction_date DESC, id DESC')
      .all(req.userId!) as unknown as ExpenseRecord[];
    res.json({ expenses: rows });
  });

  app.post('/api/expenses', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const { amount, category, description, transaction_date } = req.body || {};
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      res.status(400).json({ error: 'Please provide a valid positive expense amount in ₹.' });
      return;
    }
    if (!category || !String(category).trim()) {
      res.status(400).json({ error: 'Please select an expense category.' });
      return;
    }
    if (!transaction_date || !/^\d{4}-\d{2}-\d{2}$/.test(String(transaction_date))) {
      res.status(400).json({ error: 'Please select a valid transaction date (YYYY-MM-DD).' });
      return;
    }

    const now = new Date().toISOString();
    const result = db
      .prepare(
        'INSERT INTO expenses (user_id, amount, category, description, transaction_date, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(
        req.userId!,
        numAmount,
        String(category).trim(),
        String(description || '').trim() || `${category} expense`,
        String(transaction_date),
        now
      );

    const created = db
      .prepare('SELECT * FROM expenses WHERE id = ? AND user_id = ?')
      .get(Number(result.lastInsertRowid), req.userId!);
    res.status(201).json({ record: created });
  });

  app.put('/api/expenses/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const recordId = Number(req.params.id);
    const existing = db
      .prepare('SELECT id FROM expenses WHERE id = ? AND user_id = ?')
      .get(recordId, req.userId!);
    if (!existing) {
      res.status(404).json({ error: 'Expense record not found or access denied.' });
      return;
    }

    const { amount, category, description, transaction_date } = req.body || {};
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      res.status(400).json({ error: 'Please provide a valid positive expense amount in ₹.' });
      return;
    }

    db.prepare(
      'UPDATE expenses SET amount = ?, category = ?, description = ?, transaction_date = ? WHERE id = ? AND user_id = ?'
    ).run(
      numAmount,
      String(category).trim(),
      String(description || '').trim(),
      String(transaction_date),
      recordId,
      req.userId!
    );

    const updated = db
      .prepare('SELECT * FROM expenses WHERE id = ? AND user_id = ?')
      .get(recordId, req.userId!);
    res.json({ record: updated });
  });

  app.delete('/api/expenses/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const recordId = Number(req.params.id);
    const result = db
      .prepare('DELETE FROM expenses WHERE id = ? AND user_id = ?')
      .run(recordId, req.userId!);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Expense record not found or unauthorized.' });
      return;
    }
    res.json({ deletedId: recordId });
  });

  // ============================================================================
  // 5. BUDGET ENDPOINTS (/api/budgets)
  // ============================================================================
  app.get('/api/budgets', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM budgets WHERE user_id = ? ORDER BY year DESC, month DESC, id ASC')
      .all(req.userId!) as unknown as BudgetRecord[];
    res.json({ budgets: rows });
  });

  app.post('/api/budgets', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const { category, allocated_amount, month, year } = req.body || {};
    const numAmount = Number(allocated_amount);
    const numMonth = Number(month) || new Date().getMonth() + 1;
    const numYear = Number(year) || new Date().getFullYear();

    if (!category || !String(category).trim()) {
      res.status(400).json({ error: 'Please select a budget category.' });
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      res.status(400).json({ error: 'Budget allocation must be greater than ₹0.' });
      return;
    }

    // Upsert if budget for same user, category, month, year already exists
    const existing = db
      .prepare(
        'SELECT id FROM budgets WHERE user_id = ? AND category = ? AND month = ? AND year = ?'
      )
      .get(req.userId!, String(category).trim(), numMonth, numYear) as { id: number } | undefined;

    if (existing) {
      db.prepare('UPDATE budgets SET allocated_amount = ? WHERE id = ? AND user_id = ?').run(
        numAmount,
        existing.id,
        req.userId!
      );
      const updated = db.prepare('SELECT * FROM budgets WHERE id = ?').get(existing.id);
      res.json({ record: updated });
      return;
    }

    const now = new Date().toISOString();
    const result = db
      .prepare(
        'INSERT INTO budgets (user_id, category, allocated_amount, month, year, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(req.userId!, String(category).trim(), numAmount, numMonth, numYear, now);

    const created = db
      .prepare('SELECT * FROM budgets WHERE id = ?')
      .get(Number(result.lastInsertRowid));
    res.status(201).json({ record: created });
  });

  app.put('/api/budgets/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const recordId = Number(req.params.id);
    const existing = db
      .prepare('SELECT id FROM budgets WHERE id = ? AND user_id = ?')
      .get(recordId, req.userId!);
    if (!existing) {
      res.status(404).json({ error: 'Budget record not found.' });
      return;
    }
    const { allocated_amount, category } = req.body || {};
    const numAmount = Number(allocated_amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      res.status(400).json({ error: 'Budget limit must be greater than ₹0.' });
      return;
    }

    if (category) {
      db.prepare('UPDATE budgets SET allocated_amount = ?, category = ? WHERE id = ? AND user_id = ?').run(
        numAmount,
        String(category).trim(),
        recordId,
        req.userId!
      );
    } else {
      db.prepare('UPDATE budgets SET allocated_amount = ? WHERE id = ? AND user_id = ?').run(
        numAmount,
        recordId,
        req.userId!
      );
    }

    const updated = db.prepare('SELECT * FROM budgets WHERE id = ?').get(recordId);
    res.json({ record: updated });
  });

  app.delete('/api/budgets/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const recordId = Number(req.params.id);
    const result = db
      .prepare('DELETE FROM budgets WHERE id = ? AND user_id = ?')
      .run(recordId, req.userId!);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Budget record not found.' });
      return;
    }
    res.json({ deletedId: recordId });
  });

  // ============================================================================
  // 6. SAVINGS GOALS ENDPOINTS (/api/goals)
  // ============================================================================
  app.get('/api/goals', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM savings_goals WHERE user_id = ? ORDER BY target_date ASC, id DESC')
      .all(req.userId!) as unknown as SavingsGoalRecord[];
    res.json({ goals: rows });
  });

  app.post('/api/goals', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const { goal_name, target_amount, current_amount, target_date } = req.body || {};
    const cleanName = String(goal_name || '').trim();
    const numTarget = Number(target_amount);
    const numCurrent = Number(current_amount || 0);

    if (!cleanName) {
      res.status(400).json({ error: 'Please enter a savings goal name.' });
      return;
    }
    if (!Number.isFinite(numTarget) || numTarget <= 0) {
      res.status(400).json({ error: 'Target amount must be greater than ₹0.' });
      return;
    }
    if (!Number.isFinite(numCurrent) || numCurrent < 0) {
      res.status(400).json({ error: 'Current saved amount cannot be negative.' });
      return;
    }

    const now = new Date().toISOString();
    const result = db
      .prepare(
        'INSERT INTO savings_goals (user_id, goal_name, target_amount, current_amount, target_date, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(
        req.userId!,
        cleanName,
        numTarget,
        numCurrent,
        String(target_date || `${new Date().getFullYear() + 1}-12-31`),
        now
      );

    const created = db
      .prepare('SELECT * FROM savings_goals WHERE id = ?')
      .get(Number(result.lastInsertRowid));
    res.status(201).json({ record: created });
  });

  app.put('/api/goals/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const recordId = Number(req.params.id);
    const existing = db
      .prepare('SELECT * FROM savings_goals WHERE id = ? AND user_id = ?')
      .get(recordId, req.userId!) as SavingsGoalRecord | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Savings goal not found.' });
      return;
    }

    const { goal_name, target_amount, current_amount, target_date } = req.body || {};
    const updatedName = goal_name !== undefined ? String(goal_name).trim() : existing.goal_name;
    const updatedTarget = target_amount !== undefined ? Number(target_amount) : existing.target_amount;
    const updatedCurrent = current_amount !== undefined ? Number(current_amount) : existing.current_amount;
    const updatedDate = target_date !== undefined ? String(target_date) : existing.target_date;

    if (!updatedName || updatedTarget <= 0 || updatedCurrent < 0) {
      res.status(400).json({ error: 'Invalid savings goal amounts.' });
      return;
    }

    db.prepare(
      'UPDATE savings_goals SET goal_name = ?, target_amount = ?, current_amount = ?, target_date = ? WHERE id = ? AND user_id = ?'
    ).run(updatedName, updatedTarget, updatedCurrent, updatedDate, recordId, req.userId!);

    const updated = db.prepare('SELECT * FROM savings_goals WHERE id = ?').get(recordId);
    res.json({ record: updated });
  });

  app.delete('/api/goals/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const recordId = Number(req.params.id);
    const result = db
      .prepare('DELETE FROM savings_goals WHERE id = ? AND user_id = ?')
      .run(recordId, req.userId!);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Savings goal not found.' });
      return;
    }
    res.json({ deletedId: recordId });
  });

  // ============================================================================
  // 7. GOVERNMENT SCHEMES ENDPOINTS (/api/schemes)
  // ============================================================================
  app.get('/api/schemes', (_req: Request, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM government_schemes ORDER BY id ASC')
      .all() as unknown as GovernmentSchemeRecord[];
    res.json({
      schemes: rows.map((r) => ({
        ...r,
        is_placeholder: Boolean(r.is_placeholder),
      })),
    });
  });

  app.get('/api/schemes/:id', (req: Request, res: Response) => {
    const schemeId = Number(req.params.id);
    const row = db
      .prepare('SELECT * FROM government_schemes WHERE id = ?')
      .get(schemeId) as unknown as GovernmentSchemeRecord | undefined;
    if (!row) {
      res.status(404).json({ error: 'Government scheme not found.' });
      return;
    }
    res.json({
      scheme: {
        ...row,
        is_placeholder: Boolean(row.is_placeholder),
      },
    });
  });

  // ============================================================================
  // 8. DASHBOARD & INSIGHTS ENDPOINTS (/api/dashboard, /api/insights)
  // ============================================================================
  function buildUserAnalytics(userId: number, queryMonth?: number, queryYear?: number) {
    const now = new Date();
    const month = queryMonth || now.getMonth() + 1;
    const year = queryYear || now.getFullYear();

    const incomes = db
      .prepare('SELECT * FROM income WHERE user_id = ? ORDER BY transaction_date DESC, id DESC')
      .all(userId) as unknown as IncomeRecord[];

    const expenses = db
      .prepare('SELECT * FROM expenses WHERE user_id = ? ORDER BY transaction_date DESC, id DESC')
      .all(userId) as unknown as ExpenseRecord[];

    const budgets = db
      .prepare('SELECT * FROM budgets WHERE user_id = ?')
      .all(userId) as unknown as BudgetRecord[];

    const goals = db
      .prepare('SELECT * FROM savings_goals WHERE user_id = ? ORDER BY target_date ASC')
      .all(userId) as unknown as SavingsGoalRecord[];

    const schemes = db
      .prepare('SELECT * FROM government_schemes LIMIT 3')
      .all() as unknown as GovernmentSchemeRecord[];

    const totals = computeFinancialTotals(incomes, expenses, goals, month, year);
    const budgetOverview = computeBudgetOverview(budgets, expenses, month, year);

    const monthExpenses = expenses.filter((e) => {
      const ym = getYearMonth(e.transaction_date);
      return ym.month === month && ym.year === year;
    });

    const categoryExpenseBreakdown = computeCategoryBreakdown(
      monthExpenses.length > 0 ? monthExpenses : expenses
    );

    // Build last 6 months trend
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyTrend = [];
    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(year, month - 1 - offset, 1);
      const m = d.getMonth() + 1;
      const y = d.getFullYear();
      const incSum = incomes
        .filter((i) => {
          const ym = getYearMonth(i.transaction_date);
          return ym.month === m && ym.year === y;
        })
        .reduce((s, i) => s + Number(i.amount || 0), 0);

      const expSum = expenses
        .filter((e) => {
          const ym = getYearMonth(e.transaction_date);
          return ym.month === m && ym.year === y;
        })
        .reduce((s, e) => s + Number(e.amount || 0), 0);

      monthlyTrend.push({
        label: `${monthNames[m - 1]} ${String(y).slice(2)}`,
        month: m,
        year: y,
        income: incSum,
        expenses: expSum,
      });
    }

    const combinedTransactions = [
      ...incomes.map((i) => ({
        id: `inc-${i.id}`,
        recordId: i.id,
        type: 'income' as const,
        amount: Number(i.amount),
        category: i.category,
        description: i.description,
        transaction_date: i.transaction_date,
      })),
      ...expenses.map((e) => ({
        id: `exp-${e.id}`,
        recordId: e.id,
        type: 'expense' as const,
        amount: Number(e.amount),
        category: e.category,
        description: e.description,
        transaction_date: e.transaction_date,
      })),
    ]
      .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date))
      .slice(0, 8);

    const activeGoals = goals.map((g) => {
      const target = Number(g.target_amount || 0);
      const current = Number(g.current_amount || 0);
      const remainingAmount = Math.max(0, target - current);
      const progressPercent = target > 0 ? Math.min(100, Math.round((current / target) * 1000) / 10) : 0;
      return {
        ...g,
        remainingAmount,
        progressPercent,
      };
    });

    const insights = generateDataDrivenInsights(incomes, expenses, budgets, goals, month, year);

    return {
      totals,
      budgetOverview,
      categoryExpenseBreakdown,
      monthlyTrend,
      recentTransactions: combinedTransactions,
      activeGoals,
      insights,
      recommendedSchemes: schemes.map((s) => ({
        ...s,
        is_placeholder: Boolean(s.is_placeholder),
      })),
    };
  }

  app.get('/api/dashboard', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const qMonth = req.query.month ? Number(req.query.month) : undefined;
    const qYear = req.query.year ? Number(req.query.year) : undefined;
    res.json(buildUserAnalytics(req.userId!, qMonth, qYear));
  });

  app.get('/api/insights', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const qMonth = req.query.month ? Number(req.query.month) : undefined;
    const qYear = req.query.year ? Number(req.query.year) : undefined;
    const data = buildUserAnalytics(req.userId!, qMonth, qYear);
    res.json({
      insights: data.insights,
      totals: data.totals,
      budgetOverview: data.budgetOverview,
      categoryExpenseBreakdown: data.categoryExpenseBreakdown,
      monthlyTrend: data.monthlyTrend,
    });
  });

  // ============================================================================
  // 9. GEMINI AI SCHEME PERSONALIZATION & SEARCH-GROUNDED CHAT (/api/schemes/ai-*)
  // ============================================================================
  function getGeminiClient() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      throw new Error(
        'GEMINI_API_KEY is not configured. Please check your API key in the Settings > Secrets panel.'
      );
    }
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }

  function buildUserFinancialContextSummary(
    userId: number,
    customFilters?: {
      state?: string;
      ageGroup?: string;
      employmentStatus?: string;
      priorityCategory?: string;
    }
  ) {
    const profile = getFullUserProfile(userId);
    const analytics = buildUserAnalytics(userId);
    const topExpenseCategories = analytics.categoryExpenseBreakdown
      .slice(0, 4)
      .map((c) => `${c.category} (₹${c.amount.toLocaleString('en-IN')})`)
      .join(', ');
    const goalNames = analytics.activeGoals
      .map(
        (g) =>
          `${g.goal_name} (Saved ₹${g.current_amount.toLocaleString('en-IN')} of ₹${g.target_amount.toLocaleString('en-IN')})`
      )
      .join('; ');

    return `
User Financial & Household Profile:
- Name: ${profile?.name || 'User'}
- Primary Role / Occupation: ${customFilters?.employmentStatus || profile?.occupation || 'Working Professional'}
- Household Family Size: ${profile?.family_size || 1} members
- State / Region: ${customFilters?.state || 'All India (Central & State Schemes)'}
- Age Bracket: ${customFilters?.ageGroup || 'Adult (18-60 years)'}
- Priority Welfare Interest: ${customFilters?.priorityCategory || 'All relevant central & state schemes'}
- Recorded Monthly Income: ₹${analytics.totals.monthlyIncome.toLocaleString('en-IN')} (Total Recorded Income: ₹${analytics.totals.totalIncome.toLocaleString('en-IN')})
- Recorded Monthly Expenses: ₹${analytics.totals.monthlyExpenses.toLocaleString('en-IN')}
- Top Spending Categories: ${topExpenseCategories || 'None recorded yet'}
- Active Savings Goals: ${goalNames || 'None recorded yet'}
`.trim();
  }

  function extractGroundingSources(response: unknown) {
    const sources: { uri: string; title: string }[] = [];
    const seen = new Set<string>();
    const candidates = (response as {
      candidates?: {
        groundingMetadata?: {
          groundingChunks?: { web?: { uri?: string; title?: string } }[];
        };
      }[];
    })?.candidates;

    const chunks = candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    for (const chunk of chunks) {
      const uri = chunk?.web?.uri;
      const title = chunk?.web?.title || uri;
      if (uri && !seen.has(uri)) {
        seen.add(uri);
        sources.push({ uri, title: String(title) });
      }
    }
    return sources;
  }

  app.post(
    '/api/schemes/ai-personalize',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const ai = getGeminiClient();
        const { state, ageGroup, employmentStatus, priorityCategory } = req.body || {};
        const userContext = buildUserFinancialContextSummary(req.userId!, {
          state,
          ageGroup,
          employmentStatus,
          priorityCategory,
        });

        const prompt = `
Based on the following user's actual FOMO financial profile, income level, household size, occupation, and savings goals:

${userContext}

Use Google Search to identify and recommend 3 to 4 real, currently active Government of India (or relevant State Government) schemes, subsidies, scholarships, pension/insurance programmes, or MSME/employment support schemes that best fit this specific individual and their household.

For each recommended scheme, clearly structure:
1. **Official Scheme Name & Ministry/Department**
2. **Why It Matches Your FOMO Profile** (Connect directly to their occupation, ₹${buildUserAnalytics(req.userId!).totals.monthlyIncome.toLocaleString('en-IN')} monthly income, family size, or savings goals)
3. **Key Eligibility Criteria & Benefits**
4. **Required Documents & Official Portal to Verify/Apply**

Keep the tone warm, encouraging, and easy to understand for someone improving their financial literacy. Never invent scheme names—only cite real schemes verified via Google Search.
`.trim();

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'You are FOMO AI Scheme Advisor, an expert Indian financial literacy and public welfare advisor. You personalize government scheme recommendations based on the user’s real income, household size, occupation, expenses, and savings goals. Always ground your recommendations in real, verified Indian government portals (such as myscheme.gov.in, india.gov.in, scholarships.gov.in, jansamarth.in, or official ministry websites) using Google Search.',
            tools: [{ googleSearch: {} }],
          },
        });

        res.json({
          recommendationText: response.text || 'No recommendations could be generated at this time.',
          sources: extractGroundingSources(response),
          profileSummaryUsed: userContext,
        });
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Failed to generate personalized AI scheme recommendations.';
        res.status(500).json({ error: msg });
      }
    }
  );

  app.post(
    '/api/schemes/ai-chat',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const ai = getGeminiClient();
        const { messages, state, ageGroup, employmentStatus } = req.body || {};

        if (!Array.isArray(messages) || messages.length === 0) {
          res.status(400).json({ error: 'Please provide at least one message in the conversation.' });
          return;
        }

        const userContext = buildUserFinancialContextSummary(req.userId!, {
          state,
          ageGroup,
          employmentStatus,
        });

        // Format multi-turn conversation history for Gemini
        const contents = messages.map((m: { role: string; text: string }) => ({
          role: m.role === 'model' ? 'model' : 'user',
          parts: [{ text: String(m.text || '') }],
        }));

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction: `You are FOMO AI Scheme & Welfare Advisor, a friendly, accurate multi-turn financial literacy and government schemes assistant for Indian users.
Here is the authenticated user's live financial profile from FOMO:
${userContext}

Guidelines:
- Personalize every answer to the user's occupation, monthly income (in ₹), household size, and financial goals.
- Use Google Search grounding to provide accurate, up-to-date details on real Government of India and State schemes, eligibility criteria, required documents, deadlines, and official application websites.
- Never fabricate government scheme rules or links; always encourage verifying on the official portal links provided.
- Format your responses clearly with bullet points and plain, accessible language.`,
            tools: [{ googleSearch: {} }],
          },
        });

        res.json({
          reply: response.text || 'I could not generate a response. Please try asking again.',
          sources: extractGroundingSources(response),
        });
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Failed to communicate with FOMO AI Scheme Advisor.';
        res.status(500).json({ error: msg });
      }
    }
  );

  // ============================================================================
  // VITE MIDDLEWARE / PRODUCTION ASSETS
  // ============================================================================
  const distPath = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (isProd) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FOMO Financial Platform Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FOMO server:', err);
  process.exit(1);
});
