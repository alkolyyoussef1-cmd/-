import React, { useRef, useState } from 'react';
import {
  Settings,
  Wallet,
  Award,
  Calendar,
  Shield,
  MessageSquare,
  Gift,
  UserPlus,
  UserCheck,
  Share2,
  Flag,
  Ban,
  LogOut,
  Camera,
  ImagePlus,
  Pencil,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  Copy,
  Check,
  MoreHorizontal,
  Sparkles,
} from 'lucide-react';
import { LANGUAGE_META, TRANSLATIONS, formatLocalizedDate, formatLocalizedNumber } from '../i18n/index.ts';
import { DEFAULT_GIFT_XP_PER_1000, getDisplayUserId, getLevelFromXp } from '../lib/tomoxEngine.ts';
import type {
  FamilyItem,
  GiftTransaction,
  LanguageCode,
  LevelTierRule,
  PostItem,
  SecondaryView,
  UserProfile,
} from '../types/tomox.ts';
import {
  LevelTierBadge,
  OwnerRoyalBanner,
  PresetBadgeCrest,
  UserIdentityBadges,
  VerifiedBadge,
} from './TomoxArtwork.tsx';
import { ImageCropModal } from './ImageCropModal.tsx';

interface ProfileViewProps {
  lang: LanguageCode;
  profile: UserProfile | null;
  isOwnProfile: boolean;
  isAdmin: boolean;
  isFollowing: boolean;
  customTiers?: LevelTierRule[];
  giftXpPer1000?: number;
  posts: PostItem[];
  families: FamilyItem[];
  giftHistory: GiftTransaction[];
  onBackToHub?: () => void;
  onUpdateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  onNavigateSecondary: (view: SecondaryView) => void;
  onToggleFollow: (uid: string) => void;
  onStartMessage: (user: UserProfile) => void;
  onSendGift: (uid: string, name: string) => void;
  onBlockUser: (uid: string) => void;
  onReportUser: (uid: string) => void;
  onSignOut: () => void;
  onSignInPrompt: () => void;
}

const FRAME_GRADIENTS: Record<string, string> = {
  cobalt: 'from-blue-500 via-indigo-500 to-cyan-400',
  royal_violet: 'from-violet-600 via-purple-500 to-fuchsia-500',
  golden_crown: 'from-amber-400 via-yellow-500 to-amber-600',
  aurora_cyan: 'from-cyan-400 via-teal-400 to-emerald-500',
};

