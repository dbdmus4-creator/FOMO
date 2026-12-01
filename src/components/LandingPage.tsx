import React from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Compass,
  Landmark,
  PiggyBank,
  ShieldCheck,
  Target,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { BalanceSpheresArtwork, SculpturalRingsArtwork } from './LifestyleArtwork';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
  onStartDemo: () => void;
  isLoadingDemo?: boolean;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenAuth,
  onStartDemo,
  isLoadingDemo = false,
}) => {
  return (
    <div className="min-h-screen bg-[#F5EBDD] text-[#292725] flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#F5EBDD]/90 backdrop-blur-md border-b border-[#292725]/10">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Brand Title */}
          <a
            href="#top"
            className="text-2xl font-display font-extrabold tracking-tight text-[#292725] whitespace-nowrap shrink-0"
          >
            FOMO<span className="text-[#B85C38]">.</span>
          </a>

          {/* Zone 2: 4 concise single-line navigation links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#292725]/80">
            <a
              href="#features"
              className="hover:text-[#B85C38] transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="hover:text-[#B85C38] transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#schemes-preview"
              className="hover:text-[#B85C38] transition-colors whitespace-nowrap shrink-0"
            >
              Welfare Schemes
            </a>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hover:text-[#B85C38] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-5 py-2.5 text-sm font-semibold text-[#FAF5EE] bg-[#B85C38] hover:bg-[#9B492A] rounded-full transition-colors whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section with Interactive Lifestyle Preview */}
      <main id="top" className="flex-1">
        <section className="max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Column: Headline, Value Proposition, CTAs */}
            <div className="lg:col-span-7 space-y-6">
              <p className="text-sm font-semibold tracking-wide text-[#B85C38]">
                Financial Literacy · Household Budgeting · Government Schemes
              </p>
              <h1
                className="text-4xl sm:text-5xl lg:text-6xl font-display font-extrabold tracking-tight text-[#292725] leading-[1.1]"
                style={{ textWrap: 'balance' }}
              >
                Fear of missing out on your own money ends today.
              </h1>
              <p className="text-base sm:text-lg text-[#4A4642] max-w-2xl leading-relaxed">
                FOMO turns daily rupee tracking, monthly household budgets, savings milestones, and
                government financial assistance discovery into a warm, visual habit designed for
                students, working professionals, and Indian families.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="px-7 py-4 bg-[#B85C38] hover:bg-[#9B492A] text-[#FAF5EE] font-display font-bold text-base rounded-2xl shadow-md transition-all flex items-center gap-2.5 cursor-pointer whitespace-nowrap"
                >
                  <span>Create Free Account</span>
                  <ArrowRight className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={onStartDemo}
                  disabled={isLoadingDemo}
                  className="px-6 py-4 bg-[#292725] hover:bg-[#3D3A37] text-[#F5EBDD] font-display font-semibold text-base rounded-2xl transition-all cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  {isLoadingDemo ? 'Opening Demo...' : 'Explore Live Indian Demo'}
                </button>

                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="px-5 py-4 text-sm font-semibold text-[#292725] hover:text-[#B85C38] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Already have an account? Sign In
                </button>
              </div>

              {/* Clean unboxed proof metrics */}
              <div className="pt-6 border-t border-[#292725]/10 grid grid-cols-3 gap-6 max-w-lg">
                <div>
                  <p className="text-2xl font-display font-extrabold font-mono-num text-[#292725]">
                    ₹ / INR
                  </p>
                  <p className="text-xs text-[#4A4642] mt-0.5">
                    Native Indian numbering & dates
                  </p>
                </div>
                <div>
                  <p className="text-2xl font-display font-extrabold font-mono-num text-[#B85C38]">
                    8 Modules
                  </p>
                  <p className="text-xs text-[#4A4642] mt-0.5">
                    Income, budgets, goals & schemes
                  </p>
                </div>
                <div>
                  <p className="text-2xl font-display font-extrabold font-mono-num text-[#2F6F4E]">
                    100% Private
                  </p>
                  <p className="text-xs text-[#4A4642] mt-0.5">
                    Isolated user database records
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column: Lifestyle Mobile & Bento Dashboard Preview inspired by reference */}
            <div className="lg:col-span-5">
              <div className="bg-[#FAF5EE] rounded-[36px] p-6 shadow-xl border border-[#292725]/10 space-y-5">
                {/* Preview Top Greeting */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-[#B85C38] text-[#FAF5EE] flex items-center justify-center font-display font-bold text-sm">
                      AS
                    </div>
                    <div>
                      <p className="text-sm font-display font-bold text-[#292725]">
                        Hello, Aarav
                      </p>
                      <p className="text-xs text-[#78716A]">Today · 30 Nov</p>
                    </div>
                  </div>
                  <span className="text-xs font-mono-num font-semibold text-[#2F6F4E]">
                    +24% Saved
                  </span>
                </div>

                {/* Daily Financial Challenge Banner */}
                <div className="relative overflow-hidden rounded-3xl bg-[#B85C38] text-[#FAF5EE] p-5 flex items-center justify-between">
                  <div className="space-y-1.5 max-w-[60%] z-10">
                    <p className="text-xs uppercase tracking-wider text-[#F5EBDD]/80 font-semibold">
                      Monthly Pulse
                    </p>
                    <h2 className="text-xl font-display font-extrabold leading-tight">
                      Smart Savings Challenge
                    </h2>
                    <p className="text-xs text-[#F5EBDD]/90">
                      Available balance: <span className="font-mono-num font-bold">₹51,350</span>
                    </p>
                  </div>
                  <SculpturalRingsArtwork className="w-28 h-28 -mr-2 -my-2 shrink-0" />
                </div>

                {/* 7-Day Activity Pill Strip inspired by reference */}
                <div className="grid grid-cols-7 gap-1.5 text-center">
                  {[
                    { day: 'Sun', num: '24', active: false },
                    { day: 'Mon', num: '25', active: false },
                    { day: 'Tue', num: '26', active: false },
                    { day: 'Wed', num: '27', active: true },
                    { day: 'Thu', num: '28', active: false },
                    { day: 'Fri', num: '29', active: false },
                    { day: 'Sat', num: '30', active: false },
                  ].map((d) => (
                    <div
                      key={d.num}
                      className={`py-2.5 rounded-full flex flex-col items-center justify-center text-xs transition-all ${
                        d.active
                          ? 'bg-[#292725] text-[#F5EBDD] font-bold shadow-sm'
                          : 'bg-[#F5EBDD] text-[#4A4642] border border-[#292725]/10'
                      }`}
                    >
                      <span className="text-[10px] opacity-75">{d.day}</span>
                      <span className="font-mono-num font-semibold mt-0.5">{d.num}</span>
                    </div>
                  ))}
                </div>

                {/* Asymmetric Two-Column Plan Cards inspired by reference */}
                <div>
                  <p className="text-sm font-display font-bold text-[#292725] mb-3">
                    Your financial plan
                  </p>
                  <div className="grid grid-cols-2 gap-3.5">
                    {/* Left Tall Card */}
                    <div className="rounded-3xl bg-[#EADBC8] p-4 flex flex-col justify-between min-h-[190px]">
                      <div className="space-y-1">
                        <span className="text-[11px] font-semibold text-[#B85C38]">
                          Monthly Budget
                        </span>
                        <h3 className="text-base font-display font-bold text-[#292725]">
                          Household & Food
                        </h3>
                        <p className="text-xs font-mono-num text-[#4A4642]">
                          ₹34,650 / ₹40,000
                        </p>
                      </div>
                      <div className="space-y-1.5 pt-4">
                        <div className="w-full h-2 bg-[#FAF5EE] rounded-full overflow-hidden">
                          <div className="h-full bg-[#B85C38] rounded-full w-[86%]" />
                        </div>
                        <p className="text-[11px] text-[#4A4642]">86.6% utilized · Safe</p>
                      </div>
                    </div>

                    {/* Right Stacked Cards */}
                    <div className="space-y-3.5 flex flex-col justify-between">
                      <div className="rounded-3xl bg-[#F5EBDD] border border-[#292725]/10 p-4 relative overflow-hidden flex-1">
                        <span className="text-[11px] font-semibold text-[#2F6F4E]">
                          Emergency Goal
                        </span>
                        <h3 className="text-base font-display font-bold text-[#292725] mt-0.5">
                          ₹1,12,500
                        </h3>
                        <p className="text-[11px] text-[#4A4642] mt-0.5">75% of ₹1.5L</p>
                        <BalanceSpheresArtwork className="w-16 h-16 absolute -bottom-2 -right-2" />
                      </div>

                      <div className="rounded-2xl bg-[#292725] text-[#F5EBDD] p-3.5 flex items-center justify-around">
                        <Wallet className="w-4 h-4 text-[#B85C38]" />
                        <TrendingUp className="w-4 h-4 text-[#F5EBDD]" />
                        <PiggyBank className="w-4 h-4 text-[#F5EBDD]" />
                        <Landmark className="w-4 h-4 text-[#F5EBDD]" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Main Feature Highlights Section */}
        <section id="features" className="bg-[#FAF5EE] py-20 border-y border-[#292725]/10">
          <div className="max-w-7xl mx-auto px-6 space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#B85C38]">
                Everything In One Cohesive Platform
              </p>
              <h2 className="text-3xl sm:text-4xl font-display font-extrabold text-[#292725]">
                Designed like a lifestyle companion, built like a financial ledger.
              </h2>
              <p className="text-[#4A4642] text-base">
                No confusing spreadsheets or intimidating banking jargon. FOMO organizes your
                complete household finances into six interconnected spaces.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                {
                  icon: Wallet,
                  title: '01. Income & Expense Tracking',
                  desc: 'Log salary, freelance gigs, scholarships, groceries, metro commutes, and utility bills with daily, weekly, monthly, and yearly summaries.',
                },
                {
                  icon: Target,
                  title: '02. Category Budget Planner',
                  desc: 'Set monthly rupee limits for Food, Housing, Education, and Shopping. Receive automatic warnings at 80% and overrun alerts above 100%.',
                },
                {
                  icon: PiggyBank,
                  title: '03. Visual Savings Goals',
                  desc: 'Plan for your emergency fund, a new laptop, higher education, or family travel with milestone cards and one-click contribution updates.',
                },
                {
                  icon: Landmark,
                  title: '04. Government Schemes Discovery',
                  desc: 'Explore scholarships, student stipends, household subsidies, and MSME support programmes with structured eligibility and document checklists.',
                },
                {
                  icon: BarChart3,
                  title: '05. Intelligent Financial Insights',
                  desc: 'Understand month-over-month category changes, savings rates, and spending concentration calculated directly from your real records.',
                },
                {
                  icon: ShieldCheck,
                  title: '06. Private & Account-Isolated',
                  desc: 'Secured with salted password hashing and user-scoped relational database queries so every individual or family sees only their own records.',
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="bg-[#F5EBDD] rounded-3xl p-7 border border-[#292725]/10 flex flex-col justify-between space-y-4"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-[#B85C38]/15 text-[#B85C38] flex items-center justify-center">
                      <Icon className="w-6 h-6" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-lg font-display font-bold text-[#292725]">
                        {feat.title}
                      </h3>
                      <p className="text-sm text-[#4A4642] leading-relaxed">{feat.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* How FOMO Works & Government Schemes Preview */}
        <section id="how-it-works" className="max-w-7xl mx-auto px-6 py-20 space-y-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#B85C38]">
                Simple 3-Step Workflow
              </p>
              <h2 className="text-3xl font-display font-extrabold text-[#292725]">
                How FOMO builds lasting money habits.
              </h2>
              <p className="text-sm text-[#4A4642] leading-relaxed">
                Whether you are managing a student allowance of ₹10,000 or a household budget of
                ₹1,50,000, FOMO adapts to your rhythm in minutes.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onStartDemo}
                  className="px-6 py-3.5 bg-[#292725] hover:bg-[#3D3A37] text-[#F5EBDD] rounded-2xl text-sm font-semibold transition-colors cursor-pointer"
                >
                  Try Interactive Demo Account
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-5">
              {[
                {
                  step: 'Step 01',
                  title: 'Log Cash Flow',
                  text: 'Record your income sources and daily household expenses in seconds with Indian category presets.',
                },
                {
                  step: 'Step 02',
                  title: 'Set Monthly Limits',
                  text: 'Allocate category budgets and savings targets. Watch real-time progress bars update with every entry.',
                },
                {
                  step: 'Step 03',
                  title: 'Act on Insights',
                  text: 'Review data-driven saving suggestions and discover public assistance schemes tailored to your profile.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="bg-[#EADBC8] rounded-3xl p-6 space-y-3 border border-[#292725]/10"
                >
                  <span className="text-xs font-mono-num font-bold text-[#B85C38]">
                    {item.step}
                  </span>
                  <h3 className="text-lg font-display font-bold text-[#292725]">{item.title}</h3>
                  <p className="text-xs text-[#4A4642] leading-relaxed">{item.text}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Government Schemes Callout Banner */}
          <div
            id="schemes-preview"
            className="bg-[#292725] text-[#F5EBDD] rounded-[32px] p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8"
          >
            <div className="space-y-3 max-w-2xl">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#B85C38]">
                <Compass className="w-4 h-4" />
                <span>Public Welfare & Financial Literacy Directory</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-display font-extrabold">
                Discover scholarships, subsidies, and small business support.
              </h2>
              <p className="text-sm text-[#EADBC8]/80 leading-relaxed">
                Browse across 8 public assistance categories including Education Scholarships,
                Student Assistance, Subsidies, and MSME Support with transparent verification badges
                and document checklists.
              </p>
              <div className="flex flex-wrap gap-4 pt-2 text-xs text-[#EADBC8]">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#B85C38]" /> Eligibility & Benefits
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#B85C38]" /> Required Document Checklists
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#B85C38]" /> Verification-First Accuracy
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="px-6 py-3.5 bg-[#B85C38] hover:bg-[#9B492A] text-[#FAF5EE] font-display font-bold text-sm rounded-2xl transition-colors cursor-pointer whitespace-nowrap"
              >
                Start Using FOMO
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Quiet Footer */}
      <footer className="border-t border-[#292725]/10 py-8 px-6 text-xs text-[#4A4642]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="font-display font-bold text-[#292725]">
            FOMO<span className="text-[#B85C38]">.</span> Personal & Household Financial Platform
          </p>
          <p>Built for Indian financial literacy · Default Currency: ₹ (INR)</p>
        </div>
      </footer>
    </div>
  );
};
