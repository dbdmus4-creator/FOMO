import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Mail, Sparkles, User } from 'lucide-react';
import { UserProfile } from '../types/finance';
import { fomoApi, setStoredToken } from '../utils/api';
import { SculpturalRingsArtwork } from './LifestyleArtwork';

interface AuthScreenProps {
  initialMode: 'login' | 'register';
  onSuccess: (user: UserProfile) => void;
  onBackToLanding: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  initialMode,
  onSuccess,
  onBackToLanding,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [occupation, setOccupation] = useState('Working Professional');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register' && name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response =
        mode === 'register'
          ? await fomoApi.register({
              name: name.trim(),
              email: email.trim(),
              password,
              occupation,
            })
          : await fomoApi.login({
              email: email.trim(),
              password,
            });

      setStoredToken(response.token);
      onSuccess(response.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await fomoApi.loginDemo();
      setStoredToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open demo account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5EBDD] text-[#292725] flex flex-col justify-between p-6">
      <div className="max-w-5xl w-full mx-auto pt-2">
        <button
          type="button"
          onClick={onBackToLanding}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#292725] hover:text-[#B85C38] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to FOMO Home</span>
        </button>
      </div>

      <div className="max-w-4xl w-full mx-auto my-8 bg-[#FAF5EE] rounded-[36px] border border-[#292725]/10 shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Lifestyle Panel */}
        <div className="lg:col-span-5 bg-[#292725] text-[#F5EBDD] p-8 sm:p-10 flex flex-col justify-between">
          <div className="space-y-4">
            <span className="text-2xl font-display font-extrabold tracking-tight">
              FOMO<span className="text-[#B85C38]">.</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold leading-tight">
              {mode === 'login'
                ? 'Welcome back to your money sanctuary.'
                : 'Start your personal finance journey.'}
            </h1>
            <p className="text-sm text-[#EADBC8]/80 leading-relaxed">
              Track every rupee, stick to household budgets, hit savings milestones, and discover
              verified government assistance programmes.
            </p>
          </div>

          <div className="my-6 flex justify-center">
            <SculpturalRingsArtwork className="w-40 h-40" />
          </div>

          <div className="space-y-2 border-t border-[#F5EBDD]/15 pt-4 text-xs text-[#EADBC8]/80">
            <p className="font-semibold text-[#F5EBDD]">Want to test first?</p>
            <p>
              Launch our interactive Indian demo account pre-loaded with sample salary, groceries,
              budgets, and savings goals.
            </p>
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={isSubmitting}
              className="mt-2 w-full py-2.5 px-4 rounded-xl bg-[#B85C38] hover:bg-[#9B492A] text-[#FAF5EE] font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>One-Click Demo Account (Aarav Sharma)</span>
            </button>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
          <div className="flex items-center gap-2 p-1 bg-[#EADBC8] rounded-2xl w-fit mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`px-5 py-2 rounded-xl text-xs font-display font-bold transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#292725] text-[#F5EBDD] shadow-sm'
                  : 'text-[#4A4642] hover:text-[#292725]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`px-5 py-2 rounded-xl text-xs font-display font-bold transition-all cursor-pointer ${
                mode === 'register'
                  ? 'bg-[#292725] text-[#F5EBDD] shadow-sm'
                  : 'text-[#4A4642] hover:text-[#292725]'
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="text-2xl font-display font-extrabold text-[#292725] mb-1">
            {mode === 'login' ? 'Sign in to your account' : 'Create your FOMO account'}
          </h2>
          <p className="text-xs text-[#78716A] mb-6">
            {mode === 'login'
              ? 'Enter your registered email and password below.'
              : 'All financial records are private and isolated to your personal account.'}
          </p>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-2xl bg-[#B93829]/10 border border-[#B93829]/30 text-[#B93829] text-xs font-medium"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'register' && (
              <>
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-semibold text-[#292725] mb-1.5"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#78716A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Priya Nair"
                      required
                      className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm text-[#292725] focus:outline-none focus:border-[#B85C38]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-occupation"
                    className="block text-xs font-semibold text-[#292725] mb-1.5"
                  >
                    Primary Profile Role
                  </label>
                  <select
                    id="auth-occupation"
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                    className="w-full px-4 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm text-[#292725] focus:outline-none focus:border-[#B85C38]"
                  >
                    <option value="Student">Student</option>
                    <option value="Working Professional">Working Professional</option>
                    <option value="Family / Household Manager">Family / Household Manager</option>
                    <option value="Small Business Owner">Small Business Owner</option>
                    <option value="Freelancer">Freelancer</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-[#292725] mb-1.5"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#78716A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.in"
                  required
                  className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm text-[#292725] focus:outline-none focus:border-[#B85C38]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-[#292725] mb-1.5"
              >
                Password {mode === 'register' && '(minimum 6 characters)'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#78716A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-10 pr-11 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm text-[#292725] focus:outline-none focus:border-[#B85C38]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#78716A] hover:text-[#292725] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 px-6 rounded-2xl bg-[#B85C38] hover:bg-[#9B492A] text-[#FAF5EE] font-display font-bold text-sm shadow-md transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSubmitting
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In to FOMO'
                : 'Create My FOMO Account'}
            </button>
          </form>
        </div>
      </div>

      <div className="text-center text-xs text-[#78716A]">
        Protected with salted password hashing & user-isolated SQLite database storage
      </div>
    </div>
  );
};