export function ProfileView({
  lang,
  profile,
  isOwnProfile,
  isAdmin,
  isFollowing,
  customTiers,
  giftXpPer1000 = DEFAULT_GIFT_XP_PER_1000,
  posts,
  families,
  giftHistory,
  onBackToHub,
  onUpdateProfile,
  onNavigateSecondary,
  onToggleFollow,
  onStartMessage,
  onSendGift,
  onBlockUser,
  onReportUser,
  onSignOut,
  onSignInPrompt,
}: ProfileViewProps) {
  const t = TRANSLATIONS[lang];
  const isRtl = LANGUAGE_META[lang].dir === 'rtl';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const [tab, setTab] = useState<'posts' | 'photos' | 'gifts' | 'families'>('posts');
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [copiedIdNotice, setCopiedIdNotice] = useState(false);
  const [previewAsVisitor, setPreviewAsVisitor] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const [cropState, setCropState] = useState<{ mode: 'avatar' | 'banner'; file: File } | null>(null);

  if (!profile) {
    return (
      <div className="rounded-3xl border border-slate-200 dark:border-[#1B254B] bg-white dark:bg-[#0B1228] p-8 text-center space-y-4">
        <h1 className="text-xl font-bold">{t.nav.profile}</h1>
        <p className="text-sm text-slate-500">{t.common.signInRequired}</p>
        <button
          type="button"
          onClick={onSignInPrompt}
          className="px-5 py-2.5 rounded-full bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-xs font-semibold cursor-pointer"
        >
          {t.auth.continueGoogle}
        </button>
      </div>
    );
  }

  const effectiveIsOwn = isOwnProfile && !previewAsVisitor;
  const isRealOwnerProfile = profile.role === 'admin' || (isOwnProfile && isAdmin);
  const userPosts = posts.filter((p) => p.authorId === profile.uid);
  const photoPosts = userPosts.filter((p) => p.mediaUrls.length > 0);
  const receivedGifts = giftHistory.filter((g) => g.recipientUid === profile.uid);

  const photosAllowed =
    effectiveIsOwn ||
    !profile.photoVisibility ||
    profile.photoVisibility === 'public' ||
    (profile.photoVisibility === 'friends' && isFollowing);

  const handleShareProfile = async () => {
    const shareUrl = `${window.location.origin}/?u=${profile.username}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2000);
    } catch {
      setCopiedNotice(false);
    }
  };

  const idInfo = getDisplayUserId(profile);

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(idInfo.value);
      setCopiedIdNotice(true);
      setTimeout(() => setCopiedIdNotice(false), 1800);
    } catch {
      setCopiedIdNotice(false);
    }
  };

  const levelProgress = getLevelFromXp(profile.xp);
  const giftProgressUnits = profile.giftsSentProgressUnits || 0;
  const giftProgressPct = Math.min(100, Math.round((giftProgressUnits / 1000) * 100));
  const frameGradient = FRAME_GRADIENTS[profile.frameStyle || 'cobalt'] || FRAME_GRADIENTS.cobalt;

  const handlePickFile = (mode: 'avatar' | 'banner', e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCropState({ mode, file });
  };

  return (
    <div className="space-y-5">
      {onBackToHub && (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <button
            type="button"
            onClick={onBackToHub}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#1B254B] bg-white dark:bg-[#0B1228] text-xs font-semibold text-violet-600 dark:text-violet-400 inline-flex items-center gap-1.5 hover:border-violet-500/50 cursor-pointer"
          >
            <BackIcon className="w-4 h-4" />
            <span>{t.nav.profile}</span>
          </button>

          {isOwnProfile && (
            <button
              type="button"
              onClick={() => setPreviewAsVisitor(!previewAsVisitor)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                previewAsVisitor
                  ? 'border-amber-500 bg-amber-500/10 text-amber-500'
                  : 'border-slate-300 dark:border-[#1B254B] bg-white dark:bg-[#0B1228] text-slate-600 dark:text-slate-300'
              }`}
            >
              {previewAsVisitor ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>
                {previewAsVisitor
                  ? lang === 'ar'
                    ? 'إغلاق معاينة الزائر'
                    : 'Exit Visitor Preview'
                  : lang === 'ar'
                    ? 'معاينة كما يراه الآخرون'
                    : 'Preview as Visitor'}
              </span>
            </button>
          )}
        </div>
      )}

      {previewAsVisitor && (
        <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300 text-xs font-medium">
          {lang === 'ar'
            ? 'أنت تعاين ملفك الشخصي الآن كما يظهر للزوار مع تطبيق إعدادات الخصوصية الحالية.'
            : 'Visitor preview active — privacy settings are applied.'}
        </div>
      )}

      {/* Hidden Gallery Inputs */}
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

      {/* Premium Profile Hero Card */}
      <section className="rounded-3xl border border-slate-200 dark:border-[#1C274E] bg-white dark:bg-[#080E21] overflow-hidden shadow-xl shadow-slate-900/5 dark:shadow-indigo-950/40">
        {/* Shorter Top Banner (15-20% tighter height) with subtle electric neon radial glow */}
        <div className="relative h-32 sm:h-40 bg-gradient-to-br from-[#070C1E] via-[#21114E] to-[#0A2558] overflow-hidden">
          {profile.coverUrl ? (
            <img
              src={profile.coverUrl}
              alt={`${profile.displayName} cover`}
              className="w-full h-full object-cover"
            />
          ) : (
            <div
              className="absolute inset-0 opacity-80"
              style={{
                background:
                  'radial-gradient(circle at 22% 35%, rgba(124,58,237,0.45), transparent 55%), radial-gradient(circle at 80% 30%, rgba(37,99,235,0.4), transparent 55%)',
              }}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#080E21]/85 via-transparent to-black/20" />
          {effectiveIsOwn && (
            <button
              type="button"
              onClick={() => bannerInputRef.current?.click()}
              className="absolute top-3 end-3 px-3 py-1.5 rounded-xl bg-black/55 hover:bg-black/75 text-white text-xs font-semibold backdrop-blur-md border border-white/15 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'تغيير الغلاف' : 'Change Banner'}</span>
            </button>
          )}
        </div>

        {/* Profile Identity & Actions */}
        <div className="px-5 sm:px-7 pb-6 -mt-14 relative z-10 space-y-5">
          <div className="flex flex-col items-center text-center space-y-3">
            {/* Circular 3D Glowing Avatar */}
            <div className="relative">
              <div
                className={`p-1 rounded-full bg-gradient-to-tr ${frameGradient} shadow-[0_0_28px_rgba(99,102,241,0.4)]`}
              >
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.displayName}
                    className="w-24 h-24 sm:w-28 sm:h-28 rounded-full border-4 border-white dark:border-[#080E21] object-cover bg-slate-900"
                  />
                ) : (
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full border-4 border-white dark:border-[#080E21] bg-gradient-to-br from-violet-600 to-blue-600 text-white text-3xl font-extrabold flex items-center justify-center">
                    {profile.displayName.slice(0, 1)}
                  </div>
                )}
              </div>
              {effectiveIsOwn && (
                <button
                  type="button"
                  aria-label={lang === 'ar' ? 'تغيير الصورة الشخصية' : 'Change avatar'}
                  onClick={() => avatarInputRef.current?.click()}
                  className="absolute bottom-0.5 end-0.5 w-8 h-8 rounded-full bg-violet-600 hover:bg-violet-500 text-white border-2 border-white dark:border-[#080E21] flex items-center justify-center shadow-lg cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Strict Real Owner Royal Banner (Only for authentic admin/owner accounts) */}
            {isRealOwnerProfile && (
              <div className="pt-0.5">
                <OwnerRoyalBanner label="OWNER" />
              </div>
            )}

            {/* Single-line Name + Verified + Level + Custom Title / VIP ID */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                  {profile.displayName}
                </h1>
                {profile.isVerified && <VerifiedBadge size="md" />}
              </div>

              <div className="flex items-center justify-center gap-2 flex-wrap">
                <LevelTierBadge level={profile.level} size="sm" customTiers={customTiers} />
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-cyan-300 border border-blue-500/25">
                  LV {levelProgress.level} · {levelProgress.progressPercent}%
                </span>
                <UserIdentityBadges user={profile} size="sm" customTiers={customTiers} />
              </div>

              <div
                className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2 flex-wrap pt-0.5"
                dir="ltr"
              >
                <span>
                  @{profile.username} · {profile.country}
                </span>
                <button
                  type="button"
                  onClick={handleCopyUid}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-[#101A3B] border border-slate-200 dark:border-[#243264] font-mono text-[11px] text-violet-600 dark:text-cyan-300 hover:border-violet-500 cursor-pointer"
                  title={lang === 'ar' ? 'نسخ رقم الحساب' : 'Copy ID'}
                >
                  <span>{idInfo.isSpecial ? idInfo.value : `ID: ${idInfo.value}`}</span>
                  {copiedIdNotice ? (
                    <Check className="w-3 h-3 text-emerald-500" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              </div>
            </div>

            {/* Assigned Owner Crest Badges */}
            {profile.badges && profile.badges.length > 0 && (
              <div className="flex items-center justify-center gap-1.5 flex-wrap pt-1">
                {profile.badges.map((badge) => (
                  <PresetBadgeCrest key={badge} label={badge} size="sm" />
                ))}
              </div>
            )}

            {/* Bio */}
            {profile.bio && (
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
                {profile.bio}
              </p>
            )}

            {/* Rectangular #Interest Chips */}
            {profile.interests && profile.interests.length > 0 && (
              <div className="flex flex-wrap justify-center gap-1.5">
                {profile.interests.map((interest) => (
                  <span
                    key={interest}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#101936] border border-slate-200 dark:border-[#1F2C5C] text-[11px] font-semibold text-violet-600 dark:text-violet-300"
                  >
                    #{interest}
                  </span>
                ))}
              </div>
            )}

            {/* Action Capsule Buttons + Circular Secondary Buttons */}
            <div className="flex items-center justify-center gap-2 flex-wrap pt-1 relative">
              {effectiveIsOwn ? (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigateSecondary('edit_profile')}
                    className="px-5 py-2.5 rounded-full bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-lg shadow-violet-600/25 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تعديل الملف' : 'Edit Profile'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateSecondary('settings')}
                    className="px-4 py-2.5 rounded-full border border-slate-300 dark:border-[#243264] bg-slate-50 dark:bg-[#101936] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-violet-500 cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>{t.nav.settings}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="px-4 py-2.5 rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-500 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{t.auth.signOut}</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onToggleFollow(profile.uid)}
                    className={`px-5 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                      isFollowing
                        ? 'border border-slate-300 dark:border-[#243264] bg-slate-100 dark:bg-[#101936]'
                        : 'bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white shadow-lg shadow-violet-600/25'
                    }`}
                  >
                    {isFollowing ? (
                      <UserCheck className="w-3.5 h-3.5" />
                    ) : (
                      <UserPlus className="w-3.5 h-3.5" />
                    )}
                    <span>{isFollowing ? t.explore.following : t.explore.follow}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartMessage(profile)}
                    className="px-5 py-2.5 rounded-full bg-slate-900 dark:bg-[#111C42] border border-slate-300 dark:border-[#2A3A73] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:border-cyan-400 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{t.messaging.messageUser}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendGift(profile.uid, profile.displayName)}
                    className="px-5 py-2.5 rounded-full bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-lg shadow-amber-500/20 cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>{t.feed.sendGift}</span>
                  </button>
                </>
              )}

              {/* Circular Secondary Buttons */}
              <button
                type="button"
                aria-label={lang === 'ar' ? 'مشاركة الملف' : 'Share profile'}
                onClick={handleShareProfile}
                className="w-9 h-9 rounded-full border border-slate-300 dark:border-[#243264] bg-slate-50 dark:bg-[#101936] text-slate-600 dark:text-slate-300 hover:text-violet-500 flex items-center justify-center cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
              </button>

              {!effectiveIsOwn && (
                <>
                  <button
                    type="button"
                    aria-label={lang === 'ar' ? 'حظر' : 'Block'}
                    onClick={() => onBlockUser(profile.uid)}
                    className="w-9 h-9 rounded-full border border-slate-300 dark:border-[#243264] bg-slate-50 dark:bg-[#101936] text-slate-500 hover:text-rose-500 flex items-center justify-center cursor-pointer"
                  >
                    <Ban className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={lang === 'ar' ? 'إبلاغ' : 'Report'}
                    onClick={() => onReportUser(profile.uid)}
                    className="w-9 h-9 rounded-full border border-slate-300 dark:border-[#243264] bg-slate-50 dark:bg-[#101936] text-slate-500 hover:text-amber-500 flex items-center justify-center cursor-pointer"
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                </>
              )}

              <div className="relative">
                <button
                  type="button"
                  aria-label={lang === 'ar' ? 'المزيد' : 'More actions'}
                  onClick={() => setMoreMenuOpen((v) => !v)}
                  className="w-9 h-9 rounded-full border border-slate-300 dark:border-[#243264] bg-slate-50 dark:bg-[#101936] text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
                {moreMenuOpen && (
                  <div className="absolute end-0 mt-2 w-48 rounded-xl border border-slate-200 dark:border-[#243264] bg-white dark:bg-[#0E1736] shadow-xl p-1.5 z-30 text-xs text-start space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        handleCopyUid();
                        setMoreMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{lang === 'ar' ? 'نسخ ID الحساب' : 'Copy Account ID'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleShareProfile();
                        setMoreMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5 text-violet-400" />
                      <span>{lang === 'ar' ? 'نسخ رابط الملف' : 'Copy Profile Link'}</span>
                    </button>
                    {isOwnProfile && (
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewAsVisitor((v) => !v);
                          setMoreMenuOpen(false);
                        }}
                        className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-amber-400" />
                        <span>
                          {previewAsVisitor
                            ? lang === 'ar'
                              ? 'العودة لحسابي'
                              : 'Exit Visitor Preview'
                            : lang === 'ar'
                              ? 'معاينة كزائر'
                              : 'Preview as Visitor'}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {copiedNotice && (
              <p className="text-xs text-emerald-500 font-semibold">
                {lang === 'ar' ? 'تم نسخ رابط الملف الشخصي.' : 'Profile link copied.'}
              </p>
            )}
          </div>

          {/* 3 Clean Stats Cards (Friends, Followers, Following) */}
          <div className="grid grid-cols-3 gap-2.5 pt-2">
            <div className="p-3 rounded-2xl border border-slate-200 dark:border-[#1B254B] bg-slate-50 dark:bg-[#0D1633] text-center">
              <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums">
                {formatLocalizedNumber(profile.friendsCount, lang)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'ar' ? 'الأصدقاء' : 'Friends'}
              </div>
            </div>
            <div className="p-3 rounded-2xl border border-slate-200 dark:border-[#1B254B] bg-slate-50 dark:bg-[#0D1633] text-center">
              <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums">
                {formatLocalizedNumber(profile.followersCount, lang)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'ar' ? 'المتابعين' : 'Followers'}
              </div>
            </div>
            <div className="p-3 rounded-2xl border border-slate-200 dark:border-[#1B254B] bg-slate-50 dark:bg-[#0D1633] text-center">
              <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums">
                {formatLocalizedNumber(profile.followingCount, lang)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'ar' ? 'المتابَعون' : 'Following'}
              </div>
            </div>
          </div>

          {/* 2 Separate Real-Data Progress Cards: XP Progress & Gift XP */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#1F2C5C] bg-slate-50 dark:bg-[#0D1633] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{lang === 'ar' ? 'تقدم الخبرة' : 'XP Progress'}</span>
                </span>
                <span className="font-mono tabular-nums text-[11px] text-cyan-600 dark:text-cyan-300 font-bold">
                  {formatLocalizedNumber(levelProgress.xpIntoCurrentLevel, lang)} /{' '}
                  {formatLocalizedNumber(levelProgress.xpRequiredForNextLevel, lang)} XP
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-200 dark:bg-[#17234B] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-violet-600 via-blue-500 to-cyan-400 rounded-full transition-all"
                  style={{ width: `${levelProgress.progressPercent}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex justify-between">
                <span>LV {levelProgress.level}</span>
                <span>{levelProgress.progressPercent}%</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#3A281A] bg-slate-50 dark:bg-[#131227] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                  <Gift className="w-3.5 h-3.5 text-amber-400" />
                  <span>{lang === 'ar' ? 'خبرة الهدايا' : 'Gift XP'}</span>
                </span>
                <span className="font-mono tabular-nums text-[11px] text-amber-500 font-bold">
                  {formatLocalizedNumber(giftProgressUnits, lang)} / 1000
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-200 dark:bg-[#231D38] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-rose-500 rounded-full transition-all"
                  style={{ width: `${giftProgressPct}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex justify-between">
                <span>
                  +{giftXpPer1000} XP / 1000 {lang === 'ar' ? 'هدية' : 'gifts'}
                </span>
                <span>{giftProgressPct}%</span>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 text-center">
            {lang === 'ar' ? 'تاريخ الانضمام:' : 'Joined:'} {formatLocalizedDate(profile.createdAt, lang)}
          </div>
        </div>
      </section>

      {/* Own Profile Ecosystem Shortcuts */}
      {effectiveIsOwn && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => onNavigateSecondary('wallet')}
            className="p-4 rounded-2xl border border-slate-200 dark:border-[#1B254B] bg-white dark:bg-[#0B1228] text-start hover:border-violet-500/60 transition-colors space-y-1.5 cursor-pointer"
          >
            <Wallet className="w-5 h-5 text-violet-500" />
            <div className="text-xs font-bold">{t.nav.wallet}</div>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSecondary('rewards')}
            className="p-4 rounded-2xl border border-slate-200 dark:border-[#1B254B] bg-white dark:bg-[#0B1228] text-start hover:border-violet-500/60 transition-colors space-y-1.5 cursor-pointer"
          >
            <Award className="w-5 h-5 text-blue-500" />
            <div className="text-xs font-bold">{t.nav.rewards}</div>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSecondary('events')}
            className="p-4 rounded-2xl border border-slate-200 dark:border-[#1B254B] bg-white dark:bg-[#0B1228] text-start hover:border-violet-500/60 transition-colors space-y-1.5 cursor-pointer"
          >
            <Calendar className="w-5 h-5 text-cyan-500" />
            <div className="text-xs font-bold">{t.nav.events}</div>
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigateSecondary('admin')}
              className="p-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 text-start hover:bg-amber-500/15 transition-colors space-y-1.5 cursor-pointer"
            >
              <Shield className="w-5 h-5 text-amber-500" />
              <div className="text-xs font-bold">{t.nav.admin}</div>
            </button>
          )}
        </div>
      )}

      {/* Profile Content Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-[#0B1228] border border-slate-200 dark:border-[#1B254B]">
        {(
          [
            ['posts', t.create.postTab],
            ['photos', lang === 'ar' ? 'الصور' : 'Photos'],
            ['gifts', lang === 'ar' ? 'الهدايا' : 'Gifts'],
            ['families', t.nav.families],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex-1 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
              tab === key
                ? 'bg-white dark:bg-gradient-to-r dark:from-violet-600 dark:to-blue-600 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'posts' && (
        <div className="space-y-3">
          {userPosts.length === 0 ? (
            <p className="text-xs text-slate-500 p-4 text-center">{t.common.noData}</p>
          ) : (
            userPosts.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl border border-slate-200 dark:border-[#1B254B] bg-white dark:bg-[#0B1228] p-4 text-sm space-y-2"
              >
                <div className="text-xs text-slate-500">{formatLocalizedDate(p.createdAt, lang)}</div>
                <p className="leading-relaxed">{p.content}</p>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'photos' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {!photosAllowed ? (
            <p className="text-xs text-slate-500 p-4 col-span-full text-center">
              {lang === 'ar' ? 'الصور مخفية حسب إعدادات الخصوصية.' : 'Photos hidden by privacy settings.'}
            </p>
          ) : photoPosts.length === 0 ? (
            <p className="text-xs text-slate-500 p-4 col-span-full text-center">{t.common.noData}</p>
          ) : (
            photoPosts.flatMap((p) =>
              p.mediaUrls.map((url, idx) => (
                <img
                  key={`${p.id}_${idx}`}
                  src={url}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-40 object-cover rounded-xl border border-slate-200 dark:border-[#1B254B]"
                />
              )),
            )
          )}
        </div>
      )}

      {tab === 'gifts' && (
        <div className="rounded-2xl border border-slate-200 dark:border-[#1B254B] bg-white dark:bg-[#0B1228] p-4 space-y-2">
          {!profile.showGiftsReceived && !effectiveIsOwn ? (
            <p className="text-xs text-slate-500 text-center">
              {lang === 'ar' ? 'الهدايا مخفية حسب إعدادات الخصوصية.' : 'Gifts hidden by privacy settings.'}
            </p>
          ) : receivedGifts.length === 0 ? (
            <p className="text-xs text-slate-500 text-center">{t.common.noData}</p>
          ) : (
            receivedGifts.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between text-xs py-2 border-b last:border-0 border-slate-100 dark:border-slate-800"
              >
                <span>
                  {tx.giftName} × {tx.quantity} ({tx.senderName})
                </span>
                <span className="font-mono tabular-nums">{formatLocalizedDate(tx.createdAt, lang)}</span>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'families' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {families.length === 0 ? (
            <p className="text-xs text-slate-500 p-4 col-span-full text-center">{t.common.noData}</p>
          ) : (
            families.map((fam) => (
              <div
                key={fam.id}
                className="rounded-2xl border border-slate-200 dark:border-[#1B254B] bg-white dark:bg-[#0B1228] p-4"
              >
                <div className="font-bold text-sm">{fam.name}</div>
                <div className="text-xs text-slate-500">
                  {fam.memberCount} {t.families.members}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Interactive Image Crop & Upload Modal */}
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
