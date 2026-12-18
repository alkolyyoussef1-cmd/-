import React, { useState } from 'react';
import {
  Shield,
  Check,
  X,
  Download,
  Plus,
  Pencil,
  Trash2,
  Eye,
  Upload,
  Trophy,
  Headphones,
  Coins,
  Ban,
  Crown,
  Users,
  FileText,
  Gift,
  Award,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import { auth } from '../lib/firebase.ts';
import { TRANSLATIONS, formatLocalizedDate, formatLocalizedNumber } from '../i18n/index.ts';
import {
  CHAT_BUBBLE_RECOMMENDED_SPEC,
  CUSTOM_TITLE_THEMES,
  DEFAULT_GIFT_XP_PER_1000,
  getDisplayUserId,
  getStaffCapabilities,
  PRESET_BADGES_CATALOG,
  resolveStaffCapabilityTier,
  SPECIAL_ID_THEMES,
  totalXpForLevel,
  type StaffCapabilityTier,
} from '../lib/tomoxEngine.ts';
import type {
  AuditLogItem,
  ChatBubbleItem,
  CustomBadgeDefinition,
  CustomTitleStyle,
  EventMemoryItem,
  EventRankPrize,
  FamilyItem,
  GiftCategory,
  GiftItem,
  GiftTransaction,
  LanguageCode,
  LevelTierRule,
  MissionItem,
  PlatformConfig,
  PostItem,
  ReportItem,
  SpecialIdStyle,
  SupportTicket,
  TopupOrder,
  UserProfile,
  WalletLedgerEntry,
  WeeklyWinnerRecord,
  WithdrawalRequest,
  WithdrawalStatus,
} from '../types/tomox.ts';
import {
  GiftVisualSvg,
  LevelTierBadge,
  PresetBadgeCrest,
  UserIdentityBadges,
  VerifiedBadge,
} from './TomoxArtwork.tsx';

interface AdminDashboardProps {
  lang: LanguageCode;
  isAuthorizedAdmin: boolean;
  staffTier?: StaffCapabilityTier;
  currentUserUid?: string | null;
  users: UserProfile[];
  posts: PostItem[];
  families: FamilyItem[];
  gifts: GiftItem[];
  giftTransactions: GiftTransaction[];
  ledger: WalletLedgerEntry[];
  topupOrders: TopupOrder[];
  withdrawals: WithdrawalRequest[];
  missions: MissionItem[];
  reports: ReportItem[];
  supportTickets: SupportTicket[];
  weeklyWinners: WeeklyWinnerRecord[];
  auditLogs: AuditLogItem[];
  config: PlatformConfig;
  customBadges: CustomBadgeDefinition[];
  customLevelTiers: LevelTierRule[];
  chatBubbles?: ChatBubbleItem[];
  onUpdateConfig: (next: PlatformConfig) => Promise<void>;
  onSaveGift: (gift: GiftItem) => Promise<void>;
  onDeleteGiftSoft: (giftId: string) => Promise<void>;
  onToggleGiftAvailability: (giftId: string, available: boolean) => Promise<void>;
  onSaveMission: (mission: MissionItem) => Promise<void>;
  onArchiveWeeklyWinner: (winner: WeeklyWinnerRecord) => Promise<void>;
  onUpdateFamilyAdmin: (familyId: string, updates: Partial<FamilyItem>) => Promise<void>;
  onReviewWithdrawal: (id: string, status: WithdrawalStatus, note: string, paymentRef?: string) => Promise<void>;
  onResolveReport: (id: string, status: 'resolved' | 'dismissed', note: string) => Promise<void>;
  onUpdateSupportTicket: (id: string, status: SupportTicket['status'], adminReply: string) => Promise<void>;
  onToggleUserSuspend: (uid: string, suspended: boolean) => Promise<void>;
  onToggleUserVerified: (uid: string, verified: boolean) => Promise<void>;
  onAdminAdjustUserWallet: (
    uid: string,
    amountCoins: number,
    bucket: 'rechargeBalance' | 'rewardsBalance',
    note: string,
  ) => Promise<void>;
  onAdminUpdateUserLevel: (uid: string, targetLevel: number) => Promise<void>;
  onAdminAssignBadge: (uid: string, badgeLabel: string) => Promise<void>;
  onAdminRemoveBadge: (uid: string, badgeLabel: string) => Promise<void>;
  onAdminUpdateUserIdentity: (
    uid: string,
    payload: {
      specialId?: string | null;
      specialIdStyle?: SpecialIdStyle;
      customTitle?: string | null;
      customTitleStyle?: CustomTitleStyle;
    },
  ) => Promise<void>;
  onAdminUpdateUserRole?: (uid: string, role: 'user' | 'support' | 'super_admin') => Promise<void>;
  onPublishAiEvent?: (ev: EventMemoryItem) => Promise<void>;
  onNotify?: (msg: string) => void;
  onToggleBanPost: (postId: string, banned: boolean) => Promise<void>;
  onDeletePostAdmin: (postId: string) => Promise<void>;
  onSaveCustomBadge: (badge: CustomBadgeDefinition) => Promise<void>;
  onDeleteCustomBadge: (badgeId: string) => Promise<void>;
  onSaveLevelTier: (tier: LevelTierRule) => Promise<void>;
  onDeleteLevelTier: (tierId: string) => Promise<void>;
  onSaveChatBubble?: (bubble: Partial<ChatBubbleItem>) => Promise<void>;
  onDeleteChatBubble?: (bubbleId: string) => Promise<void>;
  onGrantChatBubble?: (targetUid: string, bubbleId: string, autoEquip?: boolean) => Promise<void>;
}

type OwnerWorkspaceTab =
  | 'users'
  | 'posts'
  | 'gifts'
  | 'bubbles'
  | 'badges_levels'
  | 'support_finance'
  | 'ai_events';

export function AdminDashboard({
  lang,
  isAuthorizedAdmin,
  staffTier,
  currentUserUid,
  users,
  posts,
  families,
  gifts,
  giftTransactions,
  ledger,
  topupOrders,
  withdrawals,
  missions,
  reports,
  supportTickets,
  weeklyWinners,
  auditLogs,
  config,
  customBadges,
  customLevelTiers,
  chatBubbles = [],
  onUpdateConfig,
  onSaveGift,
  onDeleteGiftSoft,
  onToggleGiftAvailability,
  onSaveMission,
  onArchiveWeeklyWinner,
  onUpdateFamilyAdmin,
  onReviewWithdrawal,
  onResolveReport,
  onUpdateSupportTicket,
  onToggleUserSuspend,
  onToggleUserVerified,
  onAdminAdjustUserWallet,
  onAdminUpdateUserLevel,
  onAdminAssignBadge,
  onAdminRemoveBadge,
  onAdminUpdateUserIdentity,
  onAdminUpdateUserRole,
  onPublishAiEvent,
  onNotify,
  onToggleBanPost,
  onDeletePostAdmin,
  onSaveCustomBadge,
  onDeleteCustomBadge,
  onSaveLevelTier,
  onDeleteLevelTier,
  onSaveChatBubble,
  onDeleteChatBubble,
  onGrantChatBubble,
}: AdminDashboardProps) {
  const t = TRANSLATIONS[lang];
  const resolvedStaffTier = staffTier ?? resolveStaffCapabilityTier(undefined, isAuthorizedAdmin);
  const caps = getStaffCapabilities(resolvedStaffTier);
  const [tab, setTab] = useState<OwnerWorkspaceTab>(
    resolvedStaffTier === 'support' ? 'support_finance' : 'users',
  );

  React.useEffect(() => {
    if (resolvedStaffTier === 'support') {
      setTab('support_finance');
    } else if (resolvedStaffTier === 'super_admin' && tab !== 'users' && tab !== 'posts') {
      setTab('users');
    }
  }, [resolvedStaffTier]);

  // Users workspace state
  const [userSearch, setUserSearch] = useState('');
  const [coinDeltaByUid, setCoinDeltaByUid] = useState<Record<string, number>>({});
  const [coinBucketByUid, setCoinBucketByUid] = useState<Record<string, 'rechargeBalance' | 'rewardsBalance'>>({});
  const [levelDraftByUid, setLevelDraftByUid] = useState<Record<string, number>>({});
  const [badgeDraftByUid, setBadgeDraftByUid] = useState<Record<string, string>>({});
  const [badgePickerOpenUid, setBadgePickerOpenUid] = useState<string | null>(null);
  const [badgePickerQuery, setBadgePickerQuery] = useState('');
  const [identityOpenUid, setIdentityOpenUid] = useState<string | null>(null);
  const [specialIdDraftByUid, setSpecialIdDraftByUid] = useState<Record<string, string>>({});
  const [specialIdStyleByUid, setSpecialIdStyleByUid] = useState<Record<string, SpecialIdStyle>>({});
  const [customTitleDraftByUid, setCustomTitleDraftByUid] = useState<Record<string, string>>({});
  const [customTitleStyleByUid, setCustomTitleStyleByUid] = useState<Record<string, CustomTitleStyle>>({});

  // Posts & Moderation workspace state
  const [postSearch, setPostSearch] = useState('');

  // Platform config & rate state
  const [commissionInput, setCommissionInput] = useState(config.commissionRatePercent);
  const [familyFeeInput, setFamilyFeeInput] = useState(config.familyCreationFeeUnits);
  const [minWithdrawInput, setMinWithdrawInput] = useState(config.minWithdrawalUnits);
  const [egpPer1000Input, setEgpPer1000Input] = useState(config.coinExchangeRateEgpPer1000 || 100);
  const [giftXpInput, setGiftXpInput] = useState(config.giftXpPer1000 ?? DEFAULT_GIFT_XP_PER_1000);
  const [compTitleInput, setCompTitleInput] = useState(config.weeklyCompetitionTitle || '');
  const [compStartInput, setCompStartInput] = useState(config.weeklyCompetitionStart.slice(0, 10));
  const [compEndInput, setCompEndInput] = useState(config.weeklyCompetitionEnd.slice(0, 10));
  const [paymentRefInput, setPaymentRefInput] = useState('');

  // Dynamic Gift Manager state
  const [editingGiftId, setEditingGiftId] = useState<string | null>(null);
  const [giftNameAr, setGiftNameAr] = useState('');
  const [giftNameEn, setGiftNameEn] = useState('');
  const [giftNameTr, setGiftNameTr] = useState('');
  const [giftDescAr, setGiftDescAr] = useState('');
  const [giftDescEn, setGiftDescEn] = useState('');
  const [giftCategory, setGiftCategory] = useState<GiftCategory>('premium');
  const [giftTheme, setGiftTheme] = useState<GiftItem['theme']>('tomox_nova');
  const [giftPrice, setGiftPrice] = useState<number>(150);
  const [giftIntensity, setGiftIntensity] = useState<GiftItem['effectIntensity']>('rich');
  const [giftImageUrl, setGiftImageUrl] = useState('');
  const [giftAnimUrl, setGiftAnimUrl] = useState('');
  const [giftPreviewOpen, setGiftPreviewOpen] = useState(false);
  const [uploadingGiftAsset, setUploadingGiftAsset] = useState(false);
  const [giftStatusMsg, setGiftStatusMsg] = useState<string | null>(null);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, number>>({});

  // Custom Badges Manager state
  const [badgeNameAr, setBadgeNameAr] = useState('');
  const [badgeNameEn, setBadgeNameEn] = useState('');
  const [badgeDescAr, setBadgeDescAr] = useState('');
  const [badgeColorHex, setBadgeColorHex] = useState('#7C3AED');

  // Custom Level Tier Manager state
  const [tierMinLv, setTierMinLv] = useState(15);
  const [tierMaxLv, setTierMaxLv] = useState(29);
  const [tierNameAr, setTierNameAr] = useState('');
  const [tierNameEn, setTierNameEn] = useState('');
  const [tierPrimaryHex, setTierPrimaryHex] = useState('#0F766E');
  const [tierSecondaryHex, setTierSecondaryHex] = useState('#0D9488');
  const [tierAccentHex, setTierAccentHex] = useState('#5EEAD4');

  // Mission creator state
  const [missionTitleAr, setMissionTitleAr] = useState('');
  const [missionTitleEn, setMissionTitleEn] = useState('');
  const [missionReward, setMissionReward] = useState(25);
  const [missionXp, setMissionXp] = useState(100);

  // Support replies
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});

  // Chat Bubbles Manager state
  const [bubbleNameAr, setBubbleNameAr] = useState('');
  const [bubbleNameEn, setBubbleNameEn] = useState('');
  const [bubblePriceCoins, setBubblePriceCoins] = useState<number>(200);
  const [bubbleTextColor, setBubbleTextColor] = useState('#FFFFFF');
  const [bubblePadding, setBubblePadding] = useState<'compact' | 'balanced' | 'spacious'>('balanced');
  const [bubbleImageUrl, setBubbleImageUrl] = useState('');
  const [uploadingBubbleAsset, setUploadingBubbleAsset] = useState(false);
  const [bubbleStatusMsg, setBubbleStatusMsg] = useState<string | null>(null);
  const [grantTargetUid, setGrantTargetUid] = useState('');
  const [grantBubbleId, setGrantBubbleId] = useState('');

  // Owner-only AI Event Builder state
  const [aiEventPrompt, setAiEventPrompt] = useState('');
  const [aiEventRefImages, setAiEventRefImages] = useState<Array<{ name: string; dataUrl: string }>>([]);
  const [aiEventGenerating, setAiEventGenerating] = useState(false);
  const [aiEventPublishing, setAiEventPublishing] = useState(false);
  const [aiEventError, setAiEventError] = useState<string | null>(null);
  const [aiEventDraft, setAiEventDraft] = useState<{
    title: string;
    category: EventMemoryItem['category'];
    description: string;
    rewardsSummary: string;
    themeHex: string;
    bannerUrl?: string;
    eventDate: string;
    rankPrizes: EventRankPrize[];
  } | null>(null);

  if (!caps.canAccessDashboard) {
    return (
      <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-8 text-center space-y-2">
        <Shield className="w-8 h-8 text-rose-500 mx-auto" />
        <h1 className="text-lg font-bold text-rose-500">{t.admin.title}</h1>
        <p className="text-sm">{t.admin.unauthorized}</p>
      </div>
    );
  }

  const totalGiftVolume = giftTransactions.reduce((s, tx) => s + tx.grossUnits, 0);
  const activeGifts = gifts.filter((g) => !g.deletedAt);
  const openTickets = supportTickets.filter((s) => s.status !== 'resolved');
  const openTicketsCount = openTickets.length;
  const openReportsCount = reports.filter((r) => r.status === 'open').length;

  const allWorkspaces: Array<{
    id: OwnerWorkspaceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
  }> = [
    {
      id: 'users',
      label: caps.canManageEconomyAndRoles
        ? lang === 'ar'
          ? 'المستخدمون، الرصيد والحظر'
          : 'Users, Wallets & Bans'
        : lang === 'ar'
          ? 'إدارة وحظر المستخدمين'
          : 'Users Moderation',
      icon: Users,
      visible: caps.canModerateUsersAndPosts,
    },
    {
      id: 'posts',
      label: lang === 'ar' ? `المنشورات والبلاغات (${openReportsCount})` : `Posts & Reports (${openReportsCount})`,
      icon: FileText,
      visible: caps.canModerateUsersAndPosts,
    },
    {
      id: 'gifts',
      label: lang === 'ar' ? 'الهدايا والأسعار' : 'Gifts & Economy',
      icon: Gift,
      visible: caps.canManageEconomyAndRoles,
    },
    {
      id: 'bubbles',
      label: lang === 'ar' ? `فقاعات الدردشة (${chatBubbles.length})` : `Chat Bubbles (${chatBubbles.length})`,
      icon: MessageSquare,
      visible: caps.canManageEconomyAndRoles,
    },
    {
      id: 'badges_levels',
      label: lang === 'ar' ? 'الشارات والمستويات' : 'Badges & Levels',
      icon: Crown,
      visible: caps.canManageEconomyAndRoles,
    },
    {
      id: 'support_finance',
      label:
        resolvedStaffTier === 'support'
          ? `${t.admin.openTicketsBtn} (${openTicketsCount})`
          : lang === 'ar'
            ? `الدعم والسحب (${openTicketsCount})`
            : `Support & Payouts (${openTicketsCount})`,
      icon: Headphones,
      visible: caps.canHandleSupportTickets,
    },
    {
      id: 'ai_events',
      label: t.admin.tabs.aiEvents,
      icon: Sparkles,
      visible: caps.canUseAiEventBuilder,
    },
  ];
  const workspaces = allWorkspaces.filter((w) => w.visible);

  const exportCsv = () => {
    const header = 'id,sender,recipient,grossUnits,commissionUnits,recipientNetUnits,status,createdAt\n';
    const rows = giftTransactions
      .map(
        (tx) =>
          `${tx.id},${tx.senderName},${tx.recipientName},${tx.grossUnits},${tx.commissionUnits},${tx.recipientNetUnits},${tx.status},${tx.createdAt}`,
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tomox-financial-report.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const uploadBubbleFile = async (file: File) => {
    setBubbleStatusMsg(null);
    const currentFbUser = auth.currentUser;
    if (!currentFbUser) {
      setBubbleStatusMsg(t.common.signInRequired);
      return;
    }
    setUploadingBubbleAsset(true);
    try {
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file.'));
        reader.readAsDataURL(file);
      });
      const token = await currentFbUser.getIdToken();
      const res = await fetch('/api/media/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ kind: 'bubble_image', dataUrl }),
      });
      const payload = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !payload.url) {
        throw new Error(payload.error || 'Upload failed.');
      }
      setBubbleImageUrl(payload.url);
      setBubbleStatusMsg(lang === 'ar' ? 'تم رفع صورة الفقاعة بنجاح.' : 'Bubble image uploaded.');
    } catch (err) {
      setBubbleStatusMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingBubbleAsset(false);
    }
  };

  const uploadGiftFile = async (file: File, kind: 'gift_image' | 'gift_animation') => {
    setGiftStatusMsg(null);
    const currentFbUser = auth.currentUser;
    if (!currentFbUser) {
      setGiftStatusMsg(t.common.signInRequired);
      return;
    }
    setUploadingGiftAsset(true);
    try {
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file.'));
        reader.readAsDataURL(file);
      });
      const token = await currentFbUser.getIdToken();
      const res = await fetch('/api/media/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ kind, dataUrl }),
      });
      const payload = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !payload.url) {
        throw new Error(payload.error || 'Upload failed.');
      }
      if (kind === 'gift_image') {
        setGiftImageUrl(payload.url);
      } else {
        setGiftAnimUrl(payload.url);
      }
      setGiftStatusMsg(lang === 'ar' ? 'تم رفع الملف بنجاح.' : 'Asset uploaded.');
    } catch (err) {
      setGiftStatusMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingGiftAsset(false);
    }
  };

  const startEditGift = (g: GiftItem) => {
    setEditingGiftId(g.id);
    setGiftNameAr(g.nameAr);
    setGiftNameEn(g.nameEn);
    setGiftNameTr(g.nameTr);
    setGiftDescAr(g.descriptionAr);
    setGiftDescEn(g.descriptionEn);
    setGiftCategory(g.category);
    setGiftTheme(g.theme);
    setGiftPrice(g.priceUnits);
    setGiftIntensity(g.effectIntensity);
    setGiftImageUrl(g.imageUrl || '');
    setGiftAnimUrl(g.animationUrl || '');
  };

  const resetGiftForm = () => {
    setEditingGiftId(null);
    setGiftNameAr('');
    setGiftNameEn('');
    setGiftNameTr('');
    setGiftDescAr('');
    setGiftDescEn('');
    setGiftCategory('premium');
    setGiftTheme('tomox_nova');
    setGiftPrice(150);
    setGiftIntensity('rich');
    setGiftImageUrl('');
    setGiftAnimUrl('');
  };

  const handleSaveGiftSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!giftNameAr.trim() || !giftNameEn.trim()) return;
    const gift: GiftItem = {
      id: editingGiftId || `gift_${Date.now()}`,
      nameAr: giftNameAr.trim(),
      nameEn: giftNameEn.trim(),
      nameTr: (giftNameTr || giftNameEn).trim(),
      category: giftCategory,
      priceUnits: Math.max(1, Math.floor(giftPrice)),
      theme: giftTheme,
      ...(giftImageUrl ? { imageUrl: giftImageUrl } : {}),
      ...(giftAnimUrl ? { animationUrl: giftAnimUrl } : {}),
      descriptionAr: giftDescAr.trim() || giftNameAr.trim(),
      descriptionEn: giftDescEn.trim() || giftNameEn.trim(),
      available: true,
      effectIntensity: giftIntensity,
      updatedAt: new Date().toISOString(),
    };
    await onSaveGift(gift);
    resetGiftForm();
    setGiftStatusMsg(lang === 'ar' ? 'تم نشر/تحديث الهدية بنجاح.' : 'Gift saved and published.');
  };

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase().replace(/^@/, '');
    if (!q) return true;
    const idInfo = getDisplayUserId(u);
    return (
      u.uid.toLowerCase().includes(q) ||
      (u.numericId || '').toLowerCase().includes(q) ||
      (u.specialId || '').toLowerCase().includes(q) ||
      idInfo.value.toLowerCase().includes(q) ||
      u.displayName.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q)
    );
  });

  const filteredPosts = posts.filter((p) => {
    const q = postSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.id.toLowerCase().includes(q) ||
      p.authorId.toLowerCase().includes(q) ||
      p.authorName.toLowerCase().includes(q) ||
      p.content.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {/* Scoped Staff / Owner Command Center Header + Summary Strip */}
      <div className="rounded-2xl border border-violet-500/30 bg-white dark:bg-[#0C1226] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              {resolvedStaffTier === 'support' ? (
                <Headphones className="w-5 h-5 text-cyan-500" />
              ) : (
                <Shield className="w-5 h-5 text-violet-500" />
              )}
              <span>
                {resolvedStaffTier === 'owner'
                  ? lang === 'ar'
                    ? 'لوحة تحكم مالك توموكس'
                    : 'TOMOX Owner Control Center'
                  : resolvedStaffTier === 'super_admin'
                    ? t.admin.roles.super_admin
                    : t.admin.openTicketsBtn}
              </span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {resolvedStaffTier === 'owner'
                ? lang === 'ar'
                  ? 'صلاحيات حصرية لمالك التطبيق مع توثيق خادمي لكل إجراء.'
                  : 'Exclusive owner console with server-verified token authorization.'
                : resolvedStaffTier === 'super_admin'
                  ? lang === 'ar'
                    ? 'مساحة الرقابة والحظر — يتم إشعار المالك تلقائياً بأي إجراء تتخذه.'
                    : 'Moderation workspace — all actions automatically notify the Owner.'
                  : lang === 'ar'
                    ? 'مكتب الدعم الفني — تذاكر الدعم المفتوحة فقط مع إشعار المالك عند الرد.'
                    : 'Support Desk — Open Support Tickets only; Owner is notified on replies.'}
            </p>
          </div>
          {caps.canManageEconomyAndRoles && (
            <button
              type="button"
              onClick={exportCsv}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          )}
        </div>

        {/* Live KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
            <div className="text-slate-500">{t.admin.tabs.users}</div>
            <div className="text-lg font-bold font-mono mt-0.5">{formatLocalizedNumber(users.length, lang)}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
            <div className="text-slate-500">{lang === 'ar' ? 'المنشورات' : 'Posts'}</div>
            <div className="text-lg font-bold font-mono mt-0.5">{formatLocalizedNumber(posts.length, lang)}</div>
          </div>
          {caps.canManageEconomyAndRoles && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
              <div className="text-slate-500">{lang === 'ar' ? 'حجم الهدايا' : 'Gift Volume'}</div>
              <div className="text-lg font-bold font-mono mt-0.5">{formatLocalizedNumber(totalGiftVolume, lang)}</div>
            </div>
          )}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
            <div className="text-slate-500">{lang === 'ar' ? 'التذاكر المفتوحة' : 'Open Tickets'}</div>
            <div className="text-lg font-bold font-mono text-amber-500 mt-0.5">
              {formatLocalizedNumber(openTicketsCount, lang)}
            </div>
          </div>
        </div>

        {/* 5 Clean Focused Workspace Tabs */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {workspaces.map((ws) => {
            const Icon = ws.icon;
            return (
              <button
                key={ws.id}
                type="button"
                onClick={() => setTab(ws.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  tab === ws.id
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{ws.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. Users, Wallet Credits, Level/XP, Badges & Bans */}
      {tab === 'users' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4">
          <input
            type="search"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder={
              lang === 'ar'
                ? 'ابحث برقم ID المستخدم أو @اسم_المستخدم أو الاسم...'
                : 'Search by User ID, @username, or display name...'
            }
            className="w-full py-2.5 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
          />

          <div className="space-y-3">
            {filteredUsers.map((u) => {
              const coinDelta = coinDeltaByUid[u.uid] ?? 500;
              const coinBucket = coinBucketByUid[u.uid] ?? 'rechargeBalance';
              const targetLv = levelDraftByUid[u.uid] ?? u.level;
              const badgeInput = badgeDraftByUid[u.uid] ?? '';
              const idInfo = getDisplayUserId(u);
              const isPickerOpen = badgePickerOpenUid === u.uid;
              const isIdentityOpen = identityOpenUid === u.uid;
              const specialIdDraft = specialIdDraftByUid[u.uid] ?? (u.specialId || '');
              const specialIdStyle = specialIdStyleByUid[u.uid] ?? (u.specialIdStyle || 'royal_gold');
              const customTitleDraft = customTitleDraftByUid[u.uid] ?? (u.customTitle || '');
              const customTitleStyle = customTitleStyleByUid[u.uid] ?? (u.customTitleStyle || 'owner_crown');

              const filteredCatalogBadges = PRESET_BADGES_CATALOG.filter((b) =>
                badgePickerQuery.trim()
                  ? b.label.toLowerCase().includes(badgePickerQuery.trim().toLowerCase())
                  : true,
              );

              return (
                <div
                  key={u.uid}
                  className={`rounded-xl border p-4 space-y-3 text-xs ${
                    u.isSuspended
                      ? 'border-rose-500/40 bg-rose-500/5'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm">{u.displayName}</span>
                        {u.isVerified && <VerifiedBadge size="sm" />}
                        <LevelTierBadge level={u.level} size="xs" customTiers={customLevelTiers} />
                        <UserIdentityBadges user={u} size="xs" customTiers={customLevelTiers} />
                        {u.isSuspended && (
                          <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white font-bold text-[10px]">
                            {lang === 'ar' ? 'محظور' : 'BANNED'}
                          </span>
                        )}
                        {u.role === 'super_admin' && (
                          <span className="px-2 py-0.5 rounded-md bg-violet-600/20 text-violet-400 border border-violet-500/40 font-bold text-[10px]">
                            {t.admin.roles.super_admin}
                          </span>
                        )}
                        {u.role === 'support' && (
                          <span className="px-2 py-0.5 rounded-md bg-cyan-600/20 text-cyan-400 border border-cyan-500/40 font-bold text-[10px]">
                            {t.admin.roles.support}
                          </span>
                        )}
                      </div>
                      <div className="text-slate-500 font-mono mt-0.5" dir="ltr">
                        @{u.username} · ID: {idInfo.value} · XP: {formatLocalizedNumber(u.xp, lang)}
                      </div>
                      {u.badges && u.badges.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap mt-2">
                          {u.badges.map((b) => (
                            <PresetBadgeCrest
                              key={b}
                              label={b}
                              size="xs"
                              onRemove={
                                caps.canManageEconomyAndRoles
                                  ? () => onAdminRemoveBadge(u.uid, b)
                                  : undefined
                              }
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {caps.canManageEconomyAndRoles && (
                        <>
                          {onAdminUpdateUserRole && u.uid !== currentUserUid && (
                            <select
                              aria-label={lang === 'ar' ? 'صلاحية الحساب' : 'Staff role'}
                              value={
                                u.role === 'super_admin' || u.role === 'support' ? u.role : 'user'
                              }
                              onChange={(e) =>
                                onAdminUpdateUserRole(
                                  u.uid,
                                  e.target.value as 'user' | 'support' | 'super_admin',
                                )
                              }
                              className="py-1.5 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
                            >
                              <option value="user">{t.admin.roles.user}</option>
                              <option value="support">{t.admin.roles.support}</option>
                              <option value="super_admin">{t.admin.roles.super_admin}</option>
                            </select>
                          )}
                          <button
                            type="button"
                            onClick={() => onToggleUserVerified(u.uid, !u.isVerified)}
                            className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                              u.isVerified
                                ? 'border-blue-500 bg-blue-500/15 text-blue-500'
                                : 'border-slate-300 dark:border-slate-700 text-slate-500'
                            }`}
                          >
                            {u.isVerified ? (lang === 'ar' ? 'موثق ✓' : 'Verified ✓') : (lang === 'ar' ? 'توثيق' : 'Verify')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setIdentityOpenUid(isIdentityOpen ? null : u.uid)}
                            className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                              isIdentityOpen
                                ? 'border-amber-500 bg-amber-500/15 text-amber-500'
                                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {lang === 'ar' ? 'ID مميز / تسمية' : 'VIP ID / Title'}
                          </button>
                        </>
                      )}
                      {u.uid !== currentUserUid && (
                        <button
                          type="button"
                          onClick={() => onToggleUserSuspend(u.uid, !u.isSuspended)}
                          className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            u.isSuspended
                              ? 'bg-emerald-600 text-white'
                              : 'bg-rose-600 text-white'
                          }`}
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>
                            {u.isSuspended
                              ? lang === 'ar'
                                ? 'فك الحظر'
                                : 'Unban'
                              : lang === 'ar'
                                ? 'حظر الحساب'
                                : 'Ban User'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Direct Owner Controls: Add Balance + Set Level + Assign/Pick Badge (Owner Only) */}
                  {caps.canManageEconomyAndRoles && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    {/* Add Coins Balance */}
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        value={coinDelta}
                        onChange={(e) =>
                          setCoinDeltaByUid((prev) => ({ ...prev, [u.uid]: Number(e.target.value) || 0 }))
                        }
                        className="w-20 py-1.5 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                        title="Coins delta"
                      />
                      <select
                        value={coinBucket}
                        onChange={(e) =>
                          setCoinBucketByUid((prev) => ({
                            ...prev,
                            [u.uid]: e.target.value as 'rechargeBalance' | 'rewardsBalance',
                          }))
                        }
                        className="flex-1 py-1.5 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="rechargeBalance">{lang === 'ar' ? 'رصيد شحن' : 'Recharge'}</option>
                        <option value="rewardsBalance">{lang === 'ar' ? 'مكافآت' : 'Rewards'}</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          onAdminAdjustUserWallet(
                            u.uid,
                            coinDelta,
                            coinBucket,
                            `Owner balance credit (${coinDelta >= 0 ? '+' : ''}${coinDelta})`,
                          )
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold whitespace-nowrap cursor-pointer"
                      >
                        {lang === 'ar' ? '+ رصيد' : '+ Coins'}
                      </button>
                    </div>

                    {/* Set Level (1 - 1000) */}
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-500 whitespace-nowrap">LV:</span>
                      <input
                        type="number"
                        min={1}
                        max={1000}
                        value={targetLv}
                        onChange={(e) =>
                          setLevelDraftByUid((prev) => ({
                            ...prev,
                            [u.uid]: Math.max(1, Math.min(1000, Number(e.target.value) || 1)),
                          }))
                        }
                        className="w-20 py-1.5 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => onAdminUpdateUserLevel(u.uid, targetLv)}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold whitespace-nowrap cursor-pointer"
                      >
                        {lang === 'ar' ? 'تحديث المستوى' : 'Set Level'}
                      </button>
                    </div>

                    {/* Assign Badge + Open Preset Badge Picker */}
                    <div className="flex items-center gap-1.5">
                      <input
                        value={badgeInput}
                        onChange={(e) =>
                          setBadgeDraftByUid((prev) => ({ ...prev, [u.uid]: e.target.value }))
                        }
                        placeholder={lang === 'ar' ? 'اسم شارة مخصصة...' : 'Custom badge...'}
                        className="flex-1 min-w-0 py-1.5 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!badgeInput.trim()) return;
                          onAdminAssignBadge(u.uid, badgeInput.trim());
                          setBadgeDraftByUid((prev) => ({ ...prev, [u.uid]: '' }));
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-semibold whitespace-nowrap cursor-pointer"
                      >
                        {lang === 'ar' ? 'إضافة' : 'Add'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBadgePickerOpenUid(isPickerOpen ? null : u.uid);
                          setBadgePickerQuery('');
                        }}
                        className={`px-2.5 py-1.5 rounded-lg border font-semibold whitespace-nowrap cursor-pointer ${
                          isPickerOpen
                            ? 'border-violet-500 bg-violet-500/15 text-violet-500'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {lang === 'ar' ? 'مكتبة الشارات' : 'Badges'}
                      </button>
                    </div>
                  </div>
                  )}

                  {/* Expandable VIP Special ID & Custom Title Editor */}
                  {caps.canManageEconomyAndRoles && isIdentityOpen && (
                    <div className="p-3 rounded-xl bg-white dark:bg-[#070E24] border border-amber-500/30 space-y-2.5">
                      <div className="font-bold text-amber-500">
                        {lang === 'ar' ? 'تخصيص ID مميز والتسمية الملكية' : 'VIP Special ID & Custom Title'}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="flex items-center gap-1.5">
                          <input
                            value={specialIdDraft}
                            onChange={(e) =>
                              setSpecialIdDraftByUid((prev) => ({ ...prev, [u.uid]: e.target.value }))
                            }
                            placeholder={lang === 'ar' ? 'ID مميز (مثال: 777777)' : 'VIP ID (e.g. 777777)'}
                            className="flex-1 py-1.5 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                          />
                          <select
                            value={specialIdStyle}
                            onChange={(e) =>
                              setSpecialIdStyleByUid((prev) => ({
                                ...prev,
                                [u.uid]: e.target.value as SpecialIdStyle,
                              }))
                            }
                            className="py-1.5 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                          >
                            {Object.entries(SPECIAL_ID_THEMES).map(([k, theme]) => (
                              <option key={k} value={k}>
                                {lang === 'ar' ? theme.labelAr : theme.labelEn}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            value={customTitleDraft}
                            onChange={(e) =>
                              setCustomTitleDraftByUid((prev) => ({ ...prev, [u.uid]: e.target.value }))
                            }
                            placeholder={lang === 'ar' ? 'التسمية (مثال: ملك توموكس)' : 'Custom title...'}
                            className="flex-1 py-1.5 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                          />
                          <select
                            value={customTitleStyle}
                            onChange={(e) =>
                              setCustomTitleStyleByUid((prev) => ({
                                ...prev,
                                [u.uid]: e.target.value as CustomTitleStyle,
                              }))
                            }
                            className="py-1.5 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                          >
                            {Object.entries(CUSTOM_TITLE_THEMES).map(([k, theme]) => (
                              <option key={k} value={k}>
                                {lang === 'ar' ? theme.labelAr : theme.labelEn}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onAdminUpdateUserIdentity(u.uid, {
                              specialId: null,
                              customTitle: null,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg border border-rose-500/40 text-rose-500 font-semibold cursor-pointer"
                        >
                          {lang === 'ar' ? 'إزالة الـ ID والتسمية' : 'Clear ID & Title'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onAdminUpdateUserIdentity(u.uid, {
                              specialId: specialIdDraft.trim() || null,
                              specialIdStyle,
                              customTitle: customTitleDraft.trim() || null,
                              customTitleStyle,
                            })
                          }
                          className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold cursor-pointer"
                        >
                          {lang === 'ar' ? 'حفظ الهوية' : 'Save Identity'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Expandable Preset Badges Picker (Add / Remove with 1 Click) */}
                  {caps.canManageEconomyAndRoles && isPickerOpen && (
                    <div className="p-3 rounded-xl bg-[#070E24] border border-violet-500/35 space-y-2.5 text-white">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-bold text-violet-300">
                          {lang === 'ar'
                            ? 'اضغط على أي شارة لإضافتها أو إزالتها فوراً:'
                            : 'Click any badge to assign or remove:'}
                        </span>
                        <input
                          value={badgePickerQuery}
                          onChange={(e) => setBadgePickerQuery(e.target.value)}
                          placeholder={lang === 'ar' ? 'بحث في الشارات...' : 'Filter badges...'}
                          className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white outline-none focus:border-violet-500"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-56 overflow-y-auto p-1">
                        {filteredCatalogBadges.map((b) => {
                          const hasBadge = (u.badges || []).includes(b.label);
                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() =>
                                hasBadge
                                  ? onAdminRemoveBadge(u.uid, b.label)
                                  : onAdminAssignBadge(u.uid, b.label)
                              }
                              className={`rounded-lg p-0.5 cursor-pointer transition-all ${
                                hasBadge
                                  ? 'ring-2 ring-emerald-400 bg-emerald-500/20'
                                  : 'opacity-85 hover:opacity-100'
                              }`}
                              title={hasBadge ? 'Assigned — click to remove' : 'Click to assign'}
                            >
                              <PresetBadgeCrest label={b.label} styleOverride={b.style} size="xs" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. Posts Ban / Delete & Moderation Reports */}
      {tab === 'posts' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4 text-xs">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-500" />
              <span>{lang === 'ar' ? 'إدارة وحظر المنشورات' : 'Posts Moderation & Ban'}</span>
            </h2>
            <input
              type="search"
              value={postSearch}
              onChange={(e) => setPostSearch(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'ابحث برقم المنشور، معرف الكاتب، أو النص...'
                  : 'Search by post ID, author ID, or post text...'
              }
              className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredPosts.map((p) => (
                <div key={p.id} className="py-3 flex items-start justify-between gap-3 flex-wrap">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold">{p.authorName}</span>
                      <LevelTierBadge level={p.authorLevel} size="xs" customTiers={customLevelTiers} />
                      <span className="font-mono text-[10px] text-slate-400">ID: {p.id}</span>
                      {p.isBanned && (
                        <span className="px-2 py-0.5 rounded bg-rose-600 text-white font-bold text-[10px]">
                          {lang === 'ar' ? 'منشور محظور' : 'BANNED'}
                        </span>
                      )}
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 line-clamp-2">{p.content}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleBanPost(p.id, !p.isBanned)}
                      className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                        p.isBanned ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
                      }`}
                    >
                      {p.isBanned ? (lang === 'ar' ? 'إلغاء الحظر' : 'Restore') : (lang === 'ar' ? 'حظر المنشور' : 'Ban Post')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePostAdmin(p.id)}
                      className="p-1.5 rounded-lg border border-rose-500/40 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      aria-label="Delete post"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold">{t.admin.tabs.moderation}</h2>
            {reports.length === 0 ? (
              <p className="text-slate-500">{t.common.noData}</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {reports.map((r) => (
                  <div key={r.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold">
                        {r.targetType}: {r.targetId}
                      </div>
                      <div className="text-slate-500">
                        {r.reason} · {r.status}
                      </div>
                    </div>
                    {r.status === 'open' && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onResolveReport(r.id, 'resolved', 'Action taken by owner')}
                          className="p-1.5 rounded bg-emerald-600 text-white cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onResolveReport(r.id, 'dismissed', 'Dismissed by owner')}
                          className="p-1.5 rounded bg-slate-600 text-white cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Gifts, Pricing & Economy Settings */}
      {tab === 'gifts' && (
        <div className="space-y-5">
          {/* Platform Economy & Gift XP Rate */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onUpdateConfig({
                ...config,
                coinExchangeRateEgpPer1000: Math.max(1, egpPer1000Input),
                commissionRatePercent: Math.max(10, Math.min(15, commissionInput)),
                giftXpPer1000: Math.max(1, giftXpInput),
                familyCreationFeeUnits: Math.max(0, familyFeeInput),
                minWithdrawalUnits: Math.max(50, minWithdrawInput),
                updatedAt: new Date().toISOString(),
              });
            }}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4 text-xs"
          >
            <div className="flex items-center gap-2 text-sm font-bold">
              <Coins className="w-4 h-4 text-amber-500" />
              <span>{lang === 'ar' ? 'إعدادات العملة، العمولة، وخبرة الهدايا' : 'Coin Rate, Commission & Gift XP'}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block font-medium mb-1">1000 Coins = ? EGP</label>
                <input
                  type="number"
                  min={1}
                  value={egpPer1000Input}
                  onChange={(e) => setEgpPer1000Input(Number(e.target.value) || 100)}
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Commission % (10–15%)</label>
                <input
                  type="number"
                  min={10}
                  max={15}
                  value={commissionInput}
                  onChange={(e) => setCommissionInput(Number(e.target.value) || 12)}
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">
                  {lang === 'ar' ? 'XP لكل 1000 هدية' : 'XP per 1000 gifts'}
                </label>
                <input
                  type="number"
                  min={1}
                  value={giftXpInput}
                  onChange={(e) => setGiftXpInput(Number(e.target.value) || 50)}
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'رسوم العائلة' : 'Family Fee'}</label>
                <input
                  type="number"
                  min={0}
                  value={familyFeeInput}
                  onChange={(e) => setFamilyFeeInput(Number(e.target.value) || 0)}
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'أدنى سحب' : 'Min Withdraw'}</label>
                <input
                  type="number"
                  min={50}
                  value={minWithdrawInput}
                  onChange={(e) => setMinWithdrawInput(Number(e.target.value) || 50)}
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                />
              </div>
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-violet-600 text-white font-semibold cursor-pointer">
              {t.common.save}
            </button>
          </form>

          {/* Add / Edit Gift */}
          <form
            onSubmit={handleSaveGiftSubmit}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">
                {editingGiftId
                  ? lang === 'ar'
                    ? 'تعديل الهدية'
                    : 'Edit Gift'
                  : lang === 'ar'
                    ? 'إضافة هدية جديدة للمتجر'
                    : 'Create New Gift'}
              </h2>
              {editingGiftId && (
                <button type="button" onClick={resetGiftForm} className="text-rose-500 cursor-pointer">
                  {t.common.cancel}
                </button>
              )}
            </div>

            {giftStatusMsg && (
              <div className="p-2.5 rounded-xl bg-violet-500/10 border border-violet-500/30 text-violet-400">
                {giftStatusMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                required
                value={giftNameAr}
                onChange={(e) => setGiftNameAr(e.target.value)}
                placeholder={lang === 'ar' ? 'اسم الهدية (عربي)' : 'Name (Arabic)'}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <input
                required
                value={giftNameEn}
                onChange={(e) => setGiftNameEn(e.target.value)}
                placeholder="Name (English)"
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <input
                value={giftNameTr}
                onChange={(e) => setGiftNameTr(e.target.value)}
                placeholder="Name (Turkish)"
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select
                value={giftCategory}
                onChange={(e) => setGiftCategory(e.target.value as GiftCategory)}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                {(['basic', 'premium', 'luxury', 'seasonal', 'limited', 'special_event', 'family', 'creator'] as const).map(
                  (c) => (
                    <option key={c} value={c}>
                      {t.gifts.categories[c]}
                    </option>
                  ),
                )}
              </select>
              <input
                type="number"
                min={1}
                value={giftPrice}
                onChange={(e) => setGiftPrice(Number(e.target.value) || 1)}
                placeholder="Price (Coins)"
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
              />
              <select
                value={giftTheme}
                onChange={(e) => setGiftTheme(e.target.value as GiftItem['theme'])}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                <option value="tomox_nova">TOMOX Nova</option>
                <option value="royal">Royal</option>
                <option value="lion">Lion</option>
                <option value="dragon">Dragon</option>
                <option value="flower">Flower</option>
                <option value="luxury">Luxury</option>
                <option value="celebration">Celebration</option>
              </select>
              <select
                value={giftIntensity}
                onChange={(e) => setGiftIntensity(e.target.value as GiftItem['effectIntensity'])}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                <option value="subtle">Subtle</option>
                <option value="rich">Rich</option>
                <option value="grand">Grand</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="font-semibold">{lang === 'ar' ? 'صورة الهدية' : 'Gift Image Asset'}</div>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingGiftAsset ? t.common.loading : lang === 'ar' ? 'رفع صورة من الجهاز' : 'Upload Image'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) uploadGiftFile(f, 'gift_image');
                    }}
                  />
                </label>
                {giftImageUrl && <div className="text-[11px] font-mono truncate text-emerald-500">{giftImageUrl}</div>}
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="font-semibold">
                  {lang === 'ar' ? 'أنيميشن الهدية (GIF / WebP / MP4)' : 'Gift Animation (GIF/Video)'}
                </div>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingGiftAsset ? t.common.loading : lang === 'ar' ? 'رفع ملف حركة' : 'Upload Animation'}</span>
                  <input
                    type="file"
                    accept="image/gif,image/webp,video/mp4,video/webm"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) uploadGiftFile(f, 'gift_animation');
                    }}
                  />
                </label>
                {giftAnimUrl && <div className="text-[11px] font-mono truncate text-cyan-500">{giftAnimUrl}</div>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                value={giftDescAr}
                onChange={(e) => setGiftDescAr(e.target.value)}
                placeholder={lang === 'ar' ? 'وصف الهدية بالعربية' : 'Arabic description'}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <input
                value={giftDescEn}
                onChange={(e) => setGiftDescEn(e.target.value)}
                placeholder="English description"
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setGiftPreviewOpen(!giftPreviewOpen)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'معاينة' : 'Preview'}</span>
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{editingGiftId ? t.common.save : lang === 'ar' ? 'نشر الهدية' : 'Publish Gift'}</span>
              </button>
            </div>

            {giftPreviewOpen && (
              <div className="p-4 rounded-xl bg-slate-950 border border-violet-500/40 flex items-center gap-4 text-white">
                <GiftVisualSvg theme={giftTheme} imageUrl={giftImageUrl || undefined} size={64} />
                <div>
                  <div className="font-bold">{giftNameAr || giftNameEn || 'New Gift'}</div>
                  <div className="text-cyan-300 font-mono">{giftPrice} coins</div>
                </div>
              </div>
            )}
          </form>

          {/* Existing Gifts List with Inline Pricing */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {activeGifts.map((g) => {
              const draftPrice = priceDrafts[g.id] ?? g.priceUnits;
              return (
                <div key={g.id} className="py-3 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3">
                    <GiftVisualSvg theme={g.theme} imageUrl={g.imageUrl} size={40} />
                    <div>
                      <div className="font-bold">{lang === 'ar' ? g.nameAr : g.nameEn}</div>
                      <div className="text-slate-500">{g.category}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <input
                      type="number"
                      min={1}
                      value={draftPrice}
                      onChange={(e) =>
                        setPriceDrafts((prev) => ({ ...prev, [g.id]: Math.max(1, Number(e.target.value) || 1) }))
                      }
                      className="w-20 py-1 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => onSaveGift({ ...g, priceUnits: draftPrice, updatedAt: new Date().toISOString() })}
                      className="px-2.5 py-1 rounded-lg bg-violet-600 text-white font-semibold cursor-pointer"
                    >
                      {t.common.save}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditGift(g)}
                      className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                      aria-label="Edit gift"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleGiftAvailability(g.id, !g.available)}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                    >
                      {g.available ? 'Active' : 'Disabled'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteGiftSoft(g.id)}
                      className="p-1.5 rounded-lg border border-rose-500/40 text-rose-500 cursor-pointer"
                      aria-label="Soft delete gift"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3B. Chat Bubbles Store Manager & Direct Grant to User */}
      {tab === 'bubbles' && (
        <div className="space-y-5 text-xs">
          {/* Upload & Publish Chat Bubble */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!onSaveChatBubble || !bubbleNameAr.trim() || !bubbleImageUrl) return;
              await onSaveChatBubble({
                nameAr: bubbleNameAr.trim(),
                nameEn: (bubbleNameEn || bubbleNameAr).trim(),
                imageUrl: bubbleImageUrl,
                priceCoins: Math.max(0, Math.floor(bubblePriceCoins)),
                textColor: bubbleTextColor,
                paddingPreset: bubblePadding,
                available: true,
              });
              setBubbleNameAr('');
              setBubbleNameEn('');
              setBubbleImageUrl('');
              setBubblePriceCoins(200);
              setBubbleStatusMsg(
                lang === 'ar' ? 'تم نشر فقاعة الدردشة في المتجر بنجاح!' : 'Chat bubble published to store!',
              );
            }}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-violet-500" />
                  <span>{lang === 'ar' ? 'إضافة فقاعة دردشة جديدة' : 'Add Custom Chat Bubble'}</span>
                </h2>
                <p className="text-[11px] text-amber-500 font-semibold mt-1">
                  {lang === 'ar'
                    ? `المقاس الموصى به لصورة الفقاعة: ${CHAT_BUBBLE_RECOMMENDED_SPEC.widthPx} × ${CHAT_BUBBLE_RECOMMENDED_SPEC.heightPx} بكسل (${CHAT_BUBBLE_RECOMMENDED_SPEC.aspectRatio} · PNG/WEBP بخلفية شفافة، حد أقصى ${CHAT_BUBBLE_RECOMMENDED_SPEC.maxFileSizeMb}MB)`
                    : `Recommended image dimensions: ${CHAT_BUBBLE_RECOMMENDED_SPEC.widthPx} × ${CHAT_BUBBLE_RECOMMENDED_SPEC.heightPx} px (${CHAT_BUBBLE_RECOMMENDED_SPEC.aspectRatio} · transparent PNG/WEBP, max ${CHAT_BUBBLE_RECOMMENDED_SPEC.maxFileSizeMb}MB)`}
                </p>
              </div>
            </div>

            {bubbleStatusMsg && (
              <div className="p-2.5 rounded-xl bg-violet-500/10 border border-violet-500/30 text-violet-400">
                {bubbleStatusMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                required
                value={bubbleNameAr}
                onChange={(e) => setBubbleNameAr(e.target.value)}
                placeholder={lang === 'ar' ? 'اسم الفقاعة (عربي)' : 'Bubble Name (AR)'}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <input
                value={bubbleNameEn}
                onChange={(e) => setBubbleNameEn(e.target.value)}
                placeholder="Bubble Name (EN)"
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <input
                type="number"
                min={0}
                value={bubblePriceCoins}
                onChange={(e) => setBubblePriceCoins(Math.max(0, Number(e.target.value) || 0))}
                placeholder={lang === 'ar' ? 'السعر (عملات)' : 'Price (Coins)'}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
              />
              <div className="flex items-center gap-2">
                <label className="text-slate-500">{lang === 'ar' ? 'لون النص:' : 'Text:'}</label>
                <input
                  type="color"
                  value={bubbleTextColor}
                  onChange={(e) => setBubbleTextColor(e.target.value)}
                  className="w-9 h-9 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                />
                <select
                  value={bubblePadding}
                  onChange={(e) => setBubblePadding(e.target.value as 'compact' | 'balanced' | 'spacious')}
                  className="flex-1 py-2 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                >
                  <option value="compact">{lang === 'ar' ? 'مضغوط' : 'Compact'}</option>
                  <option value="balanced">{lang === 'ar' ? 'متوازن' : 'Balanced'}</option>
                  <option value="spacious">{lang === 'ar' ? 'واسع' : 'Spacious'}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div className="p-3 rounded-xl border border-dashed border-violet-500/40 bg-violet-500/5 space-y-2">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {uploadingBubbleAsset
                      ? t.common.loading
                      : lang === 'ar'
                        ? 'رفع صورة الفقاعة (480×180)'
                        : 'Upload Bubble Image (480×180)'}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/webp,image/jpeg,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) uploadBubbleFile(f);
                    }}
                  />
                </label>
                {bubbleImageUrl && (
                  <div className="text-[11px] font-mono truncate text-emerald-500">{bubbleImageUrl}</div>
                )}
              </div>

              {/* Live Preview Box */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center min-h-[82px]">
                {bubbleImageUrl ? (
                  <div
                    className="w-full max-w-xs rounded-2xl px-5 py-3 bg-cover bg-center border border-white/20 text-center font-bold shadow-lg"
                    style={{
                      backgroundImage: `linear-gradient(rgba(10,14,32,0.4), rgba(10,14,32,0.5)), url(${bubbleImageUrl})`,
                      color: bubbleTextColor,
                    }}
                  >
                    {bubbleNameAr || (lang === 'ar' ? 'معاينة فقاعة الدردشة ✨' : 'Chat Bubble Preview ✨')}
                  </div>
                ) : (
                  <span className="text-slate-400">
                    {lang === 'ar' ? 'ستظهر معاينة الفقاعة هنا بعد رفع الصورة' : 'Preview appears here after upload'}
                  </span>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={!bubbleImageUrl || !bubbleNameAr.trim() || uploadingBubbleAsset}
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'نشر الفقاعة في المتجر' : 'Publish Bubble'}</span>
            </button>
          </form>

          {/* Grant / Send Chat Bubble Directly to User */}
          <div className="rounded-2xl border border-emerald-500/35 bg-white dark:bg-[#0C1226] p-5 space-y-3">
            <h2 className="text-sm font-bold text-emerald-500">
              {lang === 'ar' ? 'إرسال / إهداء فقاعة دردشة لمستخدم محدد' : 'Send / Grant Chat Bubble to User'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={grantTargetUid}
                onChange={(e) => setGrantTargetUid(e.target.value)}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                <option value="">{lang === 'ar' ? 'اختر المستخدم...' : 'Select user...'}</option>
                {users.map((u) => {
                  const idInfo = getDisplayUserId(u);
                  return (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} (@{u.username} · #{idInfo.value})
                    </option>
                  );
                })}
              </select>

              <select
                value={grantBubbleId}
                onChange={(e) => setGrantBubbleId(e.target.value)}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                <option value="">{lang === 'ar' ? 'اختر الفقاعة...' : 'Select bubble...'}</option>
                {chatBubbles.map((b) => (
                  <option key={b.id} value={b.id}>
                    {lang === 'ar' ? b.nameAr : b.nameEn} ({b.priceCoins} TMX)
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={!grantTargetUid || !grantBubbleId}
                onClick={async () => {
                  if (!onGrantChatBubble || !grantTargetUid || !grantBubbleId) return;
                  await onGrantChatBubble(grantTargetUid, grantBubbleId, true);
                  setBubbleStatusMsg(
                    lang === 'ar' ? 'تم إرسال الفقاعة وتفعيلها للمستخدم!' : 'Bubble granted and equipped!',
                  );
                }}
                className="py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {lang === 'ar' ? 'إرسال وتفعيل للمستخدم 🎁' : 'Send & Equip to User 🎁'}
              </button>
            </div>
          </div>

          {/* Existing Bubbles Catalog */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3">
            <h3 className="text-sm font-bold">
              {lang === 'ar' ? 'الفقاعات المتوفرة في المتجر' : 'Published Store Bubbles'} ({chatBubbles.length})
            </h3>
            {chatBubbles.length === 0 ? (
              <p className="text-slate-500">{t.common.noData}</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {chatBubbles.map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5"
                  >
                    <div
                      className="rounded-xl px-4 py-2.5 bg-cover bg-center border border-white/15 text-center font-bold"
                      style={{
                        backgroundImage: `linear-gradient(rgba(10,14,32,0.4), rgba(10,14,32,0.5)), url(${b.imageUrl})`,
                        color: b.textColor || '#FFFFFF',
                      }}
                    >
                      {lang === 'ar' ? b.nameAr : b.nameEn}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-amber-500">🪙 {b.priceCoins} TMX</span>
                      <div className="flex items-center gap-1.5">
                        {onSaveChatBubble && (
                          <button
                            type="button"
                            onClick={() => onSaveChatBubble({ ...b, available: !b.available })}
                            className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                          >
                            {b.available ? (lang === 'ar' ? 'مفعلة' : 'Active') : (lang === 'ar' ? 'مخفية' : 'Hidden')}
                          </button>
                        )}
                        {onDeleteChatBubble && (
                          <button
                            type="button"
                            onClick={() => onDeleteChatBubble(b.id)}
                            className="p-1.5 rounded-lg border border-rose-500/40 text-rose-500 cursor-pointer"
                            aria-label="Delete chat bubble"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Custom Badges, Level Tiers (LV 1–400+), and Weekly Competitions */}
      {tab === 'badges_levels' && (
        <div className="space-y-5 text-xs">
          {/* Add Custom Badge */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!badgeNameAr.trim() || !badgeNameEn.trim()) return;
              await onSaveCustomBadge({
                id: `cbadge_${Date.now()}`,
                nameAr: badgeNameAr.trim(),
                nameEn: badgeNameEn.trim(),
                descriptionAr: badgeDescAr.trim() || badgeNameAr.trim(),
                colorHex: badgeColorHex,
                icon: 'star',
                createdAt: new Date().toISOString(),
              });
              setBadgeNameAr('');
              setBadgeNameEn('');
              setBadgeDescAr('');
            }}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4"
          >
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Award className="w-4 h-4 text-violet-500" />
              <span>{lang === 'ar' ? 'إضافة شارة جديدة مخصصة' : 'Add Custom Badge'}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                required
                value={badgeNameAr}
                onChange={(e) => setBadgeNameAr(e.target.value)}
                placeholder={lang === 'ar' ? 'اسم الشارة (عربي)' : 'Arabic badge name'}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <input
                required
                value={badgeNameEn}
                onChange={(e) => setBadgeNameEn(e.target.value)}
                placeholder="English badge name"
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <input
                value={badgeDescAr}
                onChange={(e) => setBadgeDescAr(e.target.value)}
                placeholder={lang === 'ar' ? 'وصف الشارة' : 'Description'}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={badgeColorHex}
                  onChange={(e) => setBadgeColorHex(e.target.value)}
                  className="w-10 h-9 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                />
                <button type="submit" className="flex-1 py-2 px-3 rounded-xl bg-violet-600 text-white font-semibold cursor-pointer">
                  {lang === 'ar' ? 'إضافة شارة' : 'Add Badge'}
                </button>
              </div>
            </div>

            {customBadges.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                {customBadges.map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold shrink-0"
                        style={{ backgroundColor: b.colorHex }}
                      >
                        ★
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold truncate">{b.nameAr} · {b.nameEn}</div>
                        <div className="text-slate-500 truncate">{b.descriptionAr}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteCustomBadge(b.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      aria-label="Delete custom badge"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </form>

          {/* Add / Customize Level Tiers */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!tierNameAr.trim() || !tierNameEn.trim()) return;
              await onSaveLevelTier({
                id: `tier_${Date.now()}`,
                minLevel: Math.max(1, Math.min(1000, tierMinLv)),
                maxLevel: Math.max(tierMinLv, Math.min(1000, tierMaxLv)),
                nameAr: tierNameAr.trim(),
                nameEn: tierNameEn.trim(),
                primaryHex: tierPrimaryHex,
                secondaryHex: tierSecondaryHex,
                accentHex: tierAccentHex,
                createdAt: new Date().toISOString(),
              });
              setTierNameAr('');
              setTierNameEn('');
            }}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-500" />
                <span>{lang === 'ar' ? 'إضافة أو تخصيص فئة مستويات (LV 1–1000)' : 'Add / Customize Level Tier (LV 1–1000)'}</span>
              </h2>
              <LevelTierBadge
                level={tierMinLv}
                size="md"
                customTiers={[
                  {
                    id: 'preview',
                    minLevel: tierMinLv,
                    maxLevel: tierMaxLv,
                    nameAr: tierNameAr || 'معاينة',
                    nameEn: tierNameEn || 'Preview',
                    primaryHex: tierPrimaryHex,
                    secondaryHex: tierSecondaryHex,
                    accentHex: tierAccentHex,
                    createdAt: new Date().toISOString(),
                  },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'من مستوى' : 'Min Level'}</label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={tierMinLv}
                  onChange={(e) => setTierMinLv(Number(e.target.value) || 1)}
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'إلى مستوى' : 'Max Level'}</label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={tierMaxLv}
                  onChange={(e) => setTierMaxLv(Number(e.target.value) || tierMinLv)}
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'اسم الفئة (عربي)' : 'Tier Name (AR)'}</label>
                <input
                  required
                  value={tierNameAr}
                  onChange={(e) => setTierNameAr(e.target.value)}
                  placeholder="مثال: الزمرد الملكي"
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Tier Name (EN)</label>
                <input
                  required
                  value={tierNameEn}
                  onChange={(e) => setTierNameEn(e.target.value)}
                  placeholder="Royal Emerald"
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>
            </div>

            <div className="flex items-center gap-4 flex-wrap">
              <label className="flex items-center gap-2">
                <span>Primary</span>
                <input type="color" value={tierPrimaryHex} onChange={(e) => setTierPrimaryHex(e.target.value)} />
              </label>
              <label className="flex items-center gap-2">
                <span>Secondary</span>
                <input type="color" value={tierSecondaryHex} onChange={(e) => setTierSecondaryHex(e.target.value)} />
              </label>
              <label className="flex items-center gap-2">
                <span>Accent</span>
                <input type="color" value={tierAccentHex} onChange={(e) => setTierAccentHex(e.target.value)} />
              </label>
              <button type="submit" className="px-4 py-2 rounded-xl bg-violet-600 text-white font-semibold cursor-pointer">
                {lang === 'ar' ? 'حفظ فئة المستوى' : 'Save Level Tier'}
              </button>
            </div>

            {customLevelTiers.length > 0 && (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 pt-2">
                {customLevelTiers.map((tier) => (
                  <div key={tier.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <LevelTierBadge level={tier.minLevel} size="sm" customTiers={customLevelTiers} />
                      <div>
                        <div className="font-bold">
                          {tier.nameAr} (LV {tier.minLevel}–{tier.maxLevel})
                        </div>
                        <div className="text-slate-500">
                          XP start: {formatLocalizedNumber(totalXpForLevel(tier.minLevel), lang)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteLevelTier(tier.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </form>

          {/* Weekly Competitions & Missions */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onUpdateConfig({
                ...config,
                weeklyCompetitionTitle: compTitleInput,
                weeklyCompetitionStart: new Date(compStartInput).toISOString(),
                weeklyCompetitionEnd: new Date(compEndInput).toISOString(),
                updatedAt: new Date().toISOString(),
              });
            }}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3"
          >
            <h2 className="font-bold flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>{lang === 'ar' ? 'المسابقة الأسبوعية والمهام' : 'Weekly Competition & Missions'}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                value={compTitleInput}
                onChange={(e) => setCompTitleInput(e.target.value)}
                placeholder="Competition Title"
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <input
                type="date"
                value={compStartInput}
                onChange={(e) => setCompStartInput(e.target.value)}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
              />
              <input
                type="date"
                value={compEndInput}
                onChange={(e) => setCompEndInput(e.target.value)}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button type="submit" className="px-4 py-2 rounded-xl bg-violet-600 text-white font-semibold cursor-pointer">
                {t.common.save}
              </button>
              <button
                type="button"
                onClick={() => {
                  const topFam = [...families].sort((a, b) => b.weeklyPoints - a.weeklyPoints)[0];
                  const topUsr = [...users].sort((a, b) => b.xp - a.xp)[0];
                  if (!topFam || !topUsr) return;
                  onArchiveWeeklyWinner({
                    id: `win_${Date.now()}`,
                    weekLabel: config.weeklyCompetitionTitle || 'Weekly Cycle',
                    endedAt: new Date().toISOString(),
                    topFamilyName: topFam.name,
                    topFamilyPoints: topFam.weeklyPoints,
                    topMemberName: topUsr.displayName,
                    topMemberPoints: topUsr.xp,
                  });
                }}
                className="px-4 py-2 rounded-xl border border-amber-500/40 text-amber-500 font-semibold cursor-pointer"
              >
                {lang === 'ar' ? 'أرشفة فائزي الأسبوع' : 'Archive Current Winners'}
              </button>
            </div>
            {weeklyWinners.length > 0 && (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 pt-2">
                {weeklyWinners.slice(0, 4).map((w) => (
                  <div key={w.id} className="py-2 flex items-center justify-between gap-2">
                    <span>
                      <strong>{w.weekLabel}</strong> · {w.topFamilyName} ({w.topFamilyPoints})
                    </span>
                    <span className="text-slate-400">{formatLocalizedDate(w.endedAt, lang)}</span>
                  </div>
                ))}
              </div>
            )}
          </form>

          {/* Add Mission */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!missionTitleAr.trim() || !missionTitleEn.trim()) return;
              const now = new Date();
              await onSaveMission({
                id: `mis_${Date.now()}`,
                period: 'weekly',
                titleAr: missionTitleAr.trim(),
                titleEn: missionTitleEn.trim(),
                titleTr: missionTitleEn.trim(),
                descriptionAr: missionTitleAr.trim(),
                descriptionEn: missionTitleEn.trim(),
                conditionKey: 'publish_post',
                targetCount: 1,
                rewardUnits: Math.max(5, missionReward),
                xpReward: Math.max(10, missionXp),
                startsAt: now.toISOString(),
                endsAt: new Date(now.getTime() + 7 * 86400_000).toISOString(),
                active: true,
              });
              setMissionTitleAr('');
              setMissionTitleEn('');
            }}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3"
          >
            <h2 className="font-bold">{lang === 'ar' ? 'إضافة مهمة جديدة' : 'Create Mission'}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                required
                value={missionTitleAr}
                onChange={(e) => setMissionTitleAr(e.target.value)}
                placeholder={lang === 'ar' ? 'عنوان المهمة بالعربية' : 'Arabic title'}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <input
                required
                value={missionTitleEn}
                onChange={(e) => setMissionTitleEn(e.target.value)}
                placeholder="English title"
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <input
                type="number"
                value={missionReward}
                onChange={(e) => setMissionReward(Number(e.target.value) || 10)}
                placeholder="Reward Coins"
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
              />
              <input
                type="number"
                value={missionXp}
                onChange={(e) => setMissionXp(Number(e.target.value) || 100)}
                placeholder="XP"
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-violet-600 text-white font-semibold cursor-pointer">
              {t.common.save}
            </button>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 pt-2">
              {missions.map((m) => (
                <div key={m.id} className="py-2 flex items-center justify-between">
                  <span>{lang === 'ar' ? m.titleAr : m.titleEn}</span>
                  <button
                    type="button"
                    onClick={() => onSaveMission({ ...m, active: !m.active })}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                  >
                    {m.active ? 'Active' : 'Paused'}
                  </button>
                </div>
              ))}
            </div>
          </form>
        </div>
      )}

      {/* 5. Support Replies (+ Withdrawals, Families & Audit Logs for Owner only) */}
      {tab === 'support_finance' && caps.canHandleSupportTickets && (
        <div className="space-y-5 text-xs">
          {/* Support Tickets (Open only for Support role; all for Owner) */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Headphones className="w-4 h-4 text-violet-500" />
              <span>
                {resolvedStaffTier === 'support'
                  ? `${t.admin.openTicketsBtn} (${openTicketsCount})`
                  : t.support.ticketsTitle}
              </span>
            </h2>
            {(resolvedStaffTier === 'support' ? openTickets : supportTickets).length === 0 ? (
              <p className="text-slate-500">{t.common.noData}</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {(resolvedStaffTier === 'support' ? openTickets : supportTickets).map((ticket) => (
                  <div key={ticket.id} className="py-3 space-y-2">
                    <div className="font-bold">
                      {ticket.subject} (@{ticket.username}) · {ticket.status}
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{ticket.message}</p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <input
                        value={ticketReplies[ticket.id] ?? ticket.adminReply ?? ''}
                        onChange={(e) =>
                          setTicketReplies((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                        }
                        placeholder={lang === 'ar' ? 'اكتب رد الدعم الفني...' : 'Support reply...'}
                        className="flex-1 min-w-[180px] py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSupportTicket(
                            ticket.id,
                            'in_progress',
                            ticketReplies[ticket.id] ?? ticket.adminReply ?? '',
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-white cursor-pointer"
                      >
                        {lang === 'ar' ? 'قيد المتابعة' : 'In Progress'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSupportTicket(
                            ticket.id,
                            'resolved',
                            ticketReplies[ticket.id] ?? ticket.adminReply ?? 'Resolved',
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer"
                      >
                        {lang === 'ar' ? 'إغلاق وحل' : 'Resolve'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {caps.canManageEconomyAndRoles && (
            <>
              {/* Withdrawals */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3">
                <h2 className="text-sm font-bold">{t.wallet.withdrawals}</h2>
                <input
                  value={paymentRefInput}
                  onChange={(e) => setPaymentRefInput(e.target.value)}
                  placeholder={lang === 'ar' ? 'مرجع التحويل البنكي / الدفع' : 'External payment reference ID'}
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
                {withdrawals.length === 0 ? (
                  <p className="text-slate-500">{t.common.noData}</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {withdrawals.map((w) => (
                      <div key={w.id} className="py-3 flex items-center justify-between gap-3 flex-wrap">
                        <div>
                          <div className="font-bold">
                            @{w.username} · {w.amountUnits} Coins ({w.method})
                          </div>
                          <div className="text-slate-500">
                            {w.destinationMasked} · {t.wallet.statuses[w.status]}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {w.status === 'submitted' && (
                            <button
                              type="button"
                              onClick={() => onReviewWithdrawal(w.id, 'approved', 'Verified by owner')}
                              className="px-2.5 py-1 rounded bg-blue-600 text-white cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          {(w.status === 'approved' || w.status === 'processing') && (
                            <button
                              type="button"
                              onClick={() =>
                                onReviewWithdrawal(
                                  w.id,
                                  'paid',
                                  'Confirmed external transfer',
                                  paymentRefInput.trim() || `REF-${Date.now()}`,
                                )
                              }
                              className="px-2.5 py-1 rounded bg-emerald-600 text-white cursor-pointer"
                            >
                              Mark Paid
                            </button>
                          )}
                          {w.status !== 'paid' && w.status !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => onReviewWithdrawal(w.id, 'rejected', 'Rejected by owner')}
                              className="px-2.5 py-1 rounded bg-rose-600 text-white cursor-pointer"
                            >
                              Reject
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Families & Top-ups & Audit Logs */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-2">
                  <h2 className="text-sm font-bold">{t.admin.tabs.families}</h2>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {families.map((fam) => (
                      <div key={fam.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-bold">{fam.name}</div>
                          <div className="text-slate-500">{fam.memberCount} members</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onUpdateFamilyAdmin(fam.id, { isApproved: !fam.isApproved })}
                          className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                            fam.isApproved ? 'border-emerald-500/40 text-emerald-500' : 'border-amber-500/40 text-amber-500'
                          }`}
                        >
                          {fam.isApproved ? 'Approved' : 'Pending'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-2">
                  <h2 className="text-sm font-bold">{t.admin.tabs.audit}</h2>
                  {auditLogs.length === 0 && ledger.length === 0 && topupOrders.length === 0 ? (
                    <p className="text-slate-500">{t.common.noData}</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                      {auditLogs.map((log) => (
                        <div key={log.id} className="py-2 flex items-center justify-between gap-2">
                          <div className="truncate">
                            <span className="font-bold">{log.action}</span> · {log.details}
                          </div>
                          <span className="text-slate-400 shrink-0">{formatLocalizedDate(log.createdAt, lang)}</span>
                        </div>
                      ))}
                      {topupOrders.slice(0, 6).map((o) => (
                        <div key={o.id} className="py-2 flex items-center justify-between gap-2">
                          <span>
                            Topup @{o.username}: {o.coinsAmount} ({o.egpAmount.toFixed(0)} EGP)
                          </span>
                          <span className="text-amber-500">{o.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* 6. Owner-Only AI Event Builder Bot */}
      {tab === 'ai_events' && caps.canUseAiEventBuilder && (
        <div
          data-testid="owner-ai-event-builder"
          className="rounded-2xl border border-violet-500/35 bg-white dark:bg-[#0C1226] p-5 space-y-5 text-xs"
        >
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <h2 className="text-sm font-bold flex items-center gap-2 text-violet-500">
                <Sparkles className="w-4 h-4" />
                <span>{t.admin.aiEventBuilder}</span>
              </h2>
              <p className="text-slate-500 mt-1">
                {lang === 'ar'
                  ? 'اكتب فكرة الحدث (مثل: حدث الحب، احتفالية رأس السنة، مسابقة العائلات مع المراكز والمكافآت) وارفع 1–3 صور مرجعية ليصمم البوت الحدث فوراً.'
                  : 'Describe your event, rewards & top ranks and optionally attach 1–3 reference images to draft & publish live.'}
              </p>
            </div>
          </div>

          {aiEventError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500">
              {aiEventError}
            </div>
          )}

          <div className="space-y-3">
            <textarea
              rows={3}
              value={aiEventPrompt}
              onChange={(e) => setAiEventPrompt(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'مثال: نريد حدث رأس السنة لمدة أسبوع بمكافآت عملات وإطارات وشارات Top 1–3 بنفس ألوان الصور المرفوعة...'
                  : 'Example: New Year royal event with gold coin rewards and Top 3 badges matching attached images...'
              }
              className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-violet-500"
            />

            <div className="flex items-center justify-between gap-3 flex-wrap">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-violet-500/50 bg-violet-500/5 hover:bg-violet-500/10 font-semibold cursor-pointer">
                <Upload className="w-4 h-4 text-violet-500" />
                <span>
                  {lang === 'ar'
                    ? `رفع صور مرجعية (${aiEventRefImages.length}/3)`
                    : `Attach Reference Images (${aiEventRefImages.length}/3)`}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={async (e) => {
                    const files = Array.from(e.target.files || []).slice(0, 3 - aiEventRefImages.length);
                    const loaded: Array<{ name: string; dataUrl: string }> = [];
                    for (const file of files) {
                      const dataUrl = await new Promise<string>((resolve) => {
                        const r = new FileReader();
                        r.onload = () => resolve(String(r.result || ''));
                        r.onerror = () => resolve('');
                        r.readAsDataURL(file);
                      });
                      if (dataUrl) loaded.push({ name: file.name, dataUrl });
                    }
                    if (loaded.length > 0) {
                      setAiEventRefImages((prev) => [...prev, ...loaded].slice(0, 3));
                    }
                    e.target.value = '';
                  }}
                />
              </label>

              <button
                type="button"
                disabled={aiEventGenerating || !aiEventPrompt.trim()}
                onClick={async () => {
                  const fbUser = auth.currentUser;
                  if (!fbUser) return;
                  setAiEventError(null);
                  setAiEventGenerating(true);
                  try {
                    const token = await fbUser.getIdToken();
                    const res = await fetch('/api/owner/ai-event-builder', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`,
                      },
                      body: JSON.stringify({
                        prompt: aiEventPrompt.trim(),
                        lang,
                        referenceImages: aiEventRefImages.map((img) => ({ dataUrl: img.dataUrl })),
                      }),
                    });
                    const payload = (await res.json()) as {
                      error?: string;
                      draft?: {
                        title: string;
                        category: EventMemoryItem['category'];
                        description: string;
                        rewardsSummary: string;
                        themeHex: string;
                        bannerUrl?: string;
                        rankPrizes: EventRankPrize[];
                      };
                    };
                    if (!res.ok || !payload.draft) {
                      throw new Error(payload.error || 'Failed to generate event.');
                    }
                    setAiEventDraft({
                      ...payload.draft,
                      eventDate: new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10),
                    });
                  } catch (err) {
                    setAiEventError(err instanceof Error ? err.message : 'Generation failed.');
                  } finally {
                    setAiEventGenerating(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 hover:opacity-95 text-white font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {aiEventGenerating
                    ? t.common.loading
                    : lang === 'ar'
                      ? 'توليد الفعالية بالذكاء الاصطناعي'
                      : 'Generate Event With AI'}
                </span>
              </button>
            </div>

            {aiEventRefImages.length > 0 && (
              <div className="flex items-center gap-2.5 flex-wrap">
                {aiEventRefImages.map((img, idx) => (
                  <div key={`${img.name}_${idx}`} className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-700">
                    <img src={img.dataUrl} alt={img.name} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setAiEventRefImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={t.common.close}
                      className="absolute top-1 end-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {aiEventDraft && (
            <div className="rounded-2xl border border-emerald-500/40 bg-slate-50 dark:bg-slate-900/70 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-emerald-500">
                  {lang === 'ar' ? 'معاينة وتعديل الفعالية قبل النشر' : 'Editable Event Draft'}
                </span>
                <input
                  type="color"
                  value={aiEventDraft.themeHex}
                  onChange={(e) =>
                    setAiEventDraft((prev) => (prev ? { ...prev, themeHex: e.target.value } : prev))
                  }
                  title="Theme Color"
                />
              </div>

              {aiEventDraft.bannerUrl && (
                <img
                  src={aiEventDraft.bannerUrl}
                  alt={aiEventDraft.title}
                  className="w-full h-40 object-cover rounded-xl border border-slate-200 dark:border-slate-800"
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  value={aiEventDraft.title}
                  onChange={(e) =>
                    setAiEventDraft((prev) => (prev ? { ...prev, title: e.target.value } : prev))
                  }
                  className="sm:col-span-2 py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold"
                />
                <input
                  type="date"
                  value={aiEventDraft.eventDate}
                  onChange={(e) =>
                    setAiEventDraft((prev) => (prev ? { ...prev, eventDate: e.target.value } : prev))
                  }
                  className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </div>

              <textarea
                rows={2}
                value={aiEventDraft.description}
                onChange={(e) =>
                  setAiEventDraft((prev) => (prev ? { ...prev, description: e.target.value } : prev))
                }
                className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />

              <input
                value={aiEventDraft.rewardsSummary}
                onChange={(e) =>
                  setAiEventDraft((prev) => (prev ? { ...prev, rewardsSummary: e.target.value } : prev))
                }
                placeholder={lang === 'ar' ? 'ملخص الجوائز...' : 'Rewards summary...'}
                className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />

              {aiEventDraft.rankPrizes.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {aiEventDraft.rankPrizes.map((rp) => (
                    <div
                      key={`${rp.rank}_${rp.label}`}
                      className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                    >
                      <div className="font-bold text-violet-500">{rp.label}</div>
                      <div className="text-slate-500 mt-0.5">
                        {rp.rewardCoins ? `🪙 ${formatLocalizedNumber(rp.rewardCoins, lang)}` : ''}{' '}
                        {rp.badgeOrFrame ? `· ${rp.badgeOrFrame}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={aiEventPublishing || !onPublishAiEvent}
                  onClick={async () => {
                    if (!aiEventDraft || !onPublishAiEvent) return;
                    setAiEventPublishing(true);
                    try {
                      const newEv: EventMemoryItem = {
                        id: `ev_ai_${Date.now()}`,
                        creatorUid: currentUserUid || 'owner',
                        creatorName: 'TOMOX Owner',
                        title: aiEventDraft.title.trim(),
                        category: aiEventDraft.category,
                        description: aiEventDraft.description.trim(),
                        eventDate: aiEventDraft.eventDate,
                        ...(aiEventDraft.bannerUrl ? { bannerUrl: aiEventDraft.bannerUrl } : {}),
                        ...(aiEventDraft.rewardsSummary
                          ? { rewardsSummary: aiEventDraft.rewardsSummary.trim() }
                          : {}),
                        ...(aiEventDraft.rankPrizes.length > 0
                          ? { rankPrizes: aiEventDraft.rankPrizes }
                          : {}),
                        themeHex: aiEventDraft.themeHex,
                        aiGenerated: true,
                        privacy: 'public',
                        attendees: currentUserUid ? [currentUserUid] : [],
                        memoriesCount: 0,
                        createdAt: new Date().toISOString(),
                      };
                      await onPublishAiEvent(newEv);
                      setAiEventDraft(null);
                      setAiEventPrompt('');
                      setAiEventRefImages([]);
                      onNotify?.(
                        lang === 'ar'
                          ? 'تم نشر الفعالية بنجاح في صفحة الفعاليات!'
                          : 'Event published live!',
                      );
                    } finally {
                      setAiEventPublishing(false);
                    }
                  }}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {aiEventPublishing
                    ? t.common.loading
                    : lang === 'ar'
                      ? 'نشر الفعالية الآن 🚀'
                      : 'Publish Event Live 🚀'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
