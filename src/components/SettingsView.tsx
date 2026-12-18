import React, { useEffect, useState } from 'react';
import {
  Moon,
  Sun,
  ShieldAlert,
  CheckCircle2,
  Globe,
  Lock,
  Shield,
  Laptop,
  LogOut,
  Ban,
  KeyRound,
  MailCheck,
  Bell,
} from 'lucide-react';
import { auth, sendResetEmail } from '../lib/firebase.ts';
import { LANGUAGE_META, TRANSLATIONS, formatLocalizedDate } from '../i18n/index.ts';
import type {
  FriendRequestPrivacy,
  LanguageCode,
  NotificationPrefs,
  ProfileVisibility,
  ThemeMode,
  UserProfile,
  UserSessionDevice,
} from '../types/tomox.ts';

interface SettingsViewProps {
  lang: LanguageCode;
  theme: ThemeMode;
  profile: UserProfile | null;
  users: UserProfile[];
  blockedUids: string[];
  currentSessionId: string;
  reducedMotion: boolean;
  effectsEnabled: boolean;
  muteGiftSound: boolean;
  onChangeLang: (lang: LanguageCode) => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onToggleReducedMotion: () => void;
  onToggleEffects: () => void;
  onToggleMuteSound: () => void;
  onUnblockUser: (uid: string) => void;
  onSaveProfileSettings: (updates: Partial<UserProfile>) => Promise<void>;
  onSignOut: () => void;
  onDeactivateAccount: () => Promise<void>;
}

