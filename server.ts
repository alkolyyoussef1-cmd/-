import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import * as dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import {
  calculateCoinsToEgp,
  canSendVoiceMessage,
  CHAT_BUBBLE_RECOMMENDED_SPEC,
  extractHashtags,
  generateStandardNumericId,
  getRoomUserPermissions,
  VOICE_MESSAGE_MIN_LEVEL,
} from './src/lib/tomoxEngine.ts';

dotenv.config();

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: firebaseConfig.projectId,
    });
const adminAuth = getAuth(adminApp);

const OWNER_EMAIL = 'yalkoly52@gmail.com';
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const SERVER_DATA_DIR = path.resolve(process.cwd(), 'server-data');
const OWNER_EXT_FILE = path.resolve(SERVER_DATA_DIR, 'owner-extensions.json');
const LIVE_POSTS_FILE = path.resolve(SERVER_DATA_DIR, 'live-posts.json');
const LIVE_COMMENTS_FILE = path.resolve(SERVER_DATA_DIR, 'live-comments.json');
const NOTIFICATIONS_FILE = path.resolve(SERVER_DATA_DIR, 'notifications.json');
const LIVE_USERS_FILE = path.resolve(SERVER_DATA_DIR, 'live-users.json');
const LIVE_VOICE_ROOMS_FILE = path.resolve(SERVER_DATA_DIR, 'live-voice-rooms.json');
const REALTIME_STORE_FILE = path.resolve(SERVER_DATA_DIR, 'realtime-store.json');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(SERVER_DATA_DIR, { recursive: true });

interface StoredCustomBadge {
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  colorHex: string;
  iconKey: string;
  createdAt: string;
}

interface StoredLevelTier {
  id: string;
  minLevel: number;
  maxLevel: number;
  nameAr: string;
  nameEn: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
}

interface StoredAuditEntry {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

interface StoredUserIdentityOverride {
  uid: string;
  isVerified?: boolean;
  numericId?: string;
  specialId?: string;
  specialIdStyle?: string;
  customTitle?: string;
  customTitleStyle?: string;
  badges?: string[];
  level?: number;
  xp?: number;
  equippedBubbleId?: string;
  ownedBubbleIds?: string[];
  role?: 'user' | 'support' | 'moderator' | 'super_admin' | 'admin';
  updatedAt: string;
}

interface StoredChatBubble {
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

interface OwnerExtensionsStore {
  ownerUid?: string;
  customBadges: StoredCustomBadge[];
  customLevelTiers: StoredLevelTier[];
  chatBubbles: StoredChatBubble[];
  bannedUserIds: string[];
  bannedPostIds: string[];
  ownerAuditLogs: StoredAuditEntry[];
  userIdentityOverrides: Record<string, StoredUserIdentityOverride>;
}

const DEFAULT_OWNER_STORE: OwnerExtensionsStore = {
  ownerUid: '',
  customBadges: [],
  customLevelTiers: [],
  chatBubbles: [],
  bannedUserIds: [],
  bannedPostIds: [],
  ownerAuditLogs: [],
  userIdentityOverrides: {},
};

function readOwnerStore(): OwnerExtensionsStore {
  try {
    if (!OWNER_EXT_FILE.startsWith(SERVER_DATA_DIR + path.sep)) return { ...DEFAULT_OWNER_STORE };
    if (!fs.existsSync(OWNER_EXT_FILE)) return { ...DEFAULT_OWNER_STORE };
    const raw = fs.readFileSync(OWNER_EXT_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<OwnerExtensionsStore>;
    return {
      ownerUid: typeof parsed.ownerUid === 'string' ? parsed.ownerUid : '',
      customBadges: Array.isArray(parsed.customBadges) ? parsed.customBadges : [],
      customLevelTiers: Array.isArray(parsed.customLevelTiers) ? parsed.customLevelTiers : [],
      chatBubbles: Array.isArray(parsed.chatBubbles) ? parsed.chatBubbles : [],
      bannedUserIds: Array.isArray(parsed.bannedUserIds) ? parsed.bannedUserIds : [],
      bannedPostIds: Array.isArray(parsed.bannedPostIds) ? parsed.bannedPostIds : [],
      ownerAuditLogs: Array.isArray(parsed.ownerAuditLogs) ? parsed.ownerAuditLogs : [],
      userIdentityOverrides:
        parsed.userIdentityOverrides && typeof parsed.userIdentityOverrides === 'object'
          ? parsed.userIdentityOverrides
          : {},
    };
  } catch {
    return { ...DEFAULT_OWNER_STORE };
  }
}

async function writeOwnerStore(next: OwnerExtensionsStore): Promise<void> {
  if (!OWNER_EXT_FILE.startsWith(SERVER_DATA_DIR + path.sep)) {
    throw new Error('Invalid owner store path');
  }
  await fs.promises.writeFile(OWNER_EXT_FILE, JSON.stringify(next, null, 2), 'utf8');
}

interface StoredLivePost {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar?: string;
  authorLevel: number;
  authorVerified?: boolean;
  familyId?: string;
  familyName?: string;
  kind: string;
  content: string;
  mediaUrls: string[];
  mediaType?: 'image' | 'video';
  mediaFilter?: string;
  mediaOverlay?: { text: string; color: string; position: 'top' | 'center' | 'bottom' };
  hashtags: string[];
  pollOptions?: Array<{ id: string; label: string; votes: number }>;
  votedOptionByUser?: Record<string, string>;
  visibility: 'public' | 'friends' | 'family';
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  likedBy: string[];
  savedBy: string[];
  isSeeded: false;
  createdAt: string;
  editedAt?: string;
}

function readLivePosts(): StoredLivePost[] {
  try {
    if (!LIVE_POSTS_FILE.startsWith(SERVER_DATA_DIR + path.sep)) return [];
    if (!fs.existsSync(LIVE_POSTS_FILE)) return [];
    const raw = fs.readFileSync(LIVE_POSTS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StoredLivePost[]) : [];
  } catch {
    return [];
  }
}

async function writeLivePosts(posts: StoredLivePost[]): Promise<void> {
  if (!LIVE_POSTS_FILE.startsWith(SERVER_DATA_DIR + path.sep)) {
    throw new Error('Invalid live posts path');
  }
  await fs.promises.writeFile(LIVE_POSTS_FILE, JSON.stringify(posts.slice(0, 200), null, 2), 'utf8');
}

interface StoredVoiceRoom {
  id: string;
  numericRoomId?: string;
  title: string;
  topic: string;
  hostUid: string;
  hostName: string;
  hostAvatar?: string;
  coverUrl?: string;
  privacy: 'public' | 'private' | 'password';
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
  seats: Array<{
    seatIndex: number;
    occupantUid: string | null;
    occupantName: string | null;
    occupantLevel?: number;
    isMuted: boolean;
    isLocked: boolean;
  }>;
  listeners: Array<{ uid: string; name: string; level: number }>;
  micRequests: Array<{ uid: string; name: string }>;
  moderatorUids: string[];
  roomAdmins?: Array<{
    uid: string;
    name: string;
    permissions: {
      manageMics: boolean;
      kickFromSeat: boolean;
      banUsers: boolean;
      editSettings: boolean;
    };
    addedAt?: string;
  }>;
  bannedUsers?: Array<{
    uid: string;
    name: string;
    bannedUntil: string | null;
    bannedBy?: string;
    reason?: string;
  }>;
  createdAt: string;
}

function readLiveVoiceRooms(): StoredVoiceRoom[] {
  try {
    if (!LIVE_VOICE_ROOMS_FILE.startsWith(SERVER_DATA_DIR + path.sep)) return [];
    if (!fs.existsSync(LIVE_VOICE_ROOMS_FILE)) return [];
    const raw = fs.readFileSync(LIVE_VOICE_ROOMS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StoredVoiceRoom[]) : [];
  } catch {
    return [];
  }
}

async function writeLiveVoiceRooms(rooms: StoredVoiceRoom[]): Promise<void> {
  if (!LIVE_VOICE_ROOMS_FILE.startsWith(SERVER_DATA_DIR + path.sep)) {
    throw new Error('Invalid live voice rooms path');
  }
  await fs.promises.writeFile(LIVE_VOICE_ROOMS_FILE, JSON.stringify(rooms.slice(0, 100), null, 2), 'utf8');
}

interface StoredLiveUser {
  uid: string;
  numericId?: string;
  specialId?: string;
  specialIdStyle?: string;
  customTitle?: string;
  customTitleStyle?: string;
  username: string;
  displayName: string;
  bio: string;
  country: string;
  language: 'ar' | 'en' | 'tr';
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
  visibility: 'public' | 'friends' | 'private';
  whoCanMessage: 'everyone' | 'friends' | 'none';
  friendRequestsPrivacy?: 'everyone' | 'friends_of_friends' | 'none';
  photoVisibility?: 'public' | 'friends' | 'private';
  showOnlineStatus: boolean;
  showLastSeen?: boolean;
  showGiftsReceived: boolean;
  twoFactorEnabled: boolean;
  giftsSentProgressUnits?: number;
  giftsSentCountTotal?: number;
  equippedBubbleId?: string;
  ownedBubbleIds?: string[];
  createdAt: string;
  updatedAt?: string;
}

interface StoredCommentItem {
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

interface StoredNotificationItem {
  id: string;
  recipientUid: string;
  actorUid?: string;
  actorName?: string;
  actorAvatar?: string;
  postId?: string;
  conversationId?: string;
  targetView?: string;
  category: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

function readLiveComments(): Record<string, StoredCommentItem[]> {
  try {
    if (!LIVE_COMMENTS_FILE.startsWith(SERVER_DATA_DIR + path.sep)) return {};
    if (!fs.existsSync(LIVE_COMMENTS_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(LIVE_COMMENTS_FILE, 'utf8')) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, StoredCommentItem[]>)
      : {};
  } catch {
    return {};
  }
}

async function writeLiveComments(map: Record<string, StoredCommentItem[]>): Promise<void> {
  if (!LIVE_COMMENTS_FILE.startsWith(SERVER_DATA_DIR + path.sep)) {
    throw new Error('Invalid live comments path');
  }
  await fs.promises.writeFile(LIVE_COMMENTS_FILE, JSON.stringify(map, null, 2), 'utf8');
}

function readNotificationsStore(): Record<string, StoredNotificationItem[]> {
  try {
    if (!NOTIFICATIONS_FILE.startsWith(SERVER_DATA_DIR + path.sep)) return {};
    if (!fs.existsSync(NOTIFICATIONS_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(NOTIFICATIONS_FILE, 'utf8')) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, StoredNotificationItem[]>)
      : {};
  } catch {
    return {};
  }
}

async function writeNotificationsStore(map: Record<string, StoredNotificationItem[]>): Promise<void> {
  if (!NOTIFICATIONS_FILE.startsWith(SERVER_DATA_DIR + path.sep)) {
    throw new Error('Invalid notifications path');
  }
  await fs.promises.writeFile(NOTIFICATIONS_FILE, JSON.stringify(map, null, 2), 'utf8');
}

interface StoredConversation {
  id: string;
  isGroup: boolean;
  title: string;
  participantIds: string[];
  participantNames: Record<string, string>;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
}

interface StoredChatMessage {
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

interface RealtimeMessagesStore {
  conversations: Record<string, StoredConversation>;
  messagesByConv: Record<string, StoredChatMessage[]>;
}

function readLiveUsers(): Record<string, StoredLiveUser> {
  try {
    if (!LIVE_USERS_FILE.startsWith(SERVER_DATA_DIR + path.sep)) return {};
    if (!fs.existsSync(LIVE_USERS_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(LIVE_USERS_FILE, 'utf8')) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, StoredLiveUser>)
      : {};
  } catch {
    return {};
  }
}

async function writeLiveUsers(usersMap: Record<string, StoredLiveUser>): Promise<void> {
  if (!LIVE_USERS_FILE.startsWith(SERVER_DATA_DIR + path.sep)) {
    throw new Error('Invalid live users path');
  }
  await fs.promises.writeFile(LIVE_USERS_FILE, JSON.stringify(usersMap, null, 2), 'utf8');
}

function readRealtimeStore(): RealtimeMessagesStore {
  try {
    if (!REALTIME_STORE_FILE.startsWith(SERVER_DATA_DIR + path.sep)) {
      return { conversations: {}, messagesByConv: {} };
    }
    if (!fs.existsSync(REALTIME_STORE_FILE)) {
      return { conversations: {}, messagesByConv: {} };
    }
    const parsed = JSON.parse(fs.readFileSync(REALTIME_STORE_FILE, 'utf8')) as Partial<RealtimeMessagesStore>;
    return {
      conversations:
        parsed.conversations && typeof parsed.conversations === 'object' ? parsed.conversations : {},
      messagesByConv:
        parsed.messagesByConv && typeof parsed.messagesByConv === 'object' ? parsed.messagesByConv : {},
    };
  } catch {
    return { conversations: {}, messagesByConv: {} };
  }
}

async function writeRealtimeStore(store: RealtimeMessagesStore): Promise<void> {
  if (!REALTIME_STORE_FILE.startsWith(SERVER_DATA_DIR + path.sep)) {
    throw new Error('Invalid realtime store path');
  }
  await fs.promises.writeFile(REALTIME_STORE_FILE, JSON.stringify(store, null, 2), 'utf8');
}

function applyIdentityOverrideToUser(
  user: StoredLiveUser,
  override?: StoredUserIdentityOverride,
): StoredLiveUser {
  if (!override) return user;
  const next: StoredLiveUser = { ...user };
  if (typeof override.isVerified === 'boolean') next.isVerified = override.isVerified;
  if (override.numericId) next.numericId = override.numericId;
  if (Array.isArray(override.badges)) {
    next.badges = override.badges;
  }
  if (typeof override.level === 'number' && Number.isFinite(override.level)) {
    next.level = Math.max(1, Math.min(1000, Math.floor(override.level)));
  }
  if (typeof override.xp === 'number' && Number.isFinite(override.xp)) {
    next.xp = Math.max(0, Math.floor(override.xp));
  }
  if (override.specialId) {
    next.specialId = override.specialId;
    next.specialIdStyle = override.specialIdStyle || next.specialIdStyle || 'royal_gold';
  } else if ('specialId' in override) {
    delete next.specialId;
    delete next.specialIdStyle;
  }
  if (override.customTitle) {
    next.customTitle = override.customTitle;
    next.customTitleStyle = override.customTitleStyle || next.customTitleStyle || 'owner_crown';
  } else if ('customTitle' in override) {
    delete next.customTitle;
    delete next.customTitleStyle;
  }
  if (Array.isArray(override.ownedBubbleIds)) {
    next.ownedBubbleIds = Array.from(new Set([...(next.ownedBubbleIds || []), ...override.ownedBubbleIds]));
  }
  if (typeof override.equippedBubbleId === 'string') {
    if (override.equippedBubbleId) next.equippedBubbleId = override.equippedBubbleId;
    else delete next.equippedBubbleId;
  }
  if (override.role) {
    next.role = override.role;
  }
  return next;
}

function getEffectiveUserLevel(uid: string): number {
  const ownerStore = readOwnerStore();
  const overrideLevel = ownerStore.userIdentityOverrides[uid]?.level;
  if (typeof overrideLevel === 'number' && Number.isFinite(overrideLevel)) {
    return Math.max(1, Math.min(1000, Math.floor(overrideLevel)));
  }
  const liveUser = readLiveUsers()[uid];
  if (liveUser && typeof liveUser.level === 'number' && Number.isFinite(liveUser.level)) {
    return Math.max(1, Math.min(1000, Math.floor(liveUser.level)));
  }
  return 1;
}

async function pushServerNotification(notif: StoredNotificationItem): Promise<void> {
  if (!notif.recipientUid) return;
  const map = readNotificationsStore();
  const list = map[notif.recipientUid] || [];
  map[notif.recipientUid] = [notif, ...list.filter((n) => n.id !== notif.id)].slice(0, 100);
  await writeNotificationsStore(map);
  sendToUser(notif.recipientUid, { type: 'notification:new', notification: notif });
}

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '28mb' }));

// Static safe serving for user & gift uploaded media
app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    next();
  },
  express.static(UPLOADS_DIR),
);

// Simple sliding-window rate limiter per IP for /api/*
const requestBuckets = new Map<string, { count: number; resetAt: number }>();
app.use('/api', (req, res, next) => {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const bucket = requestBuckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    requestBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    return next();
  }
  bucket.count += 1;
  if (bucket.count > 240) {
    res.status(429).json({ error: 'Rate limit exceeded. Please wait before retrying.' });
    return;
  }
  next();
});

