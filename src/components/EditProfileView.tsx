import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  ImagePlus,
  Lock,
  Save,
  Sparkles,
  User,
} from 'lucide-react';
import { LANGUAGE_META, TRANSLATIONS } from '../i18n/index.ts';
import type {
  FriendRequestPrivacy,
  LanguageCode,
  MessagePrivacy,
  ProfileVisibility,
  UserProfile,
} from '../types/tomox.ts';
import { ImageCropModal } from './ImageCropModal.tsx';

interface EditProfileViewProps {
  lang: LanguageCode;
  profile: UserProfile | null;
  onBack: () => void;
  onUpdateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  onSignInPrompt: () => void;
}

const FRAME_STYLES: Array<{ id: string; labelAr: string; labelEn: string; ringClass: string }> = [
  { id: 'cobalt', labelAr: 'أزرق كهربائي', labelEn: 'Electric Cobalt', ringClass: 'from-blue-500 to-cyan-400' },
  { id: 'royal_violet', labelAr: 'بنفسجي ملكي', labelEn: 'Royal Violet', ringClass: 'from-violet-600 to-fuchsia-500' },
  { id: 'golden_crown', labelAr: 'تاج ذهبي', labelEn: 'Golden Crown', ringClass: 'from-amber-400 to-yellow-600' },
  { id: 'aurora_cyan', labelAr: 'شفق سماوي', labelEn: 'Aurora Cyan', ringClass: 'from-cyan-400 to-emerald-400' },
];

