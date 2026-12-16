import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Cloud, ShieldCheck } from 'lucide-react';
import { fomoApi } from '../utils/api';
import { SculpturalRingsArtwork } from './LifestyleArtwork';

export const AuthScreen: React.FC = () => {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      await fomoApi.signInWithGoogle();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Google sign-in was closed before completing. Click below whenever you are ready.');
      } else if (code === 'auth/popup-blocked') {
        setError('Your browser blocked the sign-in popup. Please allow popups for this site and try again.');
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Could not sign in with Google. Please try again.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5EBDD] text-[#292725] flex flex-col justify-center items-center px-4 py-8">
      {/* Main Sign In Card Container */}
      <div
        data-testid="auth-signin-card"
        className="max-w-4xl w-full bg-[#FAF5EE] rounded-[36px] border border-[#292725]/10 shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12"
      >
        {/* Left Brand Panel */}
        <div className="lg:col-span-5 bg-[#292725] text-[#F5EBDD] p-8 sm:p-10 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-2xl font-display font-extrabold tracking-tight text-[#FAF5EE]">
                FOMO<span className="text-[#B85C38]">.</span>
              </span>
              <span className="text-xs font-mono-num text-[#EADBC8]/75">₹ INR</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-display font-extrabold leading-tight text-[#FAF5EE]">
              Sign in to your financial workspace.
            </h1>
            <p className="text-xs sm:text-sm text-[#EADBC8]/80 leading-relaxed">
              Manage daily income and expenses, track monthly household budgets, build savings
              goals, and discover personalized government schemes.
            </p>
          </div>

          <div className="my-6 flex justify-center">
            <SculpturalRingsArtwork className="w-36 h-36 sm:w-40 sm:h-40" />
          </div>

          <div className="space-y-2 border-t border-[#F5EBDD]/15 pt-5">
            <div className="flex items-center gap-2 text-[#FAF5EE]">
              <ShieldCheck className="w-4 h-4 text-[#B85C38] shrink-0" />
              <span className="text-xs font-display font-bold tracking-wide text-[#FAF5EE]">
                Your data stays private
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#EADBC8]/90">
              All your income, household budgets, and savings goals are securely kept inside your
              personal account.
            </p>
          </div>
        </div>

        {/* Right One-Click Google Sign-In Panel */}
        <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-center space-y-7">
          <div className="space-y-2">
            <span className="text-xs font-display font-bold uppercase tracking-wider text-[#B85C38]">
              Personal Finance & Cloud Sync
            </span>
            <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-[#292725]">
              Welcome to FOMO
            </h2>
            <p className="text-xs sm:text-sm text-[#4A4642] leading-relaxed">
              Sign in once with your Google account. Your profile, ₹ INR ledgers, budgets, and
              savings goals are permanently saved in the cloud and stay ready whenever you return.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-2xl bg-[#B93829]/10 border border-[#B93829]/30 text-[#B93829] text-xs font-medium"
            >
              {error}
            </div>
          )}

          <div className="space-y-4">
            <button
              type="button"
              data-testid="google-signin-btn"
              onClick={handleGoogleSignIn}
              disabled={isSubmitting}
              className="w-full py-4 px-6 rounded-2xl bg-[#292725] hover:bg-[#3A3734] text-[#FAF5EE] font-display font-bold text-sm shadow-md transition-all cursor-pointer disabled:opacity-60 flex items-center justify-between gap-3"
            >
              <span className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-[#FAF5EE] flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.04 21.15 7.21 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.03 14.02A7.18 7.18 0 0 1 4.65 12c0-.7.12-1.38.38-2.02V6.84H1.03A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.03 5.16l4-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.85c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.29 0 12 0 7.21 0 3.04 2.85 1.03 6.84l4 3.14C6.01 7.04 8.76 4.85 12 4.85Z"
                    />
                  </svg>
                </span>
                <span>{isSubmitting ? 'Connecting to Google...' : 'Continue with Google'}</span>
              </span>
              <ArrowRight className="w-4 h-4 text-[#B85C38]" />
            </button>

            <div className="p-4 rounded-2xl bg-[#F5EBDD] border border-[#292725]/10 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-display font-bold text-[#292725]">
                <Cloud className="w-4 h-4 text-[#B85C38]" />
                <span>Persistent Cloud Account</span>
              </div>
              <ul className="space-y-1.5 text-xs text-[#4A4642]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#2F6F4E] shrink-0" />
                  <span>New accounts begin cleanly with zero pre-filled entries</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#2F6F4E] shrink-0" />
                  <span>Stay signed in across reloads until you choose Sign Out</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