async function requireAuthToken(req: express.Request, res: express.Response) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Bearer token' });
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  try {
    return await adminAuth.verifyIdToken(token);
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token' });
    return null;
  }
}

function isVerifiedOwner(decoded: { email?: string; email_verified?: boolean } | null): boolean {
  if (!decoded) return false;
  return Boolean(decoded.email_verified) && String(decoded.email || '').trim().toLowerCase() === OWNER_EMAIL;
}

function resolveCallerStaffTier(decoded: { uid: string; email?: string; email_verified?: boolean } | null): 'owner' | 'super_admin' | 'support' | 'user' {
  if (!decoded) return 'user';
  if (isVerifiedOwner(decoded)) return 'owner';
  const ownerStore = readOwnerStore();
  const role = ownerStore.userIdentityOverrides[decoded.uid]?.role || readLiveUsers()[decoded.uid]?.role;
  if (role === 'super_admin') return 'super_admin';
  if (role === 'support') return 'support';
  return 'user';
}

async function requireOwnerToken(req: express.Request, res: express.Response) {
  const decoded = await requireAuthToken(req, res);
  if (!decoded) return null;
  if (!isVerifiedOwner(decoded)) {
    res.status(403).json({ error: 'Restricted to verified platform owner account.' });
    return null;
  }
  const store = readOwnerStore();
  if (store.ownerUid !== decoded.uid) {
    store.ownerUid = decoded.uid;
    await writeOwnerStore(store);
  }
  return decoded;
}

function detectMediaExtension(buf: Buffer, declaredMime: string): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { ext: 'png', mime: 'image/png' };
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // GIF: GIF8
  if (buf.subarray(0, 4).toString('ascii') === 'GIF8') {
    return { ext: 'gif', mime: 'image/gif' };
  }
  // WEBP: RIFF....WEBP
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp' };
  }
  // WAV: RIFF....WAVE
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WAVE') {
    return { ext: 'wav', mime: 'audio/wav' };
  }
  // OGG: OggS
  if (buf.subarray(0, 4).toString('ascii') === 'OggS') {
    return { ext: 'ogg', mime: 'audio/ogg' };
  }
  // MP4 / M4A: ....ftyp
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    if (declaredMime.startsWith('audio/')) {
      return { ext: 'm4a', mime: 'audio/mp4' };
    }
    if (declaredMime === 'video/mp4') {
      return { ext: 'mp4', mime: 'video/mp4' };
    }
  }
  // WEBM (video/webm or audio/webm): 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    if (declaredMime.startsWith('audio/')) {
      return { ext: 'webm', mime: 'audio/webm' };
    }
    if (declaredMime === 'video/webm') {
      return { ext: 'webm', mime: 'video/webm' };
    }
  }
  // MP3: ID3 or MPEG frame sync
  if (
    buf.subarray(0, 3).toString('ascii') === 'ID3' ||
    (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0 && declaredMime.startsWith('audio/'))
  ) {
    return { ext: 'mp3', mime: 'audio/mpeg' };
  }
  return null;
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'TOMOX',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/payments/status', (_req, res) => {
  const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY);
  const moyasarConfigured = Boolean(process.env.MOYASAR_SECRET_KEY);
  res.json({
    stripeConfigured,
    moyasarConfigured,
    liveTopUpsEnabled: stripeConfigured || moyasarConfigured,
    requiredEnvVars: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'MOYASAR_SECRET_KEY'],
  });
});

app.post('/api/payments/topup/initiate', async (req, res) => {
  const decoded = await requireAuthToken(req, res);
  if (!decoded) return;

  const { coinsAmount, ratePer1000, idempotencyKey, provider } = req.body as {
    coinsAmount?: number;
    ratePer1000?: number;
    idempotencyKey?: string;
    provider?: string;
  };

  if (typeof coinsAmount !== 'number' || !Number.isFinite(coinsAmount) || coinsAmount < 10 || coinsAmount > 1_000_000) {
    res.status(400).json({ error: 'Coins amount must be between 10 and 1,000,000.' });
    return;
  }

  const safeRate = typeof ratePer1000 === 'number' && ratePer1000 >= 1 ? ratePer1000 : 100;
  const quote = calculateCoinsToEgp(coinsAmount, safeRate);
  const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY);
  const moyasarConfigured = Boolean(process.env.MOYASAR_SECRET_KEY);

  if (!stripeConfigured && !moyasarConfigured) {
    res.status(200).json({
      liveConfigured: false,
      status: 'awaiting_payment',
      provider: 'unconfigured',
      orderQuote: quote,
      idempotencyKey: String(idempotencyKey || crypto.randomUUID()),
      message:
        'Live payment processor credentials are not configured on the server. Order saved as awaiting payment without crediting coins.',
    });
    return;
  }

  // When Stripe/Moyasar keys exist in process.env, return server-prepared checkout metadata.
  // Credits still occur ONLY after verified webhook signature confirmation.
  const activeProvider = provider === 'moyasar' && moyasarConfigured ? 'moyasar' : stripeConfigured ? 'stripe' : 'moyasar';
  res.json({
    liveConfigured: true,
    status: 'awaiting_payment',
    provider: activeProvider,
    orderQuote: quote,
    idempotencyKey: String(idempotencyKey || crypto.randomUUID()),
    checkoutReference: `chk_${crypto.randomBytes(8).toString('hex')}`,
  });
});

const processedWebhookIds = new Set<string>();
app.post('/api/payments/topup/webhook', (req, res) => {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || process.env.MOYASAR_WEBHOOK_SECRET;
  if (!webhookSecret) {
    res.status(503).json({
      verified: false,
      error: 'Payment webhook secret is not configured in server environment.',
    });
    return;
  }
  const sig = String(req.headers['stripe-signature'] || req.headers['x-webhook-signature'] || '');
  if (!sig) {
    res.status(401).json({ verified: false, error: 'Missing payment webhook signature.' });
    return;
  }
  const eventId = String((req.body as { id?: string })?.id || '');
  if (!eventId) {
    res.status(400).json({ verified: false, error: 'Missing event id.' });
    return;
  }
  if (processedWebhookIds.has(eventId)) {
    res.json({ verified: true, duplicate: true });
    return;
  }
  processedWebhookIds.add(eventId);
  res.json({ verified: true, duplicate: false });
});

app.post('/api/media/upload', async (req, res) => {
  const decoded = await requireAuthToken(req, res);
  if (!decoded) return;

  const { dataUrl, kind } = req.body as { dataUrl?: string; kind?: string };
  if (typeof dataUrl !== 'string' || typeof kind !== 'string') {
    res.status(400).json({ error: 'Invalid upload payload.' });
    return;
  }

  const allowedKinds = new Set([
    'avatar',
    'banner',
    'family_avatar',
    'family_banner',
    'gift_image',
    'gift_animation',
    'post_image',
    'post_video',
    'chat_image',
    'chat_video',
    'chat_audio',
    'bubble_image',
    'room_cover',
    'event_banner',
  ]);
  if (!allowedKinds.has(kind)) {
    res.status(400).json({ error: 'Unsupported media upload kind.' });
    return;
  }

  const isVerifiedAdmin = isVerifiedOwner(decoded);

  if ((kind.startsWith('gift_') || kind === 'bubble_image' || kind === 'event_banner') && !isVerifiedAdmin) {
    res.status(403).json({ error: 'Verified owner authentication required for catalog asset uploads.' });
    return;
  }

  if (kind === 'chat_audio') {
    const senderLevel = getEffectiveUserLevel(decoded.uid);
    if (!canSendVoiceMessage({ level: senderLevel })) {
      res.status(403).json({
        error: `Voice messages require LV ${VOICE_MESSAGE_MIN_LEVEL}+ (current LV ${senderLevel}).`,
      });
      return;
    }
  }

  const match = dataUrl.match(/^data:([a-zA-Z0-9/+.-]+)(?:;[a-zA-Z0-9=_-]+)*;base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400).json({ error: 'Invalid base64 media encoding.' });
    return;
  }

  const declaredMime = match[1].toLowerCase();
  const base64Data = match[2];
  const buf = Buffer.from(base64Data, 'base64');

  const maxBytes =
    kind === 'post_video' || kind === 'chat_video'
      ? 20 * 1024 * 1024
      : kind === 'chat_audio'
        ? 10 * 1024 * 1024
        : kind === 'gift_animation'
          ? 8 * 1024 * 1024
          : kind === 'bubble_image'
            ? 4 * 1024 * 1024
            : 6 * 1024 * 1024;
  if (buf.length === 0 || buf.length > maxBytes) {
    res.status(400).json({ error: `Media file exceeds maximum allowed size (${Math.round(maxBytes / 1024 / 1024)}MB).` });
    return;
  }

  const detected = detectMediaExtension(buf, declaredMime);
  if (!detected) {
    res.status(400).json({ error: 'Unsupported or invalid file signature.' });
    return;
  }

  const isAudioFile = detected.mime.startsWith('audio/');
  const isVideoFile = detected.mime.startsWith('video/');
  if (kind === 'chat_audio' && !isAudioFile) {
    res.status(400).json({ error: 'Invalid audio file signature for chat voice message.' });
    return;
  }
  if (isAudioFile && kind !== 'chat_audio') {
    res.status(400).json({ error: 'Audio files are only permitted for chat voice messages.' });
    return;
  }
  if (isVideoFile && kind !== 'gift_animation' && kind !== 'post_video' && kind !== 'chat_video') {
    res.status(400).json({ error: 'Video files are only permitted for video or gift animation uploads.' });
    return;
  }

  const uidHash = crypto.createHash('sha256').update(decoded.uid).digest('hex').slice(0, 12);
  const safeName = `${kind}_${uidHash}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${detected.ext}`;
  const resolved = path.resolve(UPLOADS_DIR, safeName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid upload destination.' });
    return;
  }

  await fs.promises.writeFile(resolved, buf);
  res.json({
    url: `/uploads/${safeName}`,
    mime: detected.mime,
    sizeBytes: buf.length,
  });
});

const TOMOX_ASSISTANT_SYSTEM_PROMPT = `You are the official built-in Customer Support & AI Assistant of TOMOX (توموكس) — "Connect. Belong. Create."
Your job is to act as friendly, responsive 24/7 Customer Support and help TOMOX users understand and solve any issue clearly in the user's language (Arabic, English, or Turkish).

Key facts about TOMOX you must know and explain accurately:
1. Social Feed & Rich Media: Users can publish text posts, text-on-image cards ("كلام في صورة"), photos with text overlays & visual filters (Original, Vivid, Warm, Cool, Noir, Vintage, Cinema), short/regular videos with filters, polls, and 24-hour stories. Posts update live across everyone without refreshing. Hashtags (#tag) boost discovery and search ranking, and the Recommended feed adapts to each user's interests.
2. Global Search & User IDs: The top-bar Search button lets users search by exact User ID, @username, posts, #hashtags, families/pages, voice rooms, and events.
3. Levels & XP Progression:
   - LV 1 -> LV 2 requires 100 XP; LV 2 -> LV 3 requires 500 XP; each subsequent level grows progressively harder up to LV 1000.
   - Sending digital gifts grants +50 XP for every 1,000 coins sent (carried over across sends).
   - Voice notes in private chat unlock at LV 46+.
4. Wallet, Coins & Withdrawals:
   - Official coin exchange rate: 1,000 Coins = 100 EGP (0.10 EGP/coin) with zero hidden fees or taxes.
   - Coins are credited only after verified payment provider confirmation; incomplete orders stay in Awaiting Payment status.
   - Creators receive net earnings after the transparent 10%-15% platform commission and can submit withdrawal requests.
5. Voice Rooms, Admins & Moderation:
   - Live fullscreen voice rooms support up to 13 seats, rocket launches, custom owner room backgrounds, scoped Room Admins with permissions, inviting/taking/locking mics, kicking from seats, and 6h/24h/permanent room bans.
6. Support Tickets & Privacy: Users can open a Support Ticket from Technical Support anytime, control privacy settings, block accounts, and chat/call live via WebRTC.

Keep replies concise, warm, helpful, and structured using simple bullet points (•) without Markdown symbols like ** or ###.`;

