import express, { Request, Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import { GovernmentSchemeRecord } from './src/types/finance';

const PORT = 3000;
const DB_PATH = path.resolve(process.cwd(), 'fomo.db');
const db = new DatabaseSync(DB_PATH);

// Public Government Schemes reference catalogue
db.exec(`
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

function seedGovernmentSchemes() {
  const countRow = db
    .prepare('SELECT COUNT(*) as count FROM government_schemes')
    .get() as { count: number };
  if (countRow.count > 0) return;

  const placeholderSchemes: Omit<GovernmentSchemeRecord, 'id'>[] = [
    {
      scheme_name: '[PLACEHOLDER TEMPLATE] Higher Education Merit & Means Scholarship',
      category: 'Education scholarships',
      overview:
        'Sample placeholder entry for central/state undergraduate & postgraduate academic scholarship templates.',
      description:
        'This is a clearly marked placeholder template for academic scholarship programmes. Before production use, populate with verified scheme details from the National Scholarship Portal (NSP) or respective State Higher Education department.',
      eligibility:
        'Placeholder Criteria: Students enrolled in recognized degree/diploma institutions meeting verified annual family income thresholds (to be verified from official notification).',
      benefits:
        'Placeholder Benefit: Annual tuition fee waiver and maintenance allowance (verify exact rupee disbursement schedule from official gazette).',
      required_documents:
        'Aadhaar Card / Student ID, Previous Academic Marksheets, Verified Family Income Certificate, Bank Passbook with IFSC, Bonafide Student Certificate.',
      application_process:
        '1. Verify official notification on National Scholarship Portal. 2. Complete One-Time Registration (OTR). 3. Upload scanned academic & income certificates. 4. Submit for institute-level verification.',
      official_link: 'https://scholarships.gov.in (Verify specific scheme portal before applying)',
      deadline: 'Placeholder Deadline — Refer to current academic year official notification',
      last_verified: 'Placeholder Template — Pending Official Verification',
      is_placeholder: true,
    },
    {
      scheme_name: '[PLACEHOLDER TEMPLATE] Student Hostel & Book Bank Assistance Grant',
      category: 'Student assistance',
      overview:
        'Sample placeholder entry for student living stipend, textbook grant, and digital learning device support.',
      description:
        'Placeholder record representing student welfare and learning material assistance programmes administered by central or state welfare boards.',
      eligibility:
        'Placeholder Criteria: Full-time students from eligible socio-economic categories enrolled in technical, vocational, or university courses.',
      benefits:
        'Placeholder Benefit: Reimbursement for hostel boarding, book allowance, or learning equipment subsidy (subject to official government verification).',
      required_documents:
        'College Admission Receipt, Hostel Allotment Letter, Income & Category Certificate, Aadhaar-linked Bank Account.',
      application_process:
        '1. Obtain application form from state student welfare portal. 2. Attach principal attestation. 3. Submit online before semester cutoff date.',
      official_link: 'https://www.india.gov.in (Official portal link pending verification)',
      deadline: 'Placeholder Deadline — Check current semester schedule',
      last_verified: 'Placeholder Template — Pending Official Verification',
      is_placeholder: true,
    },
    {
      scheme_name: '[PLACEHOLDER TEMPLATE] Household Healthcare & Social Security Cover',
      category: 'Government welfare schemes',
      overview:
        'Sample placeholder entry for family health protection, maternity support, and social welfare coverage.',
      description:
        'Clearly marked development placeholder for public household welfare and family health assurance programmes.',
      eligibility:
        'Placeholder Criteria: Eligible low- and middle-income households listed in verified socio-economic or ration databases.',
      benefits:
        'Placeholder Benefit: Cashless hospitalization coverage at empaneled public/private hospitals or direct benefit transfer welfare support.',
      required_documents:
        'Family Ration Card / Household ID, Aadhaar Cards of family members, Domicile Certificate, Active Mobile Number.',
      application_process:
        '1. Check household eligibility at nearest Common Service Centre (CSC) or official welfare portal. 2. Complete e-KYC verification. 3. Download beneficiary card.',
      official_link: 'https://www.myscheme.gov.in (Verify exact welfare portal)',
      deadline: 'Open throughout the year (Subject to official scheme rules)',
      last_verified: 'Placeholder Template — Pending Official Verification',
      is_placeholder: true,
    },
    {
      scheme_name: '[PLACEHOLDER TEMPLATE] Domestic Clean Cooking & Solar Rooftop Subsidy',
      category: 'Subsidies',
      overview:
        'Sample placeholder entry for household energy, clean cooking fuel, and residential utility subsidies.',
      description:
        'Clearly marked development placeholder representing direct benefit transfer (DBT) subsidies for household utilities and renewable energy adoption.',
      eligibility:
        'Placeholder Criteria: Adult household members with active utility connections and Aadhaar-seeded bank accounts for Direct Benefit Transfer.',
      benefits:
        'Placeholder Benefit: Direct subsidy credited to linked bank account per eligible refill or capital subsidy on approved residential installation.',
      required_documents:
        'Aadhaar Card, Electricity Bill / Consumer Connection Number, Bank Account with DBT enabled, Proof of Address.',
      application_process:
        '1. Register consumer connection on official ministry portal. 2. Complete Aadhaar e-KYC and bank mandate. 3. Track DBT credit status online.',
      official_link: 'https://dbtbharat.gov.in (Verify specific ministry portal)',
      deadline: 'Placeholder Deadline — Refer to current financial year circular',
      last_verified: 'Placeholder Template — Pending Official Verification',
      is_placeholder: true,
    },
    {
      scheme_name: '[PLACEHOLDER TEMPLATE] Youth Skill Certification & Apprenticeship Stipend',
      category: 'Employment assistance',
      overview:
        'Sample placeholder entry for vocational skill training, apprenticeship stipends, and job placement assistance.',
      description:
        'Placeholder template for government-backed youth employability, digital upskilling, and industrial apprenticeship programmes.',
      eligibility:
        'Placeholder Criteria: Unemployed youth, recent graduates, or school leavers aged 18–35 years seeking certified vocational training.',
      benefits:
        'Placeholder Benefit: Free accredited skill training, assessment certification, and monthly apprenticeship stipend during on-the-job training.',
      required_documents:
        'Educational Certificates, Aadhaar Card, Passport-size Photographs, Bank Account Details.',
      application_process:
        '1. Select training sector on official skill development portal. 2. Enroll at an accredited training partner centre. 3. Complete assessment and placement registration.',
      official_link: 'https://www.ncs.gov.in (Verify official skill/employment portal)',
      deadline: 'Rolling batch admissions (Verify batch schedule officially)',
      last_verified: 'Placeholder Template — Pending Official Verification',
      is_placeholder: true,
    },
    {
      scheme_name: '[PLACEHOLDER TEMPLATE] Micro-Enterprise Collateral-Free Working Capital Scheme',
      category: 'Small business support',
      overview:
        'Sample placeholder entry for MSME credit support, street vendor working capital, and artisan toolkits.',
      description:
        'Clearly marked placeholder for small business credit guarantee, micro-unit working capital loans, and entrepreneurship subsidy schemes.',
      eligibility:
        'Placeholder Criteria: Non-corporate small/micro business owners, self-employed artisans, retail shopkeepers, or service enterprises.',
      benefits:
        'Placeholder Benefit: Collateral-free institutional credit facility or interest subvention on prompt repayment (verify exact slabs from official lending guidelines).',
      required_documents:
        'Udyam Registration / Trade License, KYC Documents of Proprietor, Last 6 Months Bank Statement, Business Plan or Quotation.',
      application_process:
        '1. Prepare business activity summary. 2. Apply via official digital lending portal or designated public sector bank branch. 3. Complete verification with credit officer.',
      official_link: 'https://msme.gov.in (Verify official scheme guidelines)',
      deadline: 'Placeholder Deadline — Subject to annual banking allocation',
      last_verified: 'Placeholder Template — Pending Official Verification',
      is_placeholder: true,
    },
    {
      scheme_name: '[PLACEHOLDER TEMPLATE] Micro-Savings Pension & Accident Insurance Programme',
      category: 'Financial assistance programmes',
      overview:
        'Sample placeholder entry for accessible micro-insurance, pension co-contribution, and financial inclusion schemes.',
      description:
        'Placeholder record for financial inclusion schemes designed for unorganized sector workers, homemakers, and low-income earners.',
      eligibility:
        'Placeholder Criteria: Savings bank account holders within the eligible age bracket defined by the respective pension or insurance scheme.',
      benefits:
        'Placeholder Benefit: Assured monthly pension after age 60 or renewable accidental/life cover at nominal annual premium (verify official tariff tables).',
      required_documents:
        'Aadhaar Card, Active Savings Bank or Post Office Account, Nominee Details, Auto-debit Consent Form.',
      application_process:
        '1. Contact home bank branch or net-banking portal. 2. Submit enrollment & auto-debit mandate. 3. Retain acknowledgment certificate.',
      official_link: 'https://financialservices.gov.in (Verify official notification)',
      deadline: 'Annual renewal cycle (Verify exact cutoff dates officially)',
      last_verified: 'Placeholder Template — Pending Official Verification',
      is_placeholder: true,
    },
    {
      scheme_name: '[PLACEHOLDER TEMPLATE] Senior Citizen & Differently-Abled Assistive Living Grant',
      category: 'Other public welfare programmes',
      overview:
        'Sample placeholder entry for senior citizen pension support, assistive devices, and community welfare grants.',
      description:
        'Clearly marked placeholder for public social assistance programmes supporting senior citizens, widows, and persons with disabilities.',
      eligibility:
        'Placeholder Criteria: Senior citizens aged 60+ or persons with certified disability meeting household income guidelines.',
      benefits:
        'Placeholder Benefit: Monthly social security pension credit and free assistive mobility/hearing aids through verified distribution camps.',
      required_documents:
        'Age Proof / Disability Certificate (UDID), Income Certificate, Aadhaar Card, Bank Passbook.',
      application_process:
        '1. Submit application at District Social Welfare Office or state e-District portal. 2. Complete document verification. 3. Receive sanction order.',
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

seedGovernmentSchemes();

interface ClientFinancialContext {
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

function buildFinancialContextSummaryFromPayload(
  financialContext?: ClientFinancialContext,
  customFilters?: {
    state?: string;
    ageGroup?: string;
    employmentStatus?: string;
    priorityCategory?: string;
  }
) {
  const monthlyIncome = Number(financialContext?.monthlyIncome || 0);
  const totalIncome = Number(financialContext?.totalIncome || monthlyIncome);
  const monthlyExpenses = Number(financialContext?.monthlyExpenses || 0);
  const totalSavings = Number(financialContext?.totalSavings || 0);
  const familySize = Math.max(1, Number(financialContext?.familySize || 1));

  const summary = `
User Financial & Household Profile:
- Name: ${String(financialContext?.name || 'User').slice(0, 80)}
- Primary Role / Occupation: ${customFilters?.employmentStatus || financialContext?.occupation || 'Working Professional'}
- Household Family Size: ${familySize} members
- State / Region: ${customFilters?.state || 'All India (Central & State Schemes)'}
- Age Bracket: ${customFilters?.ageGroup || 'Adult (18-60 years)'}
- Priority Welfare Interest: ${customFilters?.priorityCategory || 'All relevant central & state schemes'}
- Recorded Monthly Income: ₹${monthlyIncome.toLocaleString('en-IN')} (Total Recorded Income: ₹${totalIncome.toLocaleString('en-IN')})
- Recorded Monthly Expenses: ₹${monthlyExpenses.toLocaleString('en-IN')}
- Total Accumulated Savings: ₹${totalSavings.toLocaleString('en-IN')}
- Top Spending Categories: ${financialContext?.topExpenseCategories || 'None recorded yet'}
- Active Savings Goals: ${financialContext?.activeGoals || 'None recorded yet'}
`.trim();

  return { summary, monthlyIncome };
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

async function startServer() {
  const app = express();
  app.use(express.json());

  // ============================================================================
  // 1. GOVERNMENT SCHEMES REFERENCE CATALOGUE (/api/schemes)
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
  // 2. GEMINI AI SCHEME PERSONALIZATION & SEARCH-GROUNDED CHAT (/api/schemes/ai-*)
  // ============================================================================
  app.post('/api/schemes/ai-personalize', async (req: Request, res: Response) => {
    try {
      const ai = getGeminiClient();
      const { state, ageGroup, employmentStatus, priorityCategory, financialContext } =
        req.body || {};
      const { summary: userContext, monthlyIncome } = buildFinancialContextSummaryFromPayload(
        financialContext,
        {
          state,
          ageGroup,
          employmentStatus,
          priorityCategory,
        }
      );

      const prompt = `
Based on the following user's actual FOMO financial profile, income level, household size, occupation, and savings goals:

${userContext}

Use Google Search to identify and recommend 3 to 4 real, currently active Government of India (or relevant State Government) schemes, subsidies, scholarships, pension/insurance programmes, or MSME/employment support schemes that best fit this specific individual and their household.

For each recommended scheme, clearly structure:
1. **Official Scheme Name & Ministry/Department**
2. **Why It Matches Your FOMO Profile** (Connect directly to their occupation, ₹${monthlyIncome.toLocaleString('en-IN')} monthly income, family size, or savings goals)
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
  });

  app.post('/api/schemes/ai-chat', async (req: Request, res: Response) => {
    try {
      const ai = getGeminiClient();
      const { messages, state, ageGroup, employmentStatus, financialContext } = req.body || {};

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'Please provide at least one message in the conversation.' });
        return;
      }

      const { summary: userContext } = buildFinancialContextSummaryFromPayload(financialContext, {
        state,
        ageGroup,
        employmentStatus,
      });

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
  });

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
