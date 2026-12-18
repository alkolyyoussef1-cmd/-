import React, { useEffect, useRef, useState } from 'react';
import {
  Home,
  Compass,
  PlusSquare,
  MessageSquare,
  User,
  Users,
  Radio,
  Wallet,
  Award,
  Calendar,
  Bell,
  Settings,
  Shield,
  Moon,
  Sun,
  Search,
  X,
  Gift,
  Coins,
  Headphones,
  Crown,
  Bot,
  Phone,
  PhoneOff,
  Video,
} from 'lucide-react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
  logOut,
  sanitizeFirestoreData,
  testFirestoreConnection,
} from './lib/firebase.ts';
import { LANGUAGE_META, TRANSLATIONS, formatLocalizedNumber } from './i18n/index.ts';
import {
  calculateCoinsToEgp,
  calculateEarningsToCoins,
  calculateGiftCommission,
  calculateGiftSendXp,
  calculateRocketProgress,
  calculateWithdrawalAmounts,
  canSendVoiceMessage,
  canTransitionWithdrawalStatus,
  createEmptyInterestProfile,
  DEFAULT_GIFT_XP_PER_1000,
  extractHashtags,
  formatRoomBanRemaining,
  getActiveRoomBan,
  getLevelFromXp,
  getVoiceRoomParticipantCount,
  recordInterestFromPost,
  resolveStaffCapabilityTier,
  totalXpForLevel,
  VOICE_MESSAGE_MIN_LEVEL,
  type StaffCapabilityTier,
} from './lib/tomoxEngine.ts';
import {
  DEFAULT_PLATFORM_CONFIG,
  SEED_EVENTS,
  SEED_FAMILIES,
  SEED_GIFTS,
  SEED_MISSIONS,
  SEED_POSTS,
  SEED_PROFILES,
  SEED_STORIES,
  SEED_VOICE_ROOMS,
  SEED_WEEKLY_WINNERS,
} from './data/seedData.ts';
import type {
  AuditLogItem,
  ChatBubbleItem,
  ChatMessage,
  CommentItem,
  ConversationItem,
  CustomBadgeDefinition,
  EventMemoryItem,
  FamilyCategory,
  FamilyItem,
  FamilyActivityLogEntry,
  FamilyJoinRequest,
  FamilyMemberRecord,
  FamilyRole,
  GiftItem,
  GiftTransaction,
  LanguageCode,
  LevelTierRule,
  MainTab,
  MissionItem,
  NotificationItem,
  PlatformConfig,
  PostFilterPreset,
  PostItem,
  PostKind,
  PostMediaOverlay,
  ReportItem,
  SecondaryView,
  StoryItem,
  SupportTicket,
  ThemeMode,
  TopupOrder,
  UserIdentityOverride,
  UserInterestProfile,
  UserProfile,
  VoiceRoom,
  WalletLedgerEntry,
  WalletState,
  WeeklyWinnerRecord,
  WithdrawalRequest,
  WithdrawalStatus,
} from './types/tomox.ts';
import { AuthScreen, OnboardingWizard } from './components/AuthOnboarding.tsx';
import { FeedView } from './components/FeedView.tsx';
import { ExploreView } from './components/ExploreView.tsx';
import { CreateModal } from './components/CreateModal.tsx';
import { FamiliesView } from './components/FamiliesView.tsx';
import {
  MessagesView,
  type AcceptedIncomingCall,
  type RtcSignalPacket,
  type SendMessageAttachment,
} from './components/MessagesView.tsx';
import { VoiceRoomsView } from './components/VoiceRoomsView.tsx';
import { ChatBubblesStoreView } from './components/ChatBubblesStoreView.tsx';
import { GiftBurstOverlay, GiftModal } from './components/GiftModal.tsx';
import { GiftStoreView } from './components/GiftStoreView.tsx';
import { WalletView } from './components/WalletView.tsx';
import { RechargeView } from './components/RechargeView.tsx';
import { RewardsMissionsView } from './components/RewardsMissionsView.tsx';
import { EventsView } from './components/EventsView.tsx';
import { AccountHubView } from './components/AccountHubView.tsx';
import { ProfileView } from './components/ProfileView.tsx';
import { EditProfileView } from './components/EditProfileView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { SupportHelpView } from './components/SupportHelpView.tsx';
import { NotificationsView } from './components/NotificationsView.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { GlobalSearchModal } from './components/GlobalSearchModal.tsx';
import { TomoxAssistantModal } from './components/TomoxAssistantModal.tsx';
import {
  Level1to14Showcase,
  LevelTierBadge,
  TomoxLogoMark,
  TomoxWordmark,
  UserIdentityBadges,
  VerifiedBadge,
} from './components/TomoxArtwork.tsx';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-slate-950 text-white text-center">
          <div className="max-w-md space-y-4">
            <h1 className="text-xl font-bold">TOMOX</h1>
            <p className="text-sm text-slate-300">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-semibold cursor-pointer"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [lang, setLang] = useState<LanguageCode>('ar');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [publicBrowse, setPublicBrowse] = useState<boolean>(autostart);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState(false);
  const [staffRole, setStaffRole] = useState<StaffCapabilityTier>('user');

  const [mainTab, setMainTab] = useState<MainTab>('home');
  const [secondaryView, setSecondaryView] = useState<SecondaryView>('none');
  const [familyInitialMode, setFamilyInitialMode] = useState<'top20' | 'all' | 'mine' | 'competition'>('top20');
  const [searchOpen, setSearchOpen] = useState(false);
  const [highlightedPostId, setHighlightedPostId] = useState<string | null>(null);
  const [createModalTab, setCreateModalTab] = useState<
    'post' | 'story' | 'poll' | 'family' | 'room' | 'event' | null
  >(null);

  // Core state
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [users, setUsers] = useState<UserProfile[]>(SEED_PROFILES);
  const [selectedProfileUid, setSelectedProfileUid] = useState<string | null>(null);
  const [topPreviewUserUid, setTopPreviewUserUid] = useState<string | null>(null);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [blockedUids, setBlockedUids] = useState<string[]>([]);
  const [currentSessionId] = useState<string>(
    () => `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  );

  const [posts, setPosts] = useState<PostItem[]>(SEED_POSTS);
  const [stories, setStories] = useState<StoryItem[]>(SEED_STORIES);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, CommentItem[]>>({});

  const [families, setFamilies] = useState<FamilyItem[]>(SEED_FAMILIES);
  const [membersByFamily, setMembersByFamily] = useState<Record<string, FamilyMemberRecord[]>>({});
  const [myFamilyIds, setMyFamilyIds] = useState<string[]>([]);
  const [selectedFamilyId, setSelectedFamilyId] = useState<string | null>(null);
  const [weeklyWinners, setWeeklyWinners] = useState<WeeklyWinnerRecord[]>(SEED_WEEKLY_WINNERS);

  const [gifts, setGifts] = useState<GiftItem[]>(SEED_GIFTS);
  const [giftTransactions, setGiftTransactions] = useState<GiftTransaction[]>([]);
  const [giftTarget, setGiftTarget] = useState<{
    recipientUid: string;
    recipientName: string;
    contextType: 'profile' | 'post' | 'voice_room' | 'gift_store';
    contextId: string;
    initialGiftId?: string;
  } | null>(null);
  const [activeGiftBurst, setActiveGiftBurst] = useState<{
    gift: GiftItem;
    senderName: string;
    recipientName: string;
    quantity: number;
  } | null>(null);

  const [effectsEnabled, setEffectsEnabled] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [muteGiftSound, setMuteGiftSound] = useState(false);

  const [wallet, setWallet] = useState<WalletState | null>(null);
  const [ledger, setLedger] = useState<WalletLedgerEntry[]>([]);
  const [topupOrders, setTopupOrders] = useState<TopupOrder[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [config, setConfig] = useState<PlatformConfig>(DEFAULT_PLATFORM_CONFIG);
  const [customBadges, setCustomBadges] = useState<CustomBadgeDefinition[]>([]);
  const [customLevelTiers, setCustomLevelTiers] = useState<LevelTierRule[]>([]);
  const [chatBubbles, setChatBubbles] = useState<ChatBubbleItem[]>([]);
  const [serverBannedUserIds, setServerBannedUserIds] = useState<string[]>([]);
  const [serverBannedPostIds, setServerBannedPostIds] = useState<string[]>([]);

  const [missions, setMissions] = useState<MissionItem[]>(SEED_MISSIONS);
  const [claimedMissionIds, setClaimedMissionIds] = useState<string[]>([]);

  const [voiceRooms, setVoiceRooms] = useState<VoiceRoom[]>(SEED_VOICE_ROOMS);
  const [activeVoiceRoomId, setActiveVoiceRoomId] = useState<string | null>(null);

  const [events, setEvents] = useState<EventMemoryItem[]>(SEED_EVENTS);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [floatingNotif, setFloatingNotif] = useState<NotificationItem | null>(null);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [reportTarget, setReportTarget] = useState<{ type: 'post' | 'user' | 'family' | 'message'; id: string } | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Messaging + WebSocket
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [messagesByConv, setMessagesByConv] = useState<Record<string, ChatMessage[]>>({});
  const [onlineUids, setOnlineUids] = useState<string[]>([]);
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [chatFocusNonce, setChatFocusNonce] = useState(0);
  const [chatFullscreenActive, setChatFullscreenActive] = useState(false);
  const [incomingCall, setIncomingCall] = useState<AcceptedIncomingCall | null>(null);
  const [acceptedIncomingCall, setAcceptedIncomingCall] = useState<AcceptedIncomingCall | null>(null);
  const [rtcSignalQueue, setRtcSignalQueue] = useState<RtcSignalPacket[]>([]);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [interestProfile, setInterestProfile] = useState<UserInterestProfile>(() =>
    createEmptyInterestProfile(),
  );
  const wsRef = useRef<WebSocket | null>(null);
  const mainTabRef = useRef<MainTab>(mainTab);
  mainTabRef.current = mainTab;
  const activeConvIdRef = useRef<string | null>(activeConvId);
  activeConvIdRef.current = activeConvId;
  const chatFullscreenRef = useRef<boolean>(chatFullscreenActive);
  chatFullscreenRef.current = chatFullscreenActive;
  const currentUserUidRef = useRef<string | null>(null);
  currentUserUidRef.current = currentUser?.uid ?? null;
  const usersRef = useRef<UserProfile[]>(users);
  usersRef.current = users;
  const floatingNotifTimerRef = useRef<number | null>(null);

  const t = TRANSLATIONS[lang];

  const showToast = (text: string) => {
    setToastMsg(text);
    setTimeout(() => setToastMsg(null), 3200);
  };

  const showRichPushNotification = (notif: NotificationItem) => {
    setFloatingNotif(notif);
    if (floatingNotifTimerRef.current) {
      window.clearTimeout(floatingNotifTimerRef.current);
    }
    floatingNotifTimerRef.current = window.setTimeout(() => {
      setFloatingNotif(null);
      floatingNotifTimerRef.current = null;
    }, 6000);
  };

  const selectConversationAndClearUnread = (cid: string | null) => {
    setActiveConvId(cid);
    if (cid) {
      setConversations((prev) =>
        prev.map((c) => (c.id === cid ? { ...c, unreadCount: 0 } : c)),
      );
    }
  };

  const applyIdentityOverride = (
    user: UserProfile,
    ov?: UserIdentityOverride | null,
  ): UserProfile => {
    if (!ov) return user;
    const next: UserProfile = {
      ...user,
      ...(typeof ov.isVerified === 'boolean' ? { isVerified: ov.isVerified } : {}),
      ...(Array.isArray(ov.badges) ? { badges: ov.badges } : {}),
      ...(typeof ov.level === 'number' ? { level: ov.level } : {}),
      ...(typeof ov.xp === 'number' ? { xp: ov.xp } : {}),
      ...(ov.role ? { role: ov.role } : {}),
    };
    if (ov.specialId) {
      next.specialId = ov.specialId;
      next.specialIdStyle = ov.specialIdStyle || 'royal_gold';
    } else if ('specialId' in ov) {
      delete next.specialId;
      delete next.specialIdStyle;
    }
    if (ov.customTitle) {
      next.customTitle = ov.customTitle;
      next.customTitleStyle = ov.customTitleStyle || 'owner_crown';
    } else if ('customTitle' in ov) {
      delete next.customTitle;
      delete next.customTitleStyle;
    }
    if (Array.isArray(ov.ownedBubbleIds)) {
      next.ownedBubbleIds = Array.from(new Set([...(next.ownedBubbleIds || []), ...ov.ownedBubbleIds]));
    }
    if (typeof ov.equippedBubbleId === 'string') {
      if (ov.equippedBubbleId) next.equippedBubbleId = ov.equippedBubbleId;
      else delete next.equippedBubbleId;
    }
    return next;
  };

  const mergeLiveUsers = (incoming: UserProfile[], current: UserProfile[]): UserProfile[] => {
    const map = new Map<string, UserProfile>();
    for (const u of current) {
      if (u?.uid) map.set(u.uid, u);
    }
    for (const u of incoming) {
      if (!u?.uid) continue;
      const existing = map.get(u.uid);
      map.set(u.uid, existing ? { ...existing, ...u } : u);
    }
    return Array.from(map.values());
  };

  const syncUserToServer = async (fbUserObj: FirebaseUser, profileObj: UserProfile) => {
    try {
      const token = await fbUserObj.getIdToken();
      const res = await fetch('/api/users/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(profileObj),
      });
      if (!res.ok) return;
      const payload = (await res.json()) as { user?: UserProfile };
      if (payload.user) {
        const synced = payload.user;
        setUsers((prev) => mergeLiveUsers([synced], prev));
        setCurrentUser((prev) => (prev && prev.uid === synced.uid ? { ...prev, ...synced } : prev));
      }
    } catch {
      // Non-fatal fallback
    }
  };

  const syncAdminIdentityToServer = async (
    uid: string,
    payload: {
      isVerified?: boolean;
      specialId?: string | null;
      specialIdStyle?: string;
      customTitle?: string | null;
      customTitleStyle?: string;
      badges?: string[];
      level?: number;
      xp?: number;
      role?: 'user' | 'support' | 'super_admin';
    },
  ) => {
    if (!firebaseUser) return;
    const token = await firebaseUser.getIdToken();
    const res = await fetch('/api/admin/user-identity', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ uid, ...payload }),
    });
    if (!res.ok) {
      throw new Error('Server rejected owner identity update.');
    }
  };

  const reportStaffActionToServer = async (payload: {
    action:
      | 'ban_user'
      | 'unban_user'
      | 'ban_post'
      | 'unban_post'
      | 'delete_post'
      | 'resolve_report'
      | 'support_ticket_update';
    targetId: string;
    targetLabel?: string;
    details?: string;
  }) => {
    if (!firebaseUser) return;
    const token = await firebaseUser.getIdToken();
    const res = await fetch('/api/admin/staff-action', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(errJson?.error || 'Server rejected staff moderation action.');
    }
    const json = (await res.json()) as {
      bannedUserIds?: string[];
      bannedPostIds?: string[];
    };
    if (Array.isArray(json.bannedUserIds)) setServerBannedUserIds(json.bannedUserIds);
    if (Array.isArray(json.bannedPostIds)) setServerBannedPostIds(json.bannedPostIds);
  };

  const mergeWithSeedPosts = (realList: PostItem[], currentList: PostItem[]): PostItem[] => {
    const map = new Map<string, PostItem>();
    for (const p of realList) {
      map.set(p.id, { ...p, isSeeded: false });
    }
    for (const p of currentList) {
      if (!p.isSeeded && !map.has(p.id)) {
        map.set(p.id, p);
      }
    }
    for (const sp of SEED_POSTS) {
      if (!map.has(sp.id)) {
        map.set(sp.id, sp);
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      if (Boolean(a.isSeeded) !== Boolean(b.isSeeded)) return a.isSeeded ? 1 : -1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  };

  const bumpInterest = (post: PostItem, weight: number = 2) => {
    setInterestProfile((prev) => {
      const next = recordInterestFromPost(prev, post, weight);
      try {
        localStorage.setItem(`tomox_interest_${currentUser?.uid || 'guest'}`, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  // Sync HTML lang, dir, and Tailwind dark class
  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = LANGUAGE_META[lang].dir;
    if (theme === 'dark') {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
  }, [lang, theme]);

  // Startup Firestore probe + public server extensions + live server posts hydration
  useEffect(() => {
    testFirestoreConnection();
    fetch('/api/platform/extensions')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (ext: {
          customBadges?: CustomBadgeDefinition[];
          customLevelTiers?: LevelTierRule[];
          chatBubbles?: ChatBubbleItem[];
          bannedUserIds?: string[];
          bannedPostIds?: string[];
          userIdentityOverrides?: Record<string, UserIdentityOverride>;
        } | null) => {
          if (!ext) return;
          if (Array.isArray(ext.customBadges)) setCustomBadges(ext.customBadges);
          if (Array.isArray(ext.customLevelTiers)) setCustomLevelTiers(ext.customLevelTiers);
          if (Array.isArray(ext.chatBubbles)) setChatBubbles(ext.chatBubbles);
          if (Array.isArray(ext.bannedUserIds)) setServerBannedUserIds(ext.bannedUserIds);
          if (Array.isArray(ext.bannedPostIds)) setServerBannedPostIds(ext.bannedPostIds);
          if (ext.userIdentityOverrides && typeof ext.userIdentityOverrides === 'object') {
            const overrides = ext.userIdentityOverrides;
            setUsers((prev) => prev.map((u) => applyIdentityOverride(u, overrides[u.uid])));
          }
        },
      )
      .catch(() => null);

    fetch('/api/users/live')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { users?: UserProfile[] } | null) => {
        if (Array.isArray(data?.users) && data.users.length > 0) {
          setUsers((prev) => mergeLiveUsers(data.users!, prev));
        }
      })
      .catch(() => null);

    fetch('/api/posts/live')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { posts?: PostItem[]; commentsByPost?: Record<string, CommentItem[]> } | null) => {
        if (data?.posts?.length) {
          setPosts((prev) => mergeWithSeedPosts(data.posts!, prev));
        }
        if (data?.commentsByPost && typeof data.commentsByPost === 'object') {
          setCommentsByPost((prev) => {
            const next = { ...prev };
            for (const [pid, list] of Object.entries(data.commentsByPost!)) {
              const map = new Map<string, CommentItem>();
              for (const c of next[pid] || []) map.set(c.id, c);
              for (const c of list || []) map.set(c.id, c);
              next[pid] = Array.from(map.values()).sort(
                (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
              );
            }
            return next;
          });
        }
      })
      .catch(() => null);

    fetch('/api/voice-rooms/live')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { rooms?: VoiceRoom[] } | null) => {
        if (Array.isArray(data?.rooms) && data.rooms.length > 0) {
          setVoiceRooms((prev) => {
            const map = new Map<string, VoiceRoom>();
            for (const r of data.rooms!) map.set(r.id, r);
            for (const r of prev) {
              if (!map.has(r.id)) map.set(r.id, r);
            }
            return Array.from(map.values()).sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
            );
          });
        }
      })
      .catch(() => null);

    try {
      const saved = localStorage.getItem('tomox_interest_guest');
      if (saved) setInterestProfile(JSON.parse(saved) as UserInterestProfile);
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Auth Readiness Gate & Data Hydrator
  useEffect(() => {
    let postsUnsub: (() => void) | null = null;
    let convsUnsub: (() => void) | null = null;
    let roomsUnsub: (() => void) | null = null;

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (postsUnsub) {
        postsUnsub();
        postsUnsub = null;
      }
      if (convsUnsub) {
        convsUnsub();
        convsUnsub = null;
      }
      if (roomsUnsub) {
        roomsUnsub();
        roomsUnsub = null;
      }
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setCurrentUser(null);
        setWallet(null);
        setNeedsOnboarding(false);
        setIsAuthorizedAdmin(false);
        setStaffRole('user');
        setAuthReady(true);
        return;
      }

      setPublicBrowse(true);
      try {
        // Strict server-side verification for Owner + scoped Staff Roles (super_admin / support)
        const token = await fbUser.getIdToken();
        const verifyRes = await fetch('/api/auth/verify', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
        let adminVerified = false;
        let verifiedStaffRole: StaffCapabilityTier = 'user';
        let verifiedSuperAdmin = false;
        let verifiedSupportStaff = false;
        if (verifyRes.ok) {
          const verified = (await verifyRes.json()) as {
            isOwnerAdmin?: boolean;
            isBootstrappedAdmin?: boolean;
            staffRole?: StaffCapabilityTier;
            isSuperAdmin?: boolean;
            isSupportStaff?: boolean;
          };
          adminVerified = Boolean(verified.isOwnerAdmin ?? verified.isBootstrappedAdmin);
          verifiedStaffRole = verified.staffRole || (adminVerified ? 'owner' : 'user');
          verifiedSuperAdmin = Boolean(verified.isSuperAdmin || adminVerified);
          verifiedSupportStaff = Boolean(verified.isSupportStaff || adminVerified);
        }
        setIsAuthorizedAdmin(adminVerified);
        setStaffRole(verifiedStaffRole);

        const userRef = doc(db, 'users', fbUser.uid);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          setNeedsOnboarding(true);
          setAuthReady(true);
          return;
        }

        const profileData = userSnap.data() as UserProfile;
        setCurrentUser(profileData);
        setNeedsOnboarding(false);
        void syncUserToServer(fbUser, profileData);

        const walletSnap = await getDoc(doc(db, 'wallets', fbUser.uid));
        if (walletSnap.exists()) {
          setWallet(walletSnap.data() as WalletState);
        }

        // Load bounded live collections + durable server inbox & live users
        const [
          postsSnap,
          usersSnap,
          familiesSnap,
          roomsSnap,
          eventsSnap,
          ledgerSnap,
          wdSnap,
          notifSnap,
          claimsSnap,
          giftsSnap,
          topupsSnap,
          ticketsSnap,
          winnersSnap,
          missionsSnap,
          privateSnap,
          liveUsersRes,
          inboxRes,
          srvNotifsRes,
        ] = await Promise.all([
          getDocs(query(collection(db, 'posts'), where('visibility', '==', 'public'), limit(30))),
          getDocs(query(collection(db, 'users'), where('visibility', '==', 'public'), limit(30))),
          getDocs(query(collection(db, 'families'), where('privacy', '==', 'public'), limit(25))),
          getDocs(query(collection(db, 'voiceRooms'), where('privacy', '==', 'public'), limit(20))),
          getDocs(query(collection(db, 'events'), where('privacy', '==', 'public'), limit(20))),
          getDocs(query(collection(db, 'walletLedger'), where('uid', '==', fbUser.uid), limit(40))),
          getDocs(query(collection(db, 'withdrawals'), where('uid', '==', fbUser.uid), limit(20))),
          getDocs(query(collection(db, 'notifications'), where('recipientUid', '==', fbUser.uid), limit(30))),
          getDocs(query(collection(db, 'missionClaims'), where('uid', '==', fbUser.uid), limit(30))),
          getDocs(query(collection(db, 'gifts'), where('available', '==', true), limit(50))).catch(() => null),
          getDocs(query(collection(db, 'topupOrders'), where('uid', '==', fbUser.uid), limit(25))).catch(() => null),
          getDocs(query(collection(db, 'supportTickets'), where('uid', '==', fbUser.uid), limit(25))).catch(() => null),
          getDocs(query(collection(db, 'weeklyWinners'), limit(15))).catch(() => null),
          getDocs(query(collection(db, 'missions'), where('active', '==', true), limit(30))).catch(() => null),
          getDoc(doc(db, 'users', fbUser.uid, 'private', 'settings')).catch(() => null),
          fetch('/api/users/live').catch(() => null),
          fetch('/api/messages/inbox', { headers: { Authorization: `Bearer ${token}` } }).catch(() => null),
          fetch('/api/notifications', { headers: { Authorization: `Bearer ${token}` } }).catch(() => null),
        ]);

        if (!postsSnap.empty) {
          const livePosts = postsSnap.docs.map((d) => d.data() as PostItem);
          setPosts((prev) => mergeWithSeedPosts(livePosts, prev));
        }
        try {
          const savedInterest = localStorage.getItem(`tomox_interest_${fbUser.uid}`);
          if (savedInterest) setInterestProfile(JSON.parse(savedInterest) as UserInterestProfile);
        } catch {
          // Ignore storage errors
        }

        // Real-time Firestore listeners (zero-refresh live posts & conversations)
        postsUnsub = onSnapshot(
          query(collection(db, 'posts'), where('visibility', '==', 'public'), limit(60)),
          (snap) => {
            if (!snap.empty) {
              const livePosts = snap.docs.map((d) => d.data() as PostItem);
              setPosts((prev) => mergeWithSeedPosts(livePosts, prev));
            }
          },
          () => null,
        );

        convsUnsub = onSnapshot(
          query(collection(db, 'conversations'), where('participantIds', 'array-contains', fbUser.uid), limit(30)),
          (snap) => {
            if (!snap.empty) {
              const liveConvs = snap.docs.map((d) => d.data() as ConversationItem);
              setConversations((prev) => {
                const map = new Map<string, ConversationItem>();
                for (const c of liveConvs) map.set(c.id, c);
                for (const c of prev) {
                  if (!map.has(c.id)) map.set(c.id, c);
                }
                return Array.from(map.values()).sort(
                  (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime(),
                );
              });
            }
          },
          () => null,
        );

        roomsUnsub = onSnapshot(
          query(collection(db, 'voiceRooms'), where('privacy', '==', 'public'), limit(30)),
          (snap) => {
            if (!snap.empty) {
              const liveRooms = snap.docs.map((d) => d.data() as VoiceRoom);
              setVoiceRooms((prev) => {
                const map = new Map<string, VoiceRoom>();
                for (const r of liveRooms) map.set(r.id, r);
                for (const r of prev) {
                  if (!map.has(r.id)) map.set(r.id, r);
                }
                return Array.from(map.values()).sort(
                  (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
                );
              });
            }
          },
          () => null,
        );

        const fsUsers = !usersSnap.empty ? usersSnap.docs.map((d) => d.data() as UserProfile) : [];
        let srvUsers: UserProfile[] = [];
        if (liveUsersRes?.ok) {
          const srvPayload = (await liveUsersRes.json().catch(() => null)) as { users?: UserProfile[] } | null;
          if (Array.isArray(srvPayload?.users)) srvUsers = srvPayload.users;
        }
        const mergedUsers = mergeLiveUsers(srvUsers, mergeLiveUsers(fsUsers, []));
        if (mergedUsers.length > 0) {
          setUsers((prev) => mergeLiveUsers(mergedUsers, prev));
          const selfFromServer = mergedUsers.find((u) => u.uid === fbUser.uid);
          if (selfFromServer) {
            setCurrentUser((prev) => (prev ? { ...prev, ...selfFromServer } : prev));
          }
        }

        if (inboxRes?.ok) {
          const inboxPayload = (await inboxRes.json().catch(() => null)) as {
            conversations?: ConversationItem[];
            messagesByConv?: Record<string, ChatMessage[]>;
          } | null;
          if (Array.isArray(inboxPayload?.conversations) && inboxPayload.conversations.length > 0) {
            setConversations((prev) => {
              const map = new Map<string, ConversationItem>();
              for (const c of inboxPayload.conversations!) map.set(c.id, c);
              for (const c of prev) {
                if (!map.has(c.id)) map.set(c.id, c);
              }
              return Array.from(map.values()).sort(
                (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime(),
              );
            });
          }
          if (inboxPayload?.messagesByConv && typeof inboxPayload.messagesByConv === 'object') {
            setMessagesByConv((prev) => {
              const next = { ...prev };
              for (const [cid, list] of Object.entries(inboxPayload.messagesByConv!)) {
                const existing = next[cid] || [];
                const map = new Map<string, ChatMessage>();
                for (const m of existing) map.set(m.id, m);
                for (const m of list) map.set(m.id, m);
                next[cid] = Array.from(map.values()).sort(
                  (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
                );
              }
              return next;
            });
          }
        }
        if (!familiesSnap.empty) {
          const liveFams = familiesSnap.docs.map((d) => d.data() as FamilyItem);
          setFamilies([...liveFams, ...SEED_FAMILIES.filter((sf) => !liveFams.some((lf) => lf.id === sf.id))]);
        }
        if (!roomsSnap.empty) {
          const liveRooms = roomsSnap.docs.map((d) => d.data() as VoiceRoom);
          setVoiceRooms((prev) => {
            const map = new Map<string, VoiceRoom>();
            for (const r of liveRooms) map.set(r.id, r);
            for (const r of prev) {
              if (!map.has(r.id)) map.set(r.id, r);
            }
            return Array.from(map.values()).sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
            );
          });
        }
        if (!eventsSnap.empty) {
          const liveEvents = eventsSnap.docs.map((d) => d.data() as EventMemoryItem);
          setEvents([...liveEvents, ...SEED_EVENTS]);
        }
        if (giftsSnap && !giftsSnap.empty) {
          const liveGifts = giftsSnap.docs.map((d) => d.data() as GiftItem);
          setGifts([
            ...liveGifts,
            ...SEED_GIFTS.filter((sg) => !liveGifts.some((lg) => lg.id === sg.id)),
          ]);
        }
        if (topupsSnap && !topupsSnap.empty) {
          setTopupOrders(topupsSnap.docs.map((d) => d.data() as TopupOrder));
        }
        if (ticketsSnap && !ticketsSnap.empty) {
          setSupportTickets(ticketsSnap.docs.map((d) => d.data() as SupportTicket));
        }
        if (winnersSnap && !winnersSnap.empty) {
          const liveWin = winnersSnap.docs.map((d) => d.data() as WeeklyWinnerRecord);
          setWeeklyWinners([...liveWin, ...SEED_WEEKLY_WINNERS]);
        }
        if (missionsSnap && !missionsSnap.empty) {
          const liveMis = missionsSnap.docs.map((d) => d.data() as MissionItem);
          setMissions([
            ...liveMis,
            ...SEED_MISSIONS.filter((sm) => !liveMis.some((lm) => lm.id === sm.id)),
          ]);
        }
        if (privateSnap?.exists()) {
          const privData = privateSnap.data() as { blockedUids?: string[] };
          if (Array.isArray(privData.blockedUids)) {
            setBlockedUids(privData.blockedUids);
          }
        }
        setLedger(ledgerSnap.docs.map((d) => d.data() as WalletLedgerEntry));
        setWithdrawals(wdSnap.docs.map((d) => d.data() as WithdrawalRequest));
        const fsNotifs = notifSnap.docs.map((d) => d.data() as NotificationItem);
        let srvNotifs: NotificationItem[] = [];
        if (srvNotifsRes?.ok) {
          const notifPayload = (await srvNotifsRes.json().catch(() => null)) as {
            notifications?: NotificationItem[];
          } | null;
          if (Array.isArray(notifPayload?.notifications)) srvNotifs = notifPayload.notifications;
        }
        const notifMap = new Map<string, NotificationItem>();
        for (const n of srvNotifs) notifMap.set(n.id, n);
        for (const n of fsNotifs) notifMap.set(n.id, n);
        setNotifications(
          Array.from(notifMap.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          ),
        );
        setClaimedMissionIds(claimsSnap.docs.map((d) => String(d.data().missionId)));

        const cfgSnap = await getDoc(doc(db, 'platformConfig', 'global')).catch(() => null);
        if (cfgSnap?.exists()) {
          const cfgData = cfgSnap.data() as Partial<PlatformConfig>;
          setConfig({ ...DEFAULT_PLATFORM_CONFIG, ...cfgData });
          if (Array.isArray(cfgData.customBadges) && cfgData.customBadges.length > 0) {
            setCustomBadges(cfgData.customBadges);
          }
          if (Array.isArray(cfgData.customLevelTiers) && cfgData.customLevelTiers.length > 0) {
            setCustomLevelTiers(cfgData.customLevelTiers);
          }
        }

        if (verifiedSuperAdmin) {
          const allReportsSnap = await getDocs(query(collection(db, 'reports'), limit(40))).catch(() => null);
          if (allReportsSnap) setReports(allReportsSnap.docs.map((d) => d.data() as ReportItem));
        }
        if (verifiedSupportStaff) {
          const allTicketsSnap = await getDocs(query(collection(db, 'supportTickets'), limit(40))).catch(() => null);
          if (allTicketsSnap && !allTicketsSnap.empty) {
            setSupportTickets(allTicketsSnap.docs.map((d) => d.data() as SupportTicket));
          }
        }
        if (adminVerified) {
          const [allWdSnap, auditSnap, allTopupsSnap, allGiftTxSnap, allGiftsSnap, srvAuditRes] =
            await Promise.all([
              getDocs(query(collection(db, 'withdrawals'), limit(40))),
              getDocs(query(collection(db, 'auditLogs'), limit(40))),
              getDocs(query(collection(db, 'topupOrders'), limit(40))).catch(() => null),
              getDocs(query(collection(db, 'giftTransactions'), limit(40))).catch(() => null),
              getDocs(query(collection(db, 'gifts'), limit(50))).catch(() => null),
              fetch('/api/admin/audit-logs', { headers: { Authorization: `Bearer ${token}` } }).catch(() => null),
            ]);
          if (!allWdSnap.empty) setWithdrawals(allWdSnap.docs.map((d) => d.data() as WithdrawalRequest));
          let mergedAudits = auditSnap.docs.map((d) => d.data() as AuditLogItem);
          if (srvAuditRes?.ok) {
            const srvPayload = (await srvAuditRes.json()) as { ownerAuditLogs?: AuditLogItem[] };
            if (Array.isArray(srvPayload.ownerAuditLogs)) {
              mergedAudits = [...srvPayload.ownerAuditLogs, ...mergedAudits];
            }
          }
          setAuditLogs(mergedAudits);
          if (allTopupsSnap && !allTopupsSnap.empty) setTopupOrders(allTopupsSnap.docs.map((d) => d.data() as TopupOrder));
          if (allGiftTxSnap && !allGiftTxSnap.empty) setGiftTransactions(allGiftTxSnap.docs.map((d) => d.data() as GiftTransaction));
          if (allGiftsSnap && !allGiftsSnap.empty) {
            const adminGifts = allGiftsSnap.docs.map((d) => d.data() as GiftItem);
            setGifts([...adminGifts, ...SEED_GIFTS.filter((sg) => !adminGifts.some((ag) => ag.id === sg.id))]);
          }
        }
      } catch (err) {
        console.error('Auth hydration error:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return () => {
      if (postsUnsub) postsUnsub();
      if (convsUnsub) convsUnsub();
      if (roomsUnsub) roomsUnsub();
      unsub();
    };
  }, []);

  // Real-time WebSocket lifecycle (live posts for all viewers + real-time chat & WebRTC signaling)
  useEffect(() => {
    if (!currentUser && !publicBrowse) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      if (currentUser) {
        const deviceLabel =
          typeof navigator !== 'undefined'
            ? `${navigator.platform || 'Browser'} · ${navigator.userAgent.slice(0, 32)}`
            : 'Web Client';
        ws.send(
          JSON.stringify({
            type: 'auth:hello',
            uid: currentUser.uid,
            displayName: currentUser.displayName,
            sessionId: currentSessionId,
            deviceLabel,
          }),
        );
      } else {
        ws.send(JSON.stringify({ type: 'guest:subscribe' }));
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data)) as Record<string, unknown>;
        const type = String(data.type || '');

        if (type === 'presence:list' && Array.isArray(data.onlineUids)) {
          setOnlineUids(data.onlineUids.map(String));
        } else if (type === 'post:created' && data.post) {
          const incomingPost = data.post as PostItem;
          setPosts((prev) => mergeWithSeedPosts([incomingPost], prev));
        } else if (type === 'post:updated' && data.post) {
          const updatedPost = data.post as PostItem;
          setPosts((prev) =>
            prev.map((p) => (p.id === updatedPost.id ? { ...updatedPost, isSeeded: false } : p)),
          );
        } else if (type === 'post:deleted' && data.postId) {
          const removedId = String(data.postId);
          setPosts((prev) => prev.filter((p) => p.id !== removedId));
        } else if (type === 'post:comment_added' && data.postId && data.comment) {
          const postId = String(data.postId);
          const incomingComment = data.comment as CommentItem;
          setCommentsByPost((prev) => {
            const existing = prev[postId] || [];
            if (existing.some((c) => c.id === incomingComment.id)) return prev;
            return { ...prev, [postId]: [...existing, incomingComment] };
          });
          setPosts((prev) =>
            prev.map((p) =>
              p.id === postId && incomingComment.authorId !== currentUserUidRef.current
                ? { ...p, commentsCount: Math.max(p.commentsCount, (commentsByPost[postId]?.length || 0) + 1) }
                : p,
            ),
          );
        } else if (type === 'notification:new' && data.notification) {
          const notif = data.notification as NotificationItem;
          setNotifications((prev) => {
            if (prev.some((n) => n.id === notif.id)) return prev;
            return [notif, ...prev].slice(0, 100);
          });
          showRichPushNotification(notif);
        } else if (type === 'bubbles:updated' && Array.isArray(data.chatBubbles)) {
          setChatBubbles(data.chatBubbles as ChatBubbleItem[]);
        } else if (type === 'voice_room:list_updated' && data.room) {
          const incomingRoom = data.room as VoiceRoom;
          setVoiceRooms((prev) => {
            const exists = prev.some((r) => r.id === incomingRoom.id);
            const next = exists
              ? prev.map((r) => (r.id === incomingRoom.id ? incomingRoom : r))
              : [incomingRoom, ...prev];
            return next.sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
            );
          });
        } else if (type === 'voice_room:gift' && data.roomId && Number(data.grossUnits) > 0) {
          const targetRoomId = String(data.roomId);
          const senderUid = String(data.senderUid || '');
          const senderName = String(data.senderName || 'TOMOX');
          const senderAvatar = String(data.senderAvatar || '');
          const grossUnits = Math.max(0, Math.floor(Number(data.grossUnits) || 0));
          if (senderUid && senderUid !== currentUserUidRef.current && grossUnits > 0) {
            setVoiceRooms((prev) =>
              prev.map((room) => {
                if (room.id !== targetRoomId) return room;
                const nextEnergy = (room.rocketEnergy || 0) + grossUnits;
                const rocket = calculateRocketProgress(nextEnergy);
                const prevContribs = Array.isArray(room.contributors) ? room.contributors : [];
                const idx = prevContribs.findIndex((c) => c.uid === senderUid);
                const nextContribs =
                  idx >= 0
                    ? prevContribs.map((c, i) =>
                        i === idx
                          ? { ...c, coins: c.coins + grossUnits, name: senderName, avatarUrl: senderAvatar || c.avatarUrl }
                          : c,
                      )
                    : [...prevContribs, { uid: senderUid, name: senderName, avatarUrl: senderAvatar || undefined, coins: grossUnits }];
                return {
                  ...room,
                  roomScore: (room.roomScore || 0) + grossUnits,
                  rocketEnergy: nextEnergy,
                  rocketLevel: rocket.level,
                  rocketLaunchCount: rocket.launchCount,
                  contributors: nextContribs,
                };
              }),
            );
          }
        } else if (type === 'chat:message' && data.conversationId && data.message) {
          const convId = String(data.conversationId);
          const msg = data.message as ChatMessage;
          const incomingConv = data.conversation as ConversationItem | undefined;
          setMessagesByConv((prev) => {
            const existing = prev[convId] || [];
            if (existing.some((m) => m.id === msg.id)) return prev;
            return { ...prev, [convId]: [...existing, msg] };
          });
          const isCurrentlyOpenActiveChat =
            mainTabRef.current === 'messages' &&
            chatFullscreenRef.current &&
            activeConvIdRef.current === convId;
          setConversations((prev) => {
            const exists = prev.some((c) => c.id === convId);
            if (exists) {
              return prev.map((c) =>
                c.id === convId
                  ? {
                      ...c,
                      lastMessage: msg.text,
                      lastMessageAt: msg.createdAt,
                      unreadCount:
                        msg.senderId !== currentUserUidRef.current && !isCurrentlyOpenActiveChat
                          ? (c.unreadCount || 0) + 1
                          : 0,
                    }
                  : c,
              );
            }
            const fallbackConv: ConversationItem = incomingConv || {
              id: convId,
              isGroup: false,
              title: msg.senderName || String(data.senderName || 'TOMOX'),
              participantIds: [msg.senderId, currentUserUidRef.current || ''],
              participantNames: {
                [msg.senderId]: msg.senderName,
                ...(currentUser ? { [currentUser.uid]: currentUser.displayName } : {}),
              },
              lastMessage: msg.text,
              lastMessageAt: msg.createdAt,
              unreadCount: msg.senderId !== currentUserUidRef.current && !isCurrentlyOpenActiveChat ? 1 : 0,
            };
            return [fallbackConv, ...prev];
          });
          if (msg.senderId !== currentUserUidRef.current && !isCurrentlyOpenActiveChat) {
            const senderObj = usersRef.current.find((u) => u.uid === msg.senderId);
            showRichPushNotification({
              id: `push_dm_${msg.id}`,
              recipientUid: currentUserUidRef.current || '',
              actorUid: msg.senderId,
              actorName: msg.senderName,
              actorAvatar: senderObj?.avatarUrl || '',
              conversationId: convId,
              category: 'message',
              title: msg.senderName || 'TOMOX',
              body: msg.text.slice(0, 90),
              read: false,
              createdAt: msg.createdAt,
            });
          }
        } else if (type === 'user:updated' && data.user) {
          const updatedUser = data.user as UserProfile;
          setUsers((prev) => mergeLiveUsers([updatedUser], prev));
          if (currentUserUidRef.current === updatedUser.uid) {
            setCurrentUser((prev) => (prev ? { ...prev, ...updatedUser } : prev));
          }
        } else if (type === 'identity:updated' && data.uid && data.override) {
          const targetUid = String(data.uid);
          const ov = data.override as UserIdentityOverride;
          setUsers((prev) =>
            prev.map((u) => (u.uid === targetUid ? applyIdentityOverride(u, ov) : u)),
          );
          if (currentUserUidRef.current === targetUid) {
            setCurrentUser((prev) => (prev ? applyIdentityOverride(prev, ov) : prev));
          }
          if (ov.role) {
            if (currentUserUidRef.current === targetUid) {
              setStaffRole(resolveStaffCapabilityTier(ov.role, false));
            }
          }
          if (typeof ov.isVerified === 'boolean' || typeof ov.level === 'number') {
            setPosts((prev) =>
              prev.map((p) =>
                p.authorId === targetUid
                  ? {
                      ...p,
                      ...(typeof ov.isVerified === 'boolean' ? { authorVerified: ov.isVerified } : {}),
                      ...(typeof ov.level === 'number' ? { authorLevel: ov.level } : {}),
                    }
                  : p,
              ),
            );
          }
        } else if (type === 'chat:message_updated' && data.conversationId && data.message) {
          const convId = String(data.conversationId);
          const updatedMsg = data.message as ChatMessage;
          setMessagesByConv((prev) => ({
            ...prev,
            [convId]: (prev[convId] || []).map((m) => (m.id === updatedMsg.id ? updatedMsg : m)),
          }));
        } else if (type === 'chat:typing' && data.conversationId) {
          const convId = String(data.conversationId);
          setTypingUsers((prev) => ({
            ...prev,
            [convId]: data.isTyping ? String(data.displayName || '') : '',
          }));
        } else if (type === 'rtc:call_invite' && data.fromUid && data.offer) {
          setIncomingCall({
            callId: String(data.callId || `call_${Date.now()}`),
            fromUid: String(data.fromUid),
            fromName: String(data.fromName || 'TOMOX Member'),
            mode: data.mode === 'video' ? 'video' : 'voice',
            offer: data.offer as RTCSessionDescriptionInit,
          });
          playGiftChime();
        } else if (
          type === 'rtc:call_accept' ||
          type === 'rtc:call_reject' ||
          type === 'rtc:call_end' ||
          type === 'rtc:offer' ||
          type === 'rtc:answer' ||
          type === 'rtc:ice' ||
          type === 'rtc:peer_offline'
        ) {
          if (type === 'rtc:call_end' || type === 'rtc:call_reject') {
            setIncomingCall(null);
          }
          const packet: RtcSignalPacket = {
            nonce: Date.now() + Math.random(),
            type: type as RtcSignalPacket['type'],
            callId: data.callId ? String(data.callId) : undefined,
            fromUid: data.fromUid ? String(data.fromUid) : undefined,
            fromName: data.fromName ? String(data.fromName) : undefined,
            targetUid: data.targetUid ? String(data.targetUid) : undefined,
            answer: data.answer as RTCSessionDescriptionInit | undefined,
            offer: data.offer as RTCSessionDescriptionInit | undefined,
            candidate: data.candidate as RTCIceCandidateInit | undefined,
          };
          setRtcSignalQueue((prev) => [...prev.slice(-49), packet]);
        } else if (type === 'session:revoked') {
          showToast(
            lang === 'ar'
              ? 'تم إنهاء هذه الجلسة من إعدادات الأمان.'
              : 'This session was signed out remotely.',
          );
          logOut();
        }
      } catch {
        // Ignore malformed packets
      }
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [currentUser?.uid, publicBrowse]);

  const requireSignedIn = (): UserProfile | null => {
    if (!currentUser) {
      setPublicBrowse(false);
      showToast(t.common.signInRequired);
      return null;
    }
    return currentUser;
  };

  // Play soft synthesized chime on confirmed gift (if not muted)
  const playGiftChime = () => {
    if (muteGiftSound || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.25);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.42);
    } catch {
      // Ignore audio blocks
    }
  };

  // Handlers
  const handleCreatePost = async (payload: {
    kind: PostKind;
    content: string;
    mediaUrl?: string;
    mediaType?: 'image' | 'video';
    mediaFilter?: PostFilterPreset;
    mediaOverlay?: PostMediaOverlay;
    visibility: 'public' | 'friends' | 'family';
    pollOptions?: string[];
  }) => {
    const user = requireSignedIn();
    if (!user) return;

    let finalMediaUrl = payload.mediaUrl;
    if (finalMediaUrl && finalMediaUrl.startsWith('data:') && firebaseUser) {
      const token = await firebaseUser.getIdToken();
      const uploadKind = payload.mediaType === 'video' ? 'post_video' : 'post_image';
      const upRes = await fetch('/api/media/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ dataUrl: finalMediaUrl, kind: uploadKind }),
      });
      if (!upRes.ok) {
        const errJson = (await upRes.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errJson?.error || 'Failed to upload post media.');
      }
      const uploaded = (await upRes.json()) as { url: string };
      finalMediaUrl = uploaded.url;
    }

    const id = `post_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newPost: PostItem = {
      id,
      authorId: user.uid,
      authorName: user.displayName,
      authorUsername: user.username,
      ...(user.avatarUrl ? { authorAvatar: user.avatarUrl } : {}),
      authorLevel: user.level,
      kind: payload.kind,
      content: payload.content,
      mediaUrls: finalMediaUrl ? [finalMediaUrl] : [],
      ...(payload.mediaType ? { mediaType: payload.mediaType } : {}),
      ...(payload.mediaFilter && payload.mediaFilter !== 'none' ? { mediaFilter: payload.mediaFilter } : {}),
      ...(payload.mediaOverlay ? { mediaOverlay: payload.mediaOverlay } : {}),
      hashtags: extractHashtags(payload.content),
      ...(payload.pollOptions
        ? { pollOptions: payload.pollOptions.map((label, i) => ({ id: `opt_${i}`, label, votes: 0 })) }
        : {}),
      votedOptionByUser: {},
      visibility: payload.visibility,
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      likedBy: [],
      savedBy: [],
      isSeeded: false,
      createdAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'posts', id), newPost).catch(() => null);
      if (firebaseUser) {
        const token = await firebaseUser.getIdToken();
        await fetch('/api/posts/publish', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(newPost),
        }).catch(() => null);
      }
      setPosts((prev) => mergeWithSeedPosts([newPost], prev));
      bumpInterest(newPost, 2);
      showToast(lang === 'ar' ? 'تم نشر المنشور بنجاح!' : 'Post published live!');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `posts/${id}`);
    }
  };

  const syncPostInteraction = async (
    postId: string,
    mode: 'like' | 'save' | 'comment' | 'share' | 'vote' | 'edit' | 'delete',
    extra?: {
      content?: string;
      optionId?: string;
      targetAuthorUid?: string;
      actorName?: string;
      actorAvatar?: string;
      actorUsername?: string;
      comment?: CommentItem;
    },
  ) => {
    if (!firebaseUser) return;
    const token = await firebaseUser.getIdToken();
    await fetch('/api/posts/interact', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ postId, mode, ...extra }),
    }).catch(() => null);
  };

  const handleLoadPostComments = async (postId: string) => {
    if (postId.startsWith('seed_')) return;
    try {
      const snap = await getDocs(query(collection(db, 'posts', postId, 'comments'), limit(100)));
      if (snap.empty) return;
      const fsComments = snap.docs.map((d) => d.data() as CommentItem);
      setCommentsByPost((prev) => {
        const map = new Map<string, CommentItem>();
        for (const c of prev[postId] || []) map.set(c.id, c);
        for (const c of fsComments) map.set(c.id, c);
        return {
          ...prev,
          [postId]: Array.from(map.values()).sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
          ),
        };
      });
    } catch {
      // Non-fatal fallback
    }
  };

  const handleToggleLike = async (postId: string) => {
    const user = requireSignedIn();
    if (!user) return;
    const target = posts.find((p) => p.id === postId);
    if (!target) return;
    const hasLiked = target.likedBy.includes(user.uid);
    const nextLikedBy = hasLiked
      ? target.likedBy.filter((u) => u !== user.uid)
      : [...target.likedBy, user.uid];
    const nextCount = Math.max(0, target.likesCount + (hasLiked ? -1 : 1));
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, likedBy: nextLikedBy, likesCount: nextCount } : p)),
    );
    if (!hasLiked) bumpInterest(target, 3);
    if (!target.isSeeded) {
      await updateDoc(doc(db, 'posts', postId), { likedBy: nextLikedBy, likesCount: nextCount }).catch(() => null);
      await syncPostInteraction(postId, 'like', {
        targetAuthorUid: target.authorId,
        actorName: user.displayName,
      });
      if (!hasLiked && target.authorId && target.authorId !== user.uid) {
        const notifId = `notif_like_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const notif: NotificationItem = {
          id: notifId,
          recipientUid: target.authorId,
          actorUid: user.uid,
          actorName: user.displayName,
          postId,
          category: 'like',
          title: `${user.displayName} تفاعل مع منشورك`,
          body: target.content.slice(0, 120),
          read: false,
          createdAt: new Date().toISOString(),
        };
        await setDoc(doc(db, 'notifications', notifId), notif).catch(() => null);
      }
    }
  };

  const handleToggleSave = async (postId: string) => {
    const user = requireSignedIn();
    if (!user) return;
    const target = posts.find((p) => p.id === postId);
    if (!target) return;
    const hasSaved = target.savedBy.includes(user.uid);
    const nextSaved = hasSaved
      ? target.savedBy.filter((u) => u !== user.uid)
      : [...target.savedBy, user.uid];
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, savedBy: nextSaved } : p)));
    if (!hasSaved) bumpInterest(target, 4);
    if (!target.isSeeded) {
      await updateDoc(doc(db, 'posts', postId), { savedBy: nextSaved }).catch(() => null);
      await syncPostInteraction(postId, 'save');
    }
  };

  const handleVotePoll = async (postId: string, optionId: string) => {
    const user = requireSignedIn();
    if (!user) return;
    const target = posts.find((p) => p.id === postId);
    if (!target?.pollOptions) return;
    if (target.votedOptionByUser?.[user.uid]) return;
    const nextOptions = target.pollOptions.map((o) =>
      o.id === optionId ? { ...o, votes: o.votes + 1 } : o,
    );
    const nextVotesMap = { ...(target.votedOptionByUser || {}), [user.uid]: optionId };
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, pollOptions: nextOptions, votedOptionByUser: nextVotesMap } : p,
      ),
    );
    bumpInterest(target, 3);
    if (!target.isSeeded) {
      await updateDoc(doc(db, 'posts', postId), {
        pollOptions: nextOptions,
        votedOptionByUser: nextVotesMap,
      }).catch(() => null);
      await syncPostInteraction(postId, 'vote', { optionId });
    }
  };

  const handleAddComment = async (postId: string, content: string) => {
    const user = requireSignedIn();
    if (!user) return;
    const cid = `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    const comment: CommentItem = {
      id: cid,
      postId,
      authorId: user.uid,
      authorName: user.displayName,
      authorUsername: user.username,
      authorAvatar: user.avatarUrl || '',
      authorLevel: user.level,
      content,
      createdAt: now,
    };
    setCommentsByPost((prev) => ({ ...prev, [postId]: [...(prev[postId] || []), comment] }));
    const target = posts.find((p) => p.id === postId);
    if (target) {
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, commentsCount: p.commentsCount + 1 } : p)),
      );
      bumpInterest(target, 4);
    }
    if (target && !target.isSeeded) {
      await setDoc(doc(db, 'posts', postId, 'comments', cid), comment).catch(() => null);
      await updateDoc(doc(db, 'posts', postId), { commentsCount: target.commentsCount + 1 }).catch(() => null);
      await syncPostInteraction(postId, 'comment', {
        content,
        targetAuthorUid: target.authorId,
        actorName: user.displayName,
        actorAvatar: user.avatarUrl || '',
        actorUsername: user.username,
        comment,
      });
      if (target.authorId && target.authorId !== user.uid) {
        const notifId = `notif_cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const notif: NotificationItem = {
          id: notifId,
          recipientUid: target.authorId,
          actorUid: user.uid,
          actorName: user.displayName,
          postId,
          category: 'comment',
          title: `${user.displayName} علق على منشورك`,
          body: content.slice(0, 180),
          read: false,
          createdAt: now,
        };
        await setDoc(doc(db, 'notifications', notifId), notif).catch(() => null);
      }
    }
  };

  const handleEditPost = async (postId: string, content: string) => {
    const user = requireSignedIn();
    if (!user || !content.trim()) return;
    const editedAt = new Date().toISOString();
    const hashtags = extractHashtags(content);
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, content, hashtags, editedAt } : p)));
    await updateDoc(doc(db, 'posts', postId), { content, hashtags, editedAt }).catch(() => null);
    await syncPostInteraction(postId, 'edit', { content });
  };

  const handleDeletePost = async (postId: string) => {
    const user = requireSignedIn();
    if (!user) return;
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    await deleteDoc(doc(db, 'posts', postId)).catch(() => null);
    await syncPostInteraction(postId, 'delete');
  };

  const handleSharePost = async (post: PostItem) => {
    const user = requireSignedIn();
    if (!user) return;
    setPosts((prev) =>
      prev.map((p) => (p.id === post.id ? { ...p, sharesCount: p.sharesCount + 1 } : p)),
    );
    bumpInterest(post, 5);
    if (!post.isSeeded) {
      await updateDoc(doc(db, 'posts', post.id), { sharesCount: post.sharesCount + 1 }).catch(() => null);
      await syncPostInteraction(post.id, 'share', {
        targetAuthorUid: post.authorId,
        actorName: user.displayName,
      });
      if (post.authorId && post.authorId !== user.uid) {
        const notifId = `notif_share_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const notif: NotificationItem = {
          id: notifId,
          recipientUid: post.authorId,
          actorUid: user.uid,
          actorName: user.displayName,
          postId: post.id,
          category: 'share',
          title: `${user.displayName} شارك منشورك`,
          body: post.content.slice(0, 120),
          read: false,
          createdAt: new Date().toISOString(),
        };
        await setDoc(doc(db, 'notifications', notifId), notif).catch(() => null);
      }
    }
    showToast(lang === 'ar' ? 'تمت مشاركة المنشور.' : 'Post shared.');
  };

  const handleCreateStory = async (caption: string) => {
    const user = requireSignedIn();
    if (!user) return;
    const id = `story_${Date.now()}`;
    const story: StoryItem = {
      id,
      authorId: user.uid,
      authorName: user.displayName,
      authorAvatar: user.avatarUrl,
      caption,
      accentGradient: 'from-violet-600 to-cyan-500',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 24 * 3600_000).toISOString(),
      viewedBy: [],
    };
    await setDoc(doc(db, 'stories', id), story);
    setStories((prev) => [story, ...prev]);
  };

  const handleCreateFamily = async (payload: {
    name: string;
    description: string;
    category: FamilyCategory;
    privacy: 'public' | 'private' | 'approval_required';
  }) => {
    const user = requireSignedIn();
    if (!user) return;
    const id = `fam_${Date.now()}`;
    const now = new Date().toISOString();
    const fam: FamilyItem = {
      id,
      name: payload.name,
      slug: payload.name.toLowerCase().replace(/[^a-z0-9]+/g, '_') || id,
      category: payload.category,
      isLargeTribe: payload.category === 'tribe',
      description: payload.description,
      country: user.country,
      privacy: payload.privacy,
      logoSymbol: 'crest_lion',
      accentColor: 'violet',
      founderUid: user.uid,
      ownerUid: user.uid,
      memberCount: 1,
      activeMembersWeekly: 1,
      weeklyPoints: 100,
      previousRank: 20,
      currentRank: families.length + 1,
      giftsSentPoints: 0,
      giftsReceivedPoints: 0,
      completedMissionsCount: 0,
      achievements: ['New Family Founded'],
      announcements: [],
      createdAt: now,
      isApproved: true,
    };
    const founderMember: FamilyMemberRecord = {
      uid: user.uid,
      familyId: id,
      displayName: user.displayName,
      username: user.username,
      level: user.level,
      role: 'founder',
      contributionPoints: 100,
      activityPoints: 50,
      giftsSentValue: 0,
      giftsReceivedValue: 0,
      missionsCompleted: 0,
      helpfulScore: 100,
      joinedAt: now,
    };
    await setDoc(doc(db, 'families', id), fam);
    await setDoc(doc(db, 'families', id, 'members', user.uid), founderMember);
    setFamilies((prev) => [fam, ...prev]);
    setMyFamilyIds((prev) => [...prev, id]);
    setMembersByFamily((prev) => ({ ...prev, [id]: [founderMember] }));
  };

  const handleJoinFamily = async (familyId: string) => {
    const user = requireSignedIn();
    if (!user) return;
    if (myFamilyIds.includes(familyId)) return;
    const member: FamilyMemberRecord = {
      uid: user.uid,
      familyId,
      displayName: user.displayName,
      username: user.username,
      level: user.level,
      role: 'member',
      contributionPoints: 25,
      activityPoints: 25,
      giftsSentValue: 0,
      giftsReceivedValue: 0,
      missionsCompleted: 0,
      helpfulScore: 50,
      joinedAt: new Date().toISOString(),
    };
    setMyFamilyIds((prev) => [...prev, familyId]);
    setMembersByFamily((prev) => ({
      ...prev,
      [familyId]: [...(prev[familyId] || []), member],
    }));
    setFamilies((prev) =>
      prev.map((f) => (f.id === familyId ? { ...f, memberCount: f.memberCount + 1 } : f)),
    );
    const targetFam = families.find((f) => f.id === familyId);
    if (targetFam && !targetFam.isSeeded) {
      await setDoc(doc(db, 'families', familyId, 'members', user.uid), member);
    }
  };

  const handleLeaveFamily = async (familyId: string) => {
    const user = requireSignedIn();
    if (!user) return;
    setMyFamilyIds((prev) => prev.filter((id) => id !== familyId));
    setMembersByFamily((prev) => ({
      ...prev,
      [familyId]: (prev[familyId] || []).filter((m) => m.uid !== user.uid),
    }));
    setFamilies((prev) =>
      prev.map((f) => (f.id === familyId ? { ...f, memberCount: Math.max(1, f.memberCount - 1) } : f)),
    );
  };

  const handleRequestJoinFamily = async (familyId: string) => {
    const user = requireSignedIn();
    if (!user) return;
    const reqId = `fjr_${Date.now()}`;
    const newReq: FamilyJoinRequest = {
      id: reqId,
      uid: user.uid,
      displayName: user.displayName,
      username: user.username,
      level: user.level,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    const logItem: FamilyActivityLogEntry = {
      id: `fal_${Date.now()}`,
      actorName: user.displayName,
      action: lang === 'ar' ? 'قدّم طلب انضمام للعائلة' : 'Requested to join the family',
      createdAt: new Date().toISOString(),
    };
    setFamilies((prev) =>
      prev.map((f) =>
        f.id === familyId
          ? {
              ...f,
              joinRequests: [newReq, ...(f.joinRequests || [])],
              activityLog: [logItem, ...(f.activityLog || [])],
            }
          : f,
      ),
    );
    showToast(lang === 'ar' ? 'تم إرسال طلب الانضمام.' : 'Join request sent.');
  };

  const handleResolveJoinRequest = async (
    familyId: string,
    requestId: string,
    decision: 'approved' | 'rejected',
  ) => {
    const user = requireSignedIn();
    if (!user) return;
    const fam = families.find((f) => f.id === familyId);
    const reqItem = fam?.joinRequests?.find((r) => r.id === requestId);
    if (!fam || !reqItem) return;

    const logItem: FamilyActivityLogEntry = {
      id: `fal_${Date.now()}`,
      actorName: user.displayName,
      action:
        decision === 'approved'
          ? `${lang === 'ar' ? 'قبل انضمام' : 'Approved'} ${reqItem.displayName}`
          : `${lang === 'ar' ? 'رفض طلب' : 'Rejected'} ${reqItem.displayName}`,
      createdAt: new Date().toISOString(),
    };

    setFamilies((prev) =>
      prev.map((f) =>
        f.id === familyId
          ? {
              ...f,
              memberCount: decision === 'approved' ? f.memberCount + 1 : f.memberCount,
              joinRequests: (f.joinRequests || []).map((r) =>
                r.id === requestId ? { ...r, status: decision } : r,
              ),
              activityLog: [logItem, ...(f.activityLog || [])],
            }
          : f,
      ),
    );

    if (decision === 'approved') {
      const newMember: FamilyMemberRecord = {
        uid: reqItem.uid,
        familyId,
        displayName: reqItem.displayName,
        username: reqItem.username,
        level: reqItem.level,
        role: 'member',
        contributionPoints: 25,
        activityPoints: 25,
        giftsSentValue: 0,
        giftsReceivedValue: 0,
        missionsCompleted: 0,
        helpfulScore: 50,
        joinedAt: new Date().toISOString(),
      };
      setMembersByFamily((prev) => ({
        ...prev,
        [familyId]: [...(prev[familyId] || []), newMember],
      }));
    }
  };

  const handleUpdateFamilyMedia = async (
    familyId: string,
    updates: { avatarUrl?: string; bannerUrl?: string },
  ) => {
    setFamilies((prev) => prev.map((f) => (f.id === familyId ? { ...f, ...updates } : f)));
    const target = families.find((f) => f.id === familyId);
    if (target && !target.isSeeded) {
      await updateDoc(doc(db, 'families', familyId), updates).catch(() => null);
    }
    showToast(t.settings.savedSuccess);
  };

  const handleConfirmSendGift = async (payload: {
    gift: GiftItem;
    quantity: number;
    recipientUid: string;
    recipientName: string;
    contextType: 'profile' | 'post' | 'voice_room' | 'gift_store';
    contextId: string;
  }) => {
    const user = requireSignedIn();
    if (!user || !wallet) return;

    const split = calculateGiftCommission(
      payload.gift.priceUnits,
      payload.quantity,
      config.commissionRatePercent,
    );
    const totalAvailable = wallet.rechargeBalance + wallet.rewardsBalance;
    if (totalAvailable < split.grossUnits) {
      throw new Error(t.gifts.insufficientBalance);
    }

    const txId = `gtx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    const giftName = lang === 'ar' ? payload.gift.nameAr : payload.gift.nameEn;

    const tx: GiftTransaction = {
      id: txId,
      senderUid: user.uid,
      senderName: user.displayName,
      recipientUid: payload.recipientUid,
      recipientName: payload.recipientName,
      contextType: payload.contextType,
      contextId: payload.contextId,
      giftId: payload.gift.id,
      giftName,
      quantity: payload.quantity,
      grossUnits: split.grossUnits,
      commissionRate: split.commissionRatePercent,
      commissionUnits: split.commissionUnits,
      recipientNetUnits: split.recipientNetUnits,
      status: 'confirmed',
      createdAt: now,
    };

    const ledgerId = `led_${Date.now()}`;
    const ledgerEntry: WalletLedgerEntry = {
      id: ledgerId,
      uid: user.uid,
      type: 'gift_send',
      amount: -split.grossUnits,
      currency: wallet.currency,
      status: 'completed',
      referenceId: txId,
      note: `${giftName} × ${payload.quantity} → ${payload.recipientName}`,
      createdAt: now,
    };

    const isSelfGift = payload.recipientUid === user.uid;
    const rcvLedgerId = `led_rcv_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const rcvLedgerEntry: WalletLedgerEntry = {
      id: rcvLedgerId,
      uid: payload.recipientUid,
      type: 'gift_receive',
      amount: split.recipientNetUnits,
      currency: wallet.currency,
      status: 'completed',
      referenceId: txId,
      note: `${giftName} × ${payload.quantity} ← ${user.displayName}`,
      createdAt: now,
    };

    const giftXpCalc = calculateGiftSendXp(
      user.giftsSentProgressUnits || 0,
      payload.quantity,
      config.giftXpPer1000 ?? DEFAULT_GIFT_XP_PER_1000,
    );
    const nextXp = user.xp + giftXpCalc.xpAwarded;
    const nextLevelInfo = getLevelFromXp(nextXp);
    const nextTotalGiftsSent = (user.giftsSentCountTotal || 0) + payload.quantity;

    try {
      await runTransaction(db, async (transaction) => {
        const senderWalletRef = doc(db, 'wallets', user.uid);
        const senderUserRef = doc(db, 'users', user.uid);
        const recipientWalletRef = !isSelfGift ? doc(db, 'wallets', payload.recipientUid) : null;

        const senderSnap = await transaction.get(senderWalletRef);
        const recipientSnap = recipientWalletRef ? await transaction.get(recipientWalletRef) : null;

        if (!senderSnap.exists()) throw new Error('Wallet not found');
        const w = senderSnap.data() as WalletState;
        const spendable = w.rechargeBalance + w.rewardsBalance;
        if (spendable < split.grossUnits) throw new Error(t.gifts.insufficientBalance);

        const deductFromRecharge = Math.min(w.rechargeBalance, split.grossUnits);
        const deductFromRewards = split.grossUnits - deductFromRecharge;

        transaction.update(senderWalletRef, {
          rechargeBalance: w.rechargeBalance - deductFromRecharge,
          rewardsBalance: w.rewardsBalance - deductFromRewards,
          updatedAt: now,
        });
        transaction.update(senderUserRef, {
          xp: nextXp,
          level: nextLevelInfo.level,
          tierName: nextLevelInfo.tierKey,
          giftsSentProgressUnits: giftXpCalc.nextProgressUnits,
          giftsSentCountTotal: nextTotalGiftsSent,
          updatedAt: now,
        });
        if (recipientWalletRef && recipientSnap?.exists()) {
          const rw = recipientSnap.data() as WalletState;
          transaction.update(recipientWalletRef, {
            availableEarnings: (rw.availableEarnings || 0) + split.recipientNetUnits,
            updatedAt: now,
          });
          transaction.set(doc(db, 'walletLedger', rcvLedgerId), rcvLedgerEntry);
        }
        transaction.set(doc(db, 'giftTransactions', txId), tx);
        transaction.set(doc(db, 'walletLedger', ledgerId), ledgerEntry);
      });

      // Update local state ONLY after server transaction confirmation
      const deductRecharge = Math.min(wallet.rechargeBalance, split.grossUnits);
      const deductRewards = split.grossUnits - deductRecharge;
      setWallet({
        ...wallet,
        rechargeBalance: wallet.rechargeBalance - deductRecharge,
        rewardsBalance: wallet.rewardsBalance - deductRewards,
        updatedAt: now,
      });
      const updatedUser: UserProfile = {
        ...user,
        xp: nextXp,
        level: nextLevelInfo.level,
        tierName: nextLevelInfo.tierKey,
        giftsSentProgressUnits: giftXpCalc.nextProgressUnits,
        giftsSentCountTotal: nextTotalGiftsSent,
        updatedAt: now,
      };
      setCurrentUser(updatedUser);
      setUsers((prev) => prev.map((u) => (u.uid === user.uid ? updatedUser : u)));
      setPosts((prev) =>
        prev.map((p) => (p.authorId === user.uid ? { ...p, authorLevel: updatedUser.level } : p)),
      );
      setGiftTransactions((prev) => [tx, ...prev]);
      setLedger((prev) => [ledgerEntry, ...prev]);
      showToast(
        giftXpCalc.xpAwarded > 0
          ? `${t.gifts.sentSuccess} (+${giftXpCalc.xpAwarded} XP · LV ${nextLevelInfo.level})`
          : t.gifts.sentSuccess,
      );

      if (!isSelfGift) {
        const giftNotifId = `notif_gift_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const giftNotif: NotificationItem = {
          id: giftNotifId,
          recipientUid: payload.recipientUid,
          actorUid: user.uid,
          actorName: user.displayName,
          actorAvatar: user.avatarUrl || '',
          targetView: 'wallet',
          category: 'gift',
          title: `🎁 ${user.displayName} أرسل لك ${giftName} × ${payload.quantity}`,
          body: `+${formatLocalizedNumber(split.recipientNetUnits, lang)} ${lang === 'ar' ? 'أرباح متاحة في محفظتك' : 'earnings added to wallet'}`,
          read: false,
          createdAt: now,
        };
        await setDoc(doc(db, 'notifications', giftNotifId), giftNotif).catch(() => null);
      }

      if (effectsEnabled && payload.contextType !== 'voice_room') {
        setActiveGiftBurst({
          gift: payload.gift,
          senderName: user.displayName,
          recipientName: payload.recipientName,
          quantity: payload.quantity,
        });
        playGiftChime();
        setTimeout(() => setActiveGiftBurst(null), 2700);
      }

      if (payload.contextType === 'voice_room') {
        const room = voiceRooms.find((r) => r.id === payload.contextId);
        if (room) {
          const nextEnergy = (room.rocketEnergy || 0) + split.grossUnits;
          const rocket = calculateRocketProgress(nextEnergy);
          const prevContribs = Array.isArray(room.contributors) ? room.contributors : [];
          const existingIdx = prevContribs.findIndex((c) => c.uid === user.uid);
          const nextContribs =
            existingIdx >= 0
              ? prevContribs.map((c, i) => {
                  if (i !== existingIdx) return c;
                  const resolvedAvatar =
                    user.avatarUrl && user.avatarUrl.length <= 512
                      ? user.avatarUrl
                      : c.avatarUrl && c.avatarUrl.length <= 512
                        ? c.avatarUrl
                        : undefined;
                  return {
                    uid: c.uid,
                    name: user.displayName,
                    ...(resolvedAvatar ? { avatarUrl: resolvedAvatar } : {}),
                    coins: c.coins + split.grossUnits,
                  };
                })
              : [
                  ...prevContribs,
                  {
                    uid: user.uid,
                    name: user.displayName,
                    ...(user.avatarUrl && user.avatarUrl.length <= 512 ? { avatarUrl: user.avatarUrl } : {}),
                    coins: split.grossUnits,
                  },
                ];
          const updatedRoom: VoiceRoom = {
            ...room,
            roomScore: Math.round((room.roomScore || 0) + split.grossUnits),
            rocketEnergy: Math.round(nextEnergy),
            rocketLevel: rocket.level,
            rocketLaunchCount: rocket.launchCount,
            contributors: nextContribs,
          };
          setVoiceRooms((prev) => prev.map((r) => (r.id === updatedRoom.id ? updatedRoom : r)));
          if (!room.isSeeded) {
            await updateDoc(
              doc(db, 'voiceRooms', room.id),
              sanitizeFirestoreData({
                roomScore: updatedRoom.roomScore,
                rocketEnergy: updatedRoom.rocketEnergy,
                rocketLevel: updatedRoom.rocketLevel,
                rocketLaunchCount: updatedRoom.rocketLaunchCount,
                contributors: nextContribs,
              }),
            ).catch(() => null);
            void syncVoiceRoomToServer(updatedRoom);
          }
        }
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({
              type: 'voice_room:gift',
              roomId: payload.contextId,
              senderUid: user.uid,
              senderName: user.displayName,
              giftId: payload.gift.id,
              giftName,
              quantity: payload.quantity,
              grossUnits: split.grossUnits,
              senderAvatar: user.avatarUrl || '',
              imageUrl: payload.gift.imageUrl || '',
              animationUrl: payload.gift.animationUrl || '',
              theme: payload.gift.theme,
            }),
          );
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `giftTransactions/${txId}`);
    }
  };

  const handleConvertEarningsToCoins = async (earningsAmount: number) => {
    const user = requireSignedIn();
    if (!user || !wallet) return;
    const calc = calculateEarningsToCoins(earningsAmount, wallet.availableEarnings);
    if (!calc.valid) {
      if (calc.reason === 'exceeds_max') {
        throw new Error(t.wallet.convertMaxHint);
      }
      if (calc.reason === 'insufficient_balance') {
        throw new Error(t.gifts.insufficientBalance);
      }
      throw new Error(t.wallet.convertRateHint);
    }

    const now = new Date().toISOString();
    const convRefId = `cnv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const outLedgerId = `led_cnvo_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const inLedgerId = `led_cnvi_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;

    const outEntry: WalletLedgerEntry = {
      id: outLedgerId,
      uid: user.uid,
      type: 'earnings_convert_out',
      amount: -calc.inputEarnings,
      currency: wallet.currency,
      status: 'completed',
      referenceId: convRefId,
      note: `Convert ${formatLocalizedNumber(calc.inputEarnings, lang)} earnings (40%)`,
      createdAt: now,
    };
    const inEntry: WalletLedgerEntry = {
      id: inLedgerId,
      uid: user.uid,
      type: 'earnings_convert_in',
      amount: calc.outputCoins,
      currency: wallet.currency,
      status: 'completed',
      referenceId: convRefId,
      note: `+${formatLocalizedNumber(calc.outputCoins, lang)} coins from earnings`,
      createdAt: now,
    };

    let updatedWalletState: WalletState | null = null;
    await runTransaction(db, async (transaction) => {
      const walletRef = doc(db, 'wallets', user.uid);
      const snap = await transaction.get(walletRef);
      if (!snap.exists()) throw new Error('Wallet not found');
      const w = snap.data() as WalletState;
      const liveCalc = calculateEarningsToCoins(calc.inputEarnings, w.availableEarnings);
      if (!liveCalc.valid) {
        throw new Error(
          liveCalc.reason === 'insufficient_balance'
            ? t.gifts.insufficientBalance
            : t.wallet.convertMaxHint,
        );
      }
      const nextAvailable = w.availableEarnings - liveCalc.inputEarnings;
      const nextRecharge = w.rechargeBalance + liveCalc.outputCoins;
      updatedWalletState = {
        ...w,
        availableEarnings: nextAvailable,
        rechargeBalance: nextRecharge,
        updatedAt: now,
      };
      transaction.update(walletRef, {
        availableEarnings: nextAvailable,
        rechargeBalance: nextRecharge,
        updatedAt: now,
      });
      transaction.set(doc(db, 'walletLedger', outLedgerId), outEntry);
      transaction.set(doc(db, 'walletLedger', inLedgerId), inEntry);
    });

    if (updatedWalletState) {
      setWallet(updatedWalletState);
    } else {
      setWallet({
        ...wallet,
        availableEarnings: wallet.availableEarnings - calc.inputEarnings,
        rechargeBalance: wallet.rechargeBalance + calc.outputCoins,
        updatedAt: now,
      });
    }
    setLedger((prev) => [inEntry, outEntry, ...prev]);
    showToast(`${t.wallet.convertSuccess} (+${formatLocalizedNumber(calc.outputCoins, lang)})`);
  };

  const handleSubmitWithdrawal = async (payload: {
    method: WithdrawalRequest['method'];
    destinationMasked: string;
    amountUnits: number;
  }) => {
    const user = requireSignedIn();
    if (!user || !wallet) return;
    const amounts = calculateWithdrawalAmounts(payload.amountUnits, config.withdrawalFeePercent);
    const id = `wd_${Date.now()}`;
    const now = new Date().toISOString();
    const request: WithdrawalRequest = {
      id,
      uid: user.uid,
      username: user.username,
      method: payload.method,
      destinationMasked: payload.destinationMasked,
      amountUnits: amounts.amountUnits,
      feeUnits: amounts.feeUnits,
      netUnits: amounts.netUnits,
      status: 'submitted',
      createdAt: now,
      updatedAt: now,
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'withdrawals', id), request);
    batch.update(doc(db, 'wallets', user.uid), {
      availableEarnings: Math.max(0, wallet.availableEarnings - amounts.amountUnits),
      updatedAt: now,
    });
    await batch.commit();
    setWithdrawals((prev) => [request, ...prev]);
    setWallet({ ...wallet, availableEarnings: Math.max(0, wallet.availableEarnings - amounts.amountUnits) });
  };

  const handleCancelWithdrawal = async (id: string) => {
    const user = requireSignedIn();
    if (!user || !wallet) return;
    const target = withdrawals.find((w) => w.id === id);
    if (!target || !canTransitionWithdrawalStatus(target.status, 'cancelled')) return;
    const now = new Date().toISOString();
    await updateDoc(doc(db, 'withdrawals', id), { status: 'cancelled', updatedAt: now });
    await updateDoc(doc(db, 'wallets', user.uid), {
      availableEarnings: wallet.availableEarnings + target.amountUnits,
      updatedAt: now,
    });
    setWithdrawals((prev) => prev.map((w) => (w.id === id ? { ...w, status: 'cancelled' } : w)));
    setWallet({ ...wallet, availableEarnings: wallet.availableEarnings + target.amountUnits });
  };

  const handleClaimMission = async (mission: MissionItem) => {
    const user = requireSignedIn();
    if (!user || !wallet) return;
    if (claimedMissionIds.includes(mission.id)) return;
    const claimId = `mc_${user.uid}_${mission.id}`;
    const now = new Date().toISOString();
    const nextXp = user.xp + mission.xpReward;
    const nextLevel = getLevelFromXp(nextXp);

    const batch = writeBatch(db);
    batch.set(doc(db, 'missionClaims', claimId), {
      id: claimId,
      uid: user.uid,
      missionId: mission.id,
      rewardUnits: mission.rewardUnits,
      claimedAt: now,
    });
    batch.update(doc(db, 'wallets', user.uid), {
      rewardsBalance: wallet.rewardsBalance + mission.rewardUnits,
      updatedAt: now,
    });
    batch.update(doc(db, 'users', user.uid), {
      xp: nextXp,
      level: nextLevel.level,
      tierName: nextLevel.tierKey,
      updatedAt: now,
    });
    await batch.commit();

    setClaimedMissionIds((prev) => [...prev, mission.id]);
    setWallet({ ...wallet, rewardsBalance: wallet.rewardsBalance + mission.rewardUnits });
    setCurrentUser({ ...user, xp: nextXp, level: nextLevel.level, tierName: nextLevel.tierKey });
    showToast(`+${mission.rewardUnits} ${t.common.units} · +${mission.xpReward} XP`);
  };

  const syncVoiceRoomToServer = async (room: VoiceRoom) => {
    try {
      const fbUser = auth.currentUser;
      if (!fbUser) return;
      const token = await fbUser.getIdToken();
      await fetch('/api/voice-rooms/upsert', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(sanitizeFirestoreData(room)),
      });
    } catch {
      // Non-fatal server cache sync
    }
  };

  const handleCreateVoiceRoom = async (payload: {
    title: string;
    topic: string;
    privacy: 'public' | 'private' | 'password';
    coverUrl?: string;
  }) => {
    const user = requireSignedIn();
    if (!user) return;
    const id = `room_${Date.now()}`;
    const numericRoomId = String(100000 + Math.floor(Math.random() * 899999));

    let resolvedCoverUrl: string | undefined;
    const rawCover = payload.coverUrl?.trim() || '';
    if (rawCover.startsWith('data:image/')) {
      const token = await auth.currentUser?.getIdToken().catch(() => null);
      if (token) {
        const upRes = await fetch('/api/media/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ dataUrl: rawCover, kind: 'room_cover' }),
        });
        if (upRes.ok) {
          const upJson = (await upRes.json()) as { url?: string };
          if (upJson.url && upJson.url.length <= 512) {
            resolvedCoverUrl = upJson.url;
          }
        }
      }
    } else if (rawCover && rawCover.length <= 512) {
      resolvedCoverUrl = rawCover;
    }

    const safeHostAvatar =
      user.avatarUrl && user.avatarUrl.length <= 512 ? user.avatarUrl : undefined;

    const room: VoiceRoom = sanitizeFirestoreData({
      id,
      numericRoomId,
      title: payload.title.trim().slice(0, 100),
      topic: payload.topic.trim().slice(0, 80) || 'TOMOX',
      hostUid: user.uid,
      hostName: user.displayName.slice(0, 80),
      ...(safeHostAvatar ? { hostAvatar: safeHostAvatar } : {}),
      ...(resolvedCoverUrl ? { coverUrl: resolvedCoverUrl } : {}),
      privacy: payload.privacy,
      announcement: payload.topic.trim().slice(0, 240),
      seatCount: 13,
      micMode: 'free',
      requireMicApproval: false,
      effectTheme: 'nebula_violet',
      musicPlaying: false,
      roomScore: 0,
      rocketEnergy: 0,
      rocketLevel: 1,
      rocketLaunchCount: 0,
      contributors: [],
      seats: Array.from({ length: 13 }, (_, idx) => ({
        seatIndex: idx,
        occupantUid: idx === 0 ? user.uid : null,
        occupantName: idx === 0 ? user.displayName : null,
        ...(idx === 0 ? { occupantLevel: Math.max(1, Math.min(1000, Math.round(Number(user.level) || 1))) } : {}),
        isMuted: false,
        isLocked: false,
      })),
      listeners: [],
      micRequests: [],
      moderatorUids: [user.uid],
      createdAt: new Date().toISOString(),
    });

    await setDoc(doc(db, 'voiceRooms', id), room);
    setVoiceRooms((prev) => [room, ...prev.filter((r) => r.id !== id)]);
    setActiveVoiceRoomId(id);
    setSecondaryView('voice_rooms');
    void syncVoiceRoomToServer(room);
  };

  const handleUpdateVoiceRoom = async (updated: VoiceRoom) => {
    const { isSeeded: _dropSeedFlag, ...withoutSeed } = updated;
    const cleanRoom = sanitizeFirestoreData({
      ...withoutSeed,
      ...(typeof updated.roomScore === 'number' ? { roomScore: Math.max(0, Math.round(updated.roomScore)) } : {}),
      ...(typeof updated.rocketEnergy === 'number' ? { rocketEnergy: Math.max(0, Math.round(updated.rocketEnergy)) } : {}),
      ...(typeof updated.rocketLevel === 'number'
        ? { rocketLevel: Math.max(1, Math.min(5, Math.round(updated.rocketLevel))) }
        : {}),
      ...(typeof updated.rocketLaunchCount === 'number'
        ? { rocketLaunchCount: Math.max(0, Math.round(updated.rocketLaunchCount)) }
        : {}),
      ...(updated.hostAvatar && updated.hostAvatar.length <= 512 ? { hostAvatar: updated.hostAvatar } : {}),
      ...(updated.coverUrl && updated.coverUrl.length <= 512 ? { coverUrl: updated.coverUrl } : {}),
    }) as VoiceRoom;

    if (cleanRoom.hostAvatar && cleanRoom.hostAvatar.length > 512) {
      delete cleanRoom.hostAvatar;
    }
    if (cleanRoom.coverUrl && cleanRoom.coverUrl.length > 512) {
      delete cleanRoom.coverUrl;
    }

    setVoiceRooms((prev) => prev.map((r) => (r.id === updated.id ? cleanRoom : r)));
    if (!updated.isSeeded) {
      await setDoc(doc(db, 'voiceRooms', updated.id), cleanRoom, { merge: true }).catch(() => null);
      void syncVoiceRoomToServer(cleanRoom);
    }
  };

  const handleSelectOrEnterVoiceRoom = (roomId: string | null) => {
    if (roomId) {
      const target = voiceRooms.find((r) => r.id === roomId);
      if (target && currentUser) {
        const ban = getActiveRoomBan(target, currentUser.uid);
        if (ban) {
          const rem = formatRoomBanRemaining(ban.bannedUntil, lang);
          showToast(
            lang === 'ar'
              ? `أنت مطرود من هذه الغرفة (${rem}).`
              : lang === 'tr'
                ? `Bu odadan çıkarıldınız (${rem}).`
                : `You are banned from this room (${rem}).`,
          );
          return;
        }
      }
      setActiveVoiceRoomId(roomId);
      setSecondaryView('voice_rooms');
      if (currentUser && target) {
        const alreadySeated = target.seats.some((s) => s.occupantUid === currentUser.uid);
        const alreadyListener = target.listeners.some((l) => l.uid === currentUser.uid);
        if (!alreadySeated && !alreadyListener) {
          const nextRoom: VoiceRoom = {
            ...target,
            listeners: [
              ...target.listeners,
              {
                uid: currentUser.uid,
                name: currentUser.displayName,
                level: Math.max(1, Math.min(1000, Math.round(Number(currentUser.level) || 1))),
              },
            ],
          };
          void handleUpdateVoiceRoom(nextRoom);
        }
      }
      return;
    }

    // Leaving active voice room
    if (currentUser && activeVoiceRoomId) {
      const currentRoom = voiceRooms.find((r) => r.id === activeVoiceRoomId);
      if (currentRoom) {
        const hadListener = currentRoom.listeners.some((l) => l.uid === currentUser.uid);
        const hadGuestSeat = currentRoom.seats.some(
          (s) => s.seatIndex !== 0 && s.occupantUid === currentUser.uid,
        );
        if (hadListener || hadGuestSeat) {
          const nextRoom: VoiceRoom = {
            ...currentRoom,
            listeners: currentRoom.listeners.filter((l) => l.uid !== currentUser.uid),
            seats: currentRoom.seats.map((s) => {
              if (s.seatIndex !== 0 && s.occupantUid === currentUser.uid) {
                const { occupantLevel: _omit, ...rest } = s;
                return { ...rest, occupantUid: null, occupantName: null, isMuted: false };
              }
              return s;
            }),
          };
          void handleUpdateVoiceRoom(nextRoom);
        }
      }
    }
    setActiveVoiceRoomId(null);
  };

  const handleCreateEvent = async (payload: {
    title: string;
    description: string;
    eventDate: string;
    category: EventMemoryItem['category'];
  }) => {
    const user = requireSignedIn();
    if (!user) return;
    const id = `ev_${Date.now()}`;
    const ev: EventMemoryItem = {
      id,
      creatorUid: user.uid,
      creatorName: user.displayName,
      title: payload.title,
      category: payload.category,
      description: payload.description,
      eventDate: payload.eventDate,
      privacy: 'public',
      attendees: [user.uid],
      memoriesCount: 0,
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'events', id), ev);
    setEvents((prev) => [ev, ...prev]);
  };

  const handleSendMessage = async (
    convId: string,
    text: string,
    replyTo?: ChatMessage | null,
    attachment?: SendMessageAttachment,
  ) => {
    const user = requireSignedIn();
    if (!user) return;
    if (attachment?.attachmentType === 'voice' && !canSendVoiceMessage(user)) {
      showToast(
        lang === 'ar'
          ? `الرسائل الصوتية متاحة فقط من المستوى ${VOICE_MESSAGE_MIN_LEVEL} فأعلى.`
          : `Voice messages require LV ${VOICE_MESSAGE_MIN_LEVEL}+.`,
      );
      return;
    }

    const equippedBubble = user.equippedBubbleId
      ? chatBubbles.find((b) => b.id === user.equippedBubbleId)
      : undefined;

    const resolvedText =
      text.trim() ||
      (attachment?.attachmentType === 'voice'
        ? '🎤 رسالة صوتية'
        : attachment?.attachmentType === 'video'
          ? '🎬 فيديو'
          : attachment?.attachmentType === 'image'
            ? '📷 صورة'
            : '');
    if (!resolvedText && !attachment?.mediaUrl) return;

    const msg: ChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      conversationId: convId,
      senderId: user.uid,
      senderName: user.displayName,
      text: resolvedText,
      ...(attachment?.attachmentType ? { attachmentType: attachment.attachmentType } : {}),
      ...(attachment?.attachmentLabel ? { attachmentLabel: attachment.attachmentLabel } : {}),
      ...(attachment?.mediaUrl ? { mediaUrl: attachment.mediaUrl } : {}),
      ...(typeof attachment?.durationSec === 'number' ? { durationSec: attachment.durationSec } : {}),
      ...(equippedBubble
        ? {
            bubbleId: equippedBubble.id,
            bubbleImageUrl: equippedBubble.imageUrl,
            bubbleTextColor: equippedBubble.textColor || '#FFFFFF',
          }
        : {}),
      ...(replyTo?.id ? { replyToId: replyTo.id, replyToPreview: replyTo.text.slice(0, 60) } : {}),
      reactions: {},
      readBy: [user.uid],
      createdAt: new Date().toISOString(),
    };
    setMessagesByConv((prev) => ({
      ...prev,
      [convId]: [...(prev[convId] || []), msg],
    }));
    const conv = conversations.find((c) => c.id === convId);
    const updatedConv: ConversationItem | undefined = conv
      ? { ...conv, lastMessage: resolvedText, lastMessageAt: msg.createdAt }
      : undefined;

    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, lastMessage: resolvedText, lastMessageAt: msg.createdAt } : c)),
    );

    if (!convId.startsWith('seed_') && updatedConv) {
      await setDoc(doc(db, 'conversations', convId), updatedConv, { merge: true }).catch(() => null);
      await setDoc(doc(db, 'conversations', convId, 'messages', msg.id), msg).catch(() => null);
      if (firebaseUser) {
        const token = await firebaseUser.getIdToken();
        const sendRes = await fetch('/api/messages/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ conversation: updatedConv, message: msg }),
        }).catch(() => null);
        if (sendRes && sendRes.status === 403) {
          const errJson = (await sendRes.json().catch(() => null)) as { error?: string } | null;
          showToast(errJson?.error || 'Message blocked by server permissions.');
          return;
        }
      }
    }

    if (conv && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'chat:message',
          conversationId: convId,
          recipientIds: conv.participantIds,
          conversation: updatedConv,
          message: msg,
        }),
      );
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = requireSignedIn();
    if (!user || !reportTarget || reportReason.trim().length < 3) return;
    const id = `rep_${Date.now()}`;
    const report: ReportItem = {
      id,
      reporterUid: user.uid,
      targetType: reportTarget.type,
      targetId: reportTarget.id,
      reason: reportReason.trim(),
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'reports', id), report);
    setReports((prev) => [report, ...prev]);
    setReportTarget(null);
    setReportReason('');
    showToast(lang === 'ar' ? 'تم استلام البلاغ للمراجعة.' : 'Report submitted for moderation review.');
  };

  const recordAdminAudit = async (
    action: string,
    targetType: string,
    targetId: string,
    details: string,
  ) => {
    if (!currentUser || !isAuthorizedAdmin || !firebaseUser) return;
    const token = await firebaseUser.getIdToken();
    const res = await fetch('/api/admin/authorize-action', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action, targetType, targetId, details }),
    });
    if (!res.ok) {
      throw new Error('Server rejected admin authorization.');
    }
    const id = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const item: AuditLogItem = {
      id,
      actorUid: currentUser.uid,
      actorEmail: firebaseUser.email || currentUser.username,
      action,
      targetType,
      targetId,
      details,
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'auditLogs', id), item).catch(() => null);
    setAuditLogs((prev) => [item, ...prev]);
  };

  const handleUpdateProfile = async (updates: Partial<UserProfile>) => {
    const user = requireSignedIn();
    if (!user) return;
    const now = new Date().toISOString();
    const next: UserProfile = { ...user, ...updates, updatedAt: now };
    await updateDoc(doc(db, 'users', user.uid), { ...updates, updatedAt: now }).catch(() => null);
    setCurrentUser(next);
    setUsers((prev) => prev.map((u) => (u.uid === user.uid ? next : u)));
    setPosts((prev) =>
      prev.map((p) =>
        p.authorId === user.uid
          ? {
              ...p,
              authorName: next.displayName,
              authorAvatar: next.avatarUrl,
              authorLevel: next.level,
            }
          : p,
      ),
    );
    if (firebaseUser) {
      void syncUserToServer(firebaseUser, next);
    }
    showToast(t.settings.savedSuccess);
  };

  const handleBlockUser = async (uid: string) => {
    const user = requireSignedIn();
    if (!user || uid === user.uid) return;
    const nextBlocked = blockedUids.includes(uid) ? blockedUids : [...blockedUids, uid];
    setBlockedUids(nextBlocked);
    await setDoc(
      doc(db, 'users', user.uid, 'private', 'settings'),
      { uid: user.uid, blockedUids: nextBlocked, updatedAt: new Date().toISOString() },
      { merge: true },
    ).catch(() => null);
    showToast(lang === 'ar' ? 'تم حظر الحساب.' : 'Account blocked.');
  };

  const handleUnblockUser = async (uid: string) => {
    const user = requireSignedIn();
    if (!user) return;
    const nextBlocked = blockedUids.filter((id) => id !== uid);
    setBlockedUids(nextBlocked);
    await setDoc(
      doc(db, 'users', user.uid, 'private', 'settings'),
      { uid: user.uid, blockedUids: nextBlocked, updatedAt: new Date().toISOString() },
      { merge: true },
    ).catch(() => null);
    showToast(lang === 'ar' ? 'تم إلغاء الحظر.' : 'Account unblocked.');
  };

  const canMessageTargetUser = (targetUser: UserProfile): boolean => {
    if (blockedUids.includes(targetUser.uid)) {
      showToast(lang === 'ar' ? 'هذا الحساب محظور.' : 'This account is blocked.');
      return false;
    }
    if (targetUser.whoCanMessage === 'none') {
      showToast(
        lang === 'ar'
          ? 'هذا المستخدم أغلق استقبال الرسائل الخاصة في إعدادات الخصوصية.'
          : 'This user disabled incoming private messages.',
      );
      return false;
    }
    if (targetUser.whoCanMessage === 'friends' && !followingIds.includes(targetUser.uid)) {
      showToast(
        lang === 'ar'
          ? 'الرسائل متاحة للأصدقاء والمتابَعين فقط لهذا الحساب.'
          : 'This user only accepts messages from friends.',
      );
      return false;
    }
    return true;
  };

  const handleOpenDirectChat = async (targetInput: {
    uid: string;
    displayName: string;
    username?: string;
    whoCanMessage?: UserProfile['whoCanMessage'];
  }): Promise<string | null> => {
    const user = requireSignedIn();
    if (!user) return null;
    if (targetInput.uid === user.uid) return null;
    const fullUser = users.find((u) => u.uid === targetInput.uid);
    if (fullUser && !canMessageTargetUser(fullUser)) return null;
    if (!fullUser && blockedUids.includes(targetInput.uid)) {
      showToast(lang === 'ar' ? 'هذا الحساب محظور.' : 'This account is blocked.');
      return null;
    }

    const existing = conversations.find(
      (c) =>
        !c.isGroup &&
        c.participantIds.length === 2 &&
        c.participantIds.includes(targetInput.uid),
    );
    let targetConvId: string;
    if (existing) {
      targetConvId = existing.id;
    } else {
      const pair = [user.uid, targetInput.uid].sort();
      targetConvId = `conv_${pair[0].slice(0, 20)}_${pair[1].slice(0, 20)}`;
      const peerDisplayName = fullUser?.displayName || targetInput.displayName;
      const newConv: ConversationItem = {
        id: targetConvId,
        isGroup: false,
        title: peerDisplayName,
        participantIds: [user.uid, targetInput.uid],
        participantNames: {
          [user.uid]: user.displayName,
          [targetInput.uid]: peerDisplayName,
        },
        lastMessage: '',
        lastMessageAt: new Date().toISOString(),
        unreadCount: 0,
      };
      await setDoc(doc(db, 'conversations', targetConvId), newConv, { merge: true }).catch(() => null);
      setConversations((prev) =>
        prev.some((c) => c.id === targetConvId) ? prev : [newConv, ...prev],
      );
    }

    selectConversationAndClearUnread(targetConvId);
    setChatFocusNonce((n) => n + 1);
    setMainTab('messages');
    setSecondaryView('none');
    return targetConvId;
  };

  const handleInitiateTopup = async (coinsAmount: number) => {
    const user = requireSignedIn();
    const fbUser = firebaseUser;
    if (!user || !fbUser) throw new Error(t.common.signInRequired);
    const idempotencyKey = `idem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const ratePer1000 = config.coinExchangeRateEgpPer1000 || 100;
    const token = await fbUser.getIdToken();
    const res = await fetch('/api/payments/topup/initiate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ coinsAmount, ratePer1000, idempotencyKey }),
    });
    const data = (await res.json()) as {
      liveConfigured?: boolean;
      status?: TopupOrder['status'];
      provider?: TopupOrder['provider'];
      orderQuote?: { coinsAmount: number; totalEgp?: number; egpAmount?: number; ratePer1000: number };
      idempotencyKey?: string;
      checkoutReference?: string;
      message?: string;
      error?: string;
    };
    if (!res.ok) throw new Error(data.error || 'Failed to initiate payment order.');
    const now = new Date().toISOString();
    const fallbackQuote = calculateCoinsToEgp(coinsAmount, ratePer1000);
    const quoteCoins = data.orderQuote?.coinsAmount ?? fallbackQuote.coinsAmount;
    const quoteEgp = data.orderQuote?.totalEgp ?? data.orderQuote?.egpAmount ?? fallbackQuote.totalEgp;
    const quoteRate = data.orderQuote?.ratePer1000 ?? fallbackQuote.ratePer1000;
    const order: TopupOrder = {
      id: `top_${Date.now()}`,
      uid: user.uid,
      username: user.username,
      coinsAmount: quoteCoins,
      egpAmount: quoteEgp,
      ratePer1000: quoteRate,
      provider: data.provider || 'unconfigured',
      status: data.status || 'awaiting_payment',
      idempotencyKey: data.idempotencyKey || idempotencyKey,
      ...(data.checkoutReference ? { providerReference: data.checkoutReference } : {}),
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(doc(db, 'topupOrders', order.id), order);
    setTopupOrders((prev) => [order, ...prev]);
    return {
      order,
      configured: Boolean(data.liveConfigured),
      message: data.message || '',
    };
  };

  const handleSubmitSupportTicket = async (payload: {
    category: SupportTicket['category'];
    subject: string;
    message: string;
  }) => {
    const user = requireSignedIn();
    if (!user) return;
    const now = new Date().toISOString();
    const ticket: SupportTicket = {
      id: `tkt_${Date.now()}`,
      uid: user.uid,
      username: user.username,
      category: payload.category,
      subject: payload.subject,
      message: payload.message,
      status: 'open',
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(doc(db, 'supportTickets', ticket.id), ticket);
    setSupportTickets((prev) => [ticket, ...prev]);
    showToast(lang === 'ar' ? 'تم فتح تذكرة الدعم الفني بنجاح.' : 'Support ticket submitted.');
  };

  const handleBuyBubble = async (bubble: ChatBubbleItem) => {
    const user = requireSignedIn();
    if (!user || !firebaseUser) return;
    const price = Math.max(0, Math.floor(bubble.priceCoins || 0));
    const now = new Date().toISOString();

    if (price > 0) {
      if (!wallet || wallet.rechargeBalance + wallet.rewardsBalance < price) {
        showToast(t.gifts.insufficientBalance);
        return;
      }
      const deductRecharge = Math.min(wallet.rechargeBalance, price);
      const deductRewards = price - deductRecharge;
      const nextWallet: WalletState = {
        ...wallet,
        rechargeBalance: wallet.rechargeBalance - deductRecharge,
        rewardsBalance: wallet.rewardsBalance - deductRewards,
        updatedAt: now,
      };
      await updateDoc(doc(db, 'wallets', user.uid), {
        rechargeBalance: nextWallet.rechargeBalance,
        rewardsBalance: nextWallet.rewardsBalance,
        updatedAt: now,
      }).catch(() => null);
      setWallet(nextWallet);
    }

    const token = await firebaseUser.getIdToken();
    const res = await fetch('/api/bubbles/unlock', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ bubbleId: bubble.id, equip: true }),
    });
    if (!res.ok) {
      const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(errJson?.error || 'Failed to unlock chat bubble.');
    }
    const data = (await res.json()) as { ownedBubbleIds?: string[]; equippedBubbleId?: string };
    const nextOwned = Array.from(new Set([...(user.ownedBubbleIds || []), ...(data.ownedBubbleIds || []), bubble.id]));
    const nextEquipped = data.equippedBubbleId || bubble.id;
    await updateDoc(doc(db, 'users', user.uid), {
      ownedBubbleIds: nextOwned,
      equippedBubbleId: nextEquipped,
      updatedAt: now,
    }).catch(() => null);
    setCurrentUser((prev) =>
      prev ? { ...prev, ownedBubbleIds: nextOwned, equippedBubbleId: nextEquipped, updatedAt: now } : prev,
    );
    setUsers((prev) =>
      prev.map((u) => (u.uid === user.uid ? { ...u, ownedBubbleIds: nextOwned, equippedBubbleId: nextEquipped } : u)),
    );
  };

  const handleEquipBubble = async (bubbleId: string | null) => {
    const user = requireSignedIn();
    if (!user || !firebaseUser) return;
    const now = new Date().toISOString();
    const token = await firebaseUser.getIdToken();
    const res = await fetch('/api/bubbles/equip', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ bubbleId: bubbleId || '' }),
    });
    if (!res.ok) {
      const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(errJson?.error || 'Failed to equip chat bubble.');
    }
    const cleanId = bubbleId || '';
    await updateDoc(doc(db, 'users', user.uid), {
      equippedBubbleId: cleanId,
      updatedAt: now,
    }).catch(() => null);
    setCurrentUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, updatedAt: now };
      if (cleanId) next.equippedBubbleId = cleanId;
      else delete next.equippedBubbleId;
      return next;
    });
    setUsers((prev) =>
      prev.map((u) => (u.uid === user.uid ? { ...u, equippedBubbleId: cleanId || undefined } : u)),
    );
  };

  const handleSaveChatBubble = async (bubble: Partial<ChatBubbleItem>) => {
    if (!firebaseUser) return;
    const token = await firebaseUser.getIdToken();
    const res = await fetch('/api/admin/bubbles', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ mode: 'upsert', bubble }),
    });
    if (!res.ok) {
      const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(errJson?.error || 'Failed to save chat bubble.');
    }
    const data = (await res.json()) as { chatBubbles?: ChatBubbleItem[] };
    if (Array.isArray(data.chatBubbles)) setChatBubbles(data.chatBubbles);
    await recordAdminAudit('save_chat_bubble', 'chatBubbles', bubble.id || 'new', bubble.nameAr || 'Chat Bubble');
    showToast(t.settings.savedSuccess);
  };

  const handleDeleteChatBubble = async (bubbleId: string) => {
    if (!firebaseUser) return;
    const token = await firebaseUser.getIdToken();
    const res = await fetch('/api/admin/bubbles', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ mode: 'delete', bubbleId }),
    });
    if (!res.ok) throw new Error('Failed to delete chat bubble.');
    const data = (await res.json()) as { chatBubbles?: ChatBubbleItem[] };
    if (Array.isArray(data.chatBubbles)) setChatBubbles(data.chatBubbles);
    await recordAdminAudit('delete_chat_bubble', 'chatBubbles', bubbleId, 'Deleted chat bubble');
  };

  const handleGrantChatBubble = async (targetUid: string, bubbleId: string, autoEquip = true) => {
    if (!firebaseUser) return;
    const token = await firebaseUser.getIdToken();
    const res = await fetch('/api/admin/bubbles/grant', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ targetUid, bubbleId, autoEquip }),
    });
    if (!res.ok) {
      const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(errJson?.error || 'Failed to grant chat bubble.');
    }
    const targetUser = users.find((u) => u.uid === targetUid);
    const nextOwned = Array.from(new Set([...(targetUser?.ownedBubbleIds || []), bubbleId]));
    await updateDoc(doc(db, 'users', targetUid), {
      ownedBubbleIds: nextOwned,
      ...(autoEquip ? { equippedBubbleId: bubbleId } : {}),
      updatedAt: new Date().toISOString(),
    }).catch(() => null);
    await recordAdminAudit('grant_chat_bubble', 'users', targetUid, `bubble=${bubbleId}`);
    showToast(t.settings.savedSuccess);
  };

  const handleMarkNotificationsRead = async (notifId?: string) => {
    if (!notifId) {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      if (firebaseUser) {
        const token = await firebaseUser.getIdToken();
        await fetch('/api/notifications/read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ all: true }),
        }).catch(() => null);
      }
      return;
    }
    setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, read: true } : n)));
    await updateDoc(doc(db, 'notifications', notifId), { read: true }).catch(() => null);
    if (firebaseUser) {
      const token = await firebaseUser.getIdToken();
      await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ notifId }),
      }).catch(() => null);
    }
  };

  // Loading Screen
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#060A18] text-white flex flex-col items-center justify-center gap-4">
        <TomoxLogoMark size={56} />
        <TomoxWordmark size="lg" />
        <p className="text-xs text-slate-400">{t.common.loading}</p>
      </div>
    );
  }

  // Auth Screen (if not signed in and not browsing public feed)
  if (!firebaseUser && !publicBrowse) {
    return (
      <AuthScreen
        lang={lang}
        onChangeLang={setLang}
        onBrowsePublic={() => setPublicBrowse(true)}
      />
    );
  }

  // Onboarding Wizard
  if (firebaseUser && needsOnboarding) {
    return (
      <OnboardingWizard
        uid={firebaseUser.uid}
        email={firebaseUser.email || ''}
        initialDisplayName={firebaseUser.displayName || ''}
        initialPhoto={firebaseUser.photoURL || ''}
        lang={lang}
        onChangeLang={setLang}
        onCompleted={(profile, newWallet) => {
          setCurrentUser(profile);
          setWallet(newWallet);
          setUsers((prev) => mergeLiveUsers([profile], prev));
          setNeedsOnboarding(false);
          if (firebaseUser) {
            void syncUserToServer(firebaseUser, profile);
          }
        }}
      />
    );
  }

  // Suspended user gate (owner account cannot be locked out by local state)
  if (
    currentUser &&
    (currentUser.isSuspended || serverBannedUserIds.includes(currentUser.uid)) &&
    !isAuthorizedAdmin
  ) {
    return (
      <div className="min-h-screen bg-[#060A18] text-white flex items-center justify-center p-6 text-center">
        <div className="max-w-md w-full rounded-2xl border border-rose-500/40 bg-[#0C1226] p-6 space-y-4">
          <Shield className="w-10 h-10 text-rose-400 mx-auto" />
          <h1 className="text-lg font-bold">
            {lang === 'ar' ? 'الحساب موقوف حالياً' : 'Account Suspended'}
          </h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            {lang === 'ar'
              ? 'تم تقييد هذا الحساب من قبل إدارة توموكس. يمكنك تسجيل الخروج أو التواصل مع الدعم.'
              : 'This account has been restricted by TOMOX administration. You may sign out to switch accounts.'}
          </p>
          <button
            type="button"
            onClick={() => logOut()}
            className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
          >
            {t.auth.signOut}
          </button>
        </div>
      </div>
    );
  }

  const profileBeingViewed =
    selectedProfileUid
      ? users.find((u) => u.uid === selectedProfileUid) || currentUser
      : currentUser;

  const visibleUsers = users.filter(
    (u) =>
      !u.isSuspended &&
      !serverBannedUserIds.includes(u.uid) &&
      !blockedUids.includes(u.uid),
  );
  const visiblePosts = posts.filter(
    (p) =>
      !p.isBanned &&
      !serverBannedPostIds.includes(p.id) &&
      !blockedUids.includes(p.authorId),
  );
  const resolvedStaffTier: StaffCapabilityTier = resolveStaffCapabilityTier(
    currentUser?.role || staffRole,
    isAuthorizedAdmin,
  );
  const openTicketsCount = supportTickets.filter((tk) => tk.status !== 'resolved').length;
  const unreadMessagesCount = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const navigatePrimary = (tab: MainTab) => {
    setTopPreviewUserUid(null);
    if (tab === 'create') {
      if (!requireSignedIn()) return;
      setCreateModalTab('post');
      return;
    }
    if (tab === 'profile') {
      setSelectedProfileUid(null);
    }
    setSecondaryView('none');
    setMainTab(tab);
  };

  return (
    <AppErrorBoundary>
      <div className="min-h-screen overflow-x-hidden bg-slate-50 dark:bg-[#060A18] text-slate-900 dark:text-slate-100 pb-20 lg:pb-6">
        {/* Top Bar Contract: 3 clean zones */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 border-b border-slate-200 dark:border-slate-800/90 bg-white/90 dark:bg-[#060A18]/90 backdrop-blur-md">
          <div className="max-w-7xl mx-auto h-full px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => navigatePrimary('home')}
              className="flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <TomoxLogoMark size={30} />
              <TomoxWordmark size="md" />
            </button>

            <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
              <button
                type="button"
                onClick={() => navigatePrimary('home')}
                className={`whitespace-nowrap hover:text-violet-500 cursor-pointer ${
                  mainTab === 'home' && secondaryView === 'none' ? 'text-violet-500 font-bold' : ''
                }`}
              >
                {t.nav.home}
              </button>
              <button
                type="button"
                onClick={() => navigatePrimary('explore')}
                className={`whitespace-nowrap hover:text-violet-500 cursor-pointer ${
                  mainTab === 'explore' && secondaryView === 'none' ? 'text-violet-500 font-bold' : ''
                }`}
              >
                {t.nav.explore}
              </button>
              <button
                type="button"
                onClick={() => setSecondaryView('families')}
                className={`whitespace-nowrap hover:text-violet-500 cursor-pointer ${
                  secondaryView === 'families' ? 'text-violet-500 font-bold' : ''
                }`}
              >
                {t.nav.families}
              </button>
              <button
                type="button"
                onClick={() => setSecondaryView('voice_rooms')}
                className={`whitespace-nowrap hover:text-violet-500 cursor-pointer ${
                  secondaryView === 'voice_rooms' ? 'text-violet-500 font-bold' : ''
                }`}
              >
                {t.nav.voiceRooms}
              </button>
              <button
                type="button"
                onClick={() => setSecondaryView('gift_store')}
                className={`whitespace-nowrap hover:text-violet-500 cursor-pointer ${
                  secondaryView === 'gift_store' ? 'text-violet-500 font-bold' : ''
                }`}
              >
                {t.nav.giftStore}
              </button>
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                aria-label={t.common.search}
                title={t.common.search}
                onClick={() => setSearchOpen(true)}
                className="min-h-[36px] min-w-[36px] sm:min-h-[40px] px-2 sm:px-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-violet-500/60 text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Search className="w-4 h-4 text-violet-500" />
                <span className="hidden sm:inline">{t.common.search}</span>
              </button>

              <button
                type="button"
                aria-label={theme === 'dark' ? t.settings.lightMode : t.settings.darkMode}
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="min-h-[36px] min-w-[36px] sm:min-h-[40px] sm:min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-center cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
              </button>

              <button
                type="button"
                aria-label={t.nav.notifications}
                onClick={() => setSecondaryView('notifications')}
                className="min-h-[36px] min-w-[36px] sm:min-h-[40px] sm:min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-center relative cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -end-1 px-1.5 rounded-full bg-violet-600 text-white text-[10px] font-mono">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              {!currentUser && (
                <button
                  type="button"
                  onClick={() => setPublicBrowse(false)}
                  className="px-2.5 sm:px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-[11px] sm:text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  {t.auth.loginAction}
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Responsive Grid (Desktop 1440px Sidebar + Center + Right Rail) */}
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Desktop Left/Start Sidebar */}
          <aside className="hidden lg:block lg:col-span-3 space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-3 space-y-1 sticky top-20">
              {(
                [
                  { id: 'home', icon: Home, label: t.nav.home, action: () => navigatePrimary('home'), active: mainTab === 'home' && secondaryView === 'none' },
                  { id: 'explore', icon: Compass, label: t.nav.explore, action: () => navigatePrimary('explore'), active: mainTab === 'explore' && secondaryView === 'none' },
                  { id: 'messages', icon: MessageSquare, label: t.nav.messages, action: () => navigatePrimary('messages'), active: mainTab === 'messages' && secondaryView === 'none' },
                  { id: 'families', icon: Users, label: t.nav.families, action: () => setSecondaryView('families'), active: secondaryView === 'families' },
                  { id: 'voice_rooms', icon: Radio, label: t.nav.voiceRooms, action: () => setSecondaryView('voice_rooms'), active: secondaryView === 'voice_rooms' },
                  { id: 'gift_store', icon: Gift, label: t.nav.giftStore, action: () => setSecondaryView('gift_store'), active: secondaryView === 'gift_store' },
                  { id: 'bubbles_store', icon: MessageSquare, label: t.nav.bubblesStore, action: () => setSecondaryView('bubbles_store'), active: secondaryView === 'bubbles_store' },
                  { id: 'wallet', icon: Wallet, label: t.nav.wallet, action: () => setSecondaryView('wallet'), active: secondaryView === 'wallet' },
                  { id: 'recharge', icon: Coins, label: t.nav.recharge, action: () => setSecondaryView('recharge'), active: secondaryView === 'recharge' },
                  { id: 'rewards', icon: Award, label: t.nav.rewards, action: () => setSecondaryView('rewards'), active: secondaryView === 'rewards' },
                  { id: 'events', icon: Calendar, label: t.nav.events, action: () => setSecondaryView('events'), active: secondaryView === 'events' },
                  { id: 'level_badges', icon: Crown, label: t.nav.badges, action: () => setSecondaryView('level_badges'), active: secondaryView === 'level_badges' },
                  { id: 'profile', icon: User, label: t.nav.profile, action: () => navigatePrimary('profile'), active: mainTab === 'profile' && (secondaryView === 'none' || secondaryView === 'full_profile' || secondaryView === 'edit_profile') },
                  { id: 'settings', icon: Settings, label: t.nav.settings, action: () => setSecondaryView('settings'), active: secondaryView === 'settings' },
                  { id: 'support', icon: Headphones, label: t.nav.support, action: () => setSecondaryView('support'), active: secondaryView === 'support' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
                  className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    item.active
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900'
                  }`}
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  <span className="truncate flex-1 text-start">{item.label}</span>
                  {item.id === 'messages' && unreadMessagesCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-mono">
                      {unreadMessagesCount}
                    </span>
                  )}
                </button>
              ))}

              {resolvedStaffTier !== 'user' && (
                <button
                  type="button"
                  onClick={() => setSecondaryView('admin')}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    secondaryView === 'admin'
                      ? 'bg-violet-600 text-white'
                      : resolvedStaffTier === 'support'
                        ? 'text-cyan-500 hover:bg-cyan-500/10'
                        : 'text-violet-500 hover:bg-violet-500/10'
                  }`}
                >
                  {resolvedStaffTier === 'support' ? (
                    <Headphones className="w-4 h-4 shrink-0" />
                  ) : (
                    <Shield className="w-4 h-4 shrink-0" />
                  )}
                  <span className="truncate flex-1 text-start">
                    {resolvedStaffTier === 'owner'
                      ? t.nav.admin
                      : resolvedStaffTier === 'super_admin'
                        ? t.admin.roles.super_admin
                        : t.admin.openTicketsBtn}
                  </span>
                  {resolvedStaffTier === 'support' && openTicketsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-cyan-600 text-white text-[10px] font-mono">
                      {openTicketsCount}
                    </span>
                  )}
                </button>
              )}

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => navigatePrimary('create')}
                  className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <PlusSquare className="w-4 h-4" />
                  <span>{t.nav.create}</span>
                </button>
              </div>
            </div>
          </aside>

          {/* Primary Content Column */}
          <main className="lg:col-span-6 min-w-0">
            {secondaryView === 'families' && (
              <FamiliesView
                lang={lang}
                currentUser={currentUser}
                users={visibleUsers}
                customTiers={customLevelTiers}
                families={families}
                membersByFamily={membersByFamily}
                myFamilyIds={myFamilyIds}
                selectedFamilyId={selectedFamilyId}
                initialViewMode={familyInitialMode}
                config={config}
                weeklyWinners={weeklyWinners}
                onSelectFamily={setSelectedFamilyId}
                onJoinFamily={handleJoinFamily}
                onRequestJoinFamily={handleRequestJoinFamily}
                onResolveJoinRequest={handleResolveJoinRequest}
                onLeaveFamily={handleLeaveFamily}
                onUpdateFamilyMedia={handleUpdateFamilyMedia}
                onChangeMemberRole={(familyId, memberUid, role: FamilyRole) => {
                  setMembersByFamily((prev) => ({
                    ...prev,
                    [familyId]: (prev[familyId] || []).map((m) =>
                      m.uid === memberUid ? { ...m, role } : m,
                    ),
                  }));
                }}
                onTransferOwnership={(familyId, newOwnerUid) => {
                  setFamilies((prev) =>
                    prev.map((f) => (f.id === familyId ? { ...f, ownerUid: newOwnerUid } : f)),
                  );
                }}
                onPostAnnouncement={(familyId, text) => {
                  setFamilies((prev) =>
                    prev.map((f) =>
                      f.id === familyId ? { ...f, announcements: [text, ...f.announcements] } : f,
                    ),
                  );
                }}
                onOpenCreateFamily={() => {
                  if (!requireSignedIn()) return;
                  setCreateModalTab('family');
                }}
              />
            )}

            {secondaryView === 'voice_rooms' && (
              <VoiceRoomsView
                lang={lang}
                currentUser={currentUser}
                users={visibleUsers}
                customTiers={customLevelTiers}
                rooms={voiceRooms}
                activeRoomId={activeVoiceRoomId}
                wsRef={wsRef}
                gifts={gifts}
                wallet={wallet}
                chatBubbles={chatBubbles}
                onSelectRoom={handleSelectOrEnterVoiceRoom}
                onCreateRoom={() => {
                  if (!requireSignedIn()) return;
                  setCreateModalTab('room');
                }}
                onUpdateRoom={handleUpdateVoiceRoom}
                onOpenGiftForRoom={(hostUid, hostName, roomId) => {
                  if (!requireSignedIn()) return;
                  setGiftTarget({
                    recipientUid: hostUid,
                    recipientName: hostName,
                    contextType: 'voice_room',
                    contextId: roomId,
                  });
                }}
                onSendRoomGift={async (recipientUid, recipientName, gift, quantity, roomId) => {
                  await handleConfirmSendGift({
                    gift,
                    quantity,
                    recipientUid,
                    recipientName,
                    contextType: 'voice_room',
                    contextId: roomId,
                  });
                }}
                onOpenBubblesStore={() => setSecondaryView('bubbles_store')}
                onOpenWallet={() => setSecondaryView('wallet')}
                onMessageUser={(u) => {
                  void handleOpenDirectChat(u);
                }}
                onViewProfile={(uid) => {
                  if (currentUser && uid === currentUser.uid) {
                    setSelectedProfileUid(null);
                    setSecondaryView('full_profile');
                  } else {
                    setSelectedProfileUid(uid);
                    setMainTab('profile');
                    setSecondaryView('none');
                  }
                }}
                onNotify={showToast}
              />
            )}

            {secondaryView === 'gift_store' && (
              <GiftStoreView
                lang={lang}
                currentUser={currentUser}
                users={users}
                gifts={gifts}
                giftTransactions={giftTransactions}
                wallet={wallet}
                blockedUids={blockedUids}
                onOpenRecharge={() => setSecondaryView('recharge')}
                onSendGiftToRecipient={(gift, recipient) => {
                  if (!requireSignedIn()) return;
                  setGiftTarget({
                    recipientUid: recipient.uid,
                    recipientName: recipient.displayName,
                    contextType: 'gift_store',
                    contextId: gift.id,
                    initialGiftId: gift.id,
                  });
                }}
              />
            )}

            {secondaryView === 'wallet' && (
              <WalletView
                lang={lang}
                currentUserUid={currentUser?.uid}
                wallet={wallet}
                ledger={ledger}
                giftTransactions={giftTransactions}
                topupOrders={topupOrders}
                withdrawals={withdrawals}
                config={config}
                onOpenRecharge={() => setSecondaryView('recharge')}
                onSubmitWithdrawal={handleSubmitWithdrawal}
                onCancelWithdrawal={handleCancelWithdrawal}
                onConvertEarningsToCoins={handleConvertEarningsToCoins}
              />
            )}

            {secondaryView === 'recharge' && (
              <RechargeView
                lang={lang}
                wallet={wallet}
                config={config}
                topupOrders={topupOrders}
                onInitiateTopup={handleInitiateTopup}
              />
            )}

            {secondaryView === 'rewards' && (
              <RewardsMissionsView
                lang={lang}
                currentUser={currentUser}
                missions={missions}
                claimedMissionIds={claimedMissionIds}
                onClaimMission={handleClaimMission}
              />
            )}

            {secondaryView === 'events' && (
              <EventsView
                lang={lang}
                currentUser={currentUser}
                events={events}
                onToggleAttend={(eventId) => {
                  const user = requireSignedIn();
                  if (!user) return;
                  setEvents((prev) =>
                    prev.map((ev) => {
                      if (ev.id !== eventId) return ev;
                      const attending = ev.attendees.includes(user.uid);
                      return {
                        ...ev,
                        attendees: attending
                          ? ev.attendees.filter((id) => id !== user.uid)
                          : [...ev.attendees, user.uid],
                      };
                    }),
                  );
                }}
                onAddMemory={(eventId) => {
                  const user = requireSignedIn();
                  if (!user) return;
                  setEvents((prev) =>
                    prev.map((ev) =>
                      ev.id === eventId ? { ...ev, memoriesCount: ev.memoriesCount + 1 } : ev,
                    ),
                  );
                }}
                onOpenCreateEvent={() => {
                  if (!requireSignedIn()) return;
                  setCreateModalTab('event');
                }}
              />
            )}

            {secondaryView === 'settings' && (
              <SettingsView
                lang={lang}
                theme={theme}
                profile={currentUser}
                users={users}
                blockedUids={blockedUids}
                currentSessionId={currentSessionId}
                reducedMotion={reducedMotion}
                effectsEnabled={effectsEnabled}
                muteGiftSound={muteGiftSound}
                onChangeLang={setLang}
                onChangeTheme={setTheme}
                onToggleReducedMotion={() => setReducedMotion(!reducedMotion)}
                onToggleEffects={() => setEffectsEnabled(!effectsEnabled)}
                onToggleMuteSound={() => setMuteGiftSound(!muteGiftSound)}
                onUnblockUser={handleUnblockUser}
                onSaveProfileSettings={async (updates) => {
                  await handleUpdateProfile(updates);
                }}
                onSignOut={() => logOut()}
                onDeactivateAccount={async () => {
                  if (!currentUser) return;
                  await setDoc(
                    doc(db, 'users', currentUser.uid, 'private', 'settings'),
                    {
                      uid: currentUser.uid,
                      deactivated: true,
                      updatedAt: new Date().toISOString(),
                    },
                    { merge: true },
                  );
                  await logOut();
                }}
              />
            )}

            {secondaryView === 'support' && (
              <SupportHelpView
                lang={lang}
                currentUser={currentUser}
                tickets={supportTickets}
                onSubmitTicket={handleSubmitSupportTicket}
                onOpenAssistant={() => setAssistantOpen(true)}
              />
            )}

            {secondaryView === 'level_badges' && (
              <Level1to14Showcase
                lang={lang}
                customBadges={customBadges}
                customTiers={customLevelTiers}
              />
            )}

            {secondaryView === 'notifications' && (
              <NotificationsView
                lang={lang}
                notifications={notifications}
                onMarkAllRead={() => void handleMarkNotificationsRead()}
                onMarkOneRead={(id) => void handleMarkNotificationsRead(id)}
                onOpenPost={(postId) => {
                  setHighlightedPostId(postId);
                  setMainTab('home');
                  setSecondaryView('none');
                }}
                onOpenConversation={(convId) => {
                  selectConversationAndClearUnread(convId);
                  setChatFocusNonce((n) => n + 1);
                  setMainTab('messages');
                  setSecondaryView('none');
                }}
                onOpenTargetView={(view) => setSecondaryView(view)}
              />
            )}

            {secondaryView === 'bubbles_store' && (
              <ChatBubblesStoreView
                lang={lang}
                currentUser={currentUser}
                wallet={wallet}
                bubbles={chatBubbles}
                customTiers={customLevelTiers}
                onBuyBubble={handleBuyBubble}
                onEquipBubble={handleEquipBubble}
                onSignInPrompt={() => setPublicBrowse(false)}
              />
            )}

            {secondaryView === 'admin' && (
              <AdminDashboard
                lang={lang}
                isAuthorizedAdmin={isAuthorizedAdmin}
                staffTier={resolvedStaffTier}
                currentUserUid={currentUser?.uid}
                users={users}
                posts={posts}
                families={families}
                gifts={gifts}
                giftTransactions={giftTransactions}
                ledger={ledger}
                topupOrders={topupOrders}
                withdrawals={withdrawals}
                missions={missions}
                reports={reports}
                supportTickets={supportTickets}
                weeklyWinners={weeklyWinners}
                auditLogs={auditLogs}
                config={config}
                customBadges={customBadges}
                customLevelTiers={customLevelTiers}
                chatBubbles={chatBubbles}
                onUpdateConfig={async (next) => {
                  await recordAdminAudit(
                    'update_config',
                    'platformConfig',
                    'global',
                    `Rate 1000=${next.coinExchangeRateEgpPer1000} EGP · giftXp=${next.giftXpPer1000 ?? DEFAULT_GIFT_XP_PER_1000}`,
                  );
                  await setDoc(doc(db, 'platformConfig', 'global'), next, { merge: true });
                  setConfig(next);
                  showToast(t.settings.savedSuccess);
                }}
                onSaveGift={async (gift) => {
                  await recordAdminAudit('save_gift', 'gifts', gift.id, `${gift.nameEn} (${gift.priceUnits} coins)`);
                  await setDoc(doc(db, 'gifts', gift.id), gift);
                  setGifts((prev) => {
                    const exists = prev.some((g) => g.id === gift.id);
                    return exists ? prev.map((g) => (g.id === gift.id ? gift : g)) : [gift, ...prev];
                  });
                  showToast(t.settings.savedSuccess);
                }}
                onDeleteGiftSoft={async (giftId) => {
                  const deletedAt = new Date().toISOString();
                  await recordAdminAudit('soft_delete_gift', 'gifts', giftId, 'Soft-deleted gift');
                  await updateDoc(doc(db, 'gifts', giftId), { available: false, deletedAt }).catch(() => null);
                  setGifts((prev) =>
                    prev.map((g) => (g.id === giftId ? { ...g, available: false, deletedAt } : g)),
                  );
                }}
                onToggleGiftAvailability={async (giftId, available) => {
                  await recordAdminAudit('toggle_gift', 'gifts', giftId, `available=${available}`);
                  await updateDoc(doc(db, 'gifts', giftId), { available }).catch(() => null);
                  setGifts((prev) => prev.map((g) => (g.id === giftId ? { ...g, available } : g)));
                }}
                onSaveMission={async (mission) => {
                  await recordAdminAudit('save_mission', 'missions', mission.id, mission.titleEn);
                  await setDoc(doc(db, 'missions', mission.id), mission).catch(() => null);
                  setMissions((prev) => {
                    const exists = prev.some((m) => m.id === mission.id);
                    return exists ? prev.map((m) => (m.id === mission.id ? mission : m)) : [mission, ...prev];
                  });
                }}
                onArchiveWeeklyWinner={async (winner) => {
                  await recordAdminAudit('archive_winner', 'weeklyWinners', winner.id, winner.topFamilyName);
                  await setDoc(doc(db, 'weeklyWinners', winner.id), winner).catch(() => null);
                  setWeeklyWinners((prev) => [winner, ...prev]);
                  showToast(t.settings.savedSuccess);
                }}
                onUpdateFamilyAdmin={async (familyId, updates) => {
                  await recordAdminAudit('update_family', 'families', familyId, JSON.stringify(updates));
                  await updateDoc(doc(db, 'families', familyId), updates).catch(() => null);
                  setFamilies((prev) => prev.map((f) => (f.id === familyId ? { ...f, ...updates } : f)));
                }}
                onReviewWithdrawal={async (id, status, note, paymentRef) => {
                  const target = withdrawals.find((w) => w.id === id);
                  if (!target || !canTransitionWithdrawalStatus(target.status, status)) return;
                  const now = new Date().toISOString();
                  await recordAdminAudit('review_withdrawal', 'withdrawals', id, `${status} ${paymentRef || ''}`);
                  await updateDoc(doc(db, 'withdrawals', id), {
                    status,
                    adminNote: note,
                    ...(paymentRef ? { paymentReference: paymentRef } : {}),
                    updatedAt: now,
                  });
                  setWithdrawals((prev) =>
                    prev.map((w) => (w.id === id ? { ...w, status, adminNote: note } : w)),
                  );
                }}
                onResolveReport={async (id, status, note) => {
                  if (resolvedStaffTier !== 'owner') {
                    await reportStaffActionToServer({
                      action: 'resolve_report',
                      targetId: id,
                      details: `${status} · ${note}`,
                    });
                  } else {
                    await recordAdminAudit('resolve_report', 'reports', id, status);
                  }
                  await updateDoc(doc(db, 'reports', id), { status, resolutionNote: note }).catch(() => null);
                  setReports((prev) =>
                    prev.map((r) => (r.id === id ? { ...r, status, resolutionNote: note } : r)),
                  );
                }}
                onUpdateSupportTicket={async (id, status, adminReply) => {
                  const updatedAt = new Date().toISOString();
                  const ticketObj = supportTickets.find((tk) => tk.id === id);
                  if (resolvedStaffTier !== 'owner') {
                    await reportStaffActionToServer({
                      action: 'support_ticket_update',
                      targetId: id,
                      targetLabel: ticketObj?.subject || id,
                      details: `${status}: ${adminReply}`,
                    });
                  } else {
                    await recordAdminAudit('update_ticket', 'supportTickets', id, status);
                  }
                  await updateDoc(doc(db, 'supportTickets', id), { status, adminReply, updatedAt }).catch(() => null);
                  setSupportTickets((prev) =>
                    prev.map((tk) => (tk.id === id ? { ...tk, status, adminReply, updatedAt } : tk)),
                  );
                  showToast(t.settings.savedSuccess);
                }}
                onToggleUserSuspend={async (uid, suspended) => {
                  if (!firebaseUser) return;
                  const targetObj = users.find((u) => u.uid === uid);
                  if (resolvedStaffTier !== 'owner') {
                    await reportStaffActionToServer({
                      action: suspended ? 'ban_user' : 'unban_user',
                      targetId: uid,
                      targetLabel: targetObj?.displayName || uid,
                      details: suspended ? 'Suspended by Super Admin' : 'Unbanned by Super Admin',
                    });
                  } else {
                    const token = await firebaseUser.getIdToken();
                    const modRes = await fetch('/api/admin/moderation/state', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`,
                      },
                      body: JSON.stringify({ targetType: 'user', targetId: uid, banned: suspended }),
                    });
                    if (!modRes.ok) throw new Error('Server rejected user ban action.');
                    const modJson = (await modRes.json()) as { bannedUserIds?: string[] };
                    if (Array.isArray(modJson.bannedUserIds)) {
                      setServerBannedUserIds(modJson.bannedUserIds);
                    }
                    await recordAdminAudit('toggle_user_suspend', 'users', uid, `suspended=${suspended}`);
                  }
                  await updateDoc(doc(db, 'users', uid), {
                    isSuspended: suspended,
                    updatedAt: new Date().toISOString(),
                  }).catch(() => null);
                  setUsers((prev) =>
                    prev.map((u) => (u.uid === uid ? { ...u, isSuspended: suspended } : u)),
                  );
                  showToast(t.settings.savedSuccess);
                }}
                onToggleUserVerified={async (uid, verified) => {
                  await syncAdminIdentityToServer(uid, { isVerified: verified });
                  await recordAdminAudit('toggle_user_verify', 'users', uid, `verified=${verified}`);
                  await updateDoc(doc(db, 'users', uid), {
                    isVerified: verified,
                    updatedAt: new Date().toISOString(),
                  }).catch(() => null);
                  setUsers((prev) =>
                    prev.map((u) => (u.uid === uid ? { ...u, isVerified: verified } : u)),
                  );
                  if (currentUser?.uid === uid) {
                    setCurrentUser((prev) => (prev ? { ...prev, isVerified: verified } : prev));
                  }
                  setPosts((prev) =>
                    prev.map((p) => (p.authorId === uid ? { ...p, authorVerified: verified } : p)),
                  );
                  showToast(t.settings.savedSuccess);
                }}
                onAdminAdjustUserWallet={async (uid, amountCoins, bucket, note) => {
                  if (!firebaseUser || !isAuthorizedAdmin) return;
                  const cleanAmount = Math.floor(Number(amountCoins) || 0);
                  if (cleanAmount <= 0) return;
                  const now = new Date().toISOString();
                  await recordAdminAudit(
                    'admin_wallet_credit',
                    'wallets',
                    uid,
                    `+${cleanAmount} ${bucket} · ${note || 'Owner credit'}`,
                  );
                  try {
                    const walletRef = doc(db, 'wallets', uid);
                    const snap = await getDoc(walletRef);
                    if (snap.exists()) {
                      const prevData = snap.data() as WalletState;
                      const updated: WalletState = {
                        ...prevData,
                        [bucket]: (prevData[bucket] || 0) + cleanAmount,
                        updatedAt: now,
                      };
                      await updateDoc(walletRef, {
                        [bucket]: updated[bucket],
                        updatedAt: now,
                      });
                      if (uid === currentUser?.uid) setWallet(updated);
                    } else {
                      const created: WalletState = {
                        uid,
                        rechargeBalance: bucket === 'rechargeBalance' ? cleanAmount : 0,
                        availableEarnings: 0,
                        pendingEarnings: 0,
                        rewardsBalance: bucket === 'rewardsBalance' ? cleanAmount : 0,
                        currency: 'TMX',
                        updatedAt: now,
                      };
                      await setDoc(walletRef, created);
                      if (uid === currentUser?.uid) setWallet(created);
                    }
                  } catch {
                    if (uid === currentUser?.uid && wallet) {
                      setWallet({
                        ...wallet,
                        [bucket]: wallet[bucket] + cleanAmount,
                        updatedAt: now,
                      });
                    }
                  }
                  const ledgerId = `led_adm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
                  const ledgerEntry: WalletLedgerEntry = {
                    id: ledgerId,
                    uid,
                    type: 'admin_credit',
                    amount: cleanAmount,
                    currency: 'TMX',
                    status: 'completed',
                    referenceId: `owner_${currentUser?.uid || 'admin'}`,
                    note: note || `Owner credit (${bucket})`,
                    createdAt: now,
                  };
                  await setDoc(doc(db, 'walletLedger', ledgerId), ledgerEntry).catch(() => null);
                  setLedger((prev) => [ledgerEntry, ...prev]);
                  showToast(t.settings.savedSuccess);
                }}
                onAdminUpdateUserLevel={async (uid, targetLevel) => {
                  const clampedLevel = Math.max(1, Math.min(1000, Math.floor(targetLevel)));
                  const xp = totalXpForLevel(clampedLevel);
                  const tierInfo = getLevelFromXp(xp);
                  const now = new Date().toISOString();
                  await syncAdminIdentityToServer(uid, { level: clampedLevel, xp });
                  await recordAdminAudit('admin_update_level', 'users', uid, `LV ${clampedLevel} (${xp} XP)`);
                  await updateDoc(doc(db, 'users', uid), {
                    xp,
                    level: clampedLevel,
                    tierName: tierInfo.tierKey,
                    updatedAt: now,
                  }).catch(() => null);
                  setUsers((prev) =>
                    prev.map((u) =>
                      u.uid === uid
                        ? { ...u, xp, level: clampedLevel, tierName: tierInfo.tierKey, updatedAt: now }
                        : u,
                    ),
                  );
                  if (currentUser?.uid === uid) {
                    setCurrentUser((prev) =>
                      prev ? { ...prev, xp, level: clampedLevel, tierName: tierInfo.tierKey, updatedAt: now } : prev,
                    );
                  }
                  setPosts((prev) =>
                    prev.map((p) => (p.authorId === uid ? { ...p, authorLevel: clampedLevel } : p)),
                  );
                  showToast(t.settings.savedSuccess);
                }}
                onAdminAssignBadge={async (uid, badgeLabel) => {
                  const cleanLabel = badgeLabel.trim().slice(0, 60);
                  if (!cleanLabel) return;
                  const target = users.find((u) => u.uid === uid);
                  const nextBadges = Array.from(new Set([...(target?.badges || []), cleanLabel]));
                  const now = new Date().toISOString();
                  await syncAdminIdentityToServer(uid, { badges: nextBadges });
                  await recordAdminAudit('admin_assign_badge', 'users', uid, cleanLabel);
                  await updateDoc(doc(db, 'users', uid), {
                    badges: nextBadges,
                    updatedAt: now,
                  }).catch(() => null);
                  setUsers((prev) =>
                    prev.map((u) => (u.uid === uid ? { ...u, badges: nextBadges, updatedAt: now } : u)),
                  );
                  if (currentUser?.uid === uid) {
                    setCurrentUser((prev) =>
                      prev ? { ...prev, badges: nextBadges, updatedAt: now } : prev,
                    );
                  }
                  showToast(t.settings.savedSuccess);
                }}
                onAdminRemoveBadge={async (uid, badgeLabel) => {
                  const target = users.find((u) => u.uid === uid);
                  const nextBadges = (target?.badges || []).filter((b) => b !== badgeLabel);
                  const now = new Date().toISOString();
                  await syncAdminIdentityToServer(uid, { badges: nextBadges });
                  await recordAdminAudit('admin_remove_badge', 'users', uid, badgeLabel);
                  await updateDoc(doc(db, 'users', uid), {
                    badges: nextBadges,
                    updatedAt: now,
                  }).catch(() => null);
                  setUsers((prev) =>
                    prev.map((u) => (u.uid === uid ? { ...u, badges: nextBadges, updatedAt: now } : u)),
                  );
                  if (currentUser?.uid === uid) {
                    setCurrentUser((prev) =>
                      prev ? { ...prev, badges: nextBadges, updatedAt: now } : prev,
                    );
                  }
                  showToast(t.settings.savedSuccess);
                }}
                onAdminUpdateUserIdentity={async (uid, payload) => {
                  const now = new Date().toISOString();
                  await syncAdminIdentityToServer(uid, payload);
                  await recordAdminAudit('admin_update_identity', 'users', uid, JSON.stringify(payload));
                  const firestoreUpdates: Record<string, unknown> = { updatedAt: now };
                  if (payload.specialId !== undefined) {
                    firestoreUpdates.specialId = payload.specialId || '';
                    if (payload.specialIdStyle) firestoreUpdates.specialIdStyle = payload.specialIdStyle;
                  }
                  if (payload.customTitle !== undefined) {
                    firestoreUpdates.customTitle = payload.customTitle || '';
                    if (payload.customTitleStyle) firestoreUpdates.customTitleStyle = payload.customTitleStyle;
                  }
                  await updateDoc(doc(db, 'users', uid), firestoreUpdates).catch(() => null);
                  const applyLocalIdentity = (u: UserProfile): UserProfile => {
                    const next: UserProfile = { ...u, updatedAt: now };
                    if (payload.specialId !== undefined) {
                      if (payload.specialId) {
                        next.specialId = payload.specialId;
                        next.specialIdStyle = payload.specialIdStyle || next.specialIdStyle || 'royal_gold';
                      } else {
                        delete next.specialId;
                        delete next.specialIdStyle;
                      }
                    }
                    if (payload.customTitle !== undefined) {
                      if (payload.customTitle) {
                        next.customTitle = payload.customTitle;
                        next.customTitleStyle = payload.customTitleStyle || next.customTitleStyle || 'owner_crown';
                      } else {
                        delete next.customTitle;
                        delete next.customTitleStyle;
                      }
                    }
                    return next;
                  };
                  setUsers((prev) => prev.map((u) => (u.uid === uid ? applyLocalIdentity(u) : u)));
                  if (currentUser?.uid === uid) {
                    setCurrentUser((prev) => (prev ? applyLocalIdentity(prev) : prev));
                  }
                  showToast(t.settings.savedSuccess);
                }}
                onAdminUpdateUserRole={async (uid, role) => {
                  const now = new Date().toISOString();
                  await syncAdminIdentityToServer(uid, { role });
                  await recordAdminAudit('admin_update_role', 'users', uid, `role=${role}`);
                  await updateDoc(doc(db, 'users', uid), { role, updatedAt: now }).catch(() => null);
                  setUsers((prev) =>
                    prev.map((u) => (u.uid === uid ? { ...u, role, updatedAt: now } : u)),
                  );
                  showToast(t.settings.savedSuccess);
                }}
                onPublishAiEvent={async (ev) => {
                  await recordAdminAudit('publish_ai_event', 'events', ev.id, ev.title);
                  await setDoc(doc(db, 'events', ev.id), ev).catch(() => null);
                  setEvents((prev) => [ev, ...prev.filter((e) => e.id !== ev.id)]);
                  setSecondaryView('events');
                }}
                onNotify={showToast}
                onToggleBanPost={async (postId, banned) => {
                  if (!firebaseUser) return;
                  const targetPost = posts.find((p) => p.id === postId);
                  if (resolvedStaffTier !== 'owner') {
                    await reportStaffActionToServer({
                      action: banned ? 'ban_post' : 'unban_post',
                      targetId: postId,
                      targetLabel: targetPost?.authorName || postId,
                      details: banned ? 'Post banned by Super Admin' : 'Post unbanned by Super Admin',
                    });
                  } else {
                    const token = await firebaseUser.getIdToken();
                    const modRes = await fetch('/api/admin/moderation/state', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`,
                      },
                      body: JSON.stringify({ targetType: 'post', targetId: postId, banned }),
                    });
                    if (!modRes.ok) throw new Error('Server rejected post ban action.');
                    const modJson = (await modRes.json()) as { bannedPostIds?: string[] };
                    if (Array.isArray(modJson.bannedPostIds)) {
                      setServerBannedPostIds(modJson.bannedPostIds);
                    }
                    await recordAdminAudit('toggle_ban_post', 'posts', postId, `banned=${banned}`);
                  }
                  await updateDoc(doc(db, 'posts', postId), { isBanned: banned }).catch(() => null);
                  setPosts((prev) =>
                    prev.map((p) => (p.id === postId ? { ...p, isBanned: banned } : p)),
                  );
                  showToast(t.settings.savedSuccess);
                }}
                onDeletePostAdmin={async (postId) => {
                  const targetPost = posts.find((p) => p.id === postId);
                  if (resolvedStaffTier !== 'owner') {
                    await reportStaffActionToServer({
                      action: 'delete_post',
                      targetId: postId,
                      targetLabel: targetPost?.authorName || postId,
                      details: 'Post deleted by Super Admin',
                    });
                  } else {
                    await recordAdminAudit('delete_post_admin', 'posts', postId, 'Deleted post by owner admin');
                  }
                  await deleteDoc(doc(db, 'posts', postId)).catch(() => null);
                  setPosts((prev) => prev.filter((p) => p.id !== postId));
                  setServerBannedPostIds((prev) => prev.filter((id) => id !== postId));
                  showToast(t.settings.savedSuccess);
                }}
                onSaveCustomBadge={async (badge) => {
                  if (!firebaseUser) return;
                  const token = await firebaseUser.getIdToken();
                  const res = await fetch('/api/admin/badges', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({ mode: 'upsert', badge }),
                  });
                  if (!res.ok) throw new Error('Failed to save custom badge on server.');
                  const data = (await res.json()) as { customBadges?: CustomBadgeDefinition[] };
                  const nextList = data.customBadges || [];
                  setCustomBadges(nextList);
                  await setDoc(
                    doc(db, 'platformConfig', 'global'),
                    { customBadges: nextList, updatedAt: new Date().toISOString() },
                    { merge: true },
                  ).catch(() => null);
                  await recordAdminAudit('save_custom_badge', 'customBadges', badge.id, badge.nameAr);
                  showToast(t.settings.savedSuccess);
                }}
                onDeleteCustomBadge={async (badgeId) => {
                  if (!firebaseUser) return;
                  const token = await firebaseUser.getIdToken();
                  const res = await fetch('/api/admin/badges', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({ mode: 'delete', badgeId }),
                  });
                  if (!res.ok) throw new Error('Failed to delete custom badge on server.');
                  const data = (await res.json()) as { customBadges?: CustomBadgeDefinition[] };
                  const nextList = data.customBadges || [];
                  setCustomBadges(nextList);
                  await setDoc(
                    doc(db, 'platformConfig', 'global'),
                    { customBadges: nextList, updatedAt: new Date().toISOString() },
                    { merge: true },
                  ).catch(() => null);
                  await recordAdminAudit('delete_custom_badge', 'customBadges', badgeId, 'Deleted custom badge');
                }}
                onSaveLevelTier={async (tier) => {
                  if (!firebaseUser) return;
                  const token = await firebaseUser.getIdToken();
                  const res = await fetch('/api/admin/levels', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({ mode: 'upsert', tier }),
                  });
                  if (!res.ok) throw new Error('Failed to save level tier on server.');
                  const data = (await res.json()) as { customLevelTiers?: LevelTierRule[] };
                  const nextList = data.customLevelTiers || [];
                  setCustomLevelTiers(nextList);
                  await setDoc(
                    doc(db, 'platformConfig', 'global'),
                    { customLevelTiers: nextList, updatedAt: new Date().toISOString() },
                    { merge: true },
                  ).catch(() => null);
                  await recordAdminAudit(
                    'save_level_tier',
                    'customLevelTiers',
                    tier.id,
                    `LV ${tier.minLevel}-${tier.maxLevel} ${tier.nameAr}`,
                  );
                  showToast(t.settings.savedSuccess);
                }}
                onDeleteLevelTier={async (tierId) => {
                  if (!firebaseUser) return;
                  const token = await firebaseUser.getIdToken();
                  const res = await fetch('/api/admin/levels', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({ mode: 'delete', tierId }),
                  });
                  if (!res.ok) throw new Error('Failed to delete level tier on server.');
                  const data = (await res.json()) as { customLevelTiers?: LevelTierRule[] };
                  const nextList = data.customLevelTiers || [];
                  setCustomLevelTiers(nextList);
                  await setDoc(
                    doc(db, 'platformConfig', 'global'),
                    { customLevelTiers: nextList, updatedAt: new Date().toISOString() },
                    { merge: true },
                  ).catch(() => null);
                  await recordAdminAudit('delete_level_tier', 'customLevelTiers', tierId, 'Deleted level tier');
                }}
                onSaveChatBubble={handleSaveChatBubble}
                onDeleteChatBubble={handleDeleteChatBubble}
                onGrantChatBubble={handleGrantChatBubble}
              />
            )}

            {secondaryView === 'edit_profile' && (
              <EditProfileView
                lang={lang}
                profile={currentUser}
                onBack={() => setSecondaryView('full_profile')}
                onUpdateProfile={handleUpdateProfile}
                onSignInPrompt={() => setPublicBrowse(false)}
              />
            )}

            {secondaryView === 'full_profile' && (
              <ProfileView
                lang={lang}
                profile={currentUser}
                isOwnProfile
                isAdmin={isAuthorizedAdmin}
                isFollowing={false}
                customTiers={customLevelTiers}
                giftXpPer1000={config.giftXpPer1000 || DEFAULT_GIFT_XP_PER_1000}
                posts={posts}
                families={families.filter((f) => myFamilyIds.includes(f.id))}
                giftHistory={giftTransactions}
                onBackToHub={() => {
                  setSelectedProfileUid(null);
                  setMainTab('profile');
                  setSecondaryView('none');
                }}
                onUpdateProfile={handleUpdateProfile}
                onNavigateSecondary={setSecondaryView}
                onToggleFollow={() => {}}
                onStartMessage={() => {}}
                onSendGift={(uid, name) => {
                  if (!requireSignedIn()) return;
                  setGiftTarget({
                    recipientUid: uid,
                    recipientName: name,
                    contextType: 'profile',
                    contextId: uid,
                  });
                }}
                onBlockUser={handleBlockUser}
                onReportUser={(uid) => {
                  if (!requireSignedIn()) return;
                  setReportTarget({ type: 'user', id: uid });
                }}
                onSignOut={() => logOut()}
                onSignInPrompt={() => setPublicBrowse(false)}
              />
            )}

            {secondaryView === 'none' && mainTab === 'home' && (
              <FeedView
                lang={lang}
                currentUser={currentUser}
                users={visibleUsers}
                posts={visiblePosts}
                stories={stories}
                commentsByPost={commentsByPost}
                followingIds={followingIds}
                customTiers={customLevelTiers}
                interestProfile={interestProfile}
                highlightedPostId={highlightedPostId}
                onToggleLike={handleToggleLike}
                onToggleSave={handleToggleSave}
                onVotePoll={handleVotePoll}
                onAddComment={handleAddComment}
                onExpandComments={handleLoadPostComments}
                onEditPost={handleEditPost}
                onDeletePost={handleDeletePost}
                onSharePost={handleSharePost}
                onTagClick={(tag) => {
                  const dummy = {
                    id: `tag_${tag}`,
                    authorId: 'tag',
                    authorName: 'tag',
                    authorUsername: 'tag',
                    authorLevel: 1,
                    kind: 'text' as const,
                    content: `#${tag}`,
                    mediaUrls: [],
                    hashtags: [tag],
                    visibility: 'public' as const,
                    likesCount: 0,
                    commentsCount: 0,
                    sharesCount: 0,
                    likedBy: [],
                    savedBy: [],
                    createdAt: new Date().toISOString(),
                  };
                  bumpInterest(dummy, 3);
                }}
                onOpenGiftForTarget={(uid, name, contextType, contextId) => {
                  if (!requireSignedIn()) return;
                  setGiftTarget({ recipientUid: uid, recipientName: name, contextType, contextId });
                }}
                onOpenReport={(type, id) => {
                  if (!requireSignedIn()) return;
                  setReportTarget({ type, id });
                }}
                onOpenCreate={(tab) => {
                  if (!requireSignedIn()) return;
                  setCreateModalTab(tab || 'post');
                }}
                onSelectProfile={(uid) => {
                  setTopPreviewUserUid(uid);
                }}
              />
            )}

            {secondaryView === 'none' && mainTab === 'explore' && (
              <ExploreView
                lang={lang}
                users={visibleUsers}
                posts={visiblePosts}
                families={families}
                voiceRooms={voiceRooms}
                events={events}
                followingIds={followingIds}
                customTiers={customLevelTiers}
                onToggleFollow={(uid) => {
                  if (!requireSignedIn()) return;
                  setFollowingIds((prev) =>
                    prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid],
                  );
                }}
                onSelectProfile={(uid) => {
                  setTopPreviewUserUid(uid);
                }}
                onMessageUser={(u) => {
                  void handleOpenDirectChat(u);
                }}
                onOpenFamily={(famId) => {
                  setSelectedFamilyId(famId);
                  setSecondaryView('families');
                }}
                onJoinVoiceRoom={(roomId) => handleSelectOrEnterVoiceRoom(roomId)}
                onOpenEvents={() => setSecondaryView('events')}
              />
            )}

            {secondaryView === 'none' && mainTab === 'messages' && (
              <MessagesView
                lang={lang}
                currentUser={currentUser}
                users={visibleUsers}
                conversations={conversations}
                activeConvId={activeConvId}
                chatFocusNonce={chatFocusNonce}
                messagesByConv={messagesByConv}
                onlineUids={onlineUids}
                typingUsers={typingUsers}
                wsRef={wsRef}
                onOpenProfile={(uid) => {
                  if (currentUser && uid === currentUser.uid) {
                    setSelectedProfileUid(null);
                    setSecondaryView('full_profile');
                  } else {
                    setSelectedProfileUid(uid);
                    setMainTab('profile');
                    setSecondaryView('none');
                  }
                }}
                onOpenAssistant={() => setAssistantOpen(true)}
                rtcSignals={rtcSignalQueue}
                onAckRtcSignals={(nonces) => {
                  if (nonces.length > 0) {
                    setRtcSignalQueue((prev) => prev.filter((p) => !nonces.includes(p.nonce)));
                  }
                }}
                customTiers={customLevelTiers}
                chatBubbles={chatBubbles}
                acceptedIncomingCall={acceptedIncomingCall}
                onConsumeIncomingCall={() => setAcceptedIncomingCall(null)}
                onSelectConvId={selectConversationAndClearUnread}
                onFullscreenChatChange={setChatFullscreenActive}
                onSyncMessages={(convId, msgs) => {
                  setMessagesByConv((prev) => {
                    const existing = prev[convId] || [];
                    const map = new Map<string, ChatMessage>();
                    for (const m of existing) map.set(m.id, m);
                    for (const m of msgs) map.set(m.id, m);
                    return {
                      ...prev,
                      [convId]: Array.from(map.values()).sort(
                        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
                      ),
                    };
                  });
                }}
                onSendMessage={handleSendMessage}
                onEditMessage={async (convId, msgId, newText) => {
                  const editedAt = new Date().toISOString();
                  setMessagesByConv((prev) => ({
                    ...prev,
                    [convId]: (prev[convId] || []).map((m) =>
                      m.id === msgId ? { ...m, text: newText, editedAt } : m,
                    ),
                  }));
                  if (!convId.startsWith('seed_')) {
                    await updateDoc(doc(db, 'conversations', convId, 'messages', msgId), {
                      text: newText,
                      editedAt,
                    }).catch(() => null);
                    if (firebaseUser) {
                      const token = await firebaseUser.getIdToken();
                      await fetch('/api/messages/mutate', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Bearer ${token}`,
                        },
                        body: JSON.stringify({
                          conversationId: convId,
                          messageId: msgId,
                          mode: 'edit',
                          text: newText,
                        }),
                      }).catch(() => null);
                    }
                  }
                }}
                onDeleteMessage={async (convId, msgId) => {
                  setMessagesByConv((prev) => ({
                    ...prev,
                    [convId]: (prev[convId] || []).map((m) =>
                      m.id === msgId ? { ...m, deleted: true } : m,
                    ),
                  }));
                  if (!convId.startsWith('seed_')) {
                    await updateDoc(doc(db, 'conversations', convId, 'messages', msgId), {
                      deleted: true,
                    }).catch(() => null);
                    if (firebaseUser) {
                      const token = await firebaseUser.getIdToken();
                      await fetch('/api/messages/mutate', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Bearer ${token}`,
                        },
                        body: JSON.stringify({
                          conversationId: convId,
                          messageId: msgId,
                          mode: 'delete',
                        }),
                      }).catch(() => null);
                    }
                  }
                }}
                onReactMessage={async (convId, msgId, emoji) => {
                  if (!currentUser) return;
                  setMessagesByConv((prev) => ({
                    ...prev,
                    [convId]: (prev[convId] || []).map((m) => {
                      if (m.id !== msgId) return m;
                      const list = m.reactions[emoji] || [];
                      const next = list.includes(currentUser.uid)
                        ? list.filter((u) => u !== currentUser.uid)
                        : [...list, currentUser.uid];
                      return { ...m, reactions: { ...m.reactions, [emoji]: next } };
                    }),
                  }));
                  if (!convId.startsWith('seed_') && firebaseUser) {
                    const token = await firebaseUser.getIdToken();
                    await fetch('/api/messages/mutate', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`,
                      },
                      body: JSON.stringify({
                        conversationId: convId,
                        messageId: msgId,
                        mode: 'react',
                        emoji,
                      }),
                    }).catch(() => null);
                  }
                }}
                onStartConversation={async (targetUser) => {
                  return await handleOpenDirectChat(targetUser);
                }}
                onOpenVoiceRooms={() => setSecondaryView('voice_rooms')}
              />
            )}

            {secondaryView === 'none' && mainTab === 'profile' && (
              selectedProfileUid && selectedProfileUid !== currentUser?.uid ? (
                <ProfileView
                  lang={lang}
                  profile={profileBeingViewed}
                  isOwnProfile={false}
                  isAdmin={isAuthorizedAdmin}
                  isFollowing={
                    profileBeingViewed ? followingIds.includes(profileBeingViewed.uid) : false
                  }
                  customTiers={customLevelTiers}
                  giftXpPer1000={config.giftXpPer1000 || DEFAULT_GIFT_XP_PER_1000}
                  posts={visiblePosts}
                  families={families.filter((f) => myFamilyIds.includes(f.id))}
                  giftHistory={giftTransactions}
                  onBackToHub={() => setSelectedProfileUid(null)}
                  onUpdateProfile={handleUpdateProfile}
                  onNavigateSecondary={setSecondaryView}
                  onToggleFollow={(uid) => {
                    if (!requireSignedIn()) return;
                    setFollowingIds((prev) =>
                      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid],
                    );
                  }}
                  onStartMessage={async (targetUser) => {
                    await handleOpenDirectChat(targetUser);
                  }}
                  onSendGift={(uid, name) => {
                    if (!requireSignedIn()) return;
                    setGiftTarget({
                      recipientUid: uid,
                      recipientName: name,
                      contextType: 'profile',
                      contextId: uid,
                    });
                  }}
                  onBlockUser={handleBlockUser}
                  onReportUser={(uid) => {
                    if (!requireSignedIn()) return;
                    setReportTarget({ type: 'user', id: uid });
                  }}
                  onSignOut={() => logOut()}
                  onSignInPrompt={() => setPublicBrowse(false)}
                />
              ) : (
                <AccountHubView
                  lang={lang}
                  currentUser={currentUser}
                  wallet={wallet}
                  isAuthorizedAdmin={isAuthorizedAdmin}
                  staffTier={resolvedStaffTier}
                  openTicketsCount={openTicketsCount}
                  unreadNotificationsCount={unreadNotificationsCount}
                  customTiers={customLevelTiers}
                  onOpenFullProfile={() => {
                    setSelectedProfileUid(null);
                    setSecondaryView('full_profile');
                  }}
                  onOpenEditProfile={() => {
                    setSelectedProfileUid(null);
                    setSecondaryView('edit_profile');
                  }}
                  onNavigateSecondary={(view, familyTabHint) => {
                    if (familyTabHint) {
                      setFamilyInitialMode(familyTabHint);
                    } else if (view === 'families') {
                      setFamilyInitialMode('top20');
                    }
                    setSecondaryView(view);
                  }}
                  onSignOut={() => logOut()}
                  onSignInPrompt={() => setPublicBrowse(false)}
                />
              )
            )}
          </main>

          {/* Desktop Right/End Contextual Rail */}
          <aside className="hidden lg:block lg:col-span-3 space-y-4">
            {/* Top Families Preview */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">{t.families.top20Title}</h2>
                <button
                  type="button"
                  onClick={() => setSecondaryView('families')}
                  className="text-xs text-violet-500 font-semibold hover:underline cursor-pointer"
                >
                  {t.explore.all}
                </button>
              </div>
              <div className="space-y-2.5">
                {families.slice(0, 4).map((fam, idx) => (
                  <button
                    key={fam.id}
                    type="button"
                    onClick={() => {
                      setSelectedFamilyId(fam.id);
                      setSecondaryView('families');
                    }}
                    className="w-full text-start p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-900 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">
                        #{idx + 1} {fam.name}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {formatLocalizedNumber(fam.weeklyPoints, lang)} {t.families.weeklyPoints}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Live Voice Rooms Preview */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">{t.voiceRooms.title}</h2>
                <button
                  type="button"
                  onClick={() => setSecondaryView('voice_rooms')}
                  className="text-xs text-blue-500 font-semibold hover:underline cursor-pointer"
                >
                  {t.explore.all}
                </button>
              </div>
              <div className="space-y-2">
                {voiceRooms.length === 0 ? (
                  <p className="text-xs text-slate-500">{t.common.noData}</p>
                ) : (
                  voiceRooms.slice(0, 3).map((room) => {
                    const count = Math.max(1, getVoiceRoomParticipantCount(room));
                    const roomImg = room.coverUrl || room.hostAvatar;
                    return (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => handleSelectOrEnterVoiceRoom(room.id)}
                        className="w-full text-start p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-violet-500/50 transition-colors cursor-pointer flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl overflow-hidden bg-gradient-to-br from-violet-700 to-indigo-900 shrink-0 flex items-center justify-center text-white relative">
                            {roomImg ? (
                              <img
                                src={roomImg}
                                alt={room.title}
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                  const fb = e.currentTarget.nextElementSibling as HTMLElement | null;
                                  if (fb) fb.style.display = 'flex';
                                }}
                                className="w-full h-full object-cover"
                              />
                            ) : null}
                            <span
                              className="w-full h-full items-center justify-center"
                              style={{ display: roomImg ? 'none' : 'flex' }}
                            >
                              <Radio className="w-4 h-4" />
                            </span>
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{room.title}</div>
                            <div className="text-[11px] text-slate-500 truncate">{room.hostName}</div>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 text-[11px] font-bold inline-flex items-center gap-1 shrink-0 tabular-nums">
                          <Users className="w-3 h-3" />
                          <span>{count}</span>
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </aside>
        </div>

        {/* Mobile Bottom Navigation Bar (5 Core Destinations) */}
        <nav
          aria-label="Primary Navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 px-2 bg-white/95 dark:bg-[#070B1E]/95 backdrop-blur-xl border-t border-slate-200/90 dark:border-indigo-500/20 grid grid-cols-5 items-center shadow-[0_-6px_28px_rgba(15,23,42,0.12)] dark:shadow-[0_-8px_32px_rgba(0,0,0,0.45)]"
        >
          {(
            [
              { id: 'home', icon: Home, label: t.nav.home },
              { id: 'explore', icon: Compass, label: t.nav.explore },
              { id: 'create', icon: PlusSquare, label: t.nav.create },
              { id: 'messages', icon: MessageSquare, label: t.nav.messages },
              { id: 'profile', icon: User, label: t.nav.profile },
            ] as const
          ).map((item) => {
            const active =
              item.id === 'profile'
                ? mainTab === 'profile' &&
                  (secondaryView === 'none' ||
                    secondaryView === 'full_profile' ||
                    secondaryView === 'edit_profile')
                : mainTab === item.id && secondaryView === 'none';

            if (item.id === 'create') {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigatePrimary(item.id)}
                  aria-label={item.label}
                  className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold text-violet-600 dark:text-violet-300 cursor-pointer"
                >
                  <span className="w-11 h-9 rounded-2xl bg-gradient-to-tr from-violet-600 via-indigo-500 to-cyan-500 text-white shadow-lg shadow-violet-600/35 flex items-center justify-center">
                    <item.icon className="w-5 h-5" />
                  </span>
                  <span className="truncate max-w-[64px] leading-none">{item.label}</span>
                </button>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigatePrimary(item.id)}
                className={`relative min-h-[44px] rounded-xl mx-0.5 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-all cursor-pointer ${
                  active
                    ? 'text-violet-600 dark:text-white bg-violet-500/12 dark:bg-violet-600/25'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <div className="relative">
                  <item.icon className={`w-5 h-5 ${active ? 'text-violet-600 dark:text-cyan-300' : ''}`} />
                  {item.id === 'messages' && unreadMessagesCount > 0 && (
                    <span className="absolute -top-1.5 -end-2 px-1 rounded-full bg-rose-600 text-white text-[9px] font-mono leading-tight">
                      {unreadMessagesCount}
                    </span>
                  )}
                </div>
                <span className="truncate max-w-[64px]">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Modals */}
        {createModalTab && (
          <CreateModal
            lang={lang}
            initialTab={createModalTab}
            familyCreationFee={config.familyCreationFeeUnits}
            onClose={() => setCreateModalTab(null)}
            onCreatePost={handleCreatePost}
            onCreateStory={handleCreateStory}
            onCreateFamily={handleCreateFamily}
            onCreateVoiceRoom={handleCreateVoiceRoom}
            onCreateEvent={handleCreateEvent}
          />
        )}

        {giftTarget && (
          <GiftModal
            lang={lang}
            gifts={gifts}
            wallet={wallet}
            recipientUid={giftTarget.recipientUid}
            recipientName={giftTarget.recipientName}
            contextType={giftTarget.contextType}
            contextId={giftTarget.contextId}
            initialGiftId={giftTarget.initialGiftId}
            commissionRatePercent={config.commissionRatePercent}
            currentGiftsSentProgressUnits={currentUser?.giftsSentProgressUnits || 0}
            giftXpPer1000={config.giftXpPer1000 || DEFAULT_GIFT_XP_PER_1000}
            effectsEnabled={effectsEnabled}
            reducedMotion={reducedMotion}
            muteSound={muteGiftSound}
            onToggleEffects={() => setEffectsEnabled(!effectsEnabled)}
            onToggleReducedMotion={() => setReducedMotion(!reducedMotion)}
            onToggleMuteSound={() => setMuteGiftSound(!muteGiftSound)}
            onClose={() => setGiftTarget(null)}
            onConfirmSendGift={handleConfirmSendGift}
          />
        )}

        {searchOpen && (
          <GlobalSearchModal
            lang={lang}
            users={visibleUsers}
            posts={visiblePosts}
            families={families}
            voiceRooms={voiceRooms}
            events={events}
            customTiers={customLevelTiers}
            onClose={() => setSearchOpen(false)}
            onSelectProfile={(uid) => {
              setSelectedProfileUid(uid);
              setMainTab('profile');
              setSecondaryView('none');
              setSearchOpen(false);
            }}
            onMessageUser={(u) => {
              setSearchOpen(false);
              void handleOpenDirectChat(u);
            }}
            onSelectPost={(postId) => {
              setHighlightedPostId(postId);
              setMainTab('home');
              setSecondaryView('none');
              setSearchOpen(false);
            }}
            onOpenFamily={(famId) => {
              setSelectedFamilyId(famId);
              setSecondaryView('families');
              setSearchOpen(false);
            }}
            onJoinVoiceRoom={(roomId) => {
              handleSelectOrEnterVoiceRoom(roomId);
              setSearchOpen(false);
            }}
            onOpenEvents={() => {
              setSecondaryView('events');
              setSearchOpen(false);
            }}
          />
        )}

        {activeGiftBurst && !reducedMotion && (
          <GiftBurstOverlay
            gift={activeGiftBurst.gift}
            senderName={activeGiftBurst.senderName}
            recipientName={activeGiftBurst.recipientName}
            quantity={activeGiftBurst.quantity}
            lang={lang}
          />
        )}

        {reportTarget && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <form
              onSubmit={handleSubmitReport}
              className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">{t.feed.report}</h2>
                <button type="button" onClick={() => setReportTarget(null)} className="p-1 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <textarea
                rows={3}
                required
                minLength={3}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder={lang === 'ar' ? 'اذكر سبب الإبلاغ...' : 'Describe the reason for reporting...'}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                >
                  {t.feed.report}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Floating TOMOX AI Assistant Button (hidden inside fullscreen voice room stage or fullscreen chat) */}
        {!(secondaryView === 'voice_rooms' && activeVoiceRoomId) && !chatFullscreenActive && (
          <button
            type="button"
            aria-label={t.assistant.title}
            title={t.assistant.title}
            onClick={() => setAssistantOpen(true)}
            className="fixed bottom-20 end-3 sm:end-4 lg:bottom-6 lg:end-6 z-40 w-11 h-11 sm:w-auto sm:h-12 sm:px-4 rounded-2xl bg-gradient-to-r from-violet-600 to-cyan-500 hover:opacity-95 text-white text-xs font-bold shadow-xl inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Bot className="w-5 h-5" />
            <span className="hidden sm:inline">{t.assistant.title}</span>
          </button>
        )}

        {assistantOpen && (
          <TomoxAssistantModal lang={lang} onClose={() => setAssistantOpen(false)} />
        )}

        {/* Global Incoming Voice/Video Call Modal */}
        {incomingCall && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-3xl border border-cyan-500/40 bg-[#0B1228] text-white p-6 text-center space-y-5 shadow-2xl">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-violet-600 to-cyan-500 mx-auto flex items-center justify-center animate-pulse">
                {incomingCall.mode === 'video' ? (
                  <Video className="w-7 h-7" />
                ) : (
                  <Phone className="w-7 h-7" />
                )}
              </div>
              <div className="space-y-1">
                <div className="text-xs text-cyan-400 font-semibold">
                  {t.messaging.incomingCall} ·{' '}
                  {incomingCall.mode === 'video' ? t.messaging.videoCall : t.messaging.voiceCall}
                </div>
                <h3 className="text-xl font-bold">{incomingCall.fromName}</h3>
              </div>
              <div className="flex items-center justify-center gap-6 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (wsRef.current?.readyState === WebSocket.OPEN) {
                      wsRef.current.send(
                        JSON.stringify({
                          type: 'rtc:call_reject',
                          targetUid: incomingCall.fromUid,
                          callId: incomingCall.callId,
                        }),
                      );
                    }
                    setIncomingCall(null);
                  }}
                  className="px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>{t.messaging.declineCall}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const call = incomingCall;
                    setIncomingCall(null);
                    const existing = conversations.find(
                      (c) => !c.isGroup && c.participantIds.length === 2 && c.participantIds.includes(call.fromUid),
                    );
                    if (existing) {
                      setActiveConvId(existing.id);
                    } else if (currentUser) {
                      const pair = [currentUser.uid, call.fromUid].sort();
                      const cid = `conv_${pair[0].slice(0, 20)}_${pair[1].slice(0, 20)}`;
                      setConversations((prev) => [
                        {
                          id: cid,
                          isGroup: false,
                          title: call.fromName,
                          participantIds: [currentUser.uid, call.fromUid],
                          participantNames: {
                            [currentUser.uid]: currentUser.displayName,
                            [call.fromUid]: call.fromName,
                          },
                          lastMessage: '',
                          lastMessageAt: new Date().toISOString(),
                          unreadCount: 0,
                        },
                        ...prev,
                      ]);
                      setActiveConvId(cid);
                    }
                    setChatFocusNonce((n) => n + 1);
                    setAcceptedIncomingCall(call);
                    setMainTab('messages');
                    setSecondaryView('none');
                  }}
                  className="px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Phone className="w-4 h-4" />
                  <span>{t.messaging.acceptCall}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Floating Top Profile Preview Card */}
        {topPreviewUserUid && (() => {
          const foundUser = visibleUsers.find((u) => u.uid === topPreviewUserUid);
          const fallbackPost = !foundUser
            ? visiblePosts.find((p) => p.authorId === topPreviewUserUid)
            : null;
          const previewTarget = foundUser || (fallbackPost
            ? {
                uid: fallbackPost.authorId,
                displayName: fallbackPost.authorName,
                username: fallbackPost.authorUsername,
                avatarUrl: fallbackPost.authorAvatar || '',
                level: fallbackPost.authorLevel || 1,
                isVerified: Boolean(fallbackPost.authorVerified),
              }
            : null);
          if (!previewTarget) return null;

          const openFullProfile = () => {
            if (currentUser && previewTarget.uid === currentUser.uid) {
              setSelectedProfileUid(null);
              setSecondaryView('full_profile');
            } else {
              setSelectedProfileUid(previewTarget.uid);
              setMainTab('profile');
              setSecondaryView('none');
            }
            setTopPreviewUserUid(null);
          };

          return (
            <div className="fixed top-16 lg:top-20 inset-x-0 z-40 flex justify-center px-3 pointer-events-none">
              <div
                role="dialog"
                aria-label={previewTarget.displayName}
                className="pointer-events-auto max-w-md w-full rounded-2xl border border-violet-500/40 bg-white/95 dark:bg-[#0D142D]/95 backdrop-blur-xl shadow-2xl p-3 flex items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={openFullProfile}
                  className="flex items-center gap-3 min-w-0 flex-1 text-start cursor-pointer"
                >
                  {previewTarget.avatarUrl ? (
                    <img
                      src={previewTarget.avatarUrl}
                      alt={previewTarget.displayName}
                      className="w-11 h-11 rounded-full object-cover border-2 border-violet-500/60 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-gradient-to-br from-violet-600 to-cyan-500 text-white font-bold flex items-center justify-center shrink-0">
                      {previewTarget.displayName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-bold truncate max-w-[160px] text-slate-900 dark:text-white">
                        {previewTarget.displayName}
                      </span>
                      {previewTarget.isVerified && <VerifiedBadge size="xs" />}
                      <LevelTierBadge
                        level={previewTarget.level}
                        size="xs"
                        customTiers={customLevelTiers}
                      />
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {foundUser && (
                        <UserIdentityBadges
                          user={foundUser}
                          size="xs"
                          customTiers={customLevelTiers}
                        />
                      )}
                      <span className="text-[11px] font-semibold text-violet-600 dark:text-cyan-300">
                        {lang === 'ar' ? 'اضغط لعرض الملف الشخصي' : 'Tap to open profile'}
                      </span>
                    </div>
                  </div>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  {previewTarget.uid !== currentUser?.uid && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetInfo = {
                          uid: previewTarget.uid,
                          displayName: previewTarget.displayName,
                          username: previewTarget.username,
                        };
                        setTopPreviewUserUid(null);
                        void handleOpenDirectChat(targetInfo);
                      }}
                      className="px-3 py-1.5 rounded-full bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{t.messaging.messageUser}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setTopPreviewUserUid(null)}
                    aria-label={t.common.close}
                    className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-300 shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {floatingNotif && (
          <div
            role="status"
            data-testid="rich-push-notification"
            className="fixed top-16 sm:top-20 end-3 sm:end-5 z-[70] max-w-sm w-[calc(100vw-1.5rem)] rounded-2xl border border-violet-500/45 bg-[#0C1329]/95 text-white backdrop-blur-xl shadow-2xl p-3 flex items-center gap-3 animate-in fade-in slide-in-from-top-3"
          >
            <button
              type="button"
              onClick={() => {
                const n = floatingNotif;
                setFloatingNotif(null);
                if (!n.id.startsWith('push_')) {
                  void handleMarkNotificationsRead(n.id);
                }
                if (n.conversationId) {
                  selectConversationAndClearUnread(n.conversationId);
                  setChatFocusNonce((v) => v + 1);
                  setMainTab('messages');
                  setSecondaryView('none');
                } else if (n.postId) {
                  setHighlightedPostId(n.postId);
                  setMainTab('home');
                  setSecondaryView('none');
                } else if (n.targetView) {
                  setSecondaryView(n.targetView);
                } else {
                  setSecondaryView('notifications');
                }
              }}
              className="flex items-center gap-3 min-w-0 flex-1 text-start cursor-pointer"
            >
              <div className="relative w-11 h-11 shrink-0">
                {floatingNotif.actorAvatar ? (
                  <img
                    src={floatingNotif.actorAvatar}
                    alt={floatingNotif.actorName || 'TOMOX'}
                    className="w-11 h-11 rounded-2xl object-cover border border-cyan-400/50"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-600 to-cyan-500 flex items-center justify-center font-bold text-sm">
                    {(floatingNotif.actorName || 'TMX').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <span className="absolute -bottom-1 -end-1 w-5 h-5 rounded-lg bg-[#080E22] border border-violet-400/50 flex items-center justify-center shadow">
                  <TomoxLogoMark size={14} />
                </span>
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="text-xs font-extrabold truncate text-white">{floatingNotif.title}</div>
                {floatingNotif.body && (
                  <div className="text-[11px] text-slate-300 line-clamp-2 leading-snug">
                    {floatingNotif.body}
                  </div>
                )}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setFloatingNotif(null)}
              aria-label={t.common.close}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {toastMsg && (
          <div
            role="status"
            className="fixed bottom-20 lg:bottom-6 start-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-violet-600 text-white text-xs font-semibold shadow-xl"
          >
            {toastMsg}
          </div>
        )}
      </div>
    </AppErrorBoundary>
  );
}