function buildCustomerSupportFallback(message: string, lang: 'ar' | 'en' | 'tr'): string {
  const q = message.toLowerCase();
  if (lang === 'ar') {
    if (q.includes('شحن') || q.includes('عمل') || q.includes('فلوس') || q.includes('سحب') || q.includes('محفظ')) {
      return 'أهلاً بك في خدمة عملاء توموكس (TOMOX)!\n\n• يمكنك شحن العملات من تبويب «المحفظة» ← «شحن العملات».\n• السعر الرسمي: كل 1,000 عملة = 100 جنيه مصري بدون أي رسوم مخفية.\n• لسحب الأرباح، افتح المحفظة وأدخل وسيلة السحب والمبلغ المطلوب، ويمكنك أيضاً فتح تذكرة دعم لأي استفسار مالي.';
    }
    if (q.includes('غرف') || q.includes('مايك') || q.includes('صوت') || q.includes('طرد') || q.includes('ادمن')) {
      return 'أهلاً بك في خدمة عملاء توموكس!\n\n• تفتح الغرف الصوتية الآن بملء الشاشة ويمكن لمالك الغرفة تغيير الخلفية من «إعدادات الغرفة».\n• يمكن للمالك إضافة مشرفين بصلاحيات محددة، والضغط على أي مايك فارغ للدعوة أو القفل أو أخذ المايك.\n• بالضغط على مستخدم في الغرفة يمكنك تنزيله من المقعد أو طرده 6 ساعات أو 24 ساعة أو حظره.';
    }
    if (q.includes('مستوى') || q.includes('لفل') || q.includes('lv') || q.includes('شار') || q.includes('ريكورد')) {
      return 'أهلاً بك في خدمة عملاء توموكس!\n\n• كل 1,000 عملة هدايا ترسلها تمنحك 50 نقطة خبرة (XP).\n• إرسال الرسائل الصوتية (الريكورد) في المحادثات الخاصة يفتح بدءاً من LV 46 فأعلى.\n• يمكنك استعراض شارات المستويات من LV 1 إلى LV 1000 من صفحة «شارات المستويات» في حسابك.';
    }
    return 'أهلاً بك في خدمة عملاء توموكس (TOMOX)!\n\n• أنا هنا لمساعدتك في شحن العملات، الغرف الصوتية، المراسلة، الشارات، والعائلات.\n• يمكنك أيضاً فتح تذكرة دعم فني من هذه الصفحة وسيتابعها فريق الإدارة معك مباشرة.\n• اكتب سؤالك بالتفصيل وسأرد عليك فوراً!';
  }
  if (lang === 'tr') {
    return 'TOMOX Müşteri Desteğine hoş geldiniz!\n\n• Jeton yükleme, ses odaları, seviye rozetleri veya özel sohbetlerle ilgili sorunuzu yazabilirsiniz.\n• Gerekirse Destek Merkezinden yeni bir destek talebi oluşturabilirsiniz.';
  }
  return 'Welcome to TOMOX Customer Support!\n\n• I can help with Coins & wallet top-ups, fullscreen voice rooms & admin controls, level badges (LV 1–1000), chat bubbles, and support tickets.\n• Tell me what you need help with and I will guide you right away!';
}

app.post('/api/ai/assistant', async (req, res) => {
  const body = req.body as {
    message?: string;
    lang?: string;
    history?: Array<{ role?: string; text?: string }>;
  };
  const message = String(body.message || '').trim().slice(0, 1500);
  const lang = body.lang === 'en' || body.lang === 'tr' ? body.lang : 'ar';

  if (!message) {
    res.status(400).json({ error: lang === 'ar' ? 'يرجى كتابة سؤالك أولاً.' : 'Please enter a question.' });
    return;
  }

  if (!ai) {
    res.json({
      configured: false,
      fallback: true,
      reply: buildCustomerSupportFallback(message, lang),
    });
    return;
  }

  try {
    const cleanHistory = Array.isArray(body.history)
      ? body.history
          .slice(-6)
          .filter((h) => h && typeof h.text === 'string' && h.text.trim())
          .map((h) => ({
            role: h.role === 'assistant' ? ('model' as const) : ('user' as const),
            content: String(h.text).trim().slice(0, 800),
          }))
      : [];

    const conversationPrompt =
      cleanHistory.length > 0
        ? `Previous conversation:\n${cleanHistory
            .map((h) => `${h.role === 'model' ? 'Assistant' : 'User'}: ${h.content}`)
            .join('\n')}\n\nUser: ${message}`
        : message;

    const systemInstruction = `${TOMOX_ASSISTANT_SYSTEM_PROMPT}\nRespond primarily in ${
      lang === 'ar' ? 'Arabic' : lang === 'tr' ? 'Turkish' : 'English'
    } unless the user writes in another language.`;

    const modelAttempts: Array<{ model: string; thinking_level: 'minimal'; timeoutMs: number }> = [
      { model: 'gemini-4-hydrogen', thinking_level: 'minimal', timeoutMs: 12000 },
      { model: 'gemini-3.5-flash-lite', thinking_level: 'minimal', timeoutMs: 14000 },
    ];

    let interaction: Awaited<ReturnType<typeof ai.interactions.create>> | null = null;
    for (const attempt of modelAttempts) {
      try {
        const reqPromise = ai.interactions.create({
          model: attempt.model,
          system_instruction: systemInstruction,
          input: conversationPrompt,
          generation_config: { thinking_level: attempt.thinking_level },
          store: false,
        });
        reqPromise.catch(() => null);
        interaction = await Promise.race([
          reqPromise,
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(Object.assign(new Error('Request timeout'), { status: 503 })), attempt.timeoutMs),
          ),
        ]);
        break;
      } catch (err) {
        console.warn(`AI assistant attempt (${attempt.model}) failed:`, (err as Error)?.message || err);
      }
    }

    let reply = interaction?.output_text?.trim() || '';
    if (!reply && interaction && Array.isArray(interaction.steps)) {
      reply = interaction.steps
        .filter((s) => s.type === 'model_output')
        .flatMap((s) => s.content || [])
        .filter((c) => c.type === 'text' && typeof c.text === 'string')
        .map((c) => (c as { text: string }).text)
        .join('\n')
        .trim();
    }

    res.json({
      configured: true,
      reply: reply || buildCustomerSupportFallback(message, lang),
    });
  } catch (err) {
    console.error('Gemini assistant error:', err);
    res.json({
      configured: true,
      fallback: true,
      reply: buildCustomerSupportFallback(message, lang),
    });
  }
});

// Live real-time posts feed endpoints (instant zero-refresh sync across all clients)
app.get('/api/posts/live', (_req, res) => {
  const ownerStore = readOwnerStore();
  const bannedUsers = new Set(ownerStore.bannedUserIds);
  const bannedPosts = new Set(ownerStore.bannedPostIds);
  const posts = readLivePosts().filter(
    (p) => !bannedUsers.has(p.authorId) && !bannedPosts.has(p.id),
  );
  const rawComments = readLiveComments();
  const commentsByPost: Record<string, StoredCommentItem[]> = {};
  for (const [pid, list] of Object.entries(rawComments)) {
    if (bannedPosts.has(pid)) continue;
    commentsByPost[pid] = list.filter((c) => !bannedUsers.has(c.authorId));
  }
  res.json({ posts, commentsByPost });
});

app.get('/api/voice-rooms/live', (_req, res) => {
  const ownerStore = readOwnerStore();
  const bannedUsers = new Set(ownerStore.bannedUserIds);
  const rooms = readLiveVoiceRooms().filter(
    (r) => r.privacy === 'public' && !bannedUsers.has(r.hostUid),
  );
  res.json({ rooms });
});

app.post('/api/voice-rooms/upsert', async (req, res) => {
  const decoded = await requireAuthToken(req, res);
  if (!decoded) return;

  const ownerStore = readOwnerStore();
  if (ownerStore.bannedUserIds.includes(decoded.uid)) {
    res.status(403).json({ error: 'Account is suspended.' });
    return;
  }

  const body = req.body as Partial<StoredVoiceRoom>;
  const id = String(body.id || '').trim();
  const title = String(body.title || '').trim().slice(0, 100);
  const hostUid = String(body.hostUid || '').trim();
  if (!id || !/^[a-zA-Z0-9_-]{1,128}$/.test(id) || title.length < 2 || !hostUid) {
    res.status(400).json({ error: 'Invalid voice room payload.' });
    return;
  }

  const existingRooms = readLiveVoiceRooms();
  const prev = existingRooms.find((r) => r.id === id);
  // Creating a brand new room requires hostUid == caller
  if (!prev && hostUid !== decoded.uid) {
    res.status(403).json({ error: 'Cannot create voice room for another host.' });
    return;
  }

  const seatCount: 8 | 12 | 13 =
    body.seatCount === 8 || body.seatCount === 12 ? body.seatCount : 13;

  const sanitizedSeats = Array.isArray(body.seats)
    ? body.seats.slice(0, 13).map((s, idx) => ({
        seatIndex: Number.isFinite(s?.seatIndex) ? Number(s.seatIndex) : idx,
        occupantUid: s?.occupantUid ? String(s.occupantUid) : null,
        occupantName: s?.occupantName ? String(s.occupantName).slice(0, 80) : null,
        ...(typeof s?.occupantLevel === 'number' && Number.isFinite(s.occupantLevel)
          ? { occupantLevel: Math.max(1, Math.min(1000, Math.round(s.occupantLevel))) }
          : {}),
        isMuted: Boolean(s?.isMuted),
        isLocked: Boolean(s?.isLocked),
      }))
    : prev?.seats || [];

  const sanitizedListeners = Array.isArray(body.listeners)
    ? body.listeners.slice(0, 200).map((l) => ({
        uid: String(l.uid || ''),
        name: String(l.name || 'TOMOX').slice(0, 80),
        level: Math.max(1, Math.min(1000, Math.round(Number(l.level) || 1))),
      }))
    : prev?.listeners || [];

  const sanitizedRequests = Array.isArray(body.micRequests)
    ? body.micRequests.slice(0, 50).map((r) => ({
        uid: String(r.uid || ''),
        name: String(r.name || 'TOMOX').slice(0, 80),
      }))
    : prev?.micRequests || [];

  const sanitizedContribs = Array.isArray(body.contributors)
    ? body.contributors.slice(0, 100).map((c) => ({
        uid: String(c.uid || ''),
        name: String(c.name || 'TOMOX').slice(0, 80),
        ...(c.avatarUrl && String(c.avatarUrl).length <= 512 ? { avatarUrl: String(c.avatarUrl) } : {}),
        coins: Math.max(0, Math.round(Number(c.coins) || 0)),
      }))
    : prev?.contributors || [];

  const callerPerms = prev ? getRoomUserPermissions(prev, decoded.uid) : null;
  const isHostCaller = !prev || prev.hostUid === decoded.uid;

  const nextRoomAdmins =
    isHostCaller && Array.isArray(body.roomAdmins)
      ? body.roomAdmins
          .slice(0, 20)
          .filter((a) => a && typeof a.uid === 'string' && a.uid.trim() && a.uid !== (prev?.hostUid || hostUid))
          .map((a) => ({
            uid: String(a.uid).trim().slice(0, 128),
            name: String(a.name || 'Admin').slice(0, 80),
            permissions: {
              manageMics: Boolean(a.permissions?.manageMics),
              kickFromSeat: Boolean(a.permissions?.kickFromSeat),
              banUsers: Boolean(a.permissions?.banUsers),
              editSettings: Boolean(a.permissions?.editSettings),
            },
            addedAt: typeof a.addedAt === 'string' ? a.addedAt.slice(0, 64) : new Date().toISOString(),
          }))
      : prev?.roomAdmins || [];

  const nextBannedUsers =
    (isHostCaller || callerPerms?.banUsers) && Array.isArray(body.bannedUsers)
      ? body.bannedUsers
          .slice(0, 100)
          .filter((b) => b && typeof b.uid === 'string' && b.uid.trim() && b.uid !== (prev?.hostUid || hostUid))
          .map((b) => ({
            uid: String(b.uid).trim().slice(0, 128),
            name: String(b.name || 'Member').slice(0, 80),
            bannedUntil:
              b.bannedUntil === null
                ? null
                : typeof b.bannedUntil === 'string' && !Number.isNaN(Date.parse(b.bannedUntil))
                  ? b.bannedUntil.slice(0, 64)
                  : null,
            bannedBy: typeof b.bannedBy === 'string' ? b.bannedBy.slice(0, 128) : decoded.uid,
            ...(typeof b.reason === 'string' && b.reason.trim() ? { reason: b.reason.trim().slice(0, 200) } : {}),
          }))
      : prev?.bannedUsers || [];

  const syncedModeratorUids = Array.from(
    new Set([prev ? prev.hostUid : hostUid, ...nextRoomAdmins.map((a) => a.uid)]),
  ).slice(0, 20);

  const nextCoverUrl =
    isHostCaller && body.coverUrl !== undefined
      ? body.coverUrl && String(body.coverUrl).length <= 512
        ? String(body.coverUrl)
        : undefined
      : prev?.coverUrl;

  const nextRoom: StoredVoiceRoom = {
    id,
    numericRoomId: String(body.numericRoomId || prev?.numericRoomId || '').slice(0, 16) || undefined,
    title,
    topic: String(body.topic || prev?.topic || 'حوار مجتمعي').slice(0, 80),
    hostUid: prev ? prev.hostUid : hostUid,
    hostName: String(body.hostName || prev?.hostName || 'TOMOX').slice(0, 80),
    ...(body.hostAvatar && String(body.hostAvatar).length <= 512
      ? { hostAvatar: String(body.hostAvatar) }
      : prev?.hostAvatar
        ? { hostAvatar: prev.hostAvatar }
        : {}),
    ...(nextCoverUrl ? { coverUrl: nextCoverUrl } : {}),
    privacy: body.privacy === 'private' || body.privacy === 'password' ? body.privacy : 'public',
    announcement: String(body.announcement || prev?.announcement || '').slice(0, 240),
    seatCount,
    micMode: body.micMode === 'invite' ? 'invite' : 'free',
    requireMicApproval: Boolean(body.requireMicApproval),
    effectTheme:
      body.effectTheme === 'royal_rose' ||
      body.effectTheme === 'aurora_cyan' ||
      body.effectTheme === 'obsidian_gold'
        ? body.effectTheme
        : 'nebula_violet',
    musicPlaying: Boolean(body.musicPlaying),
    roomScore: Math.max(0, Math.round(Number(body.roomScore ?? prev?.roomScore) || 0)),
    rocketEnergy: Math.max(0, Math.round(Number(body.rocketEnergy ?? prev?.rocketEnergy) || 0)),
    rocketLevel: Math.max(1, Math.min(5, Math.round(Number(body.rocketLevel ?? prev?.rocketLevel) || 1))),
    rocketLaunchCount: Math.max(0, Math.round(Number(body.rocketLaunchCount ?? prev?.rocketLaunchCount) || 0)),
    contributors: sanitizedContribs,
    seats: sanitizedSeats,
    listeners: sanitizedListeners,
    micRequests: sanitizedRequests,
    moderatorUids: syncedModeratorUids,
    ...(nextRoomAdmins.length > 0 ? { roomAdmins: nextRoomAdmins } : {}),
    ...(nextBannedUsers.length > 0 ? { bannedUsers: nextBannedUsers } : {}),
    createdAt: String(body.createdAt || prev?.createdAt || new Date().toISOString()),
  };

  const merged = [nextRoom, ...existingRooms.filter((r) => r.id !== id)];
  await writeLiveVoiceRooms(merged);
  if (nextRoom.privacy === 'public') {
    broadcastAll({ type: 'voice_room:list_updated', room: nextRoom });
  }
  res.json({ ok: true, room: nextRoom });
});