export function SettingsView({
  lang,
  theme,
  profile,
  users,
  blockedUids,
  currentSessionId,
  reducedMotion,
  effectsEnabled,
  muteGiftSound,
  onChangeLang,
  onChangeTheme,
  onToggleReducedMotion,
  onToggleEffects,
  onToggleMuteSound,
  onUnblockUser,
  onSaveProfileSettings,
  onSignOut,
  onDeactivateAccount,
}: SettingsViewProps) {
  const t = TRANSLATIONS[lang];
  const [sectionTab, setSectionTab] = useState<'general' | 'privacy' | 'security'>('general');

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [visibility, setVisibility] = useState<ProfileVisibility>(profile?.visibility || 'public');
  const [photoVisibility, setPhotoVisibility] = useState<ProfileVisibility>(profile?.photoVisibility || 'public');
  const [whoCanMessage, setWhoCanMessage] = useState(profile?.whoCanMessage || 'everyone');
  const [friendReqPrivacy, setFriendReqPrivacy] = useState<FriendRequestPrivacy>(
    profile?.friendRequestsPrivacy || 'everyone',
  );
  const [showOnline, setShowOnline] = useState(profile?.showOnlineStatus ?? true);
  const [showLastSeen, setShowLastSeen] = useState(profile?.showLastSeen ?? true);
  const [showGifts, setShowGifts] = useState(profile?.showGiftsReceived ?? true);
  const [twoFactor, setTwoFactor] = useState(profile?.twoFactorEnabled ?? false);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(
    profile?.notificationPrefs || {
      likesAndComments: true,
      messages: true,
      gifts: true,
      familyUpdates: true,
      systemAlerts: true,
    },
  );

  const [sessions, setSessions] = useState<UserSessionDevice[]>([]);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [securityMsg, setSecurityMsg] = useState<string | null>(null);

  useEffect(() => {
    const loadSessions = async () => {
      const fbUser = auth.currentUser;
      if (!fbUser) return;
      try {
        const token = await fbUser.getIdToken();
        const res = await fetch('/api/sessions', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const json = (await res.json()) as { sessions?: UserSessionDevice[] };
          const list = (json.sessions || []).map((s) => ({
            ...s,
            current: s.id === currentSessionId,
          }));
          setSessions(
            list.length > 0
              ? list
              : [
                  {
                    id: currentSessionId || 'current',
                    label: navigator.userAgent.slice(0, 64),
                    platform: 'Active Browser',
                    lastActiveAt: new Date().toISOString(),
                    current: true,
                  },
                ],
          );
        }
      } catch {
        setSessions([
          {
            id: 'current',
            label: navigator.userAgent.slice(0, 64),
            platform: 'Active Browser',
            lastActiveAt: new Date().toISOString(),
            current: true,
          },
        ]);
      }
    };
    loadSessions();
  }, [currentSessionId, sectionTab]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    await onSaveProfileSettings({
      displayName: displayName.trim() || profile.displayName,
      bio: bio.trim(),
      visibility,
      photoVisibility,
      whoCanMessage,
      friendRequestsPrivacy: friendReqPrivacy,
      showOnlineStatus: showOnline,
      showLastSeen,
      showGiftsReceived: showGifts,
      twoFactorEnabled: twoFactor,
      notificationPrefs: notifPrefs,
      language: lang,
    });
    setSavedBanner(t.settings.savedSuccess);
    setTimeout(() => setSavedBanner(null), 2600);
  };

  const handlePasswordResetTrigger = async () => {
    const email = auth.currentUser?.email;
    if (!email) {
      setSecurityMsg(
        lang === 'ar'
          ? 'لا يوجد بريد إلكتروني مرتبط بهذا الحساب لتغيير كلمة المرور.'
          : 'No email address associated with this account.',
      );
      return;
    }
    try {
      await sendResetEmail(email);
      setSecurityMsg(
        lang === 'ar'
          ? `تم إرسال رابط تغيير كلمة المرور إلى ${email}.`
          : `Password reset email sent to ${email}.`,
      );
    } catch (err) {
      setSecurityMsg(err instanceof Error ? err.message : 'Unable to send password reset email.');
    }
  };

  const handleRevokeOtherSessions = async () => {
    const fbUser = auth.currentUser;
    if (!fbUser) return;
    try {
      const token = await fbUser.getIdToken();
      const res = await fetch('/api/sessions/revoke-others', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentSessionId }),
      });
      if (res.ok) {
        const data = (await res.json()) as { revokedCount: number };
        setSessions((prev) => prev.filter((s) => s.current));
        setSecurityMsg(
          lang === 'ar'
            ? `تم إنهاء ${data.revokedCount} جلسة أخرى بنجاح.`
            : `Signed out ${data.revokedCount} other session(s).`,
        );
      }
    } catch {
      setSecurityMsg(lang === 'ar' ? 'تعذر إنهاء الجلسات الأخرى.' : 'Failed to revoke other sessions.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4">
        <h1 className="text-xl font-bold">{t.settings.title}</h1>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 overflow-x-auto">
          {(
            [
              ['general', lang === 'ar' ? 'الإعدادات العامة' : 'General'],
              ['privacy', t.settings.privacy],
              ['security', t.settings.security],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSectionTab(key)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                sectionTab === key
                  ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {savedBanner && (
        <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-500 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedBanner}</span>
        </div>
      )}

      {sectionTab === 'general' && (
        <div className="space-y-5">
          {/* Language & Theme */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="settings-lang" className="text-xs font-bold flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-violet-500" />
                  <span>{t.settings.language}</span>
                </label>
                <select
                  id="settings-lang"
                  value={lang}
                  onChange={(e) => onChangeLang(e.target.value as LanguageCode)}
                  className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                >
                  {(['ar', 'en', 'tr'] as LanguageCode[]).map((code) => (
                    <option key={code} value={code}>
                      {LANGUAGE_META[code].label} ({LANGUAGE_META[code].dir.toUpperCase()})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-bold block">{t.settings.appearance}</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeTheme('dark')}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      theme === 'dark' ? 'border-violet-500 bg-violet-600 text-white' : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Moon className="w-4 h-4" />
                    <span>{t.settings.darkMode}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeTheme('light')}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      theme === 'light' ? 'border-violet-500 bg-violet-600 text-white' : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Sun className="w-4 h-4" />
                    <span>{t.settings.lightMode}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Sound & Motion Preferences */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="text-xs font-bold">{t.settings.accessibility}</div>
              <div className="flex flex-wrap gap-4 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={reducedMotion} onChange={onToggleReducedMotion} />
                  <span>{t.gifts.reducedMotion}</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={effectsEnabled} onChange={onToggleEffects} />
                  <span>{t.gifts.effectsEnabled}</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={muteGiftSound} onChange={onToggleMuteSound} />
                  <span>{t.gifts.muteSound}</span>
                </label>
              </div>
            </div>

            {/* Notification Preferences */}
            {profile && (
              <form onSubmit={handleSave} className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Bell className="w-4 h-4 text-blue-500" />
                  <span>{t.settings.notifications}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {(
                    [
                      ['likesAndComments', lang === 'ar' ? 'الإعجابات والتعليقات' : 'Likes & Comments'],
                      ['messages', lang === 'ar' ? 'الرسائل والمكالمات' : 'Messages & Calls'],
                      ['gifts', lang === 'ar' ? 'الهدايا والمعاملات' : 'Gifts & Wallet'],
                      ['familyUpdates', lang === 'ar' ? 'تحديثات العائلات' : 'Family Updates'],
                      ['systemAlerts', lang === 'ar' ? 'تنبيهات الأمان والنظام' : 'Security & System Alerts'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notifPrefs[key]}
                        onChange={(e) =>
                          setNotifPrefs((prev) => ({ ...prev, [key]: e.target.checked }))
                        }
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
                >
                  {t.settings.saveChanges}
                </button>
              </form>
            )}
          </section>

          {profile && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 flex items-center justify-between gap-3 flex-wrap">
              <button
                type="button"
                onClick={onSignOut}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{t.auth.signOut}</span>
              </button>
              <button
                type="button"
                onClick={onDeactivateAccount}
                className="px-4 py-2 rounded-xl border border-rose-500/40 text-rose-500 hover:bg-rose-500/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldAlert className="w-4 h-4" />
                <span>{t.settings.accountDeletion}</span>
              </button>
            </section>
          )}
        </div>
      )}

      {sectionTab === 'privacy' && profile && (
        <div className="space-y-5">
          <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Lock className="w-4 h-4 text-violet-500" />
              <span>{t.settings.privacy}</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium mb-1">
                  {lang === 'ar' ? 'من يمكنه رؤية ملفي الشخصي' : 'Who can view my profile'}
                </label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as ProfileVisibility)}
                  className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                >
                  <option value="public">{t.create.public}</option>
                  <option value="friends">{t.create.friends}</option>
                  <option value="private">{t.voiceRooms.private}</option>
                </select>
              </div>

              <div>
                <label className="block font-medium mb-1">
                  {lang === 'ar' ? 'من يمكنه مراسلتي' : 'Who can message me'}
                </label>
                <select
                  value={whoCanMessage}
                  onChange={(e) => setWhoCanMessage(e.target.value as 'everyone' | 'friends' | 'none')}
                  className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                >
                  <option value="everyone">{lang === 'ar' ? 'الجميع' : 'Everyone'}</option>
                  <option value="friends">{t.create.friends}</option>
                  <option value="none">{lang === 'ar' ? 'لا أحد' : 'No one'}</option>
                </select>
              </div>

              <div>
                <label className="block font-medium mb-1">
                  {lang === 'ar' ? 'إرسال طلبات الصداقة' : 'Friend Request Controls'}
                </label>
                <select
                  value={friendReqPrivacy}
                  onChange={(e) => setFriendReqPrivacy(e.target.value as FriendRequestPrivacy)}
                  className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                >
                  <option value="everyone">{lang === 'ar' ? 'الجميع' : 'Everyone'}</option>
                  <option value="friends_of_friends">{lang === 'ar' ? 'أصدقاء الأصدقاء' : 'Friends of Friends'}</option>
                  <option value="none">{lang === 'ar' ? 'لا أحد' : 'No one'}</option>
                </select>
              </div>

              <div>
                <label className="block font-medium mb-1">
                  {lang === 'ar' ? 'خصوصية الصور والألبومات' : 'Photos & Media Visibility'}
                </label>
                <select
                  value={photoVisibility}
                  onChange={(e) => setPhotoVisibility(e.target.value as ProfileVisibility)}
                  className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                >
                  <option value="public">{t.create.public}</option>
                  <option value="friends">{t.create.friends}</option>
                  <option value="private">{t.voiceRooms.private}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={showOnline} onChange={(e) => setShowOnline(e.target.checked)} />
                <span>{lang === 'ar' ? 'إظهار حالة الاتصال' : 'Online status'}</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={showLastSeen} onChange={(e) => setShowLastSeen(e.target.checked)} />
                <span>{lang === 'ar' ? 'إظهار آخر ظهور' : 'Last seen'}</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={showGifts} onChange={(e) => setShowGifts(e.target.checked)} />
                <span>{lang === 'ar' ? 'إظهار الهدايا المستلمة' : 'Show received gifts'}</span>
              </label>
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
            >
              {t.settings.saveChanges}
            </button>
          </form>

          {/* Blocked Users List */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Ban className="w-4 h-4 text-rose-500" />
              <span>{t.settings.blocked} ({blockedUids.length})</span>
            </h3>
            {blockedUids.length === 0 ? (
              <p className="text-xs text-slate-500">
                {lang === 'ar' ? 'لا توجد حسابات محظورة حالياً.' : 'No blocked accounts.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {blockedUids.map((uid) => {
                  const u = users.find((x) => x.uid === uid);
                  return (
                    <div key={uid} className="py-2.5 flex items-center justify-between text-xs">
                      <span>{u ? `${u.displayName} (@${u.username})` : uid}</span>
                      <button
                        type="button"
                        onClick={() => onUnblockUser(uid)}
                        className="px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 hover:text-emerald-500 cursor-pointer"
                      >
                        {lang === 'ar' ? 'إلغاء الحظر' : 'Unblock'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {sectionTab === 'security' && profile && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Shield className="w-4 h-4 text-blue-500" />
              <span>{t.settings.security}</span>
            </h2>

            {securityMsg && (
              <div className="p-3 rounded-xl border border-blue-500/40 bg-blue-500/10 text-blue-500 text-xs">
                {securityMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <MailCheck className="w-4 h-4 text-emerald-500" />
                  <span>{lang === 'ar' ? 'توثيق البريد والهاتف' : 'Verification Status'}</span>
                </div>
                <div className="text-slate-500">
                  {auth.currentUser?.email
                    ? `${auth.currentUser.email} (${auth.currentUser.emailVerified ? (lang === 'ar' ? 'مؤكد' : 'Verified') : (lang === 'ar' ? 'غير مؤكد' : 'Unverified')})`
                    : lang === 'ar'
                      ? 'بريد غير مرتبط'
                      : 'No email linked'}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-violet-500" />
                    <span>{lang === 'ar' ? 'كلمة المرور' : 'Password'}</span>
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    {lang === 'ar' ? 'إرسال رابط تغيير آمن' : 'Send secure password reset'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handlePasswordResetTrigger}
                  className="px-3 py-1.5 rounded-lg border border-violet-500/40 text-violet-500 font-semibold cursor-pointer"
                >
                  {lang === 'ar' ? 'تغيير' : 'Reset'}
                </button>
              </div>
            </div>

            <form onSubmit={handleSave} className="pt-2 flex items-center justify-between gap-3 flex-wrap text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={twoFactor} onChange={(e) => setTwoFactor(e.target.checked)} />
                <span>{lang === 'ar' ? 'تفعيل التحقق الثنائي الاختياري (2FA)' : 'Optional Two-Factor Auth (2FA)'}</span>
              </label>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-violet-600 text-white font-semibold cursor-pointer"
              >
                {t.common.save}
              </button>
            </form>
          </section>

          {/* Devices & Active Sessions */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Laptop className="w-4 h-4 text-cyan-500" />
                <span>{t.settings.devices}</span>
              </h3>
              <button
                type="button"
                onClick={handleRevokeOtherSessions}
                className="px-3 py-1.5 rounded-xl border border-rose-500/40 text-rose-500 text-xs font-semibold cursor-pointer"
              >
                {lang === 'ar' ? 'تسجيل الخروج من الجلسات الأخرى' : 'Sign out other sessions'}
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {sessions.map((s) => (
                <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold">{s.label}</div>
                    <div className="text-slate-500">
                      {s.platform} · {formatLocalizedDate(s.lastActiveAt, lang)}
                    </div>
                  </div>
                  <span className={`font-semibold ${s.current ? 'text-emerald-500' : 'text-slate-400'}`}>
                    {s.current ? (lang === 'ar' ? 'الجلسة الحالية' : 'Current') : lang === 'ar' ? 'نشطة' : 'Active'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