export function EditProfileView({
  lang,
  profile,
  onBack,
  onUpdateProfile,
  onSignInPrompt,
}: EditProfileViewProps) {
  const t = TRANSLATIONS[lang];
  const isRtl = LANGUAGE_META[lang].dir === 'rtl';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [country, setCountry] = useState(profile?.country || 'SA');
  const [interestsText, setInterestsText] = useState((profile?.interests || []).join(', '));
  const [frameStyle, setFrameStyle] = useState(profile?.frameStyle || 'cobalt');

  // Privacy Settings
  const [visibility, setVisibility] = useState<ProfileVisibility>(profile?.visibility || 'public');
  const [photoVisibility, setPhotoVisibility] = useState<ProfileVisibility>(
    profile?.photoVisibility || 'public',
  );
  const [whoCanMessage, setWhoCanMessage] = useState<MessagePrivacy>(
    profile?.whoCanMessage || 'everyone',
  );
  const [friendRequestsPrivacy, setFriendRequestsPrivacy] = useState<FriendRequestPrivacy>(
    profile?.friendRequestsPrivacy || 'everyone',
  );
  const [showOnlineStatus, setShowOnlineStatus] = useState(profile?.showOnlineStatus !== false);
  const [showLastSeen, setShowLastSeen] = useState(profile?.showLastSeen !== false);
  const [showGiftsReceived, setShowGiftsReceived] = useState(profile?.showGiftsReceived !== false);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const [cropState, setCropState] = useState<{ mode: 'avatar' | 'banner'; file: File } | null>(null);

  if (!profile) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1228] p-8 text-center space-y-4">
        <p className="text-sm text-slate-500">{t.common.signInRequired}</p>
        <button
          type="button"
          onClick={onSignInPrompt}
          className="px-5 py-2.5 rounded-xl bg-violet-600 text-white text-xs font-semibold cursor-pointer"
        >
          {t.auth.continueGoogle}
        </button>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await onUpdateProfile({
        displayName: displayName.trim() || profile.displayName,
        bio: bio.trim(),
        country: country.trim() || profile.country,
        interests: interestsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 8),
        frameStyle,
        visibility,
        photoVisibility,
        whoCanMessage,
        friendRequestsPrivacy,
        showOnlineStatus,
        showLastSeen,
        showGiftsReceived,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handlePickFile = (mode: 'avatar' | 'banner', e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCropState({ mode, file });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1228] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-violet-500/50 cursor-pointer"
        >
          <BackIcon className="w-4 h-4" />
          <span>{lang === 'ar' ? 'العودة للملف الشخصي' : 'Back to Profile'}</span>
        </button>
        <h1 className="text-base sm:text-lg font-bold">
          {lang === 'ar' ? 'تعديل الملف الشخصي' : 'Edit Profile'}
        </h1>
      </div>

      {/* Hidden File Pickers */}
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handlePickFile('avatar', e)}
      />
      <input
        ref={bannerInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handlePickFile('banner', e)}
      />

      {/* Avatar & Banner Editor Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#1B254B] bg-white dark:bg-[#0B1228] overflow-hidden shadow-sm">
        <div className="relative h-36 sm:h-44 bg-gradient-to-br from-[#080E23] via-[#1B1246] to-[#0E2B5C]">
          {profile.coverUrl && (
            <img
              src={profile.coverUrl}
              alt={`${profile.displayName} banner`}
              className="w-full h-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
          <button
            type="button"
            onClick={() => bannerInputRef.current?.click()}
            className="absolute bottom-3 end-3 px-3.5 py-2 rounded-xl bg-black/65 hover:bg-black/80 text-white text-xs font-semibold backdrop-blur-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'تغيير صورة الغلاف' : 'Change Banner'}</span>
          </button>
        </div>

        <div className="px-6 pb-5 -mt-12 flex items-end gap-4">
          <div className="relative shrink-0">
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={profile.displayName}
                className="w-24 h-24 rounded-full border-4 border-white dark:border-[#0B1228] object-cover shadow-xl bg-slate-900"
              />
            ) : (
              <div className="w-24 h-24 rounded-full border-4 border-white dark:border-[#0B1228] bg-gradient-to-br from-violet-600 to-blue-600 text-white text-3xl font-extrabold flex items-center justify-center shadow-xl">
                {profile.displayName.slice(0, 1)}
              </div>
            )}
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              aria-label={lang === 'ar' ? 'تغيير الصورة الشخصية' : 'Change Avatar'}
              className="absolute bottom-0 end-0 w-8 h-8 rounded-full bg-violet-600 hover:bg-violet-500 text-white border-2 border-white dark:border-[#0B1228] flex items-center justify-center shadow cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="pb-1">
            <div className="text-sm font-bold">{displayName || profile.displayName}</div>
            <div className="text-xs text-slate-500" dir="ltr">@{profile.username}</div>
          </div>
        </div>
      </div>

      {/* Form Details + Frame + Privacy */}
      <form onSubmit={handleSave} className="space-y-5">
        <div className="rounded-2xl border border-slate-200 dark:border-[#1B254B] bg-white dark:bg-[#0B1228] p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2 text-sm font-bold">
            <User className="w-4 h-4 text-violet-500" />
            <span>{lang === 'ar' ? 'المعلومات الأساسية' : 'Profile Information'}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold mb-1.5">{t.onboarding.displayName}</label>
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full py-2.5 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/80 outline-none focus:border-violet-500"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1.5">{t.onboarding.country}</label>
              <input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full py-2.5 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/80 outline-none focus:border-violet-500"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1.5">{t.onboarding.bio}</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={lang === 'ar' ? 'اكتب نبذة مختصرة عنك...' : 'Tell the community about yourself...'}
              className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/80 outline-none focus:border-violet-500"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1.5">{t.onboarding.interests}</label>
            <input
              value={interestsText}
              onChange={(e) => setInterestsText(e.target.value)}
              placeholder={lang === 'ar' ? 'مثال: التقنية, التصميم, السفر' : 'e.g. Tech, Design, Travel'}
              className="w-full py-2.5 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/80 outline-none focus:border-violet-500"
            />
          </div>
        </div>

        {/* Frame Style Selector */}
        <div className="rounded-2xl border border-slate-200 dark:border-[#1B254B] bg-white dark:bg-[#0B1228] p-5 space-y-3.5 text-xs">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>{lang === 'ar' ? 'إطار الصورة الشخصية' : 'Avatar Frame Style'}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {FRAME_STYLES.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFrameStyle(f.id)}
                className={`p-3 rounded-xl border text-center space-y-2 cursor-pointer transition-all ${
                  frameStyle === f.id
                    ? 'border-violet-500 bg-violet-500/10 font-bold'
                    : 'border-slate-200 dark:border-slate-800 hover:border-violet-500/40'
                }`}
              >
                <div className={`w-10 h-10 mx-auto rounded-full p-0.5 bg-gradient-to-tr ${f.ringClass}`}>
                  <div className="w-full h-full rounded-full bg-slate-900" />
                </div>
                <div>{lang === 'ar' ? f.labelAr : f.labelEn}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Privacy Controls */}
        <div className="rounded-2xl border border-slate-200 dark:border-[#1B254B] bg-white dark:bg-[#0B1228] p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Lock className="w-4 h-4 text-cyan-500" />
            <span>{lang === 'ar' ? 'إعدادات الخصوصية' : 'Privacy Settings'}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold mb-1.5">
                {lang === 'ar' ? 'ظهور الملف الشخصي' : 'Profile Visibility'}
              </label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as ProfileVisibility)}
                className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                <option value="public">{lang === 'ar' ? 'عام للجميع' : 'Public'}</option>
                <option value="friends">{lang === 'ar' ? 'الأصدقاء فقط' : 'Friends Only'}</option>
                <option value="private">{lang === 'ar' ? 'خاص' : 'Private'}</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1.5">
                {lang === 'ar' ? 'من يرى الصور' : 'Photo Visibility'}
              </label>
              <select
                value={photoVisibility}
                onChange={(e) => setPhotoVisibility(e.target.value as ProfileVisibility)}
                className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                <option value="public">{lang === 'ar' ? 'عام للجميع' : 'Public'}</option>
                <option value="friends">{lang === 'ar' ? 'الأصدقاء فقط' : 'Friends Only'}</option>
                <option value="private">{lang === 'ar' ? 'خاص' : 'Private'}</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1.5">
                {lang === 'ar' ? 'من يراسلني' : 'Who Can Message Me'}
              </label>
              <select
                value={whoCanMessage}
                onChange={(e) => setWhoCanMessage(e.target.value as MessagePrivacy)}
                className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                <option value="everyone">{lang === 'ar' ? 'الجميع' : 'Everyone'}</option>
                <option value="friends">{lang === 'ar' ? 'الأصدقاء فقط' : 'Friends Only'}</option>
                <option value="none">{lang === 'ar' ? 'لا أحد' : 'No one'}</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1.5">
                {lang === 'ar' ? 'طلبات الصداقة' : 'Friend Requests'}
              </label>
              <select
                value={friendRequestsPrivacy}
                onChange={(e) => setFriendRequestsPrivacy(e.target.value as FriendRequestPrivacy)}
                className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                <option value="everyone">{lang === 'ar' ? 'الجميع' : 'Everyone'}</option>
                <option value="friends_of_friends">
                  {lang === 'ar' ? 'أصدقاء الأصدقاء' : 'Friends of Friends'}
                </option>
                <option value="none">{lang === 'ar' ? 'لا أحد' : 'No one'}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <label className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 cursor-pointer">
              <span>{lang === 'ar' ? 'إظهار حالة الاتصال' : 'Online Status'}</span>
              <input
                type="checkbox"
                checked={showOnlineStatus}
                onChange={(e) => setShowOnlineStatus(e.target.checked)}
                className="accent-violet-600"
              />
            </label>
            <label className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 cursor-pointer">
              <span>{lang === 'ar' ? 'إظهار آخر ظهور' : 'Show Last Seen'}</span>
              <input
                type="checkbox"
                checked={showLastSeen}
                onChange={(e) => setShowLastSeen(e.target.checked)}
                className="accent-violet-600"
              />
            </label>
            <label className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 cursor-pointer">
              <span>{lang === 'ar' ? 'عرض الهدايا المستلمة' : 'Show Received Gifts'}</span>
              <input
                type="checkbox"
                checked={showGiftsReceived}
                onChange={(e) => setShowGiftsReceived(e.target.checked)}
                className="accent-violet-600"
              />
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          {savedNotice ? (
            <span className="text-xs font-semibold text-emerald-500 inline-flex items-center gap-1.5">
              <Check className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تم حفظ التعديلات بنجاح.' : 'Profile saved successfully.'}</span>
            </span>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-lg shadow-violet-600/25 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? t.common.loading : t.common.save}</span>
            </button>
          </div>
        </div>
      </form>

      {cropState && (
        <ImageCropModal
          lang={lang}
          mode={cropState.mode}
          initialFile={cropState.file}
          onClose={() => setCropState(null)}
          onUploaded={async (url) => {
            if (cropState.mode === 'avatar') {
              await onUpdateProfile({ avatarUrl: url });
            } else {
              await onUpdateProfile({ coverUrl: url });
            }
          }}
        />
      )}
    </div>
  );
}