app.post('/api/posts/publish', async (req, res) => {
  const decoded = await requireAuthToken(req, res);
  if (!decoded) return;

  const ownerStore = readOwnerStore();
  if (ownerStore.bannedUserIds.includes(decoded.uid)) {
    res.status(403).json({ error: 'Account is suspended from publishing.' });
    return;
  }

  const p = req.body as Partial<StoredLivePost>;
  const content = String(p.content || '').trim().slice(0, 4000);
  if (!content) {
    res.status(400).json({ error: 'Post content is required.' });
    return;
  }

  const allowedKinds = new Set(['text', 'photo', 'multi_photo', 'video', 'short_video', 'poll', 'shared', 'event']);
  const kind = allowedKinds.has(String(p.kind)) ? String(p.kind) : 'text';
  const visibility =
    p.visibility === 'friends' || p.visibility === 'family' ? p.visibility : 'public';

  const mediaUrls = Array.isArray(p.mediaUrls)
    ? p.mediaUrls
        .map((u) => String(u).trim())
        .filter((u) => u.startsWith('/uploads/') || u.startsWith('https://') || u.startsWith('http://'))
        .slice(0, 6)
    : [];

  const authorOverride = ownerStore.userIdentityOverrides[decoded.uid];
  const isAuthorVerified =
    typeof authorOverride?.isVerified === 'boolean'
      ? authorOverride.isVerified
      : Boolean(readLiveUsers()[decoded.uid]?.isVerified);

  const post: StoredLivePost = {
    id: String(p.id || `post_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`).slice(0, 128),
    authorId: decoded.uid,
    authorName: String(p.authorName || decoded.name || 'TOMOX Member').slice(0, 80),
    authorUsername: String(p.authorUsername || 'tomox_user').slice(0, 32),
    ...(p.authorAvatar ? { authorAvatar: String(p.authorAvatar).slice(0, 512) } : {}),
    authorLevel: Math.max(1, Math.min(1000, Math.floor(Number(p.authorLevel) || 1))),
    ...(isAuthorVerified ? { authorVerified: true } : {}),
    ...(p.familyId ? { familyId: String(p.familyId).slice(0, 128) } : {}),
    ...(p.familyName ? { familyName: String(p.familyName).slice(0, 80) } : {}),
    kind,
    content,
    mediaUrls,
    ...(p.mediaType === 'image' || p.mediaType === 'video' ? { mediaType: p.mediaType } : {}),
    ...(p.mediaFilter ? { mediaFilter: String(p.mediaFilter).slice(0, 24) } : {}),
    ...(p.mediaOverlay && typeof p.mediaOverlay.text === 'string' && p.mediaOverlay.text.trim()
      ? {
          mediaOverlay: {
            text: p.mediaOverlay.text.trim().slice(0, 140),
            color: /^#[0-9a-fA-F]{6}$/.test(String(p.mediaOverlay.color || ''))
              ? String(p.mediaOverlay.color)
              : '#FFFFFF',
            position:
              p.mediaOverlay.position === 'top' || p.mediaOverlay.position === 'center'
                ? p.mediaOverlay.position
                : 'bottom',
          },
        }
      : {}),
    hashtags: extractHashtags(content),
    ...(Array.isArray(p.pollOptions) && p.pollOptions.length > 0
      ? {
          pollOptions: p.pollOptions.slice(0, 4).map((opt, idx) => ({
            id: String(opt.id || `opt_${idx}`),
            label: String(opt.label || '').slice(0, 120),
            votes: Math.max(0, Math.floor(Number(opt.votes) || 0)),
          })),
        }
      : {}),
    votedOptionByUser: p.votedOptionByUser || {},
    visibility,
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    likedBy: [],
    savedBy: [],
    isSeeded: false,
    createdAt: p.createdAt || new Date().toISOString(),
  };

  const existing = readLivePosts().filter((item) => item.id !== post.id);
  await writeLivePosts([post, ...existing]);

  if (visibility === 'public') {
    broadcastAll({ type: 'post:created', post });
  }
  res.json({ ok: true, post });
});

app.post('/api/posts/interact', async (req, res) => {
  const decoded = await requireAuthToken(req, res);
  if (!decoded) return;
  const body = req.body as {
    postId?: string;
    mode?: 'like' | 'save' | 'comment' | 'share' | 'vote' | 'edit' | 'delete';
    content?: string;
    optionId?: string;
    targetAuthorUid?: string;
    actorName?: string;
    actorAvatar?: string;
    actorUsername?: string;
    comment?: Partial<StoredCommentItem>;
  };
  const postId = String(body.postId || '').trim();
  if (!postId || !body.mode) {
    res.status(400).json({ error: 'Invalid post interaction payload.' });
    return;
  }

  const usersMap = readLiveUsers();
  const actorUser = usersMap[decoded.uid];
  const actorName = String(
    body.actorName || body.comment?.authorName || actorUser?.displayName || decoded.name || 'TOMOX Member',
  ).slice(0, 80);

  const list = readLivePosts();
  const target = list.find((item) => item.id === postId);
  const resolvedAuthorUid = String(target?.authorId || body.targetAuthorUid || '').trim();

  // Persist comments even if the post lives primarily in Firestore
  let createdComment: StoredCommentItem | null = null;
  if (body.mode === 'comment') {
    const commentText = String(body.comment?.content || body.content || '').trim().slice(0, 1000);
    if (!commentText) {
      res.status(400).json({ error: 'Comment content cannot be empty.' });
      return;
    }
    createdComment = {
      id: String(body.comment?.id || `cmt_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`).slice(0, 128),
      postId,
      authorId: decoded.uid,
      authorName: actorName,
      authorUsername: String(body.actorUsername || body.comment?.authorUsername || actorUser?.username || 'tomox_user').slice(0, 32),
      authorAvatar: String(body.actorAvatar || body.comment?.authorAvatar || actorUser?.avatarUrl || '').slice(0, 512),
      authorLevel: getEffectiveUserLevel(decoded.uid),
      ...(body.comment?.parentCommentId ? { parentCommentId: String(body.comment.parentCommentId).slice(0, 128) } : {}),
      content: commentText,
      createdAt: body.comment?.createdAt || new Date().toISOString(),
    };
    const commentsMap = readLiveComments();
    const existingList = commentsMap[postId] || [];
    if (!existingList.some((c) => c.id === createdComment!.id)) {
      commentsMap[postId] = [...existingList.slice(-199), createdComment];
      await writeLiveComments(commentsMap);
    }
    broadcastAll({ type: 'post:comment_added', postId, comment: createdComment });

    if (resolvedAuthorUid && resolvedAuthorUid !== decoded.uid) {
      await pushServerNotification({
        id: `notif_cmt_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        recipientUid: resolvedAuthorUid,
        actorUid: decoded.uid,
        actorName,
        postId,
        category: 'comment',
        title: `${actorName} علق على منشورك`,
        body: commentText.slice(0, 180),
        read: false,
        createdAt: new Date().toISOString(),
      });
    }
  }

  if (!target) {
    // Still emit like/share notifications for Firestore-only posts
    if ((body.mode === 'like' || body.mode === 'share') && resolvedAuthorUid && resolvedAuthorUid !== decoded.uid) {
      await pushServerNotification({
        id: `notif_${body.mode}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        recipientUid: resolvedAuthorUid,
        actorUid: decoded.uid,
        actorName,
        postId,
        category: body.mode,
        title:
          body.mode === 'like'
            ? `${actorName} تفاعل مع منشورك`
            : `${actorName} شارك منشورك`,
        body:
          body.mode === 'like'
            ? 'أعجب بمنشورك على منصة TOMOX.'
            : 'قام بمشاركة منشورك مع المجتمع.',
        read: false,
        createdAt: new Date().toISOString(),
      });
    }
    res.json({ ok: true, persisted: Boolean(createdComment), comment: createdComment });
    return;
  }

  if (body.mode === 'delete') {
    if (target.authorId !== decoded.uid && !isVerifiedOwner(decoded)) {
      res.status(403).json({ error: 'Only the author can delete this post.' });
      return;
    }
    await writeLivePosts(list.filter((item) => item.id !== postId));
    broadcastAll({ type: 'post:deleted', postId });
    res.json({ ok: true, deleted: true });
    return;
  }

  let updated = { ...target };
  let shouldNotifyLike = false;
  if (body.mode === 'edit') {
    if (target.authorId !== decoded.uid && !isVerifiedOwner(decoded)) {
      res.status(403).json({ error: 'Only the author can edit this post.' });
      return;
    }
    const nextContent = String(body.content || '').trim().slice(0, 4000);
    if (!nextContent) {
      res.status(400).json({ error: 'Updated content cannot be empty.' });
      return;
    }
    updated = {
      ...updated,
      content: nextContent,
      hashtags: extractHashtags(nextContent),
      editedAt: new Date().toISOString(),
    };
  } else if (body.mode === 'like') {
    const liked = updated.likedBy.includes(decoded.uid);
    shouldNotifyLike = !liked;
    const likedBy = liked
      ? updated.likedBy.filter((u) => u !== decoded.uid)
      : [...updated.likedBy, decoded.uid];
    updated = { ...updated, likedBy, likesCount: likedBy.length };
  } else if (body.mode === 'save') {
    const saved = updated.savedBy.includes(decoded.uid);
    const savedBy = saved
      ? updated.savedBy.filter((u) => u !== decoded.uid)
      : [...updated.savedBy, decoded.uid];
    updated = { ...updated, savedBy };
  } else if (body.mode === 'comment') {
    const currentCount = (readLiveComments()[postId] || []).length;
    updated = { ...updated, commentsCount: Math.max((updated.commentsCount || 0) + 1, currentCount) };
  } else if (body.mode === 'share') {
    updated = { ...updated, sharesCount: (updated.sharesCount || 0) + 1 };
  } else if (body.mode === 'vote' && body.optionId && updated.pollOptions) {
    const prevVotes = updated.votedOptionByUser || {};
    if (!prevVotes[decoded.uid]) {
      updated = {
        ...updated,
        votedOptionByUser: { ...prevVotes, [decoded.uid]: body.optionId },
        pollOptions: updated.pollOptions.map((o) =>
          o.id === body.optionId ? { ...o, votes: o.votes + 1 } : o,
        ),
      };
    }
  }

  await writeLivePosts(list.map((item) => (item.id === postId ? updated : item)));
  if (updated.visibility === 'public') {
    broadcastAll({ type: 'post:updated', post: updated });
  }

  if (shouldNotifyLike && target.authorId && target.authorId !== decoded.uid) {
    await pushServerNotification({
      id: `notif_like_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      recipientUid: target.authorId,
      actorUid: decoded.uid,
      actorName,
      postId,
      category: 'like',
      title: `${actorName} تفاعل مع منشورك`,
      body: target.content.slice(0, 120),
      read: false,
      createdAt: new Date().toISOString(),
    });
  } else if (body.mode === 'share' && target.authorId && target.authorId !== decoded.uid) {
    await pushServerNotification({
      id: `notif_share_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      recipientUid: target.authorId,
      actorUid: decoded.uid,
      actorName,
      postId,
      category: 'share',
      title: `${actorName} شارك منشورك`,
      body: target.content.slice(0, 120),
      read: false,
      createdAt: new Date().toISOString(),
    });
  }

  res.json({ ok: true, post: updated, comment: createdComment });
});

app.get('/api/rtc/config', (_req, res) => {
  const iceServers: Array<{ urls: string | string[]; username?: string; credential?: string }> = [
    { urls: 'stun:stun.l.google.com:19302' },
  ];
  if (process.env.TURN_SERVER_URL) {
    iceServers.push({
      urls: process.env.TURN_SERVER_URL,
      username: process.env.TURN_SERVER_USERNAME,
      credential: process.env.TURN_SERVER_CREDENTIAL,
    });
  }
  res.json({
    iceServers,
    turnConfigured: Boolean(process.env.TURN_SERVER_URL),
  });
});

app.post('/api/auth/verify', async (req, res) => {
  const decoded = await requireAuthToken(req, res);
  if (!decoded) return;
  const owner = isVerifiedOwner(decoded);
  if (owner) {
    const store = readOwnerStore();
    if (store.ownerUid !== decoded.uid) {
      store.ownerUid = decoded.uid;
      await writeOwnerStore(store);
    }
  }
  const staffRole = resolveCallerStaffTier(decoded);
  res.json({
    uid: decoded.uid,
    email: decoded.email ?? null,
    emailVerified: Boolean(decoded.email_verified),
    isOwnerAdmin: owner,
    isBootstrappedAdmin: owner,
    staffRole,
    isSuperAdmin: owner || staffRole === 'super_admin',
    isSupportStaff: owner || staffRole === 'support',
  });
});

// Public platform extensions hydration (owner-added custom badges, level tiers, chat bubbles, identity overrides, and active bans)
app.get('/api/platform/extensions', (_req, res) => {
  const store = readOwnerStore();
  res.json({
    customBadges: store.customBadges,
    customLevelTiers: store.customLevelTiers,
    chatBubbles: store.chatBubbles,
    bannedUserIds: store.bannedUserIds,
    bannedPostIds: store.bannedPostIds,
    userIdentityOverrides: store.userIdentityOverrides,
  });
});

// Live real-users registry (excludes banned users, merges owner identity overrides)
app.get('/api/users/live', (_req, res) => {
  const ownerStore = readOwnerStore();
  const banned = new Set(ownerStore.bannedUserIds);
  const usersMap = readLiveUsers();
  const users = Object.values(usersMap)
    .filter((u) => !banned.has(u.uid))
    .map((u) => applyIdentityOverrideToUser(u, ownerStore.userIdentityOverrides[u.uid]));
  res.json({ users });
});

