import React from 'react';
import {
  User,
  UserCog,
  Wallet,
  Coins,
  Gift,
  Users,
  Trophy,
  Award,
  Settings,
  ShieldCheck,
  Headphones,
  HelpCircle,
  Receipt,
  Bell,
  Crown,
  ChevronLeft,
  ChevronRight,
  Shield,
  LogOut,
  MessageSquare,
} from 'lucide-react';
import { LANGUAGE_META, TRANSLATIONS, formatLocalizedNumber } from '../i18n/index.ts';
import { getDisplayUserId, resolveStaffCapabilityTier, type StaffCapabilityTier } from '../lib/tomoxEngine.ts';
import type { LanguageCode, LevelTierRule, SecondaryView, UserProfile, WalletState } from '../types/tomox.ts';
import { LevelTierBadge, UserIdentityBadges, VerifiedBadge } from './TomoxArtwork.tsx';

interface AccountHubViewProps {
  lang: LanguageCode;
  currentUser: UserProfile | null;
  wallet: WalletState | null;
  isAuthorizedAdmin: boolean;
  staffTier?: StaffCapabilityTier;
  openTicketsCount?: number;
  unreadNotificationsCount: number;
  customTiers?: LevelTierRule[];
  onOpenFullProfile: () => void;
  onOpenEditProfile: () => void;
  onNavigateSecondary: (view: SecondaryView, familyTabHint?: 'top20' | 'mine') => void;
  onSignOut: () => void;
  onSignInPrompt: () => void;
}

