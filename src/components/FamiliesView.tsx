import React, { useRef, useState } from 'react';
import {
  Crown,
  Shield,
  Trophy,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  UserCheck,
  UserX,
  Send,
  Calendar,
  Activity,
  ImagePlus,
  Copy,
  Check,
} from 'lucide-react';
import { TRANSLATIONS, formatLocalizedDate, formatLocalizedNumber } from '../i18n/index.ts';
import { calculateBalancedFamilyScore } from '../lib/tomoxEngine.ts';
import type {
  FamilyItem,
  FamilyMemberRecord,
  FamilyRole,
  LanguageCode,
  LevelTierRule,
  PlatformConfig,
  UserProfile,
  WeeklyWinnerRecord,
} from '../types/tomox.ts';
import { FamilyCrestSvg, LevelTierBadge, UserIdentityBadges, VerifiedBadge } from './TomoxArtwork.tsx';
import { ImageCropModal } from './ImageCropModal.tsx';

interface FamiliesViewProps {
  lang: LanguageCode;
  currentUser: UserProfile | null;
  users?: UserProfile[];
  customTiers?: LevelTierRule[];
  families: FamilyItem[];
  membersByFamily: Record<string, FamilyMemberRecord[]>;
  myFamilyIds: string[];
  selectedFamilyId: string | null;
  initialViewMode?: 'top20' | 'all' | 'mine' | 'competition';
  config: PlatformConfig;
  weeklyWinners: WeeklyWinnerRecord[];
  onSelectFamily: (id: string | null) => void;
  onJoinFamily: (familyId: string) => void;
  onRequestJoinFamily: (familyId: string) => void;
  onResolveJoinRequest: (familyId: string, requestId: string, decision: 'approved' | 'rejected') => void;
  onLeaveFamily: (familyId: string) => void;
  onUpdateFamilyMedia: (familyId: string, updates: { avatarUrl?: string; bannerUrl?: string }) => void;
  onChangeMemberRole: (familyId: string, memberUid: string, role: FamilyRole) => void;
  onTransferOwnership: (familyId: string, newOwnerUid: string) => void;
  onPostAnnouncement: (familyId: string, text: string) => void;
  onOpenCreateFamily: () => void;
}

type MemberRankCategory =
  | 'best_contributor'
  | 'most_active'
  | 'most_gifts_sent'
  | 'most_gifts_received'
  | 'best_missions'
  | 'most_helpful'
  | 'community'
  | 'rising';