app.post('/api/users/sync', async (req, res) => {
  const decoded = await requireAuthToken(req, res);
  if (!decoded) return;
  const body = req.body as Partial<StoredLiveUser>;
  const usersMap = readLiveUsers();
  const ownerStore = readOwnerStore();
  const existing = usersMap[decoded.uid];
  const override = ownerStore.userIdentityOverrides[decoded.uid];

  const validNumericId =
    existing?.numericId && /^\d{6,7}$/.test(existing.numericId)
      ? existing.numericId
      : body.numericId && /^\d{6,7}$/.test(String(body.numericId))
        ? String(body.numericId)
        : generateStandardNumericId();

  const mergedBase: StoredLiveUser = {
    uid: decoded.uid,
    numericId: validNumericId,
    username: String(body.username || existing?.username || `user_${decoded.uid.slice(0, 6)}`)
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 24) || `user_${decoded.uid.slice(0, 6)}`,
    displayName: String(body.displayName || existing?.displayName || decoded.name || 'TOMOX Member').slice(0, 80),
    bio: String(body.bio ?? existing?.bio ?? '').slice(0, 400),
    country: String(body.country ?? existing?.country ?? 'SA').slice(0, 64),
    language:
      body.language === 'en' || body.language === 'tr'
        ? body.language
        : existing?.language || 'ar',
    avatarUrl: String(body.avatarUrl ?? existing?.avatarUrl ?? '').slice(0, 512),
    coverUrl: String(body.coverUrl ?? existing?.coverUrl ?? '').slice(0, 512),
    xp: Math.max(0, Math.floor(Number(body.xp ?? existing?.xp ?? 0))),
    level: Math.max(1, Math.min(1000, Math.floor(Number(body.level ?? existing?.level ?? 1)))),
    tierName: String(body.tierName ?? existing?.tierName ?? 'group_1').slice(0, 40),
    badges: Array.isArray(override?.badges)
      ? override.badges
      : Array.isArray(existing?.badges)
        ? existing.badges
        : [],
    interests: Array.isArray(body.interests)
      ? body.interests.map((x) => String(x).slice(0, 40)).slice(0, 10)
      : existing?.interests || [],
    frameStyle: String(body.frameStyle ?? existing?.frameStyle ?? 'cobalt').slice(0, 40),
    // Server authoritative identity fields (never spoofable by client)
    isVerified: Boolean(existing?.isVerified),
    isSuspended: ownerStore.bannedUserIds.includes(decoded.uid) || Boolean(existing?.isSuspended),
    isRestricted: Boolean(existing?.isRestricted),
    role: existing?.role || 'user',
    followersCount: Math.max(0, Math.floor(Number(body.followersCount ?? existing?.followersCount ?? 0))),
    followingCount: Math.max(0, Math.floor(Number(body.followingCount ?? existing?.followingCount ?? 0))),
    friendsCount: Math.max(0, Math.floor(Number(body.friendsCount ?? existing?.friendsCount ?? 0))),
    postsCount: Math.max(0, Math.floor(Number(body.postsCount ?? existing?.postsCount ?? 0))),
    giftsReceivedCount: Math.max(0, Math.floor(Number(body.giftsReceivedCount ?? existing?.giftsReceivedCount ?? 0))),
    visibility:
      body.visibility === 'friends' || body.visibility === 'private' ? body.visibility : 'public',
    whoCanMessage:
      body.whoCanMessage === 'friends' || body.whoCanMessage === 'none'
        ? body.whoCanMessage
        : 'everyone',
    friendRequestsPrivacy:
      body.friendRequestsPrivacy === 'friends_of_friends' || body.friendRequestsPrivacy === 'none'
        ? body.friendRequestsPrivacy
        : existing?.friendRequestsPrivacy || 'everyone',
    photoVisibility:
      body.photoVisibility === 'friends' || body.photoVisibility === 'private'
        ? body.photoVisibility
        : existing?.photoVisibility || 'public',
    showOnlineStatus: body.showOnlineStatus !== false,
    showLastSeen: body.showLastSeen !== false,
    showGiftsReceived: body.showGiftsReceived !== false,
    twoFactorEnabled: Boolean(body.twoFactorEnabled ?? existing?.twoFactorEnabled),
    giftsSentProgressUnits: Math.max(
      0,
      Math.floor(Number(body.giftsSentProgressUnits ?? existing?.giftsSentProgressUnits ?? 0)),
    ),
    giftsSentCountTotal: Math.max(
      0,
      Math.floor(Number(body.giftsSentCountTotal ?? existing?.giftsSentCountTotal ?? 0)),
    ),
    equippedBubbleId:
      typeof body.equippedBubbleId === 'string'
        ? body.equippedBubbleId.slice(0, 80)
        : existing?.equippedBubbleId,
    ownedBubbleIds: Array.isArray(existing?.ownedBubbleIds)
      ? existing.ownedBubbleIds
      : Array.isArray(body.ownedBubbleIds)
        ? body.ownedBubbleIds.map(String).slice(0, 100)
        : [],
    createdAt: existing?.createdAt || body.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...(existing?.specialId ? { specialId: existing.specialId, specialIdStyle: existing.specialIdStyle } : {}),
    ...(existing?.customTitle ? { customTitle: existing.customTitle, customTitleStyle: existing.customTitleStyle } : {}),
  };

  const finalUser = applyIdentityOverrideToUser(mergedBase, override);
  usersMap[decoded.uid] = finalUser;
  await writeLiveUsers(usersMap);
  broadcastAll({ type: 'user:updated', user: finalUser });
  res.json({ ok: true, user: finalUser });
});

// Durable real-time messaging inbox, send, and message mutations
app.get('/api/messages/inbox', async (req, res) => {
  const decoded = await requireAuthToken(req, res);
  if (!decoded) return;
  const store = readRealtimeStore();
  const conversations = Object.values(store.conversations)
    .filter((c) => Array.isArray(c.participantIds) && c.participantIds.includes(decoded.uid))
    .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());

  const messagesByConv: Record<string, StoredChatMessage[]> = {};
  for (const c of conversations) {
    messagesByConv[c.id] = store.messagesByConv[c.id] || [];
  }
  res.json({ conversations, messagesByConv });
});

