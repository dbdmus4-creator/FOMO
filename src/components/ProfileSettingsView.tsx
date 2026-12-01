import React, { useState } from 'react';
import { CheckCircle2, Lock, LogOut, Save, User } from 'lucide-react';
import { UserProfile } from '../types/finance';
import { fomoApi } from '../utils/api';
import { AvatarBadge } from './LifestyleArtwork';

interface ProfileSettingsViewProps {
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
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
  const [notifications, setNotifications] = useState(
    user.notification_preferences || {
      budget_alerts: true,
      goal_reminders: true,
      scheme_updates: true,
      monthly_summary: true,
    }
  );

  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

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
      setProfileMsg('Profile and notification preferences saved.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    setPasswordError(null);

    if (!currentPassword || newPassword.length < 6) {
      setPasswordError('Please enter your current password and a new password (6+ characters).');
      return;
    }

    setIsSavingPassword(true);
    try {
      const res = await fomoApi.updatePassword({
        currentPassword,
        newPassword,
      });
      setPasswordMsg(res.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setIsSavingPassword(false);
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

        {/* Password Security & Architecture Info */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleSavePassword}
            className="bg-[#FAF5EE] rounded-[32px] p-6 sm:p-7 border border-[#292725]/10 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-[#292725]/10 pb-3">
              <Lock className="w-4 h-4 text-[#B85C38]" />
              <h2 className="text-lg font-display font-extrabold text-[#292725]">
                Password Management
              </h2>
            </div>

            {passwordMsg && (
              <div className="p-3 rounded-2xl bg-[#2F6F4E]/15 text-[#2F6F4E] text-xs font-semibold">
                {passwordMsg}
              </div>
            )}

            {passwordError && (
              <div className="p-3 rounded-2xl bg-[#B93829]/10 text-[#B93829] text-xs font-semibold">
                {passwordError}
              </div>
            )}

            <div>
              <label
                htmlFor="curr-password"
                className="block text-xs font-semibold text-[#292725] mb-1"
              >
                Current Password
              </label>
              <input
                id="curr-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm text-[#292725]"
              />
            </div>

            <div>
              <label
                htmlFor="new-password"
                className="block text-xs font-semibold text-[#292725] mb-1"
              >
                New Password (6+ characters)
              </label>
              <input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-3 rounded-2xl bg-[#F5EBDD] border border-[#292725]/15 text-sm text-[#292725]"
              />
            </div>

            <button
              type="submit"
              disabled={isSavingPassword}
              className="w-full py-3 px-5 rounded-2xl bg-[#292725] hover:bg-[#3D3A37] text-[#F5EBDD] font-display font-bold text-xs transition-colors cursor-pointer"
            >
              {isSavingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </form>

          <div className="bg-[#EADBC8] rounded-[32px] p-6 border border-[#292725]/10 space-y-2 text-xs text-[#292725]">
            <p className="font-display font-bold text-sm">
              Account Privacy & Database Isolation
            </p>
            <p className="text-[#4A4642] leading-relaxed">
              Your financial records are stored in a relational SQLite database scoped strictly to
              your user ID (<code>#{user.id}</code>). Passwords are encrypted with cryptographic
              salted hashing and never stored in plain text.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
