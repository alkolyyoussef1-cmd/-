export type LanguageCode = 'ar' | 'en' | 'tr';
export type ThemeMode = 'dark' | 'light';
export type MainTab = 'home' | 'explore' | 'create' | 'messages' | 'profile';
export type SecondaryView =
  | 'none'
  | 'full_profile'
  | 'edit_profile'
  | 'families'
  | 'voice_rooms'
  | 'wallet'
  | 'recharge'
  | 'gift_store'
  | 'rewards'
  | 'events'
  | 'settings'
  | 'support'
  | 'level_badges'
  | 'bubbles_store'
  | 'admin'
  | 'notifications';

export type ProfileVisibility = 'public' | 'friends' | 'private';
export type MessagePrivacy = 'everyone' | 'friends' | 'none';
export type FriendRequestPrivacy = 'everyone' | 'friends_of_friends' | 'none';

export interface NotificationPrefs {
  likesAndComments: boolean;
  messages: boolean;
  gifts: boolean;
  familyUpdates: boolean;
  systemAlerts: boolean;
}

export type SpecialIdStyle = 'royal_gold' | 'obsidian_cyan' | 'crimson_vip' | 'diamond_prism';
export type CustomTitleStyle = 'owner_crown' | 'super_admin' | 'royal_violet' | 'emerald_elite' | 'crimson_flame';
export type PresetBadgeStyle = 'winged_gold' | 'violet_crystal' | 'star_medallion';

export interface PresetBadgeDefinition {
  id: string;
  label: string;
  category: 'rank' | 'vip' | 'support' | 'admin' | 'creator' | 'community';
  style: PresetBadgeStyle;
  accentHex?: string;
}

export interface UserIdentityOverride {
  uid: string;
  isVerified?: boolean;
  numericId?: string;
  specialId?: string;
  specialIdStyle?: SpecialIdStyle;
  customTitle?: string;
  customTitleStyle?: CustomTitleStyle;
  badges?: string[];
  level?: number;
  xp?: number;
  equippedBubbleId?: string;
  ownedBubbleIds?: string[];
  role?: 'user' | 'support' | 'moderator' | 'super_admin' | 'admin';
  updatedAt: string;
}

export interface UserProfile {
  uid: string;
  numericId?: string;
  specialId?: string;
  specialIdStyle?: SpecialIdStyle;
  customTitle?: string;
  customTitleStyle?: CustomTitleStyle;
  username: string;
  displayName: string;
  bio: string;
  country: string;
  language: LanguageCode;
  avatarUrl: string;
  coverUrl: string;
  xp: number;
  level: number;
  tierName: string;
  badges: string[];
  interests: string[];
  frameStyle: string;
  isVerified: boolean;
  isSuspended: boolean;
  isRestricted: boolean;
  role: 'user' | 'support' | 'moderator' | 'super_admin' | 'admin';
  followersCount: number;
  followingCount: number;
  friendsCount: number;
  postsCount: number;
  giftsReceivedCount: number;
  visibility: ProfileVisibility;
  whoCanMessage: MessagePrivacy;
  friendRequestsPrivacy?: FriendRequestPrivacy;
  photoVisibility?: ProfileVisibility;
  showOnlineStatus: boolean;
  showLastSeen?: boolean;
  showGiftsReceived: boolean;
  twoFactorEnabled: boolean;
  blockedUids?: string[];
  notificationPrefs?: NotificationPrefs;
  giftsSentProgressUnits?: number;
  giftsSentCountTotal?: number;
  equippedBubbleId?: string;
  ownedBubbleIds?: string[];
  createdAt: string;
  updatedAt?: string;
  isSeeded?: boolean;
}

