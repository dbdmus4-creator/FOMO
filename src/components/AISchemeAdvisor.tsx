import React, { useRef, useState } from 'react';
import {
  Bot,
  ExternalLink,
  Globe,
  MessageSquare,
  Send,
  Sparkles,
  User,
} from 'lucide-react';
import {
  GroundingSource,
  SCHEME_CATEGORIES,
  SchemeChatMessage,
  UserProfile,
} from '../types/finance';
import { fomoApi } from '../utils/api';
import { formatINR } from '../utils/financeCalculations';

interface AISchemeAdvisorProps {
  user?: UserProfile;
  monthlyIncome?: number;
  totalIncome?: number;
  monthlyExpenses?: number;
  totalSavings?: number;
  topExpenseCategories?: string;
  activeGoalsSummary?: string;
}

const INDIAN_STATES = [
  'All India (Central Schemes)',
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi (NCT)',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

const QUICK_PROMPTS = [
  'Which central or state schemes match my current monthly income and family size?',
  'Are there education scholarships or skill grants my household can apply for?',
  'What government tax-saving, pension, or micro-business subsidies am I eligible for?',
  'What documents do I need to apply on myScheme.gov.in?',
];

export const AISchemeAdvisor: React.FC<AISchemeAdvisorProps> = ({
  user,
  monthlyIncome = 0,
  totalIncome = 0,
  monthlyExpenses = 0,
  totalSavings = 0,
  topExpenseCategories = '',
  activeGoalsSummary = '',
}) => {
  const [selectedState, setSelectedState] = useState<string>(
    'All India (Central Schemes)'
  );
  const [ageGroup, setAgeGroup] = useState<string>('25–40 years');
  const [employmentStatus, setEmploymentStatus] = useState<string>(
    user?.occupation || 'Working Professional'
  );
  const [priorityCategory, setPriorityCategory] = useState<string>(
    'All relevant central & state schemes'
  );

  // One-click Personalized Report state
  const [personalizedReport, setPersonalizedReport] = useState<string | null>(
    null
  );
  const [reportSources, setReportSources] = useState<GroundingSource[]>([]);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  // Multi-turn Chatbot state
  const [messages, setMessages] = useState<SchemeChatMessage[]>([
    {
      id: 'welcome-msg',
      role: 'model',
      text: `Namaste${
        user?.name ? ` ${user.name.split(' ')[0]}` : ''
      }! I am your **FOMO AI Scheme Advisor**. I personalize Government of India and State welfare schemes, scholarships, subsidies, and MSME support using your live FOMO financial profile (Monthly Income: ${formatINR(
        monthlyIncome
      )}, Family Size: ${
        user?.family_size || 1
      }) combined with real-time Google Search grounding.\n\nClick **"Generate My Personalized Schemes"** on the left or ask me any question below!`,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  const buildFinancialContext = () => ({
    name: user?.name,
    occupation: user?.occupation,
    familySize: user?.family_size || 1,
    monthlyIncome,
    totalIncome,
    monthlyExpenses,
    totalSavings,
    topExpenseCategories,
    activeGoals: activeGoalsSummary,
  });

  const handleGeneratePersonalization = async () => {
    setIsGeneratingReport(true);
    setReportError(null);
    try {
      const res = await fomoApi.personalizeSchemesAI({
        state: selectedState,
        ageGroup,
        employmentStatus,
        priorityCategory,
        financialContext: buildFinancialContext(),
      });
      setPersonalizedReport(res.recommendationText);
      setReportSources(res.sources || []);
    } catch (err) {
      setReportError(
        err instanceof Error
          ? err.message
          : 'Unable to generate personalized scheme recommendations.'
      );
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    const cleanText = (textToSend ?? chatInput).trim();
    if (!cleanText || isSendingChat) return;

    setChatError(null);
    const userMessage: SchemeChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: cleanText,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    const updatedHistory = [...messages, userMessage];
    setMessages(updatedHistory);
    if (!textToSend) setChatInput('');
    setIsSendingChat(true);

    try {
      const apiHistory = updatedHistory.map((m) => ({
        role: m.role,
        text: m.text,
      }));
      const res = await fomoApi.chatSchemesAI({
        messages: apiHistory,
        state: selectedState,
        ageGroup,
        employmentStatus,
        financialContext: buildFinancialContext(),
      });

      const botReply: SchemeChatMessage = {
        id: `model-${Date.now()}`,
        role: 'model',
        text: res.reply,
        sources: res.sources || [],
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      setMessages((prev) => [...prev, botReply]);
      setTimeout(() => {
        threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } catch (err) {
      setChatError(
        err instanceof Error
          ? err.message
          : 'Could not reach FOMO AI Scheme Advisor.'
      );
    } finally {
      setIsSendingChat(false);
    }
  };

  return (
    <div
      data-testid="ai-scheme-advisor"
      className="bg-[#12110F] text-[#DED6CA] rounded-[36px] p-6 sm:p-8 border border-[#DED6CA]/12 shadow-lg space-y-7"
    >
      {/* Top Banner Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#DED6CA]/12 pb-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#D48262]">
            <Sparkles className="w-4 h-4" />
            <span>
              AI-Powered Individual Scheme Matchmaker · Google Search Grounded
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-[#DED6CA]">
            Personalize Government Schemes For Your Profile
          </h2>
          <p className="text-xs sm:text-sm text-[#B3AAA0] max-w-3xl">
            Our Gemini AI engine combines your live FOMO financial profile (Monthly Income:{' '}
            <span className="font-mono-num font-bold text-[#DED6CA]">
              {formatINR(monthlyIncome)}
            </span>
            , Monthly Expenses:{' '}
            <span className="font-mono-num font-bold text-[#DED6CA]">
              {formatINR(monthlyExpenses)}
            </span>
            , Total Savings:{' '}
            <span className="font-mono-num font-bold text-[#DED6CA]">
              {formatINR(totalSavings)}
            </span>
            , Household Size:{' '}
            <span className="font-mono-num font-bold text-[#DED6CA]">
              {user?.family_size || 1}
            </span>
            ) with live Google Search data to find real government schemes tailored to you.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGeneratePersonalization}
          disabled={isGeneratingReport}
          className="px-6 py-3.5 rounded-2xl bg-[#A35233] hover:bg-[#8C452A] text-[#F0E9DF] font-display font-bold text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer shrink-0 self-start lg:self-auto shadow-md disabled:opacity-60"
        >
          <Sparkles className="w-4 h-4" />
          <span>
            {isGeneratingReport
              ? 'Analyzing Your Profile & Searching...'
              : 'Generate My Personalized Schemes'}
          </span>
        </button>
      </div>

      {/* Two-Column Layout: Left = Personalization Parameters & Matched Report, Right = Multi-Turn Gemini Chatbot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (6 cols): Individual Profile Criteria & Personalized AI Match Report */}
        <div className="lg:col-span-6 space-y-5">
          <div className="bg-[#1A1816] rounded-3xl p-5 space-y-4 border border-[#DED6CA]/12">
            <h3 className="text-sm font-display font-bold text-[#DED6CA]">
              1. Refine Your Individual Eligibility Profile
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="ai-state-select"
                  className="block text-[11px] font-semibold text-[#B3AAA0] mb-1"
                >
                  State / Domicile
                </label>
                <select
                  id="ai-state-select"
                  value={selectedState}
                  onChange={(e) => setSelectedState(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#12110F] border border-[#DED6CA]/15 text-xs text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="ai-age-select"
                  className="block text-[11px] font-semibold text-[#B3AAA0] mb-1"
                >
                  Age Bracket
                </label>
                <select
                  id="ai-age-select"
                  value={ageGroup}
                  onChange={(e) => setAgeGroup(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#12110F] border border-[#DED6CA]/15 text-xs text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                >
                  <option value="Under 18 (School Student)">
                    Under 18 (School Student)
                  </option>
                  <option value="18–25 years (College / Youth)">
                    18–25 years (College / Youth)
                  </option>
                  <option value="25–40 years">25–40 years</option>
                  <option value="40–60 years">40–60 years</option>
                  <option value="60+ years (Senior Citizen)">
                    60+ years (Senior Citizen)
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="ai-role-select"
                  className="block text-[11px] font-semibold text-[#B3AAA0] mb-1"
                >
                  Occupation / Status
                </label>
                <select
                  id="ai-role-select"
                  value={employmentStatus}
                  onChange={(e) => setEmploymentStatus(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#12110F] border border-[#DED6CA]/15 text-xs text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                >
                  <option value="Student">Student</option>
                  <option value="Working Professional">
                    Working Professional
                  </option>
                  <option value="Product Designer & Household Lead">
                    Product Designer & Household Lead
                  </option>
                  <option value="Small Business Owner / MSME">
                    Small Business Owner / MSME
                  </option>
                  <option value="Freelancer / Self-Employed">
                    Freelancer / Self-Employed
                  </option>
                  <option value="Homemaker / Family Head">
                    Homemaker / Family Head
                  </option>
                  <option value="Job Seeker / Unemployed Youth">
                    Job Seeker / Unemployed Youth
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="ai-category-select"
                  className="block text-[11px] font-semibold text-[#B3AAA0] mb-1"
                >
                  Priority Scheme Category
                </label>
                <select
                  id="ai-category-select"
                  value={priorityCategory}
                  onChange={(e) => setPriorityCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#12110F] border border-[#DED6CA]/15 text-xs text-[#DED6CA] focus:outline-none focus:border-[#D48262]"
                >
                  <option value="All relevant central & state schemes">
                    All Categories
                  </option>
                  {SCHEME_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Personalized AI Output Card */}
          <div className="bg-[#201E1B] text-[#DED6CA] rounded-3xl p-5 sm:p-6 border border-[#DED6CA]/12 space-y-4 min-h-[280px] flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-[#DED6CA]/10 pb-3">
                <span className="text-xs font-display font-extrabold text-[#DED6CA]">
                  Personalized Scheme Recommendations
                </span>
                <span className="text-[11px] font-semibold text-[#63A681] flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5" />
                  <span>Google Search Grounded</span>
                </span>
              </div>

              {reportError && (
                <div className="p-3.5 rounded-2xl bg-[#9E3529]/20 border border-[#DF7366]/25 text-[#DF7366] text-xs font-medium">
                  {reportError}
                </div>
              )}

              {isGeneratingReport ? (
                <div className="py-12 text-center space-y-2">
                  <div className="w-8 h-8 rounded-full border-2 border-[#D48262] border-t-transparent animate-spin mx-auto" />
                  <p className="text-xs font-semibold text-[#DED6CA]">
                    Matching your ₹{monthlyIncome.toLocaleString('en-IN')} monthly income & goals against live Indian government portals...
                  </p>
                </div>
              ) : personalizedReport ? (
                <div className="text-xs text-[#DED6CA] leading-relaxed whitespace-pre-wrap max-h-96 overflow-y-auto pr-1 space-y-2">
                  {personalizedReport}
                </div>
              ) : (
                <div className="py-8 text-center space-y-2">
                  <p className="text-sm font-display font-bold text-[#DED6CA]">
                    Ready to Personalize For You
                  </p>
                  <p className="text-xs text-[#948C82] max-w-md mx-auto">
                    Select your state, age group, and priority category above, then click{' '}
                    <strong className="text-[#DED6CA]">"Generate My Personalized Schemes"</strong> to get tailored government
                    scheme matches backed by Google Search.
                  </p>
                </div>
              )}
            </div>

            {reportSources.length > 0 && (
              <div className="pt-3 border-t border-[#DED6CA]/10 space-y-2">
                <p className="text-[11px] font-display font-bold text-[#DED6CA]">
                  Verified Web Sources (Google Search Grounding):
                </p>
                <div className="flex flex-wrap gap-2">
                  {reportSources.slice(0, 5).map((src) => (
                    <a
                      key={src.uri}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2A2622] hover:bg-[#A35233] hover:text-[#F0E9DF] text-[#DED6CA] border border-[#DED6CA]/12 text-[11px] font-medium transition-colors"
                    >
                      <span className="truncate max-w-[180px]">{src.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column (6 cols): Multi-Turn Gemini AI Scheme Advisor Chat */}
        <div className="lg:col-span-6 bg-[#201E1B] text-[#DED6CA] rounded-3xl p-5 sm:p-6 border border-[#DED6CA]/12 flex flex-col justify-between h-[540px]">
          {/* Chat Header */}
          <div className="flex items-center justify-between border-b border-[#DED6CA]/10 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-[#A35233] text-[#F0E9DF] flex items-center justify-center">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-display font-extrabold text-[#DED6CA]">
                  FOMO AI Scheme Advisor Chat
                </h3>
                <p className="text-[11px] text-[#948C82]">
                  Multi-turn personalized welfare & eligibility assistant
                </p>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-[#D48262]">
              Live Profile Context
            </span>
          </div>

          {/* Scrollable Message Thread */}
          <div
            data-testid="ai-scheme-chat-thread"
            className="flex-1 overflow-y-auto py-4 space-y-3.5 pr-1"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-2.5 ${
                  msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                    msg.role === 'user'
                      ? 'bg-[#2A2622] text-[#DED6CA] border border-[#DED6CA]/15'
                      : 'bg-[#A35233] text-[#F0E9DF]'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <User className="w-3.5 h-3.5" />
                  ) : (
                    <Bot className="w-3.5 h-3.5" />
                  )}
                </div>

                <div
                  className={`max-w-[82%] rounded-2xl p-3.5 text-xs leading-relaxed space-y-2 ${
                    msg.role === 'user'
                      ? 'bg-[#A35233] text-[#F0E9DF]'
                      : 'bg-[#181614] text-[#DED6CA] border border-[#DED6CA]/10'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{msg.text}</div>

                  {msg.sources && msg.sources.length > 0 && (
                    <div className="pt-2 border-t border-[#DED6CA]/10 space-y-1">
                      <p className="text-[10px] font-semibold text-[#948C82]">
                        Verified Search Sources:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {msg.sources.slice(0, 4).map((s) => (
                          <a
                            key={s.uri}
                            href={s.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#2A2622] hover:bg-[#A35233] hover:text-[#F0E9DF] text-[#DED6CA] text-[10px] font-medium border border-[#DED6CA]/12 transition-colors"
                          >
                            <span className="truncate max-w-[140px]">
                              {s.title}
                            </span>
                            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  <p
                    className={`text-[10px] ${
                      msg.role === 'user'
                        ? 'text-[#F0E9DF]/80 text-right'
                        : 'text-[#948C82]'
                    }`}
                  >
                    {msg.timestamp}
                  </p>
                </div>
              </div>
            ))}

            {isSendingChat && (
              <div className="flex items-center gap-2 text-xs text-[#948C82] pl-2">
                <div className="w-3.5 h-3.5 rounded-full border-2 border-[#D48262] border-t-transparent animate-spin" />
                <span>
                  Searching official portals & tailoring answer to your profile...
                </span>
              </div>
            )}

            {chatError && (
              <div className="p-3 rounded-2xl bg-[#9E3529]/20 border border-[#DF7366]/25 text-[#DF7366] text-xs font-medium">
                {chatError}
              </div>
            )}

            <div ref={threadEndRef} />
          </div>

          {/* Quick Prompt Suggestions */}
          <div className="pt-2 pb-2.5 flex items-center gap-1.5 overflow-x-auto">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleSendMessage(q)}
                disabled={isSendingChat}
                className="px-2.5 py-1.5 rounded-xl bg-[#2A2622] hover:bg-[#A35233] hover:text-[#F0E9DF] text-[#DED6CA] border border-[#DED6CA]/12 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Chat Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2 pt-2 border-t border-[#DED6CA]/10"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask about scholarships, subsidies, PMEGP, Ayushman Bharat, or tax benefits..."
              aria-label="Ask FOMO AI Scheme Advisor"
              className="flex-1 px-4 py-2.5 rounded-2xl bg-[#181614] border border-[#DED6CA]/15 text-xs text-[#DED6CA] placeholder:text-[#948C82] focus:outline-none focus:border-[#D48262]"
            />
            <button
              type="submit"
              disabled={isSendingChat || !chatInput.trim()}
              aria-label="Send message to AI Scheme Advisor"
              className="px-4 py-2.5 rounded-2xl bg-[#A35233] hover:bg-[#8C452A] text-[#F0E9DF] text-xs font-display font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <span>Send</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