export function AccountHubView({
  lang,
  currentUser,
  wallet,
  isAuthorizedAdmin,
  staffTier,
  openTicketsCount = 0,
  unreadNotificationsCount,
  customTiers,
  onOpenFullProfile,
  onOpenEditProfile,
  onNavigateSecondary,
  onSignOut,
  onSignInPrompt,
}: AccountHubViewProps) {
  const t = TRANSLATIONS[lang];
  const isRtl = LANGUAGE_META[lang].dir === 'rtl';
  const Chevron = isRtl ? ChevronLeft : ChevronRight;
  const resolvedStaffTier = staffTier ?? resolveStaffCapabilityTier(currentUser?.role, isAuthorizedAdmin);

  if (!currentUser) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-8 text-center space-y-4">
        <h1 className="text-xl font-bold">{t.nav.profile}</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">{t.common.signInRequired}</p>
        <button
          type="button"
          onClick={onSignInPrompt}
          className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
        >
          {t.auth.continueGoogle}
        </button>
      </div>
    );
  }

  const totalCoins = (wallet?.rechargeBalance ?? 0) + (wallet?.rewardsBalance ?? 0);

  const groups: Array<{
    title: string;
    items: Array<{
      id: string;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      meta?: string;
      accentClass: string;
      onClick: () => void;
    }>;
  }> = [
    {
      title: t.accountHub.sections.account,
      items: [
        {
          id: 'edit_profile',
          label: t.accountHub.items.editProfile,
          icon: UserCog,
          accentClass: 'text-violet-500 bg-violet-500/10',
          onClick: onOpenEditProfile,
        },
        {
          id: 'level_badges',
          label: t.accountHub.items.levelBadges,
          icon: Crown,
          meta: `LV ${currentUser.level}`,
          accentClass: 'text-blue-500 bg-blue-500/10',
          onClick: () => onNavigateSecondary('level_badges'),
        },
        {
          id: 'notifications',
          label: t.accountHub.items.notifications,
          icon: Bell,
          meta: unreadNotificationsCount > 0 ? String(unreadNotificationsCount) : undefined,
          accentClass: 'text-cyan-500 bg-cyan-500/10',
          onClick: () => onNavigateSecondary('notifications'),
        },
      ],
    },
    {
      title: t.accountHub.sections.balance,
      items: [
        {
          id: 'wallet',
          label: t.accountHub.items.wallet,
          icon: Wallet,
          meta: `${formatLocalizedNumber(totalCoins, lang)}`,
          accentClass: 'text-emerald-500 bg-emerald-500/10',
          onClick: () => onNavigateSecondary('wallet'),
        },
        {
          id: 'recharge',
          label: t.accountHub.items.recharge,
          icon: Coins,
          accentClass: 'text-amber-500 bg-amber-500/10',
          onClick: () => onNavigateSecondary('recharge'),
        },
        {
          id: 'gift_store',
          label: t.accountHub.items.gifts,
          icon: Gift,
          accentClass: 'text-pink-500 bg-pink-500/10',
          onClick: () => onNavigateSecondary('gift_store'),
        },
        {
          id: 'bubbles_store',
          label: t.nav.bubblesStore,
          icon: MessageSquare,
          accentClass: 'text-violet-500 bg-violet-500/10',
          onClick: () => onNavigateSecondary('bubbles_store'),
        },
        {
          id: 'transactions',
          label: t.accountHub.items.transactions,
          icon: Receipt,
          accentClass: 'text-indigo-500 bg-indigo-500/10',
          onClick: () => onNavigateSecondary('wallet'),
        },
      ],
    },
    {
      title: t.accountHub.sections.community,
      items: [
        {
          id: 'family',
          label: t.accountHub.items.family,
          icon: Users,
          accentClass: 'text-violet-500 bg-violet-500/10',
          onClick: () => onNavigateSecondary('families', 'mine'),
        },
        {
          id: 'family_rankings',
          label: t.accountHub.items.familyRankings,
          icon: Trophy,
          accentClass: 'text-blue-500 bg-blue-500/10',
          onClick: () => onNavigateSecondary('families', 'top20'),
        },
        {
          id: 'member_rankings',
          label: t.accountHub.items.memberRankings,
          icon: Crown,
          accentClass: 'text-cyan-500 bg-cyan-500/10',
          onClick: () => onNavigateSecondary('families', 'top20'),
        },
        {
          id: 'missions',
          label: t.accountHub.items.missions,
          icon: Award,
          accentClass: 'text-emerald-500 bg-emerald-500/10',
          onClick: () => onNavigateSecondary('rewards'),
        },
      ],
    },
    {
      title: t.accountHub.sections.help,
      items: [
        {
          id: 'settings',
          label: t.accountHub.items.settings,
          icon: Settings,
          accentClass: 'text-slate-600 dark:text-slate-300 bg-slate-500/10',
          onClick: () => onNavigateSecondary('settings'),
        },
        {
          id: 'privacy_security',
          label: t.accountHub.items.privacySecurity,
          icon: ShieldCheck,
          accentClass: 'text-blue-500 bg-blue-500/10',
          onClick: () => onNavigateSecondary('settings'),
        },
        {
          id: 'support',
          label: t.accountHub.items.support,
          icon: Headphones,
          accentClass: 'text-violet-500 bg-violet-500/10',
          onClick: () => onNavigateSecondary('support'),
        },
        {
          id: 'help_center',
          label: t.accountHub.items.helpCenter,
          icon: HelpCircle,
          accentClass: 'text-cyan-500 bg-cyan-500/10',
          onClick: () => onNavigateSecondary('support'),
        },
      ],
    },
  ];

  return (
    <div className="space-y-5">
      {/* Top Rectangular Primary Card: ملفي الشخصي */}
      <button
        type="button"
        onClick={onOpenFullProfile}
        className="w-full text-start rounded-2xl border border-violet-500/35 bg-gradient-to-br from-[#0F1836] via-[#132048] to-[#0B1430] text-white p-5 shadow-lg hover:border-violet-400/70 transition-all flex items-center justify-between gap-4 cursor-pointer"
      >
        <div className="flex items-center gap-4 min-w-0">
          {currentUser.avatarUrl ? (
            <img
              src={currentUser.avatarUrl}
              alt={currentUser.displayName}
              className="w-16 h-16 rounded-2xl object-cover border-2 border-cyan-400/50 shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 border-2 border-cyan-400/40 flex items-center justify-center text-2xl font-extrabold shrink-0">
              {currentUser.displayName.slice(0, 1)}
            </div>
          )}

          <div className="min-w-0 space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wide text-cyan-300 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" />
              <span>{t.accountHub.myProfileCard}</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-lg font-extrabold truncate">{currentUser.displayName}</span>
              {currentUser.isVerified && <VerifiedBadge size="sm" />}
              <LevelTierBadge level={currentUser.level} size="sm" customTiers={customTiers} />
              <UserIdentityBadges user={currentUser} size="xs" customTiers={customTiers} />
            </div>
            <div className="text-[11px] font-mono text-cyan-200/80 truncate" dir="ltr">
              {(() => {
                const idInfo = getDisplayUserId(currentUser);
                return idInfo.isSpecial
                  ? `${idInfo.value} · @${currentUser.username}`
                  : `ID: ${idInfo.value} · @${currentUser.username}`;
              })()}
            </div>
            <div className="text-xs text-slate-300 truncate">{t.accountHub.openProfileHint}</div>
          </div>
        </div>

        <Chevron className="w-5 h-5 text-slate-300 shrink-0" />
      </button>

      {/* Scoped Staff Console Card (Owner / Super Admin / Support Open Tickets) */}
      {resolvedStaffTier !== 'user' && (
        <button
          type="button"
          data-testid="staff-console-hub-btn"
          onClick={() => onNavigateSecondary('admin')}
          className={`w-full text-start rounded-2xl border p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
            resolvedStaffTier === 'support'
              ? 'border-cyan-500/45 bg-cyan-500/10 hover:bg-cyan-500/15'
              : 'border-violet-500/45 bg-violet-500/10 hover:bg-violet-500/15'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl text-white flex items-center justify-center ${
                resolvedStaffTier === 'support' ? 'bg-cyan-600' : 'bg-violet-600'
              }`}
            >
              {resolvedStaffTier === 'support' ? (
                <Headphones className="w-5 h-5" />
              ) : (
                <Shield className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="text-sm font-bold flex items-center gap-2">
                <span>
                  {resolvedStaffTier === 'owner'
                    ? t.nav.admin
                    : resolvedStaffTier === 'super_admin'
                      ? t.admin.roles.super_admin
                      : t.admin.openTicketsBtn}
                </span>
                {resolvedStaffTier === 'support' && (
                  <span className="px-2 py-0.5 rounded-full bg-cyan-600 text-white text-[10px] font-mono">
                    {openTicketsCount}
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {resolvedStaffTier === 'owner'
                  ? lang === 'ar'
                    ? 'لوحة تحكم مالك المنصة · صلاحيات كاملة'
                    : 'Platform Owner Console · Full Server Verification'
                  : resolvedStaffTier === 'super_admin'
                    ? lang === 'ar'
                      ? 'صلاحيات الرقابة وحظر الحسابات والمنشورات فقط'
                      : 'Moderation & Ban Controls Only'
                    : lang === 'ar'
                      ? 'الرد على تذاكر الدعم المفتوحة ومتابعتها'
                      : 'Reply and resolve open user support tickets'}
              </div>
            </div>
          </div>
          <Chevron className="w-4 h-4 text-violet-500" />
        </button>
      )}

      {/* Structured Rectangular Cards Sections */}
      {groups.map((group) => (
        <section key={group.title} className="space-y-2.5">
          <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 px-1">{group.title}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className="min-h-[58px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] px-4 py-3 flex items-center justify-between gap-3 hover:border-violet-500/50 transition-colors text-start cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${item.accentClass}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-semibold truncate">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.meta && (
                      <span className="text-xs font-mono tabular-nums font-semibold text-violet-500">
                        {item.meta}
                      </span>
                    )}
                    <Chevron className="w-4 h-4 text-slate-400" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ))}

      {/* Sign Out Button */}
      <button
        type="button"
        onClick={onSignOut}
        className="w-full min-h-[48px] rounded-2xl border border-rose-500/35 text-rose-500 hover:bg-rose-500/10 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
      >
        <LogOut className="w-4 h-4" />
        <span>{t.auth.signOut}</span>
      </button>
    </div>
  );
}