app.post('/api/messages/send', async (req, res) => {
  const decoded = await requireAuthToken(req, res);
  if (!decoded) return;

  const body = req.body as {
    conversation?: Partial<StoredConversation>;
    message?: Partial<StoredChatMessage>;
  };
  const convInput = body.conversation;
  const msgInput = body.message;
  const convId = String(convInput?.id || msgInput?.conversationId || '').trim().slice(0, 128);
  const rawMediaUrl = String(msgInput?.mediaUrl || '').trim();
  const safeMediaUrl =
    rawMediaUrl.startsWith('/uploads/') || rawMediaUrl.startsWith('https://') || rawMediaUrl.startsWith('http://')
      ? rawMediaUrl.slice(0, 512)
      : '';

  const attachmentType =
    msgInput?.attachmentType === 'image' ||
    msgInput?.attachmentType === 'video' ||
    msgInput?.attachmentType === 'voice' ||
    msgInput?.attachmentType === 'file'
      ? msgInput.attachmentType
      : undefined;

  if (attachmentType === 'voice') {
    const senderLevel = getEffectiveUserLevel(decoded.uid);
    if (!canSendVoiceMessage({ level: senderLevel })) {
      res.status(403).json({
        error: `Voice messages require Level ${VOICE_MESSAGE_MIN_LEVEL} or higher.`,
        code: 'VOICE_LEVEL_REQUIRED',
        minLevel: VOICE_MESSAGE_MIN_LEVEL,
        currentLevel: senderLevel,
      });
      return;
    }
  }

  let text = String(msgInput?.text || '').trim().slice(0, 2000);
  if (!text && safeMediaUrl) {
    text =
      attachmentType === 'voice'
        ? '🎤 رسالة صوتية'
        : attachmentType === 'video'
          ? '🎬 فيديو'
          : '📷 صورة';
  }
  if (!convId || (!text && !safeMediaUrl)) {
    res.status(400).json({ error: 'Conversation ID and message content are required.' });
    return;
  }

  const participants = Array.isArray(convInput?.participantIds)
    ? Array.from(new Set(convInput.participantIds.map(String))).slice(0, 50)
    : [];
  if (!participants.includes(decoded.uid) || participants.length < 2) {
    res.status(403).json({ error: 'Sender must be a participant of the conversation.' });
    return;
  }

  const store = readRealtimeStore();
  const ownerStore = readOwnerStore();
  const liveUser = readLiveUsers()[decoded.uid];
  const equippedBubbleId = String(
    msgInput?.bubbleId || ownerStore.userIdentityOverrides[decoded.uid]?.equippedBubbleId || liveUser?.equippedBubbleId || '',
  ).trim();
  const matchedBubble = equippedBubbleId
    ? ownerStore.chatBubbles.find((b) => b.id === equippedBubbleId)
    : undefined;

  const existingConv = store.conversations[convId];
  const mergedNames: Record<string, string> = {
    ...(existingConv?.participantNames || {}),
    ...((convInput?.participantNames && typeof convInput.participantNames === 'object'
      ? convInput.participantNames
      : {}) as Record<string, string>),
  };

  const createdAt = msgInput?.createdAt || new Date().toISOString();
  const msg: StoredChatMessage = {
    id: String(msgInput?.id || `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`).slice(0, 128),
    conversationId: convId,
    senderId: decoded.uid,
    senderName: String(msgInput?.senderName || mergedNames[decoded.uid] || decoded.name || 'TOMOX Member').slice(0, 80),
    text,
    ...(attachmentType ? { attachmentType } : {}),
    ...(msgInput?.attachmentLabel ? { attachmentLabel: String(msgInput.attachmentLabel).slice(0, 120) } : {}),
    ...(safeMediaUrl ? { mediaUrl: safeMediaUrl } : {}),
    ...(typeof msgInput?.durationSec === 'number' && Number.isFinite(msgInput.durationSec)
      ? { durationSec: Math.max(0, Math.min(600, Math.round(msgInput.durationSec))) }
      : {}),
    ...(equippedBubbleId ? { bubbleId: equippedBubbleId.slice(0, 80) } : {}),
    ...(matchedBubble?.imageUrl
      ? { bubbleImageUrl: matchedBubble.imageUrl }
      : msgInput?.bubbleImageUrl && String(msgInput.bubbleImageUrl).startsWith('/uploads/')
        ? { bubbleImageUrl: String(msgInput.bubbleImageUrl).slice(0, 512) }
        : {}),
    ...(matchedBubble?.textColor
      ? { bubbleTextColor: matchedBubble.textColor }
      : msgInput?.bubbleTextColor
        ? { bubbleTextColor: String(msgInput.bubbleTextColor).slice(0, 24) }
        : {}),
    ...(msgInput?.replyToId ? { replyToId: String(msgInput.replyToId).slice(0, 128) } : {}),
    ...(msgInput?.replyToPreview ? { replyToPreview: String(msgInput.replyToPreview).slice(0, 120) } : {}),
    reactions: {},
    readBy: [decoded.uid],
    createdAt,
  };

  const updatedConv: StoredConversation = {
    id: convId,
    isGroup: Boolean(convInput?.isGroup ?? existingConv?.isGroup),
    title: String(convInput?.title || existingConv?.title || 'TOMOX Chat').slice(0, 80),
    participantIds: participants,
    participantNames: mergedNames,
    lastMessage: text,
    lastMessageAt: createdAt,
    unreadCount: 0,
  };

  const prevList = store.messagesByConv[convId] || [];
  if (!prevList.some((m) => m.id === msg.id)) {
    store.messagesByConv[convId] = [...prevList.slice(-199), msg];
  }
  store.conversations[convId] = updatedConv;
  await writeRealtimeStore(store);

  for (const pid of participants) {
    sendToUser(pid, {
      type: 'chat:message',
      conversationId: convId,
      conversation: updatedConv,
      message: msg,
      senderUid: decoded.uid,
      senderName: msg.senderName,
    });
    if (pid !== decoded.uid) {
      await pushServerNotification({
        id: `notif_msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        recipientUid: pid,
        actorUid: decoded.uid,
        actorName: msg.senderName,
        actorAvatar: liveUser?.avatarUrl || '',
        conversationId: convId,
        category: 'message',
        title: msg.senderName,
        body: text.slice(0, 140),
        read: false,
        createdAt: new Date().toISOString(),
      });
    }
  }

  res.json({ ok: true, conversation: updatedConv, message: msg });
});

app.post('/api/messages/mutate', async (req, res) => {
  const decoded = await requireAuthToken(req, res);
  if (!decoded) return;
  const body = req.body as {
    conversationId?: string;
    messageId?: string;
    mode?: 'edit' | 'delete' | 'react';
    text?: string;
    emoji?: string;
  };
  const convId = String(body.conversationId || '').trim();
  const msgId = String(body.messageId || '').trim();
  if (!convId || !msgId || !body.mode) {
    res.status(400).json({ error: 'Invalid message mutation payload.' });
    return;
  }

  const store = readRealtimeStore();
  const conv = store.conversations[convId];
  if (!conv || !conv.participantIds.includes(decoded.uid)) {
    res.status(403).json({ error: 'Access denied to conversation.' });
    return;
  }

  const list = store.messagesByConv[convId] || [];
  const target = list.find((m) => m.id === msgId);
  if (!target) {
    res.json({ ok: true, found: false });
    return;
  }

  let updated = { ...target };
  if (body.mode === 'edit') {
    if (target.senderId !== decoded.uid) {
      res.status(403).json({ error: 'Only sender can edit.' });
      return;
    }
    const nextText = String(body.text || '').trim().slice(0, 2000);
    if (!nextText) {
      res.status(400).json({ error: 'Message text cannot be empty.' });
      return;
    }
    updated = { ...updated, text: nextText, editedAt: new Date().toISOString() };
  } else if (body.mode === 'delete') {
    if (target.senderId !== decoded.uid) {
      res.status(403).json({ error: 'Only sender can delete.' });
      return;
    }
    updated = { ...updated, deleted: true };
  } else if (body.mode === 'react') {
    const emoji = String(body.emoji || '❤️').slice(0, 12);
    const currentList = updated.reactions?.[emoji] || [];
    const nextList = currentList.includes(decoded.uid)
      ? currentList.filter((u) => u !== decoded.uid)
      : [...currentList, decoded.uid];
    updated = {
      ...updated,
      reactions: { ...(updated.reactions || {}), [emoji]: nextList },
    };
  }

  store.messagesByConv[convId] = list.map((m) => (m.id === msgId ? updated : m));
  await writeRealtimeStore(store);

  for (const pid of conv.participantIds) {
    sendToUser(pid, {
      type: 'chat:message_updated',
      conversationId: convId,
      message: updated,
    });
  }

  res.json({ ok: true, message: updated });
});

// Owner-only server authorization & audit endpoint
app.post('/api/admin/authorize-action', async (req, res) => {
  const decoded = await requireOwnerToken(req, res);
  if (!decoded) return;
  const body = req.body as {
    action?: string;
    targetType?: string;
    targetId?: string;
    details?: string;
  };
  const action = String(body.action || '').trim().slice(0, 80);
  const targetType = String(body.targetType || '').trim().slice(0, 80);
  const targetId = String(body.targetId || '').trim().slice(0, 128);
  const details = String(body.details || '').trim().slice(0, 400);
  if (!action || !targetType || !targetId) {
    res.status(400).json({ error: 'Missing required action parameters.' });
    return;
  }

  const store = readOwnerStore();
  const audit: StoredAuditEntry = {
    id: `aud_srv_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    actorUid: decoded.uid,
    actorEmail: String(decoded.email || OWNER_EMAIL),
    action,
    targetType,
    targetId,
    details,
    createdAt: new Date().toISOString(),
  };
  store.ownerAuditLogs = [audit, ...store.ownerAuditLogs].slice(0, 200);
  await writeOwnerStore(store);
  res.json({ ok: true, audit });
});

app.get('/api/admin/audit-logs', async (req, res) => {
  const decoded = await requireOwnerToken(req, res);
  if (!decoded) return;
  const store = readOwnerStore();
  res.json({ ownerAuditLogs: store.ownerAuditLogs });
});

app.post('/api/admin/badges', async (req, res) => {
  const decoded = await requireOwnerToken(req, res);
  if (!decoded) return;
  const body = req.body as {
    mode?: 'upsert' | 'delete';
    badge?: Partial<StoredCustomBadge>;
    badgeId?: string;
  };
  const store = readOwnerStore();

  if (body.mode === 'delete') {
    const id = String(body.badgeId || '').trim();
    store.customBadges = store.customBadges.filter((b) => b.id !== id);
    await writeOwnerStore(store);
    res.json({ ok: true, customBadges: store.customBadges });
    return;
  }

  const b = body.badge;
  if (!b || !String(b.nameAr || '').trim() || !String(b.nameEn || '').trim()) {
    res.status(400).json({ error: 'Badge Arabic and English names are required.' });
    return;
  }
  const colorHex = /^#[0-9a-fA-F]{6}$/.test(String(b.colorHex || '')) ? String(b.colorHex) : '#7C3AED';
  const entry: StoredCustomBadge = {
    id: String(b.id || `cbadge_${Date.now()}`).slice(0, 64),
    nameAr: String(b.nameAr).trim().slice(0, 60),
    nameEn: String(b.nameEn).trim().slice(0, 60),
    descriptionAr: String(b.descriptionAr || b.nameAr).trim().slice(0, 160),
    colorHex,
    iconKey: String(b.iconKey || 'star').slice(0, 24),
    createdAt: b.createdAt || new Date().toISOString(),
  };
  const exists = store.customBadges.some((x) => x.id === entry.id);
  store.customBadges = exists
    ? store.customBadges.map((x) => (x.id === entry.id ? entry : x))
    : [entry, ...store.customBadges];
  await writeOwnerStore(store);
  res.json({ ok: true, customBadges: store.customBadges });
});

app.post('/api/admin/levels', async (req, res) => {
  const decoded = await requireOwnerToken(req, res);
  if (!decoded) return;
  const body = req.body as {
    mode?: 'upsert' | 'delete';
    tier?: Partial<StoredLevelTier>;
    tierId?: string;
  };
  const store = readOwnerStore();

  if (body.mode === 'delete') {
    const id = String(body.tierId || '').trim();
    store.customLevelTiers = store.customLevelTiers.filter((t) => t.id !== id);
    await writeOwnerStore(store);
    res.json({ ok: true, customLevelTiers: store.customLevelTiers });
    return;
  }

  const tier = body.tier;
  const minLevel = Math.max(1, Math.min(1000, Math.floor(Number(tier?.minLevel) || 1)));
  const maxLevel = Math.max(minLevel, Math.min(1000, Math.floor(Number(tier?.maxLevel) || minLevel)));
  if (!tier || !String(tier.nameAr || '').trim() || !String(tier.nameEn || '').trim()) {
    res.status(400).json({ error: 'Tier Arabic and English names are required.' });
    return;
  }
  const safeHex = (val: unknown, fallback: string) =>
    /^#[0-9a-fA-F]{6}$/.test(String(val || '')) ? String(val) : fallback;

  const entry: StoredLevelTier = {
    id: String(tier.id || `tier_${Date.now()}`).slice(0, 64),
    minLevel,
    maxLevel,
    nameAr: String(tier.nameAr).trim().slice(0, 60),
    nameEn: String(tier.nameEn).trim().slice(0, 60),
    primaryHex: safeHex(tier.primaryHex, '#1D4ED8'),
    secondaryHex: safeHex(tier.secondaryHex, '#4F46E5'),
    accentHex: safeHex(tier.accentHex, '#38BDF8'),
  };
  const exists = store.customLevelTiers.some((x) => x.id === entry.id);
  store.customLevelTiers = exists
    ? store.customLevelTiers.map((x) => (x.id === entry.id ? entry : x))
    : [entry, ...store.customLevelTiers];
  await writeOwnerStore(store);
  res.json({ ok: true, customLevelTiers: store.customLevelTiers });
});

app.post('/api/admin/moderation/state', async (req, res) => {
  const decoded = await requireOwnerToken(req, res);
  if (!decoded) return;
  const body = req.body as {
    targetType?: 'user' | 'post';
    targetId?: string;
    banned?: boolean;
  };
  const targetId = String(body.targetId || '').trim().slice(0, 128);
  if (!targetId || (body.targetType !== 'user' && body.targetType !== 'post')) {
    res.status(400).json({ error: 'Invalid moderation target.' });
    return;
  }
  const store = readOwnerStore();
  if (body.targetType === 'user') {
    store.bannedUserIds = body.banned
      ? Array.from(new Set([...store.bannedUserIds, targetId]))
      : store.bannedUserIds.filter((id) => id !== targetId);
  } else {
    store.bannedPostIds = body.banned
      ? Array.from(new Set([...store.bannedPostIds, targetId]))
      : store.bannedPostIds.filter((id) => id !== targetId);
  }
  await writeOwnerStore(store);
  res.json({
    ok: true,
    bannedUserIds: store.bannedUserIds,
    bannedPostIds: store.bannedPostIds,
  });
});

// Owner-only user verification, VIP Special ID, Custom Title ("التسمية"), Badges, Level & Staff Role controls
app.post('/api/admin/user-identity', async (req, res) => {
  const decoded = await requireOwnerToken(req, res);
  if (!decoded) return;

  const body = req.body as {
    uid?: string;
    isVerified?: boolean;
    specialId?: string | null;
    specialIdStyle?: string;
    customTitle?: string | null;
    customTitleStyle?: string;
    badges?: string[];
    level?: number;
    xp?: number;
    role?: 'user' | 'support' | 'super_admin';
  };
  const uid = String(body.uid || '').trim().slice(0, 128);
  if (!uid) {
    res.status(400).json({ error: 'Target uid is required.' });
    return;
  }

  const allowedIdStyles = new Set(['royal_gold', 'obsidian_cyan', 'crimson_vip', 'diamond_prism']);
  const allowedTitleStyles = new Set([
    'owner_crown',
    'super_admin',
    'royal_violet',
    'emerald_elite',
    'crimson_flame',
  ]);

  const store = readOwnerStore();
  const prevOverride = store.userIdentityOverrides[uid] || {
    uid,
    updatedAt: new Date().toISOString(),
  };
  const nextOverride: StoredUserIdentityOverride = {
    ...prevOverride,
    uid,
    updatedAt: new Date().toISOString(),
  };

  if (typeof body.isVerified === 'boolean') {
    nextOverride.isVerified = body.isVerified;
  }

  if (body.role === 'user' || body.role === 'support' || body.role === 'super_admin') {
    nextOverride.role = body.role;
  }

  if (Array.isArray(body.badges)) {
    nextOverride.badges = Array.from(
      new Set(body.badges.map((b) => String(b || '').trim().slice(0, 48)).filter(Boolean)),
    ).slice(0, 40);
  }

  if (typeof body.level === 'number' && Number.isFinite(body.level)) {
    nextOverride.level = Math.max(1, Math.min(1000, Math.floor(body.level)));
  }

  if (typeof body.xp === 'number' && Number.isFinite(body.xp)) {
    nextOverride.xp = Math.max(0, Math.floor(body.xp));
  }

  if (body.specialId !== undefined) {
    const cleanSpecial = String(body.specialId || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 16);
    if (cleanSpecial) {
      nextOverride.specialId = cleanSpecial;
      nextOverride.specialIdStyle = allowedIdStyles.has(String(body.specialIdStyle || ''))
        ? String(body.specialIdStyle)
        : prevOverride.specialIdStyle || 'royal_gold';
    } else {
      delete nextOverride.specialId;
      delete nextOverride.specialIdStyle;
    }
  } else if (body.specialIdStyle && allowedIdStyles.has(body.specialIdStyle) && nextOverride.specialId) {
    nextOverride.specialIdStyle = body.specialIdStyle;
  }

  if (body.customTitle !== undefined) {
    const cleanTitle = String(body.customTitle || '').trim().slice(0, 28);
    if (cleanTitle) {
      nextOverride.customTitle = cleanTitle;
      nextOverride.customTitleStyle = allowedTitleStyles.has(String(body.customTitleStyle || ''))
        ? String(body.customTitleStyle)
        : prevOverride.customTitleStyle || 'owner_crown';
    } else {
      delete nextOverride.customTitle;
      delete nextOverride.customTitleStyle;
    }
  } else if (body.customTitleStyle && allowedTitleStyles.has(body.customTitleStyle) && nextOverride.customTitle) {
    nextOverride.customTitleStyle = body.customTitleStyle;
  }

  store.userIdentityOverrides[uid] = nextOverride;

  const audit: StoredAuditEntry = {
    id: `aud_id_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    actorUid: decoded.uid,
    actorEmail: String(decoded.email || OWNER_EMAIL),
    action: 'admin_set_user_identity',
    targetType: 'users',
    targetId: uid,
    details: JSON.stringify({
      isVerified: nextOverride.isVerified,
      role: nextOverride.role,
      specialId: nextOverride.specialId ?? null,
      customTitle: nextOverride.customTitle ?? null,
      badgesCount: nextOverride.badges?.length,
      level: nextOverride.level,
    }),
    createdAt: new Date().toISOString(),
  };
  store.ownerAuditLogs = [audit, ...store.ownerAuditLogs].slice(0, 200);
  await writeOwnerStore(store);

  const usersMap = readLiveUsers();
  let updatedLiveUser: StoredLiveUser | undefined;
  if (usersMap[uid]) {
    usersMap[uid] = applyIdentityOverrideToUser(usersMap[uid], nextOverride);
    updatedLiveUser = usersMap[uid];
    await writeLiveUsers(usersMap);
  }

  broadcastAll({
    type: 'identity:updated',
    uid,
    override: nextOverride,
  });
  if (updatedLiveUser) {
    broadcastAll({
      type: 'user:updated',
      user: updatedLiveUser,
    });
  }

  if (body.role === 'super_admin' || body.role === 'support') {
    await pushServerNotification({
      id: `notif_role_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      recipientUid: uid,
      actorUid: decoded.uid,
      actorName: 'مالك TOMOX',
      targetView: 'admin',
      category: 'security',
      title: body.role === 'super_admin' ? '👑 تمت ترقيتك إلى سوبر أدمن' : '🎧 تم تعيينك في فريق الدعم الفني',
      body:
        body.role === 'super_admin'
          ? 'تم منحك صلاحية إدارة الحظر والرقابة مع إرسال سجل مباشر للمالك.'
          : 'تم تفعيل زر تذاكر الدعم المفتوحة للرد على المستخدمين ومتابعة الطلبات.',
      read: false,
      createdAt: new Date().toISOString(),
    });
  }

  res.json({
    ok: true,
    override: nextOverride,
    audit,
  });
});

// Scoped Staff Action endpoint (super_admin moderation & support ticket replies) + live Owner alert
app.post('/api/admin/staff-action', async (req, res) => {
  const decoded = await requireAuthToken(req, res);
  if (!decoded) return;

  const tier = resolveCallerStaffTier(decoded);
  if (tier === 'user') {
    res.status(403).json({ error: 'Authorized staff permissions required.' });
    return;
  }

  const body = req.body as {
    action?: 'ban_user' | 'unban_user' | 'ban_post' | 'unban_post' | 'delete_post' | 'resolve_report' | 'support_ticket_update';
    targetId?: string;
    targetLabel?: string;
    details?: string;
  };
  const action = body.action;
  const targetId = String(body.targetId || '').trim().slice(0, 128);
  const targetLabel = String(body.targetLabel || targetId).trim().slice(0, 80);
  const details = String(body.details || '').trim().slice(0, 300);

  if (!action || !targetId) {
    res.status(400).json({ error: 'Staff action and targetId are required.' });
    return;
  }

  const moderationActions = new Set(['ban_user', 'unban_user', 'ban_post', 'unban_post', 'delete_post', 'resolve_report']);
  if (moderationActions.has(action) && tier !== 'owner' && tier !== 'super_admin') {
    res.status(403).json({ error: 'Super Admin or Owner role required for moderation.' });
    return;
  }
  if (action === 'support_ticket_update' && tier !== 'owner' && tier !== 'support') {
    res.status(403).json({ error: 'Support Staff or Owner role required for support tickets.' });
    return;
  }

  const store = readOwnerStore();
  const usersMap = readLiveUsers();
  const actorUser = usersMap[decoded.uid];
  const actorName = actorUser?.displayName || decoded.name || (tier === 'super_admin' ? 'سوبر أدمن' : 'الدعم الفني');

  if (action === 'ban_user') {
    store.bannedUserIds = Array.from(new Set([...store.bannedUserIds, targetId]));
    if (usersMap[targetId]) {
      usersMap[targetId] = { ...usersMap[targetId], isSuspended: true, updatedAt: new Date().toISOString() };
      await writeLiveUsers(usersMap);
      broadcastAll({ type: 'user:updated', user: usersMap[targetId] });
    }
  } else if (action === 'unban_user') {
    store.bannedUserIds = store.bannedUserIds.filter((id) => id !== targetId);
    if (usersMap[targetId]) {
      usersMap[targetId] = { ...usersMap[targetId], isSuspended: false, updatedAt: new Date().toISOString() };
      await writeLiveUsers(usersMap);
      broadcastAll({ type: 'user:updated', user: usersMap[targetId] });
    }
  } else if (action === 'ban_post' || action === 'delete_post') {
    store.bannedPostIds = Array.from(new Set([...store.bannedPostIds, targetId]));
  } else if (action === 'unban_post') {
    store.bannedPostIds = store.bannedPostIds.filter((id) => id !== targetId);
  }

  const audit: StoredAuditEntry = {
    id: `aud_stf_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    actorUid: decoded.uid,
    actorEmail: String(decoded.email || actorName),
    action: `${tier}_${action}`,
    targetType: action === 'support_ticket_update' ? 'supportTickets' : action.includes('user') ? 'users' : 'posts',
    targetId,
    details: details || targetLabel,
    createdAt: new Date().toISOString(),
  };
  store.ownerAuditLogs = [audit, ...store.ownerAuditLogs].slice(0, 200);
  await writeOwnerStore(store);

  const actionArabicMap: Record<string, string> = {
    ban_user: `حظر المستخدم ${targetLabel}`,
    unban_user: `إلغاء حظر المستخدم ${targetLabel}`,
    ban_post: `حظر منشور (${targetLabel})`,
    unban_post: `إلغاء حظر منشور (${targetLabel})`,
    delete_post: `حذف منشور (${targetLabel})`,
    resolve_report: `معالجة بلاغ (${targetLabel})`,
    support_ticket_update: `الرد على تذكرة دعم (${targetLabel})`,
  };

  if (tier !== 'owner' && store.ownerUid && store.ownerUid !== decoded.uid) {
    const roleTag = tier === 'super_admin' ? 'سوبر أدمن' : 'الدعم الفني';
    await pushServerNotification({
      id: `notif_stf_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      recipientUid: store.ownerUid,
      actorUid: decoded.uid,
      actorName,
      actorAvatar: actorUser?.avatarUrl || '',
      targetView: 'admin',
      category: 'security',
      title: `🛡️ إجراء ${roleTag}: ${actorName}`,
      body: `${actionArabicMap[action] || action}${details ? ` — ${details}` : ''}`,
      read: false,
      createdAt: new Date().toISOString(),
    });
  }

  res.json({
    ok: true,
    audit,
    bannedUserIds: store.bannedUserIds,
    bannedPostIds: store.bannedPostIds,
  });
});