export interface ChatBubbleItem {
  id: string;
  nameAr: string;
  nameEn: string;
  imageUrl: string;
  priceCoins: number;
  textColor?: string;
  accentColor?: string;
  paddingPreset?: 'compact' | 'balanced' | 'spacious';
  available: boolean;
  isDefaultStarter?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type PostKind = 'text' | 'photo' | 'multi_photo' | 'video' | 'short_video' | 'poll' | 'shared' | 'event';
export type PostFilterPreset = 'none' | 'vivid' | 'warm' | 'cool' | 'noir' | 'vintage' | 'cinema';

export interface PostMediaOverlay {
  text: string;
  color: string;
  position: 'top' | 'center' | 'bottom';
}

export interface UserInterestProfile {
  tagScores: Record<string, number>;
  kindScores: Record<string, number>;
  authorScores: Record<string, number>;
}

export interface PollOption {
  id: string;
  label: string;
  votes: number;
}

export interface PostItem {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar?: string;
  authorLevel: number;
  authorVerified?: boolean;
  familyId?: string;
  familyName?: string;
  kind: PostKind;
  content: string;
  mediaUrls: string[];
  mediaType?: 'image' | 'video';
  mediaFilter?: PostFilterPreset;
  mediaOverlay?: PostMediaOverlay;
  hashtags: string[];
  pollOptions?: PollOption[];
  votedOptionByUser?: Record<string, string>;
  sharedFromId?: string;
  eventRefId?: string;
  visibility: 'public' | 'friends' | 'family';
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  likedBy: string[];
  savedBy: string[];
  isBanned?: boolean;
  createdAt: string;
  editedAt?: string;
  isSeeded?: boolean;
}

export interface CommentItem {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  authorLevel?: number;
  content: string;
  parentCommentId?: string;
  createdAt: string;
}

export interface StoryItem {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  caption: string;
  accentGradient: string;
  createdAt: string;
  expiresAt: string;
  viewedBy: string[];
}

export type FamilyRole = 'founder' | 'owner' | 'administrator' | 'moderator' | 'member';
export type FamilyCategory = 'tribe' | 'friends' | 'gaming' | 'creator' | 'community' | 'custom';

export interface FamilyJoinRequest {
  id: string;
  uid: string;
  displayName: string;
  username: string;
  level: number;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface FamilyActivityLogEntry {
  id: string;
  actorName: string;
  action: string;
  createdAt: string;
}

export interface FamilyItem {
  id: string;
  name: string;
  slug: string;
  category: FamilyCategory;
  isLargeTribe: boolean;
  description: string;
  country: string;
  privacy: 'public' | 'private' | 'approval_required';
  logoSymbol: string;
  avatarUrl?: string;
  bannerUrl?: string;
  accentColor: string;
  founderUid: string;
  ownerUid: string;
  memberCount: number;
  activeMembersWeekly: number;
  weeklyPoints: number;
  previousRank: number;
  currentRank: number;
  giftsSentPoints: number;
  giftsReceivedPoints: number;
  completedMissionsCount: number;
  achievements: string[];
  announcements: string[];
  joinRequests?: FamilyJoinRequest[];
  activityLog?: FamilyActivityLogEntry[];
  createdAt: string;
  isApproved: boolean;
  isSeeded?: boolean;
}

export interface FamilyMemberRecord {
  uid: string;
  familyId: string;
  displayName: string;
  username: string;
  level: number;
  role: FamilyRole;
  contributionPoints: number;
  activityPoints: number;
  giftsSentValue: number;
  giftsReceivedValue: number;
  missionsCompleted: number;
  helpfulScore: number;
  joinedAt: string;
}

export type GiftCategory =
  | 'basic'
  | 'premium'
  | 'luxury'
  | 'seasonal'
  | 'limited'
  | 'special_event'
  | 'family'
  | 'creator';

export interface GiftItem {
  id: string;
  nameAr: string;
  nameEn: string;
  nameTr: string;
  category: GiftCategory;
  priceUnits: number;
  theme: 'lion' | 'dragon' | 'royal' | 'flower' | 'luxury' | 'celebration' | 'tomox_nova';
  imageUrl?: string;
  animationUrl?: string;
  descriptionAr: string;
  descriptionEn: string;
  descriptionTr?: string;
  available: boolean;
  deletedAt?: string;
  effectIntensity: 'subtle' | 'rich' | 'grand';
  updatedAt?: string;
}

export interface GiftTransaction {
  id: string;
  senderUid: string;
  senderName: string;
  recipientUid: string;
  recipientName: string;
  contextType: 'profile' | 'post' | 'voice_room' | 'gift_store';
  contextId: string;
  giftId: string;
  giftName: string;
  quantity: number;
  grossUnits: number;
  commissionRate: number;
  commissionUnits: number;
  recipientNetUnits: number;
  status: 'confirmed' | 'refunded';
  createdAt: string;
  isSeeded?: boolean;
}

export interface WalletState {
  uid: string;
  rechargeBalance: number;
  availableEarnings: number;
  pendingEarnings: number;
  rewardsBalance: number;
  currency: 'TMX' | 'USD' | 'SAR' | 'AED';
  updatedAt: string;
}

export type WalletAccount = WalletState;

export interface WalletLedgerEntry {
  id: string;
  uid: string;
  type:
    | 'reward_credit'
    | 'gift_send'
    | 'gift_receive'
    | 'commission_fee'
    | 'family_creation_fee'
    | 'withdrawal_lock'
    | 'withdrawal_refund'
    | 'topup_credit'
    | 'topup_pending'
    | 'earnings_convert_out'
    | 'earnings_convert_in'
    | 'admin_credit';
  amount: number;
  currency: string;
  status: 'completed' | 'pending' | 'failed';
  referenceId: string;
  note: string;
  createdAt: string;
  isSeeded?: boolean;
}

export type TopupOrderStatus = 'created' | 'awaiting_payment' | 'verified' | 'failed' | 'cancelled';

export interface TopupOrder {
  id: string;
  uid: string;
  username: string;
  coinsAmount: number;
  egpAmount: number;
  ratePer1000: number;
  provider: 'stripe' | 'moyasar' | 'unconfigured';
  status: TopupOrderStatus;
  idempotencyKey: string;
  providerReference?: string;
  createdAt: string;
  updatedAt: string;
}

export type WithdrawalStatus =
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'processing'
  | 'paid'
  | 'rejected'
  | 'cancelled';

export interface WithdrawalRequest {
  id: string;
  uid: string;
  username: string;
  method: 'bank_transfer' | 'paypal' | 'stc_pay' | 'wise';
  destinationMasked: string;
  amountUnits: number;
  feeUnits: number;
  netUnits: number;
  status: WithdrawalStatus;
  paymentReference?: string;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

export type MissionPeriod = 'daily' | 'weekly' | 'new_user' | 'family' | 'community' | 'special_event';

export interface MissionItem {
  id: string;
  period: MissionPeriod;
  titleAr: string;
  titleEn: string;
  titleTr: string;
  descriptionAr: string;
  descriptionEn: string;
  conditionKey: 'complete_profile' | 'publish_post' | 'join_family' | 'join_voice_room' | 'send_comment' | 'invite_friend';
  targetCount: number;
  rewardUnits: number;
  xpReward: number;
  startsAt: string;
  endsAt: string;
  active: boolean;
}

export interface ConversationItem {
  id: string;
  isGroup: boolean;
  title: string;
  participantIds: string[];
  participantNames: Record<string, string>;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  text: string;
  attachmentType?: 'image' | 'video' | 'voice' | 'file';
  attachmentLabel?: string;
  mediaUrl?: string;
  durationSec?: number;
  bubbleId?: string;
  bubbleImageUrl?: string;
  bubbleTextColor?: string;
  replyToId?: string;
  replyToPreview?: string;
  reactions: Record<string, string[]>;
  readBy: string[];
  editedAt?: string;
  deleted?: boolean;
  createdAt: string;
}

export interface VoiceRoomSeat {
  seatIndex: number;
  occupantUid: string | null;
  occupantName: string | null;
  occupantLevel?: number;
  isMuted: boolean;
  isLocked: boolean;
  isSpeaking?: boolean;
}

export interface RoomAdminPermissions {
  manageMics: boolean;
  kickFromSeat: boolean;
  banUsers: boolean;
  editSettings: boolean;
}

export interface RoomAdminEntry {
  uid: string;
  name: string;
  permissions: RoomAdminPermissions;
  addedAt?: string;
}

export interface RoomBanEntry {
  uid: string;
  name: string;
  bannedUntil: string | null;
  bannedBy?: string;
  reason?: string;
}

export interface VoiceRoom {
  id: string;
  numericRoomId?: string;
  title: string;
  topic: string;
  hostUid: string;
  hostName: string;
  hostAvatar?: string;
  coverUrl?: string;
  privacy: 'public' | 'private' | 'password';
  hasPassword?: boolean;
  announcement: string;
  seatCount?: 8 | 12 | 13;
  micMode?: 'invite' | 'free';
  requireMicApproval?: boolean;
  effectTheme?: 'royal_rose' | 'nebula_violet' | 'aurora_cyan' | 'obsidian_gold';
  musicPlaying?: boolean;
  roomScore?: number;
  rocketEnergy?: number;
  rocketLevel?: number;
  rocketLaunchCount?: number;
  contributors?: Array<{ uid: string; name: string; avatarUrl?: string; coins: number }>;
  seats: VoiceRoomSeat[];
  listeners: { uid: string; name: string; level: number }[];
  micRequests: { uid: string; name: string }[];
  moderatorUids: string[];
  roomAdmins?: RoomAdminEntry[];
  bannedUsers?: RoomBanEntry[];
  createdAt: string;
  isSeeded?: boolean;
}

export interface EventRankPrize {
  rank: number;
  label: string;
  rewardCoins?: number;
  badgeOrFrame?: string;
}

export interface EventMemoryItem {
  id: string;
  creatorUid: string;
  creatorName: string;
  title: string;
  category: 'birthday' | 'family_celebration' | 'community' | 'anniversary' | 'memory';
  description: string;
  eventDate: string;
  familyId?: string;
  familyName?: string;
  bannerUrl?: string;
  rewardsSummary?: string;
  rankPrizes?: EventRankPrize[];
  themeHex?: string;
  aiGenerated?: boolean;
  privacy: 'public' | 'friends' | 'family';
  attendees: string[];
  memoriesCount: number;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  recipientUid: string;
  actorUid?: string;
  actorName?: string;
  actorAvatar?: string;
  postId?: string;
  conversationId?: string;
  targetView?: SecondaryView;
  category:
    | 'friend_request'
    | 'follower'
    | 'message'
    | 'call'
    | 'gift'
    | 'like'
    | 'comment'
    | 'share'
    | 'bubble'
    | 'family_invite'
    | 'family_announcement'
    | 'mission'
    | 'reward'
    | 'ranking'
    | 'event'
    | 'support'
    | 'security'
    | 'admin_alert';
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface GiftRoomEffectPayload {
  id: string;
  roomId: string;
  senderUid?: string;
  senderName: string;
  senderAvatar?: string;
  giftId?: string;
  giftName: string;
  quantity: number;
  grossUnits?: number;
  imageUrl?: string;
  animationUrl?: string;
  theme?: GiftItem['theme'];
}

export interface ReportItem {
  id: string;
  reporterUid: string;
  targetType: 'post' | 'user' | 'family' | 'message';
  targetId: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed' | 'appealed';
  resolutionNote?: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  uid: string;
  username: string;
  category: 'account' | 'payments' | 'gifts' | 'families' | 'safety' | 'technical';
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  adminReply?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogItem {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface WeeklyWinnerRecord {
  id: string;
  weekLabel: string;
  endedAt: string;
  topFamilyName: string;
  topFamilyPoints: number;
  topMemberName: string;
  topMemberPoints: number;
}

export interface UserSessionDevice {
  id: string;
  label: string;
  platform: string;
  lastActiveAt: string;
  current: boolean;
}

export interface CustomBadgeDefinition {
  id: string;
  nameAr: string;
  nameEn: string;
  colorHex: string;
  icon: 'star' | 'crown' | 'shield' | 'flame' | 'gem' | 'bolt';
  descriptionAr: string;
  descriptionEn?: string;
  createdAt: string;
}

export interface LevelTierRule {
  id: string;
  minLevel: number;
  maxLevel: number;
  nameAr: string;
  nameEn: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  createdAt: string;
}

export interface PlatformConfig {
  commissionRatePercent: number; // 10 - 15% default 12%
  familyCreationFeeUnits: number;
  minWithdrawalUnits: number;
  withdrawalFeePercent: number;
  coinExchangeRateEgpPer1000: number; // Default 100 EGP per 1000 coins (0.10 EGP / coin)
  giftXpPer1000?: number; // Default 50 XP per 1000 gift units sent
  currencyCode: 'EGP';
  weeklyCompetitionStart: string;
  weeklyCompetitionEnd: string;
  weeklyCompetitionTitle: string;
  maintenanceMode: boolean;
  maxFamiliesPerUser: number;
  supportedCurrencies: string[];
  customBadges?: CustomBadgeDefinition[];
  customLevelTiers?: LevelTierRule[];
  updatedAt: string;
}