export function FamiliesView({
  lang,
  currentUser,
  users = [],
  customTiers,
  families,
  membersByFamily,
  myFamilyIds,
  selectedFamilyId,
  initialViewMode = 'top20',
  config,
  weeklyWinners,
  onSelectFamily,
  onJoinFamily,
  onRequestJoinFamily,
  onResolveJoinRequest,
  onLeaveFamily,
  onUpdateFamilyMedia,
  onChangeMemberRole,
  onTransferOwnership,
  onPostAnnouncement,
  onOpenCreateFamily,
}: FamiliesViewProps) {
  const t = TRANSLATIONS[lang];
  const [viewMode, setViewMode] = useState<'top20' | 'all' | 'mine' | 'competition'>(initialViewMode);
  const [memberCategory, setMemberCategory] = useState<MemberRankCategory>('best_contributor');
  const [memberPeriod, setMemberPeriod] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [announcementDraft, setAnnouncementDraft] = useState('');
  const [inviteCopied, setInviteCopied] = useState(false);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const [cropMedia, setCropMedia] = useState<{ mode: 'family_avatar' | 'family_banner'; file: File } | null>(null);

  const sortedFamilies = [...families].sort((a, b) => {
    const scoreA = calculateBalancedFamilyScore({
      activeMembersWeekly: a.activeMembersWeekly,
      genuinePostsAndComments: a.activeMembersWeekly * 2,
      completedMissionsCount: a.completedMissionsCount,
      communityEventsCount: a.achievements.length,
      verifiedAchievementsCount: a.achievements.length,
      eligibleGiftUnits: a.giftsSentPoints + a.giftsReceivedPoints,
      suspiciousBurstPenalty: 0,
    });
    const scoreB = calculateBalancedFamilyScore({
      activeMembersWeekly: b.activeMembersWeekly,
      genuinePostsAndComments: b.activeMembersWeekly * 2,
      completedMissionsCount: b.completedMissionsCount,
      communityEventsCount: b.achievements.length,
      verifiedAchievementsCount: b.achievements.length,
      eligibleGiftUnits: b.giftsSentPoints + b.giftsReceivedPoints,
      suspiciousBurstPenalty: 0,
    });
    return scoreB - scoreA || b.weeklyPoints - a.weeklyPoints;
  });

  const visibleFamilies =
    viewMode === 'top20'
      ? sortedFamilies.slice(0, 20)
      : viewMode === 'mine'
        ? sortedFamilies.filter((f) => myFamilyIds.includes(f.id))
        : sortedFamilies;

  const activeFamily = families.find((f) => f.id === selectedFamilyId) || null;

  // All members leaderboard across families
  const globalTopMembers = Object.values(membersByFamily)
    .flat()
    .sort((a, b) => b.contributionPoints - a.contributionPoints)
    .slice(0, 10);

  if (activeFamily) {
    const members = [...(membersByFamily[activeFamily.id] || [])];
    const periodFactor = memberPeriod === 'daily' ? 0.2 : memberPeriod === 'weekly' ? 1 : 3.2;

    members.sort((a, b) => {
      if (memberCategory === 'most_active') return b.activityPoints - a.activityPoints;
      if (memberCategory === 'most_gifts_sent') return b.giftsSentValue - a.giftsSentValue;
      if (memberCategory === 'most_gifts_received') return b.giftsReceivedValue - a.giftsReceivedValue;
      if (memberCategory === 'best_missions') return b.missionsCompleted - a.missionsCompleted;
      if (memberCategory === 'most_helpful') return b.helpfulScore - a.helpfulScore;
      return b.contributionPoints - a.contributionPoints;
    });

    const isMember = myFamilyIds.includes(activeFamily.id);
    const currentMember = members.find((m) => m.uid === currentUser?.uid);
    const isOwner = currentUser?.uid === activeFamily.ownerUid;
    const isManager =
      isOwner ||
      currentMember?.role === 'founder' ||
      currentMember?.role === 'administrator';

    const pendingRequests = (activeFamily.joinRequests || []).filter((r) => r.status === 'pending');
    const alreadyRequested = currentUser
      ? pendingRequests.some((r) => r.uid === currentUser.uid)
      : false;

    const handleCopyInvite = async () => {
      const url = `${window.location.origin}/?family=${activeFamily.slug}`;
      try {
        await navigator.clipboard.writeText(url);
        setInviteCopied(true);
        setTimeout(() => setInviteCopied(false), 2000);
      } catch {
        setInviteCopied(false);
      }
    };

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => onSelectFamily(null)}
          className="text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
        >
          ← {t.families.allFamilies}
        </button>

        <input
          ref={logoInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) setCropMedia({ mode: 'family_avatar', file: f });
          }}
        />
        <input
          ref={bannerInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) setCropMedia({ mode: 'family_banner', file: f });
          }}
        />

        {/* Family Banner + Header */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] overflow-hidden">
          <div className="relative h-32 bg-gradient-to-r from-[#0F172A] via-indigo-950 to-blue-900">
            {activeFamily.bannerUrl && (
              <img src={activeFamily.bannerUrl} alt={activeFamily.name} className="w-full h-full object-cover" />
            )}
            {isManager && (
              <button
                type="button"
                onClick={() => bannerInputRef.current?.click()}
                className="absolute top-3 end-3 px-3 py-1.5 rounded-xl bg-black/55 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'غلاف العائلة' : 'Family Banner'}</span>
              </button>
            )}
          </div>

          <div className="p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-4">
                <div className="relative">
                  <FamilyCrestSvg symbol={activeFamily.logoSymbol} avatarUrl={activeFamily.avatarUrl} size={60} />
                  {isManager && (
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="mt-1 block text-[10px] text-violet-500 hover:underline cursor-pointer"
                    >
                      {lang === 'ar' ? 'تغيير الشعار' : 'Edit Logo'}
                    </button>
                  )}
                </div>
                <div>
                  <div className="text-xs text-slate-500">
                    {activeFamily.isLargeTribe ? t.families.largeTribe : t.families.userFamily} · {activeFamily.country}
                  </div>
                  <h1 className="text-2xl font-bold">{activeFamily.name}</h1>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{activeFamily.description}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {inviteCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{lang === 'ar' ? 'دعوة أعضاء' : 'Invite Members'}</span>
                </button>

                {isMember ? (
                  <button
                    type="button"
                    onClick={() => onLeaveFamily(activeFamily.id)}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    {t.families.leave}
                  </button>
                ) : activeFamily.privacy === 'public' ? (
                  <button
                    type="button"
                    onClick={() => onJoinFamily(activeFamily.id)}
                    className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    {t.families.join}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={alreadyRequested}
                    onClick={() => onRequestJoinFamily(activeFamily.id)}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {alreadyRequested
                        ? lang === 'ar'
                          ? 'تم إرسال الطلب'
                          : 'Request Sent'
                        : lang === 'ar'
                          ? 'طلب الانضمام'
                          : 'Request Join'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Family Dashboard KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              {[
                { label: t.families.members, val: activeFamily.memberCount },
                { label: t.families.activeWeekly, val: activeFamily.activeMembersWeekly },
                { label: t.families.weeklyPoints, val: activeFamily.weeklyPoints },
                { label: t.families.giftsSent, val: activeFamily.giftsSentPoints },
                { label: t.families.giftsReceived, val: activeFamily.giftsReceivedPoints },
                { label: t.families.completedMissions, val: activeFamily.completedMissionsCount },
              ].map((kpi, i) => (
                <div key={i} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70">
                  <div className="text-[11px] text-slate-500">{kpi.label}</div>
                  <div className="text-lg font-bold font-mono tabular-nums mt-0.5">
                    {formatLocalizedNumber(kpi.val, lang)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Join Requests (for Family Managers) */}
        {isManager && (
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3">
            <h2 className="text-base font-bold">
              {lang === 'ar' ? `طلبات الانضمام (${pendingRequests.length})` : `Join Requests (${pendingRequests.length})`}
            </h2>
            {pendingRequests.length === 0 ? (
              <p className="text-xs text-slate-500">
                {lang === 'ar' ? 'لا توجد طلبات انضمام معلقة.' : 'No pending join requests.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {pendingRequests.map((req) => {
                  const reqUser = users.find((u) => u.uid === req.uid);
                  return (
                    <div key={req.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold">{req.displayName}</span>
                        {reqUser?.isVerified && <VerifiedBadge size="xs" />}
                        <LevelTierBadge level={reqUser?.level ?? req.level} size="xs" customTiers={customTiers} />
                        {reqUser && <UserIdentityBadges user={reqUser} size="xs" customTiers={customTiers} />}
                        <span className="text-slate-500" dir="ltr">@{req.username}</span>
                      </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onResolveJoinRequest(activeFamily.id, req.id, 'approved')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'قبول' : 'Approve'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onResolveJoinRequest(activeFamily.id, req.id, 'rejected')}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'رفض' : 'Reject'}</span>
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Announcements, Achievements & Activity Log */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3">
            <h2 className="text-base font-bold">{t.families.announcements}</h2>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
              {activeFamily.announcements.map((a, idx) => (
                <li key={idx} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
                  {a}
                </li>
              ))}
            </ul>
            {isManager && (
              <div className="flex items-center gap-2 pt-2">
                <input
                  value={announcementDraft}
                  onChange={(e) => setAnnouncementDraft(e.target.value)}
                  placeholder={lang === 'ar' ? 'أضف إعلاناً للعائلة...' : 'Add family announcement...'}
                  className="flex-1 py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!announcementDraft.trim()) return;
                    onPostAnnouncement(activeFamily.id, announcementDraft.trim());
                    setAnnouncementDraft('');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-violet-600 text-white text-xs font-semibold cursor-pointer"
                >
                  {t.feed.publish}
                </button>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3">
            <h2 className="text-base font-bold">{t.families.achievements}</h2>
            <div className="space-y-2">
              {activeFamily.achievements.map((ach, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 flex items-center gap-2.5 text-sm">
                  <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>{ach}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-500" />
              <span>{lang === 'ar' ? 'سجل نشاط العائلة' : 'Family Activity Log'}</span>
            </h2>
            <div className="space-y-2 text-xs">
              {(activeFamily.activityLog || []).length === 0 ? (
                <p className="text-slate-500">{lang === 'ar' ? 'نشاط مستقر هذا الأسبوع.' : 'Steady activity this week.'}</p>
              ) : (
                (activeFamily.activityLog || []).slice(0, 6).map((log) => (
                  <div key={log.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900">
                    <span className="font-bold">{log.actorName}</span> · {log.action}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Inside-Family Member Rankings */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2 className="text-base font-bold">{t.families.memberRankings}</h2>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900">
                {(['daily', 'weekly', 'monthly'] as const).map((period) => (
                  <button
                    key={period}
                    type="button"
                    onClick={() => setMemberPeriod(period)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                      memberPeriod === period ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white' : 'text-slate-500'
                    }`}
                  >
                    {t.families.periods[period]}
                  </button>
                ))}
              </div>

              <select
                value={memberCategory}
                onChange={(e) => setMemberCategory(e.target.value as MemberRankCategory)}
                className="min-w-[165px] py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              >
                {(Object.keys(t.families.rankingCategories) as MemberRankCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {t.families.rankingCategories[cat]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {members.map((m, idx) => {
              const memberUser = users.find((u) => u.uid === m.uid);
              return (
                <div key={m.uid} className="py-3 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3">
                    <span className="w-6 text-xs font-mono tabular-nums font-bold text-slate-400">#{idx + 1}</span>
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-sm">{m.displayName}</span>
                        {memberUser?.isVerified && <VerifiedBadge size="xs" />}
                        <LevelTierBadge level={memberUser?.level ?? m.level} size="xs" customTiers={customTiers} />
                        {memberUser && <UserIdentityBadges user={memberUser} size="xs" customTiers={customTiers} />}
                        <span className="text-xs text-violet-600 dark:text-violet-400">
                          {t.families.roles[m.role]}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500" dir="ltr">@{m.username}</div>
                    </div>
                  </div>

                <div className="flex items-center gap-3">
                  <span className="text-sm font-mono tabular-nums font-semibold">
                    {formatLocalizedNumber(Math.round(m.contributionPoints * periodFactor), lang)}
                  </span>
                  {isOwner && m.uid !== currentUser?.uid && (
                    <div className="flex items-center gap-1.5">
                      <select
                        value={m.role}
                        onChange={(e) => onChangeMemberRole(activeFamily.id, m.uid, e.target.value as FamilyRole)}
                        className="py-1 px-2 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-[11px]"
                      >
                        <option value="member">{t.families.roles.member}</option>
                        <option value="moderator">{t.families.roles.moderator}</option>
                        <option value="administrator">{t.families.roles.administrator}</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => onTransferOwnership(activeFamily.id, m.uid)}
                        className="px-2 py-1 rounded border border-amber-500/40 text-amber-600 dark:text-amber-300 text-[11px] cursor-pointer"
                      >
                        <Crown className="w-3 h-3 inline me-1" />
                        {t.families.roles.owner}
                      </button>
                    </div>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        </section>

        {cropMedia && (
          <ImageCropModal
            lang={lang}
            mode={cropMedia.mode}
            initialFile={cropMedia.file}
            onClose={() => setCropMedia(null)}
            onUploaded={(url) => {
              if (cropMedia.mode === 'family_avatar') {
                onUpdateFamilyMedia(activeFamily.id, { avatarUrl: url });
              } else {
                onUpdateFamilyMedia(activeFamily.id, { bannerUrl: url });
              }
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-xl font-bold">{t.families.title}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.families.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onOpenCreateFamily}
            className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.families.createFamily}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
          {(
            [
              ['top20', t.families.top20Title],
              ['all', t.families.allFamilies],
              ['mine', t.families.myFamilies],
              ['competition', lang === 'ar' ? 'المسابقة الأسبوعية والأرشيف' : 'Weekly Competition & Archive'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setViewMode(key)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold text-center whitespace-nowrap truncate cursor-pointer ${
                viewMode === key
                  ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
          <Shield className="w-4 h-4 text-violet-500 shrink-0 mt-0.5" />
          <span>{t.families.scoringTransparency}</span>
        </div>
      </div>

      {viewMode === 'competition' ? (
        <div className="space-y-5">
          {/* Active Competition Dates */}
          <section className="rounded-2xl border border-violet-500/35 bg-gradient-to-br from-[#0F1836] to-[#132048] text-white p-5 space-y-3">
            <div className="flex items-center gap-2 text-cyan-300 text-xs font-bold">
              <Calendar className="w-4 h-4" />
              <span>{config.weeklyCompetitionTitle}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white/10">
                <div className="text-slate-300">{lang === 'ar' ? 'تاريخ البداية' : 'Start Date'}</div>
                <div className="font-bold mt-0.5">{formatLocalizedDate(config.weeklyCompetitionStart, lang)}</div>
              </div>
              <div className="p-3 rounded-xl bg-white/10">
                <div className="text-slate-300">{lang === 'ar' ? 'تاريخ الانتهاء' : 'End Date'}</div>
                <div className="font-bold mt-0.5">{formatLocalizedDate(config.weeklyCompetitionEnd, lang)}</div>
              </div>
            </div>
            <div className="text-xs text-slate-200 leading-relaxed">
              {lang === 'ar'
                ? 'مصادر النقاط وأسباب الترتيب: حضور الأعضاء الأسبوعي (18 نقطة/عضو)، المنشورات والتعليقات الحقيقية (6 نقاط)، المهام المكتملة (45 نقطة)، الفعاليات (60 نقطة)، ونسبة مقيدة من الهدايا لمنع التلاعب.'
                : 'Scoring Breakdown: Weekly active members (18 pts), authentic engagement (6 pts), completed missions (45 pts), events (60 pts), and a capped gift multiplier to prevent pay-to-win distortion.'}
            </div>
          </section>

          {/* Top Members Global */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3">
            <h2 className="text-base font-bold">{t.families.memberRankings}</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {globalTopMembers.map((m, idx) => {
                const memberUser = users.find((u) => u.uid === m.uid);
                return (
                  <div key={`${m.familyId}_${m.uid}`} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono font-bold text-violet-500">#{idx + 1}</span>
                      <span className="font-bold">{m.displayName}</span>
                      {memberUser?.isVerified && <VerifiedBadge size="xs" />}
                      <LevelTierBadge level={memberUser?.level ?? m.level} size="xs" customTiers={customTiers} />
                      {memberUser && <UserIdentityBadges user={memberUser} size="xs" customTiers={customTiers} />}
                    </div>
                    <span className="font-mono tabular-nums font-bold">
                      {formatLocalizedNumber(m.contributionPoints, lang)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Previous Winners Archive */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>{lang === 'ar' ? 'أرشيف الفائزين السابقين' : 'Previous Weekly Winners Archive'}</span>
            </h2>
            <div className="space-y-2.5">
              {weeklyWinners.map((w) => (
                <div key={w.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 flex items-center justify-between gap-3 flex-wrap text-xs">
                  <div>
                    <div className="font-bold text-sm">{w.weekLabel}</div>
                    <div className="text-slate-500 mt-0.5">
                      {lang === 'ar' ? 'أفضل عائلة:' : 'Top Family:'} <strong>{w.topFamilyName}</strong> ({formatLocalizedNumber(w.topFamilyPoints, lang)})
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="font-semibold text-violet-500">{w.topMemberName}</div>
                    <div className="text-slate-500 font-mono tabular-nums">{formatLocalizedNumber(w.topMemberPoints, lang)} pts</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleFamilies.map((fam, index) => {
            const rank = index + 1;
            const delta = fam.previousRank - rank;
            const isMember = myFamilyIds.includes(fam.id);
            return (
              <div
                key={fam.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-4 flex items-center justify-between gap-4 flex-wrap"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div className="w-9 text-center shrink-0">
                    <div className="text-base font-bold font-mono tabular-nums text-violet-600 dark:text-violet-400">
                      #{rank}
                    </div>
                    <div className="text-[10px] font-mono tabular-nums inline-flex items-center text-slate-400">
                      {delta > 0 ? (
                        <ArrowUpRight className="w-3 h-3 text-emerald-500" />
                      ) : delta < 0 ? (
                        <ArrowDownRight className="w-3 h-3 text-rose-500" />
                      ) : (
                        <Minus className="w-3 h-3" />
                      )}
                      {Math.abs(delta)}
                    </div>
                  </div>
                  <FamilyCrestSvg symbol={fam.logoSymbol} avatarUrl={fam.avatarUrl} size={46} />
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectFamily(fam.id)}
                      className="font-bold text-sm sm:text-base hover:text-violet-500 transition-colors text-start truncate block cursor-pointer"
                    >
                      {fam.name}
                    </button>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                      <span>{fam.isLargeTribe ? t.families.largeTribe : t.families.userFamily}</span>
                      <span>·</span>
                      <span className="tabular-nums">{formatLocalizedNumber(fam.memberCount, lang)} {t.families.members}</span>
                      <span>·</span>
                      <span className="tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                        {formatLocalizedNumber(fam.weeklyPoints, lang)} {t.families.weeklyPoints}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectFamily(fam.id)}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {t.families.dashboard}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      isMember
                        ? onLeaveFamily(fam.id)
                        : fam.privacy === 'public'
                          ? onJoinFamily(fam.id)
                          : onRequestJoinFamily(fam.id)
                    }
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                      isMember
                        ? 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        : 'bg-violet-600 hover:bg-violet-500 text-white'
                    }`}
                  >
                    {isMember ? t.families.leave : fam.privacy === 'public' ? t.families.join : (lang === 'ar' ? 'طلب انضمام' : 'Request')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