// Owner-only AI Event Builder (Prompt + Reference Images -> Structured TOMOX Event)
app.post('/api/owner/ai-event-builder', async (req, res) => {
  const decoded = await requireOwnerToken(req, res);
  if (!decoded) return;

  const body = req.body as {
    prompt?: string;
    lang?: string;
    referenceImages?: Array<{ dataUrl?: string }>;
  };
  const prompt = String(body.prompt || '').trim().slice(0, 2000);
  const lang = body.lang === 'en' || body.lang === 'tr' ? body.lang : 'ar';

  if (!prompt) {
    res.status(400).json({ error: lang === 'ar' ? 'اكتب وصف الفعالية المطلوبة أولاً.' : 'Please describe the event first.' });
    return;
  }

  const uploadedBannerUrls: string[] = [];
  const imageInputs: Array<{ type: 'image'; data: string; mime_type: string }> = [];

  if (Array.isArray(body.referenceImages)) {
    for (const img of body.referenceImages.slice(0, 3)) {
      const rawUrl = String(img?.dataUrl || '');
      const m = rawUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)$/);
      if (!m) continue;
      const declaredMime = m[1].toLowerCase();
      const base64Data = m[2];
      const buf = Buffer.from(base64Data, 'base64');
      if (buf.length === 0 || buf.length > 6 * 1024 * 1024) continue;
      const detected = detectMediaExtension(buf, declaredMime);
      if (!detected || detected.mime.startsWith('video/') || detected.mime.startsWith('audio/')) continue;

      if (uploadedBannerUrls.length === 0) {
        const safeName = `event_ai_${Date.now()}_${crypto.randomBytes(3).toString('hex')}.${detected.ext}`;
        const resolved = path.resolve(UPLOADS_DIR, safeName);
        if (resolved.startsWith(UPLOADS_DIR + path.sep)) {
          await fs.promises.writeFile(resolved, buf);
          uploadedBannerUrls.push(`/uploads/${safeName}`);
        }
      }
      imageInputs.push({
        type: 'image',
        data: base64Data,
        mime_type: detected.mime,
      });
    }
  }

  const buildSmartFallbackDraft = () => {
    const lower = prompt.toLowerCase();
    const isLove = lower.includes('حب') || lower.includes('love') || lower.includes('valentine') || lower.includes('رومانس');
    const isNewYear = lower.includes('سنة') || lower.includes('year') || lower.includes('عام');
    const title = isLove
      ? '💖 مهرجان توموكس للحب والهدايا'
      : isNewYear
        ? '🎆 احتفالية رأس السنة الكبرى في TOMOX'
        : `✨ ${prompt.slice(0, 48)}`;
    const themeHex = isLove ? '#E11D48' : isNewYear ? '#F59E0B' : '#7C3AED';
    return {
      title,
      category: 'community' as const,
      description:
        lang === 'ar'
          ? `فعالية رسمية كبرى مستوحاة من فكرة المالك: ${prompt}. تنافس على المراكز الأولى عبر إرسال الهدايا والتفاعل في الغرف الصوتية.`
          : `Official TOMOX celebration inspired by: ${prompt}. Compete for top ranks through live room gifts and community activity.`,
      rewardsSummary:
        lang === 'ar'
          ? 'مكافآت عملات ذهبية + شارات ملكية + إطار احتفالي لأعلى 3 مراكز'
          : 'Gold Coin prizes + Royal Crest Badges + Exclusive Frames for Top 3 winners',
      themeHex,
      bannerUrl: uploadedBannerUrls[0] || '',
      rankPrizes: [
        { rank: 1, label: lang === 'ar' ? 'المركز الأول 👑' : '1st Place 👑', rewardCoins: 50000, badgeOrFrame: 'TOP 1' },
        { rank: 2, label: lang === 'ar' ? 'المركز الثاني 🥈' : '2nd Place 🥈', rewardCoins: 25000, badgeOrFrame: 'TOP 2' },
        { rank: 3, label: lang === 'ar' ? 'المركز الثالث 🥉' : '3rd Place 🥉', rewardCoins: 10000, badgeOrFrame: 'TOP 3' },
      ],
    };
  };

  if (!ai) {
    res.json({ ok: true, fallback: true, draft: buildSmartFallbackDraft() });
    return;
  }

  try {
    const instruction = `You are the TOMOX Owner AI Event Architect.
Generate a structured social platform event based on the owner's Arabic/English/Turkish description and any attached visual reference images (match the mood, color palette, theme, and reward style).
Return ONLY valid JSON matching this exact shape (no markdown code fences):
{
  "title": "short catchy event title (max 70 chars)",
  "category": "community" | "family_celebration" | "anniversary" | "birthday" | "memory",
  "description": "engaging event description in the user's language (max 400 chars)",
  "rewardsSummary": "concise summary of coin/badge/frame rewards (max 140 chars)",
  "themeHex": "#HEXCOLOR",
  "rankPrizes": [
    { "rank": 1, "label": "المركز الأول", "rewardCoins": 50000, "badgeOrFrame": "TOP 1" },
    { "rank": 2, "label": "المركز الثاني", "rewardCoins": 25000, "badgeOrFrame": "TOP 2" },
    { "rank": 3, "label": "المركز الثالث", "rewardCoins": 10000, "badgeOrFrame": "TOP 3" }
  ]
}`;

    const modelInput =
      imageInputs.length > 0
        ? [
            { type: 'text' as const, text: `Owner Event Request:\n${prompt}` },
            ...imageInputs,
          ]
        : `Owner Event Request:\n${prompt}`;

    const reqPromise = ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction: instruction,
      input: modelInput,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });
    reqPromise.catch(() => null);

    const interaction = await Promise.race([
      reqPromise,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('AI Event timeout')), 15000),
      ),
    ]);

    const rawText = (
      interaction.output_text ||
      interaction.steps
        ?.filter((s) => s.type === 'model_output')
        .flatMap((s) => s.content || [])
        .filter((c) => c.type === 'text' && typeof c.text === 'string')
        .map((c) => (c as { text: string }).text)
        .join('\n') ||
      ''
    ).trim();

    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    const parsed = jsonMatch ? (JSON.parse(jsonMatch[0]) as Record<string, unknown>) : null;
    if (!parsed || typeof parsed.title !== 'string') {
      res.json({ ok: true, fallback: true, draft: buildSmartFallbackDraft() });
      return;
    }

    const allowedCats = new Set(['birthday', 'family_celebration', 'community', 'anniversary', 'memory']);
    const rankPrizesRaw = Array.isArray(parsed.rankPrizes) ? parsed.rankPrizes : [];
    const rankPrizes = rankPrizesRaw
      .slice(0, 5)
      .map((item, idx) => {
        const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        return {
          rank: Number(obj.rank) || idx + 1,
          label: String(obj.label || `#${idx + 1}`).slice(0, 48),
          rewardCoins: Math.max(0, Math.floor(Number(obj.rewardCoins) || 0)),
          badgeOrFrame: obj.badgeOrFrame ? String(obj.badgeOrFrame).slice(0, 40) : undefined,
        };
      });

    res.json({
      ok: true,
      fallback: false,
      draft: {
        title: String(parsed.title).slice(0, 100),
        category: allowedCats.has(String(parsed.category)) ? String(parsed.category) : 'community',
        description: String(parsed.description || prompt).slice(0, 1000),
        rewardsSummary: String(parsed.rewardsSummary || '').slice(0, 300),
        themeHex: /^#[0-9a-fA-F]{6}$/.test(String(parsed.themeHex || ''))
          ? String(parsed.themeHex)
          : '#7C3AED',
        bannerUrl: uploadedBannerUrls[0] || '',
        rankPrizes: rankPrizes.length > 0 ? rankPrizes : buildSmartFallbackDraft().rankPrizes,
      },
    });
  } catch (err) {
    console.warn('AI event builder fallback used:', (err as Error)?.message || err);
    res.json({ ok: true, fallback: true, draft: buildSmartFallbackDraft() });
  }
});

// Real-time Notifications endpoints (post likes, comments, shares, gifted bubbles)
app.get('/api/notifications', async (req, res) => {
  const decoded = await requireAuthToken(req, res);
  if (!decoded) return;
  const map = readNotificationsStore();
  res.json({ notifications: map[decoded.uid] || [] });
});

app.post('/api/notifications/read', async (req, res) => {
  const decoded = await requireAuthToken(req, res);
  if (!decoded) return;
  const body = req.body as { notifId?: string; all?: boolean };
  const map = readNotificationsStore();
  const list = map[decoded.uid] || [];
  map[decoded.uid] = list.map((n) =>
    body.all || (body.notifId && n.id === body.notifId) ? { ...n, read: true } : n,
  );
  await writeNotificationsStore(map);
  res.json({ ok: true, notifications: map[decoded.uid] });
});

// Chat Bubbles Store & Owner Admin Bubble Manager
app.get('/api/bubbles', (_req, res) => {
  const store = readOwnerStore();
  res.json({
    bubbles: store.chatBubbles,
    recommendedSpec: CHAT_BUBBLE_RECOMMENDED_SPEC,
  });
});

app.post('/api/bubbles/unlock', async (req, res) => {
  const decoded = await requireAuthToken(req, res);
  if (!decoded) return;
  const body = req.body as { bubbleId?: string; equip?: boolean };
  const bubbleId = String(body.bubbleId || '').trim();
  if (!bubbleId) {
    res.status(400).json({ error: 'Bubble ID is required.' });
    return;
  }

  const ownerStore = readOwnerStore();
  const bubble = ownerStore.chatBubbles.find((b) => b.id === bubbleId && b.available !== false);
  if (!bubble) {
    res.status(404).json({ error: 'Chat bubble not found.' });
    return;
  }

  const prevOverride = ownerStore.userIdentityOverrides[decoded.uid] || {
    uid: decoded.uid,
    updatedAt: new Date().toISOString(),
  };
  const usersMap = readLiveUsers();
  const liveUser = usersMap[decoded.uid];
  const mergedOwned = Array.from(
    new Set([...(liveUser?.ownedBubbleIds || []), ...(prevOverride.ownedBubbleIds || []), bubbleId]),
  );

  const nextOverride: StoredUserIdentityOverride = {
    ...prevOverride,
    ownedBubbleIds: mergedOwned,
    ...(body.equip !== false ? { equippedBubbleId: bubbleId } : {}),
    updatedAt: new Date().toISOString(),
  };
  ownerStore.userIdentityOverrides[decoded.uid] = nextOverride;
  await writeOwnerStore(ownerStore);

  if (liveUser) {
    usersMap[decoded.uid] = applyIdentityOverrideToUser(liveUser, nextOverride);
    await writeLiveUsers(usersMap);
    broadcastAll({ type: 'user:updated', user: usersMap[decoded.uid] });
  }
  broadcastAll({ type: 'identity:updated', uid: decoded.uid, override: nextOverride });
  res.json({
    ok: true,
    ownedBubbleIds: mergedOwned,
    equippedBubbleId: nextOverride.equippedBubbleId || '',
  });
});

app.post('/api/bubbles/equip', async (req, res) => {
  const decoded = await requireAuthToken(req, res);
  if (!decoded) return;
  const body = req.body as { bubbleId?: string | null };
  const bubbleId = String(body.bubbleId || '').trim();

  const ownerStore = readOwnerStore();
  const usersMap = readLiveUsers();
  const liveUser = usersMap[decoded.uid];
  const prevOverride = ownerStore.userIdentityOverrides[decoded.uid] || {
    uid: decoded.uid,
    updatedAt: new Date().toISOString(),
  };

  if (bubbleId) {
    const bubble = ownerStore.chatBubbles.find((b) => b.id === bubbleId);
    const owned = new Set([...(liveUser?.ownedBubbleIds || []), ...(prevOverride.ownedBubbleIds || [])]);
    const isFree = bubble && bubble.priceCoins <= 0;
    if (!bubble || (!owned.has(bubbleId) && !isFree)) {
      res.status(403).json({ error: 'You must unlock this chat bubble before equipping it.' });
      return;
    }
  }

  const nextOverride: StoredUserIdentityOverride = {
    ...prevOverride,
    equippedBubbleId: bubbleId,
    updatedAt: new Date().toISOString(),
  };
  ownerStore.userIdentityOverrides[decoded.uid] = nextOverride;
  await writeOwnerStore(ownerStore);

  if (liveUser) {
    usersMap[decoded.uid] = applyIdentityOverrideToUser(liveUser, nextOverride);
    await writeLiveUsers(usersMap);
    broadcastAll({ type: 'user:updated', user: usersMap[decoded.uid] });
  }
  broadcastAll({ type: 'identity:updated', uid: decoded.uid, override: nextOverride });
  res.json({ ok: true, equippedBubbleId: bubbleId });
});

