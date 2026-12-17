import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  Landmark,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  GovernmentSchemeRecord,
  SCHEME_CATEGORIES,
  UserProfile,
} from '../types/finance';
import { AISchemeAdvisor } from './AISchemeAdvisor';

interface GovernmentSchemesViewProps {
  schemes: GovernmentSchemeRecord[];
  user?: UserProfile;
  monthlyIncome?: number;
  totalIncome?: number;
  monthlyExpenses?: number;
  totalSavings?: number;
  topExpenseCategories?: string;
  activeGoalsSummary?: string;
}

export const GovernmentSchemesView: React.FC<GovernmentSchemesViewProps> = ({
  schemes,
  user,
  monthlyIncome = 0,
  totalIncome = 0,
  monthlyExpenses = 0,
  totalSavings = 0,
  topExpenseCategories = '',
  activeGoalsSummary = '',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [eligibilityFilter, setEligibilityFilter] = useState<string>('All');
  const [selectedScheme, setSelectedScheme] = useState<GovernmentSchemeRecord | null>(
    null
  );

  const filteredSchemes = schemes.filter((sch) => {
    if (selectedCategory !== 'All' && sch.category !== selectedCategory) {
      return false;
    }
    if (eligibilityFilter !== 'All') {
      const text = `${sch.eligibility} ${sch.overview} ${sch.category}`.toLowerCase();
      if (eligibilityFilter === 'Students' && !text.includes('student')) return false;
      if (eligibilityFilter === 'Families' && !text.includes('household') && !text.includes('family')) {
        return false;
      }
      if (eligibilityFilter === 'Businesses' && !text.includes('business') && !text.includes('msme')) {
        return false;
      }
      if (eligibilityFilter === 'Youth' && !text.includes('youth') && !text.includes('student')) {
        return false;
      }
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        sch.scheme_name.toLowerCase().includes(q) ||
        sch.category.toLowerCase().includes(q) ||
        sch.overview.toLowerCase().includes(q) ||
        sch.eligibility.toLowerCase().includes(q)
      );
    }
    return true;
  });

  if (selectedScheme) {
    return (
      <div className="space-y-6 pb-10">
        <button
          type="button"
          onClick={() => setSelectedScheme(null)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#2A2622] hover:bg-[#35302B] border border-[#DED6CA]/15 text-xs font-display font-bold text-[#DED6CA] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Government Schemes Directory</span>
        </button>

        {/* Accuracy & Verification Banner */}
        <div className="p-4 rounded-2xl bg-[#B57630]/18 border border-[#D49653]/35 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-[#D49653] shrink-0 mt-0.5" />
          <div className="text-xs text-[#DED6CA] space-y-1">
            <p className="font-display font-bold">
              Development Placeholder Notice — Official Verification Required
            </p>
            <p className="text-[#B3AAA0]">
              In compliance with FOMO accuracy standards, this entry uses clearly marked placeholder
              information. Always verify official scheme names, exact eligibility thresholds,
              benefit disbursements, and deadlines on the respective Government of India or State
              portal before applying.
            </p>
          </div>
        </div>

        {/* Detailed Scheme Information Card */}
        <div className="bg-[#201E1B] rounded-[32px] p-6 sm:p-8 border border-[#DED6CA]/10 space-y-7">
          <div className="space-y-2 border-b border-[#DED6CA]/10 pb-6">
            <p className="text-xs font-semibold text-[#D48262]">
              {selectedScheme.category} · Status: {selectedScheme.last_verified}
            </p>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#DED6CA]">
              {selectedScheme.scheme_name}
            </h1>
            <p className="text-sm text-[#B3AAA0] leading-relaxed">
              {selectedScheme.overview}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-6">
              <div className="space-y-2">
                <h2 className="text-base font-display font-extrabold text-[#DED6CA]">
                  1. Programme Description
                </h2>
                <p className="text-sm text-[#B3AAA0] leading-relaxed">
                  {selectedScheme.description}
                </p>
              </div>

              <div className="space-y-2">
                <h2 className="text-base font-display font-extrabold text-[#DED6CA]">
                  2. Eligibility Criteria
                </h2>
                <div className="p-4 rounded-2xl bg-[#181614] border border-[#DED6CA]/10 text-sm text-[#DED6CA] leading-relaxed">
                  {selectedScheme.eligibility}
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="text-base font-display font-extrabold text-[#DED6CA]">
                  3. Financial & Welfare Benefits
                </h2>
                <div className="p-4 rounded-2xl bg-[#2B6145]/20 border border-[#63A681]/25 text-sm text-[#DED6CA] leading-relaxed">
                  {selectedScheme.benefits}
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="text-base font-display font-extrabold text-[#DED6CA]">
                  4. Step-by-Step Application Procedure
                </h2>
                <p className="text-sm text-[#B3AAA0] leading-relaxed">
                  {selectedScheme.application_process}
                </p>
              </div>
            </div>

            {/* Right Sidebar: Documents Checklist, Deadline & Portal */}
            <div className="lg:col-span-4 space-y-5">
              <div className="bg-[#2A2622] rounded-3xl p-5 border border-[#DED6CA]/12 space-y-3">
                <div className="flex items-center gap-2 text-xs font-display font-bold text-[#DED6CA]">
                  <FileText className="w-4 h-4 text-[#D48262]" />
                  <span>Required Documents Checklist</span>
                </div>
                <ul className="space-y-2 text-xs text-[#DED6CA]">
                  {selectedScheme.required_documents.split(',').map((doc) => (
                    <li key={doc.trim()} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#63A681] shrink-0 mt-0.5" />
                      <span>{doc.trim()}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-[#181614] rounded-3xl p-5 border border-[#DED6CA]/10 space-y-3">
                <div className="flex items-center gap-2 text-xs font-display font-bold text-[#DED6CA]">
                  <Calendar className="w-4 h-4 text-[#D48262]" />
                  <span>Application Deadline</span>
                </div>
                <p className="text-xs text-[#B3AAA0] leading-relaxed">
                  {selectedScheme.deadline}
                </p>
              </div>

              <div className="bg-[#12110F] text-[#DED6CA] rounded-3xl p-5 border border-[#DED6CA]/12 space-y-3">
                <p className="text-xs font-display font-bold text-[#DED6CA]">
                  Official Government Portal Reference
                </p>
                <p className="text-xs text-[#B3AAA0] break-all">
                  {selectedScheme.official_link}
                </p>
                <div className="pt-1 flex items-center gap-1.5 text-[11px] text-[#D48262] font-semibold">
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Verify link on india.gov.in / myscheme.gov.in</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7 pb-10">
      {/* Header */}
      <div className="bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10 space-y-2">
        <span className="text-xs font-semibold text-[#D48262]">
          Public Welfare, Scholarships & Subsidies Directory
        </span>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#DED6CA]">
          Government Schemes Discovery & AI Personalization
        </h1>
        <p className="text-xs text-[#948C82] max-w-2xl">
          Use the FOMO AI Scheme Advisor to personalize central and state government schemes for
          your exact financial profile, or browse the 8 category templates below.
        </p>
      </div>

      {/* AI Scheme Personalizer & Multi-Turn Search-Grounded Chatbot */}
      <AISchemeAdvisor
        user={user}
        monthlyIncome={monthlyIncome}
        totalIncome={totalIncome}
        monthlyExpenses={monthlyExpenses}
        totalSavings={totalSavings}
        topExpenseCategories={topExpenseCategories}
        activeGoalsSummary={activeGoalsSummary}
      />

      {/* Accuracy Safeguard Notice */}
      <div className="p-4 rounded-2xl bg-[#2A2622] border border-[#DED6CA]/12 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-[#D48262] shrink-0 mt-0.5" />
        <p className="text-xs text-[#B3AAA0] leading-relaxed">
          <strong className="text-[#DED6CA]">Accuracy & Verification Safeguard:</strong> All entries below are clearly marked{' '}
          <code className="text-[#DED6CA]">[PLACEHOLDER TEMPLATE]</code> records for initial platform development. Actual
          scheme eligibility, benefit amounts, deadlines, and official portal URLs must be verified
          through official government sources before live publication.
        </p>
      </div>

      {/* Search, Category Filter & Eligibility Filter */}
      <div className="bg-[#201E1B] rounded-[28px] p-5 border border-[#DED6CA]/10 space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#948C82] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search schemes by name, category, or eligibility keyword..."
              aria-label="Search government schemes"
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/12 text-xs text-[#DED6CA] placeholder:text-[#948C82] focus:outline-none focus:border-[#D48262]"
            />
          </div>

          <select
            aria-label="Filter schemes by category"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-4 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/12 text-xs font-semibold text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
          >
            <option value="All">All 8 Categories</option>
            {SCHEME_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {/* Eligibility Audience Filter Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#948C82] mr-1">
            Eligibility Focus:
          </span>
          {['All', 'Students', 'Families', 'Youth', 'Businesses'].map((group) => (
            <button
              key={group}
              type="button"
              onClick={() => setEligibilityFilter(group)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                eligibilityFilter === group
                  ? 'bg-[#A35233] text-[#F0E9DF]'
                  : 'bg-[#2A2622] text-[#B3AAA0] hover:text-[#DED6CA]'
              }`}
            >
              {group}
            </button>
          ))}
        </div>
      </div>

      {/* Scheme Cards Grid */}
      {filteredSchemes.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredSchemes.map((sch) => (
            <div
              key={sch.id}
              className="bg-[#201E1B] rounded-[32px] p-6 border border-[#DED6CA]/10 flex flex-col justify-between space-y-5 hover:border-[#D48262]/60 transition-colors"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#D48262]">{sch.category}</span>
                  <span className="text-[#948C82]">Template Record</span>
                </div>

                <h2 className="text-lg font-display font-extrabold text-[#DED6CA] leading-snug">
                  {sch.scheme_name}
                </h2>

                <p className="text-xs text-[#B3AAA0] leading-relaxed">{sch.overview}</p>

                <div className="p-3.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/10 space-y-1 text-xs">
                  <p className="font-semibold text-[#DED6CA]">Eligibility Summary</p>
                  <p className="text-[#B3AAA0] line-clamp-2">{sch.eligibility}</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#DED6CA]/10">
                <span className="text-[11px] text-[#948C82] flex items-center gap-1">
                  <Landmark className="w-3.5 h-3.5 text-[#D48262]" />
                  <span>{sch.last_verified}</span>
                </span>

                <button
                  type="button"
                  onClick={() => setSelectedScheme(sch)}
                  className="px-4 py-2 rounded-xl bg-[#2A2622] hover:bg-[#A35233] text-[#DED6CA] hover:text-[#F0E9DF] border border-[#DED6CA]/15 text-xs font-display font-bold transition-colors cursor-pointer"
                >
                  View Full Details
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-10 text-center rounded-3xl bg-[#201E1B] border border-[#DED6CA]/10 space-y-2">
          <p className="text-base font-display font-bold text-[#DED6CA]">
            No government scheme templates match your filter
          </p>
          <p className="text-xs text-[#948C82]">
            Try clearing your search keyword or switching to "All 8 Categories".
          </p>
        </div>
      )}
    </div>
  );
};
