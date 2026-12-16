import React, { useState } from 'react';
import { Bell, CheckCircle2, Cloud, LogOut, Save, ShieldCheck, User } from 'lucide-react';
import { UserProfile } from '../types/finance';
import { fomoApi } from '../utils/api';
import { AvatarBadge } from './LifestyleArtwork';

interface ProfileSettingsViewProps {
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
  browserNotifPermission?: NotificationPermission | 'unsupported';
  onEnableBrowserNotifications?: () => Promise<void>;
}

const AVATAR_OPTIONS = [
  { id: 'avatar-orange', label: 'Burnt Orange' },
  { id: 'avatar-black', label: 'Soft Black' },
  { id: 'avatar-green', label: 'Sage Green' },
  { id: 'avatar-gold', label: 'Warm Ochre' },
];

export const ProfileSettingsView: React.FC<ProfileSettingsViewProps> = ({
  user,
  onUserUpdated,
  onLogout,
  browserNotifPermission = 'unsupported',
  onEnableBrowserNotifications,
}) => {
  const [name, setName] = useState(user.name);
  const [occupation, setOccupation] = useState(user.occupation);
  const [familySize, setFamilySize] = useState(String(user.family_size || 1));
  const [preferredCurrency, setPreferredCurrency] = useState(
    user.preferred_currency || 'INR'
  );
  const [profilePicture, setProfilePicture] = useState(
    user.profile_picture || 'avatar-orange'
  );
  const [notifications, setNotifications] = useState({
    budget_alerts: user.notification_preferences?.budget_alerts ?? true,
    goal_reminders: user.notification_preferences?.goal_reminders ?? true,
    scheme_updates: user.notification_preferences?.scheme_updates ?? true,
    monthly_summary: user.notification_preferences?.monthly_summary ?? true,
    recurring_reminders: user.notification_preferences?.recurring_reminders ?? true,
  });

  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setProfileError(null);

    if (name.trim().length < 2) {
      setProfileError('Name must be at least 2 characters long.');
      return;
    }

    setIsSavingProfile(true);
    try {
      const res = await fomoApi.updateProfile({
        name: name.trim(),
        occupation: occupation.trim(),
        family_size: Math.max(1, Number(familySize) || 1),
        preferred_currency: preferredCurrency,
        profile_picture: profilePicture,
        notification_preferences: notifications,
      });
      onUserUpdated(res.user);
      setProfileMsg('Profile and notification preferences saved to cloud.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  return (
    <div className="space-y-7 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF5EE] rounded-[32px] p-6 border border-[#292725]/10">
        <div className="flex items-center gap-4">
          <AvatarBadge variant={profilePicture} name={name} size="lg" />
          <div>
            <span className="text-xs font-semibold text-[#B85C38]">
              Account & Household Preferences
            </span>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#292725]">
              {user.name}
            </h1>
            <p className="text-xs text-[#78716A]">
              {user.email} · Default Currency: ₹ ({preferredCurrency})
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="px-5 py-3 rounded-2xl bg-[#292725] hover:bg-[#B93829] text-[#F5EBDD] font-display font-bold text-xs flex items-center gap-2 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out of FOMO</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Profile & Preferences Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-7 bg-[#FAF5EE] rounded-[32px] p-6 sm:p-7 border border-[#292725]/10 space-y-5"
        >
          <div className="flex items-center gap-2 border-b border-[#292725]/10 pb-3">
            <User className="w-4 h-4 text-[#B85C38]" />
            <h2 className="text-lg font-display font-extrabold text-[#292725]">
              Personal Information & Preferences
            </h2>
          </div>

          {profileMsg && (
            <div className="p-3.5 rounded-2xl bg-[#2F6F4E]/15 text-[#2F6F4E] text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{profileMsg}</span>
            </div>
          )}

          {profileError && (
            <div className="p-3.5 rounded-2xl bg-[#B93829]/10 text-[#B93829] text-xs font-semibold">
              {profileError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-name"
                className="block text-xs font-semibold text-[#292725] mb-1"
              >
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm text-[#292725]"
              />
            </div>

            <div>
              <label
                htmlFor="profile-occupation"
                className="block text-xs font-semibold text-[#292725] mb-1"
              >
                Role / Occupation
              </label>
              <input
                id="profile-occupation"
                type="text"
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm text-[#292725]"
              />
            </div>

            <div>
              <label
                htmlFor="profile-family"
                className="block text-xs font-semibold text-[#292725] mb-1"
              >
                Household Members
              </label>
              <input
                id="profile-family"
                type="number"
                min="1"
                max="20"
                value={familySize}
                onChange={(e) => setFamilySize(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm font-mono-num text-[#292725]"
              />
            </div>

            <div>
              <label
                htmlFor="profile-currency"
                className="block text-xs font-semibold text-[#292725] mb-1"
              >
                Preferred Currency Format
              </label>
              <select
                id="profile-currency"
                value={preferredCurrency}
                onChange={(e) => setPreferredCurrency(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm text-[#292725]"
              >
                <option value="INR">Indian Rupee (₹ / INR - 1,00,000)</option>
              </select>
            </div>
          </div>

          {/* Avatar Style Picker */}
          <div>
            <p className="text-xs font-semibold text-[#292725] mb-2">Avatar Theme</p>
            <div className="flex flex-wrap gap-2.5">
              {AVATAR_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setProfilePicture(opt.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    profilePicture === opt.id
                      ? 'bg-[#292725] text-[#F5EBDD] border-[#292725]'
                      : 'bg-[#F5EBDD] text-[#4A4642] border-[#292725]/10'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Notification Toggles */}
          <div className="space-y-2.5 pt-2 border-t border-[#292725]/10">
            <p className="text-xs font-display font-bold text-[#292725]">
              Notification Preferences
            </p>
            {[
              {
                key: 'budget_alerts',
                label: 'Budget threshold alerts (80% warning & 100% exceeded)',
              },
              {
                key: 'goal_reminders',
                label: 'Monthly savings goal contribution reminders',
              },
              {
                key: 'scheme_updates',
                label: 'Government scholarship & welfare scheme alerts',
              },
              {
                key: 'monthly_summary',
                label: 'Monthly household cash flow digest',
              },
              {
                key: 'recurring_reminders',
                label: 'Upcoming & due recurring income/expense reminders',
              },
            ].map((item) => {
              const checked =
                notifications[item.key as keyof typeof notifications] ?? true;
              return (
                <label
                  key={item.key}
                  className="flex items-center justify-between p-3 rounded-2xl bg-[#F5EBDD] text-xs cursor-pointer"
                >
                  <span className="font-medium text-[#292725]">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setNotifications({
                        ...notifications,
                        [item.key]: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-[#B85C38]"
                  />
                </label>
              );
            })}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-2xl bg-[#EADBC8]/60 text-xs">
              <div className="space-y-0.5">
                <p className="font-semibold text-[#292725] flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-[#B85C38]" />
                  <span>Browser Alerts for Due Schedules</span>
                </p>
                <p className="text-[11px] text-[#4A4642]">
                  {browserNotifPermission === 'granted'
                    ? 'Allowed on this browser for due recurring reminders.'
                    : browserNotifPermission === 'denied'
                    ? 'Blocked in browser settings. Enable notifications in your site permissions if needed.'
                    : browserNotifPermission === 'unsupported'
                    ? 'Browser notifications are not supported on this device.'
                    : 'Optional desktop/mobile browser alert when a recurring item is due.'}
                </p>
              </div>
              {browserNotifPermission === 'default' && onEnableBrowserNotifications && (
                <button
                  type="button"
                  onClick={onEnableBrowserNotifications}
                  className="px-3.5 py-2 rounded-xl bg-[#292725] text-[#FAF5EE] text-xs font-semibold cursor-pointer whitespace-nowrap self-start sm:self-center"
                >
                  Enable Alerts
                </button>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={isSavingProfile}
            className="px-6 py-3 rounded-2xl bg-[#B85C38] hover:bg-[#9B492A] text-[#FAF5EE] font-display font-bold text-xs flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{isSavingProfile ? 'Saving Changes...' : 'Save Profile Settings'}</span>
          </button>
        </form>

        {/* Connected Google Account & Cloud Sync Card */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#FAF5EE] rounded-[32px] p-6 sm:p-7 border border-[#292725]/10 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#292725]/10 pb-3">
              <Cloud className="w-4 h-4 text-[#B85C38]" />
              <h2 className="text-lg font-display font-extrabold text-[#292725]">
                Connected Google Account & Sync
              </h2>
            </div>

            <div className="p-4 rounded-2xl bg-[#F5EBDD] border border-[#292725]/10 space-y-1.5">
              <span className="text-[11px] font-semibold text-[#2F6F4E]">
                Cloud Sync Active · Persistent Session
              </span>
              <p className="text-sm font-display font-bold text-[#292725] break-all">
                {user.email}
              </p>
              <p className="text-xs text-[#4A4642]">
                Signed in via Google Authentication. Your session stays active across browser
                reloads until you click Sign Out.
              </p>
            </div>

            <p className="text-xs text-[#78716A] leading-relaxed">
              Every income entry, household expense, monthly budget limit, and savings goal is
              saved permanently to your personal Cloud Firestore workspace and remains intact across
              visits and app updates.
            </p>
          </div>

          <div className="bg-[#EADBC8] rounded-[32px] p-6 border border-[#292725]/10 space-y-2 text-xs text-[#292725]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#B85C38]" />
              <p className="font-display font-bold text-sm">
                Account Privacy & Cloud Isolation
              </p>
            </div>
            <p className="text-[#4A4642] leading-relaxed">
              Your financial records are stored in Cloud Firestore and strictly isolated to your
              verified Google account. Nobody else can view, edit, or delete your personal
              transactions, budgets, or savings goals.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