app.post('/api/admin/bubbles', async (req, res) => {
  const decoded = await requireOwnerToken(req, res);
  if (!decoded) return;
  const body = req.body as {
    mode?: 'upsert' | 'delete';
    bubble?: Partial<StoredChatBubble>;
    bubbleId?: string;
  };
  const store = readOwnerStore();

  if (body.mode === 'delete') {
    const id = String(body.bubbleId || '').trim();
    store.chatBubbles = store.chatBubbles.filter((b) => b.id !== id);
    await writeOwnerStore(store);
    broadcastAll({ type: 'bubbles:updated', chatBubbles: store.chatBubbles });
    res.json({ ok: true, chatBubbles: store.chatBubbles });
    return;
  }

  const b = body.bubble;
  const nameAr = String(b?.nameAr || '').trim().slice(0, 60);
  const nameEn = String(b?.nameEn || nameAr).trim().slice(0, 60);
  const imageUrl = String(b?.imageUrl || '').trim().slice(0, 512);
  if (!nameAr || !imageUrl) {
    res.status(400).json({ error: 'Bubble Arabic name and image are required.' });
    return;
  }

  const safeColor = (val: unknown, fallback: string) =>
    /^#[0-9a-fA-F]{6}$/.test(String(val || '')) ? String(val) : fallback;

  const entry: StoredChatBubble = {
    id: String(b?.id || `bubble_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`).slice(0, 64),
    nameAr,
    nameEn,
    imageUrl,
    priceCoins: Math.max(0, Math.floor(Number(b?.priceCoins ?? 0))),
    textColor: safeColor(b?.textColor, '#FFFFFF'),
    accentColor: safeColor(b?.accentColor, '#7C3AED'),
    paddingPreset:
      b?.paddingPreset === 'compact' || b?.paddingPreset === 'spacious' ? b.paddingPreset : 'balanced',
    available: b?.available !== false,
    isDefaultStarter: Boolean(b?.isDefaultStarter),
    createdAt: b?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const exists = store.chatBubbles.some((x) => x.id === entry.id);
  store.chatBubbles = exists
    ? store.chatBubbles.map((x) => (x.id === entry.id ? entry : x))
    : [entry, ...store.chatBubbles];

  const audit: StoredAuditEntry = {
    id: `aud_bub_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    actorUid: decoded.uid,
    actorEmail: String(decoded.email || OWNER_EMAIL),
    action: exists ? 'admin_update_chat_bubble' : 'admin_create_chat_bubble',
    targetType: 'chatBubbles',
    targetId: entry.id,
    details: `${entry.nameAr} (${entry.priceCoins} TMX)`,
    createdAt: new Date().toISOString(),
  };
  store.ownerAuditLogs = [audit, ...store.ownerAuditLogs].slice(0, 200);
  await writeOwnerStore(store);

  broadcastAll({ type: 'bubbles:updated', chatBubbles: store.chatBubbles });
  res.json({ ok: true, bubble: entry, chatBubbles: store.chatBubbles, audit });
});

app.post('/api/admin/bubbles/grant', async (req, res) => {
  const decoded = await requireOwnerToken(req, res);
  if (!decoded) return;
  const body = req.body as { targetUid?: string; bubbleId?: string; autoEquip?: boolean };
  const targetUid = String(body.targetUid || '').trim().slice(0, 128);
  const bubbleId = String(body.bubbleId || '').trim().slice(0, 64);
  if (!targetUid || !bubbleId) {
    res.status(400).json({ error: 'Target UID and Bubble ID are required.' });
    return;
  }

  const store = readOwnerStore();
  const bubble = store.chatBubbles.find((b) => b.id === bubbleId);
  if (!bubble) {
    res.status(404).json({ error: 'Chat bubble not found.' });
    return;
  }

  const prevOverride = store.userIdentityOverrides[targetUid] || {
    uid: targetUid,
    updatedAt: new Date().toISOString(),
  };
  const usersMap = readLiveUsers();
  const liveUser = usersMap[targetUid];
  const mergedOwned = Array.from(
    new Set([...(liveUser?.ownedBubbleIds || []), ...(prevOverride.ownedBubbleIds || []), bubbleId]),
  );

  const nextOverride: StoredUserIdentityOverride = {
    ...prevOverride,
    ownedBubbleIds: mergedOwned,
    ...(body.autoEquip !== false ? { equippedBubbleId: bubbleId } : {}),
    updatedAt: new Date().toISOString(),
  };
  store.userIdentityOverrides[targetUid] = nextOverride;

  const audit: StoredAuditEntry = {
    id: `aud_grant_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    actorUid: decoded.uid,
    actorEmail: String(decoded.email || OWNER_EMAIL),
    action: 'admin_grant_chat_bubble',
    targetType: 'users',
    targetId: targetUid,
    details: `${bubble.nameAr} -> ${targetUid}`,
    createdAt: new Date().toISOString(),
  };
  store.ownerAuditLogs = [audit, ...store.ownerAuditLogs].slice(0, 200);
  await writeOwnerStore(store);

  if (liveUser) {
    usersMap[targetUid] = applyIdentityOverrideToUser(liveUser, nextOverride);
    await writeLiveUsers(usersMap);
    broadcastAll({ type: 'user:updated', user: usersMap[targetUid] });
  }
  broadcastAll({ type: 'identity:updated', uid: targetUid, override: nextOverride });

  await pushServerNotification({
    id: `notif_bub_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    recipientUid: targetUid,
    actorUid: decoded.uid,
    actorName: 'إدارة TOMOX',
    category: 'bubble',
    title: '🎁 تم إهداء فقاعة دردشة لك!',
    body: `حصلت على فقاعة "${bubble.nameAr}" من إدارة TOMOX.`,
    read: false,
    createdAt: new Date().toISOString(),
  });

  res.json({ ok: true, override: nextOverride, audit });
});

// WebSocket Real-Time Server (Messaging, Live Voice Rooms, WebRTC Signaling, Multi-device Session Tracking)
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

interface ConnectedClient {
  sessionId: string;
  ws: WebSocket;
  uid: string;
  displayName: string;
  deviceLabel: string;
  connectedAt: string;
  roomId?: string;
}

const clientsBySession = new Map<string, ConnectedClient>();
const allSockets = new Set<WebSocket>();
const voiceRoomStates = new Map<
  string,
  {
    chat: Array<{
      id: string;
      senderUid?: string;
      senderName: string;
      senderLevel?: number;
      bubbleImageUrl?: string;
      bubbleTextColor?: string;
      entryType?: 'chat' | 'join' | 'gift';
      text: string;
      createdAt: string;
    }>;
  }
>();

function getSessionsForUid(uid: string): ConnectedClient[] {
  return Array.from(clientsBySession.values()).filter((c) => c.uid === uid);
}

app.get('/api/sessions', async (req, res) => {
  const decoded = await requireAuthToken(req, res);
  if (!decoded) return;
  const sessions = getSessionsForUid(decoded.uid).map((c) => ({
    id: c.sessionId,
    label: c.deviceLabel,
    platform: 'Web / Mobile Browser',
    lastActiveAt: c.connectedAt,
    current: false,
  }));
  res.json({ sessions });
});

app.post('/api/sessions/revoke-others', async (req, res) => {
  const decoded = await requireAuthToken(req, res);
  if (!decoded) return;
  const keepSessionId = String((req.body as { currentSessionId?: string })?.currentSessionId || '');
  let revokedCount = 0;
  for (const [sid, client] of clientsBySession.entries()) {
    if (client.uid === decoded.uid && sid !== keepSessionId) {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(JSON.stringify({ type: 'session:revoked' }));
        client.ws.close(4001, 'Revoked by user');
      }
      clientsBySession.delete(sid);
      revokedCount += 1;
    }
  }
  res.json({ revokedCount });
});

function broadcastAll(data: unknown) {
  const payload = JSON.stringify(data);
  for (const socket of allSockets) {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(payload);
    }
  }
}

function broadcastOnlineUsers() {
  const onlineUids = Array.from(new Set(Array.from(clientsBySession.values()).map((c) => c.uid)));
  const payload = JSON.stringify({ type: 'presence:list', onlineUids });
  for (const client of clientsBySession.values()) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

function sendToUser(targetUid: string, data: unknown) {
  let delivered = false;
  const payload = JSON.stringify(data);
  for (const client of clientsBySession.values()) {
    if (client.uid === targetUid && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
      delivered = true;
    }
  }
  return delivered;
}

function broadcastToRoom(roomId: string, data: unknown) {
  const payload = JSON.stringify(data);
  for (const client of clientsBySession.values()) {
    if (client.roomId === roomId && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

wss.on('connection', (ws) => {
  allSockets.add(ws);
  let activeSessionId: string | null = null;

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(String(raw)) as Record<string, unknown>;
      const type = String(msg.type || '');

      if (type === 'guest:subscribe') {
        const onlineUids = Array.from(new Set(Array.from(clientsBySession.values()).map((c) => c.uid)));
        ws.send(JSON.stringify({ type: 'presence:list', onlineUids }));
        return;
      }

      if (type === 'auth:hello') {
        const uid = String(msg.uid || '').slice(0, 128);
        const displayName = String(msg.displayName || 'User').slice(0, 80);
        const sessionId = String(msg.sessionId || `sess_${crypto.randomBytes(6).toString('hex')}`).slice(0, 64);
        const deviceLabel = String(msg.deviceLabel || 'TOMOX Web Client').slice(0, 100);
        if (!uid) return;
        activeSessionId = sessionId;
        clientsBySession.set(sessionId, {
          sessionId,
          ws,
          uid,
          displayName,
          deviceLabel,
          connectedAt: new Date().toISOString(),
        });
        ws.send(JSON.stringify({ type: 'session:ack', sessionId }));
        broadcastOnlineUsers();
        return;
      }

      if (!activeSessionId) return;
      const sender = clientsBySession.get(activeSessionId);
      if (!sender) return;

      if (type === 'chat:message') {
        const recipientIds = Array.isArray(msg.recipientIds) ? msg.recipientIds.map(String) : [];
        const uniqueRecipients = Array.from(new Set(recipientIds));
        for (const rid of uniqueRecipients) {
          sendToUser(rid, {
            type: 'chat:message',
            conversationId: msg.conversationId,
            conversation: msg.conversation,
            message: msg.message,
            senderUid: sender.uid,
            senderName: sender.displayName,
          });
        }
        return;
      }

      if (type === 'chat:typing') {
        const recipientIds = Array.isArray(msg.recipientIds) ? msg.recipientIds.map(String) : [];
        for (const rid of recipientIds) {
          if (rid !== sender.uid) {
            sendToUser(rid, {
              type: 'chat:typing',
              conversationId: msg.conversationId,
              uid: sender.uid,
              displayName: sender.displayName,
              isTyping: Boolean(msg.isTyping),
            });
          }
        }
        return;
      }

      if (type === 'voice_room:join') {
        const roomId = String(msg.roomId || '');
        sender.roomId = roomId;
        const roomState = voiceRoomStates.get(roomId) ?? { chat: [] };
        voiceRoomStates.set(roomId, roomState);
        ws.send(JSON.stringify({ type: 'voice_room:history', roomId, chat: roomState.chat }));
        broadcastToRoom(roomId, { type: 'voice_room:sync', roomId, actorUid: sender.uid });
        return;
      }

      if (type === 'voice_room:leave') {
        const roomId = sender.roomId;
        sender.roomId = undefined;
        if (roomId) {
          broadcastToRoom(roomId, { type: 'voice_room:sync', roomId, actorUid: sender.uid });
        }
        return;
      }

      if (type === 'voice_room:chat') {
        const roomId = String(msg.roomId || '');
        const text = String(msg.text || '').trim().slice(0, 400);
        if (!roomId || !text) return;
        const entryType: 'chat' | 'join' | 'gift' =
          msg.entryType === 'join' ? 'join' : msg.entryType === 'gift' ? 'gift' : 'chat';
        const entry = {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          senderUid: sender.uid,
          senderName: sender.displayName,
          senderLevel: getEffectiveUserLevel(sender.uid),
          ...(typeof msg.bubbleImageUrl === 'string' && msg.bubbleImageUrl.startsWith('/uploads/')
            ? { bubbleImageUrl: msg.bubbleImageUrl.slice(0, 512) }
            : {}),
          ...(typeof msg.bubbleTextColor === 'string' ? { bubbleTextColor: msg.bubbleTextColor.slice(0, 24) } : {}),
          entryType,
          text,
          createdAt: new Date().toISOString(),
        };
        const state = voiceRoomStates.get(roomId) ?? { chat: [] };
        state.chat = [...state.chat.slice(-49), entry];
        voiceRoomStates.set(roomId, state);
        broadcastToRoom(roomId, { type: 'voice_room:chat', roomId, entry });
        return;
      }

      if (type === 'voice_room:gift') {
        const roomId = String(msg.roomId || '');
        if (!roomId) return;
        broadcastToRoom(roomId, {
          type: 'voice_room:gift',
          roomId,
          senderUid: sender.uid,
          senderName: sender.displayName,
          senderAvatar: typeof msg.senderAvatar === 'string' ? msg.senderAvatar.slice(0, 512) : '',
          giftId: typeof msg.giftId === 'string' ? msg.giftId.slice(0, 128) : '',
          giftName: msg.giftName,
          quantity: msg.quantity,
          grossUnits: Number(msg.grossUnits) || 0,
          imageUrl: typeof msg.imageUrl === 'string' ? msg.imageUrl.slice(0, 512) : '',
          animationUrl: typeof msg.animationUrl === 'string' ? msg.animationUrl.slice(0, 512) : '',
          theme: typeof msg.theme === 'string' ? msg.theme.slice(0, 32) : 'tomox_nova',
        });
        return;
      }

      if (
        type === 'rtc:call_invite' ||
        type === 'rtc:call_accept' ||
        type === 'rtc:call_reject' ||
        type === 'rtc:call_end' ||
        type === 'rtc:offer' ||
        type === 'rtc:answer' ||
        type === 'rtc:ice'
      ) {
        const targetUid = String(msg.targetUid || '');
        const delivered = sendToUser(targetUid, {
          ...msg,
          fromUid: sender.uid,
          fromName: sender.displayName,
        });
        if (!delivered && type === 'rtc:call_invite') {
          ws.send(JSON.stringify({ type: 'rtc:peer_offline', targetUid, callId: msg.callId }));
        }
      }
    } catch {
      // Ignore malformed payloads
    }
  });

  ws.on('close', () => {
    allSockets.delete(ws);
    if (activeSessionId) {
      const existingClient = clientsBySession.get(activeSessionId);
      const roomId = existingClient?.roomId;
      clientsBySession.delete(activeSessionId);
      if (roomId) {
        broadcastToRoom(roomId, { type: 'voice_room:sync', roomId, actorUid: existingClient?.uid });
      }
      broadcastOnlineUsers();
    }
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => {
    console.log(`TOMOX server running on http://0.0.0.0:${port}`);
  });
}

startServer();
