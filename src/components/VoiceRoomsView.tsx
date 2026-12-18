import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Check,
  ChevronLeft,
  Clock,
  Coins,
  Crown,
  Eraser,
  Flame,
  Gift,
  Hand,
  HelpCircle,
  Image as ImageIcon,
  LayoutGrid,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  Music,
  Plus,
  Power,
  Radio,
  Rocket,
  Send,
  Settings,
  Share2,
  Shield,
  Sparkles,
  Trophy,
  Unlock,
  Upload,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  Volume2,
  VolumeX,
  Vote,
  Wallet,
  X,
} from 'lucide-react';
import { auth } from '../lib/firebase.ts';
import { TRANSLATIONS } from '../i18n/index.ts';
import {
  calculateRocketProgress,
  formatCompactMetric,
  formatRoomBanRemaining,
  getActiveRoomBan,
  getRoomUserPermissions,
  getVoiceRoomParticipantCount,
} from '../lib/tomoxEngine.ts';
import type {
  ChatBubbleItem,
  GiftItem,
  GiftRoomEffectPayload,
  LanguageCode,
  LevelTierRule,
  RoomAdminPermissions,
  RoomBanEntry,
  UserProfile,
  VoiceRoom,
  WalletAccount,
} from '../types/tomox.ts';
import { GiftVisualSvg, LevelTierBadge, UserIdentityBadges, VerifiedBadge } from './TomoxArtwork.tsx';

function isGiftVideoMedia(url?: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  return lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.startsWith('data:video/');
}

function playRoomGiftChime() {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.08;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  } catch {
    // Ignore autoplay constraints
  }
}

interface RoomChatEntry {
  id: string;
  senderUid?: string;
  senderName: string;
  senderLevel?: number;
  bubbleImageUrl?: string;
  bubbleTextColor?: string;
  entryType?: 'chat' | 'join' | 'gift';
  text: string;
  createdAt: string;
}

interface VoiceRoomsViewProps {
  lang: LanguageCode;
  currentUser: UserProfile | null;
  users?: UserProfile[];
  customTiers?: LevelTierRule[];
  rooms: VoiceRoom[];
  activeRoomId: string | null;
  wsRef: React.MutableRefObject<WebSocket | null>;
  gifts?: GiftItem[];
  wallet?: WalletAccount | null;
  chatBubbles?: ChatBubbleItem[];
  onSelectRoom: (roomId: string | null) => void;
  onCreateRoom: () => void;
  onUpdateRoom: (room: VoiceRoom) => void;
  onOpenGiftForRoom: (hostUid: string, hostName: string, roomId: string) => void;
  onSendRoomGift?: (
    recipientUid: string,
    recipientName: string,
    gift: GiftItem,
    quantity: number,
    roomId: string,
  ) => Promise<void>;
  onOpenBubblesStore?: () => void;
  onOpenWallet?: () => void;
  onMessageUser?: (user: { uid: string; displayName: string; username?: string }) => void;
  onViewProfile?: (uid: string) => void;
  onNotify?: (msg: string) => void;
}

const ROOM_EFFECT_BACKGROUNDS: Record<NonNullable<VoiceRoom['effectTheme']>, string> = {
  royal_rose:
    'bg-[radial-gradient(circle_at_25%_20%,rgba(190,24,93,0.36),transparent_50%),radial-gradient(circle_at_80%_75%,rgba(124,58,237,0.34),transparent_52%),linear-gradient(180deg,#1a0b1e_0%,#110b22_48%,#080d1e_100%)]',
  nebula_violet:
    'bg-[radial-gradient(circle_at_50%_15%,rgba(139,92,246,0.42),transparent_55%),radial-gradient(circle_at_20%_80%,rgba(37,99,235,0.28),transparent_50%),linear-gradient(180deg,#120d2f_0%,#0b1028_55%,#070b1a_100%)]',
  aurora_cyan:
    'bg-[radial-gradient(circle_at_30%_20%,rgba(6,182,212,0.32),transparent_50%),radial-gradient(circle_at_80%_65%,rgba(59,130,246,0.3),transparent_50%),linear-gradient(180deg,#081c2b_0%,#0a1329_55%,#060b18_100%)]',
  obsidian_gold:
    'bg-[radial-gradient(circle_at_50%_18%,rgba(245,158,11,0.28),transparent_52%),radial-gradient(circle_at_20%_75%,rgba(124,58,237,0.25),transparent_52%),linear-gradient(180deg,#1c140d_0%,#120f1d_55%,#070914_100%)]',
};

function buildResizedSeats(room: VoiceRoom, targetSeatCount: 8 | 12 | 13) {
  const seatSlotsNeeded = targetSeatCount - 1; // Slot 0 is Host stage above the numbered grid
  const existing = room.seats.filter((s) => s.seatIndex >= 1);
  return Array.from({ length: seatSlotsNeeded }, (_, idx) => {
    const seatNumber = idx + 1;
    const found = existing.find((s) => s.seatIndex === seatNumber);
    return (
      found || {
        seatIndex: seatNumber,
        occupantUid: null,
        occupantName: null,
        isMuted: false,
        isLocked: false,
      }
    );
  });
}

export function VoiceRoomsView({
  lang,
  currentUser,
  users = [],
  customTiers,
  rooms,
  activeRoomId,
  wsRef,
  gifts = [],
  wallet,
  chatBubbles = [],
  onSelectRoom,
  onCreateRoom,
  onUpdateRoom,
  onOpenGiftForRoom,
  onSendRoomGift,
  onOpenBubblesStore,
  onOpenWallet,
  onMessageUser,
  onViewProfile,
  onNotify,
}: VoiceRoomsViewProps) {
  const t = TRANSLATIONS[lang];
  const isAr = lang === 'ar';

  const [roomChat, setRoomChat] = useState<RoomChatEntry[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [speakerAudioMuted, setSpeakerAudioMuted] = useState(false);
  const [screenCleared, setScreenCleared] = useState(false);

  // Interactive Room Modals / Sheets
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [showRocketModal, setShowRocketModal] = useState(false);
  const [showRocketRules, setShowRocketRules] = useState(false);
  const [rocketSelectedLv, setRocketSelectedLv] = useState<number>(3);
  const [showContributorsModal, setShowContributorsModal] = useState(false);
  const [contribPeriod, setContribPeriod] = useState<'today' | 'weekly'>('today');
  const [showPartySheet, setShowPartySheet] = useState(false);
  const [partyTab, setPartyTab] = useState<'store' | 'party'>('party');
  const [showGiftSheet, setShowGiftSheet] = useState(false);
  const [showRequestsModal, setShowRequestsModal] = useState(false);
  const [showParticipantsModal, setShowParticipantsModal] = useState(false);
  const [showAdminsModal, setShowAdminsModal] = useState(false);
  const [adminPanelTab, setAdminPanelTab] = useState<'admins' | 'bans'>('admins');
  const [adminSearch, setAdminSearch] = useState('');
  const [participantSearch, setParticipantSearch] = useState('');
  const [inviteSeatIndex, setInviteSeatIndex] = useState<number | null>(null);
  const [selectedParticipantUid, setSelectedParticipantUid] = useState<string | null>(null);
  const [bgUploading, setBgUploading] = useState(false);
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, true>>({});
  const markBrokenImage = (url?: string | null) => {
    if (!url) return;
    setBrokenImages((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  };
  const validImg = (url?: string | null) => (url && !brokenImages[url] ? url : '');

  const [selectedSeatMenu, setSelectedSeatMenu] = useState<number | null>(null);
  const [selectedGiftRecipientUid, setSelectedGiftRecipientUid] = useState<string>('ALL');
  const [giftCategoryTab, setGiftCategoryTab] = useState<'all' | 'luxury' | 'premium' | 'basic'>('all');
  const [selectedGiftId, setSelectedGiftId] = useState<string>('');
  const [giftQuantity, setGiftQuantity] = useState<number>(1);
  const [giftSending, setGiftSending] = useState(false);
  const [roomGiftEffectsEnabled, setRoomGiftEffectsEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tomox_room_gift_effects') !== '0';
    } catch {
      return true;
    }
  });
  const [activeRoomGiftEffect, setActiveRoomGiftEffect] = useState<GiftRoomEffectPayload | null>(null);
  const [giftVideoMutedFallback, setGiftVideoMutedFallback] = useState(false);
  const giftVideoRef = useRef<HTMLVideoElement | null>(null);
  const giftEffectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastLocalGiftTriggerRef = useRef<number>(0);

  const toggleRoomGiftEffects = () => {
    setRoomGiftEffectsEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('tomox_room_gift_effects', next ? '1' : '0');
      } catch {
        // Ignore storage error
      }
      if (!next) {
        setActiveRoomGiftEffect(null);
      }
      return next;
    });
  };

  const triggerRoomGiftOverlay = (payload: GiftRoomEffectPayload) => {
    if (!roomGiftEffectsEnabled) return;
    if (giftEffectTimerRef.current) clearTimeout(giftEffectTimerRef.current);
    setGiftVideoMutedFallback(false);
    setActiveRoomGiftEffect(payload);
    if (!isGiftVideoMedia(payload.animationUrl) && !speakerAudioMuted) {
      playRoomGiftChime();
    }
    const durationMs = isGiftVideoMedia(payload.animationUrl) ? 10000 : 4500;
    giftEffectTimerRef.current = setTimeout(() => {
      setActiveRoomGiftEffect(null);
    }, durationMs);
  };

  const activeRoom = rooms.find((r) => r.id === activeRoomId) || null;
  const activeBan =
    activeRoom && currentUser ? getActiveRoomBan(activeRoom, currentUser.uid) : null;

  useEffect(() => {
    if (!activeRoom || !currentUser || !activeBan) return;
    const rem = formatRoomBanRemaining(activeBan.bannedUntil, lang);
    onNotify?.(
      isAr
        ? `تم طردك من هذه الغرفة (${rem}).`
        : lang === 'tr'
          ? `Bu odadan çıkarıldınız (${rem}).`
          : `You were removed from this room (${rem}).`,
    );
    onSelectRoom(null);
  }, [activeRoom?.id, activeBan?.bannedUntil, currentUser?.uid]);

  const myEquippedBubble = useMemo(() => {
    if (!currentUser?.equippedBubbleId) return undefined;
    return chatBubbles.find((b) => b.id === currentUser.equippedBubbleId);
  }, [currentUser?.equippedBubbleId, chatBubbles]);

  // WebSocket Room Lifecycle & Real-time Events
  useEffect(() => {
    if (!activeRoom) return;
    setScreenCleared(false);
    const ws = wsRef.current;

    const joinEntry: RoomChatEntry = {
      id: `join_${Date.now()}`,
      senderUid: currentUser?.uid,
      senderName: currentUser?.displayName || (isAr ? 'زائر' : 'Guest'),
      senderLevel: currentUser?.level || 1,
      entryType: 'join',
      text: isAr ? 'أدخل الغرفة ✨' : 'Entered the room ✨',
      createdAt: new Date().toISOString(),
    };
    setRoomChat([joinEntry]);

    if (!ws || ws.readyState !== WebSocket.OPEN) return;

    ws.send(JSON.stringify({ type: 'voice_room:join', roomId: activeRoom.id }));
    if (currentUser) {
      ws.send(
        JSON.stringify({
          type: 'voice_room:chat',
          roomId: activeRoom.id,
          entryType: 'join',
          text: isAr ? 'أدخل الغرفة ✨' : 'Entered the room ✨',
        }),
      );
    }

    const handleMessage = (ev: MessageEvent) => {
      try {
        const data = JSON.parse(String(ev.data)) as {
          type: string;
          roomId?: string;
          chat?: RoomChatEntry[];
          entry?: RoomChatEntry;
          senderName?: string;
          giftName?: string;
          quantity?: number;
        };
        if (data.roomId !== activeRoom.id) return;
        if (data.type === 'voice_room:history' && Array.isArray(data.chat)) {
          setRoomChat(data.chat);
        } else if (data.type === 'voice_room:chat' && data.entry) {
          setScreenCleared(false);
          setRoomChat((prev) => [...prev.slice(-49), data.entry!]);
        } else if (data.type === 'voice_room:gift' && data.giftName) {
          const pkt = data as unknown as {
            senderUid?: string;
            senderName?: string;
            giftId?: string;
            giftName: string;
            quantity?: number;
            imageUrl?: string;
            animationUrl?: string;
            theme?: GiftItem['theme'];
          };
          const matchedGift = pkt.giftId ? gifts.find((g) => g.id === pkt.giftId) : undefined;
          const isRecentSelf =
            pkt.senderUid &&
            pkt.senderUid === currentUser?.uid &&
            Date.now() - lastLocalGiftTriggerRef.current < 1600;
          if (!isRecentSelf) {
            triggerRoomGiftOverlay({
              id: `rgift_${Date.now()}`,
              roomId: activeRoom.id,
              senderName: pkt.senderName || 'TOMOX',
              giftName: pkt.giftName,
              quantity: Number(pkt.quantity) || 1,
              imageUrl: pkt.imageUrl || matchedGift?.imageUrl,
              animationUrl: pkt.animationUrl || matchedGift?.animationUrl,
              theme: pkt.theme || matchedGift?.theme || 'tomox_nova',
            });
          }
        }
      } catch {
        // Ignore malformed packets
      }
    };

    ws.addEventListener('message', handleMessage);
    return () => {
      ws.removeEventListener('message', handleMessage);
      if (giftEffectTimerRef.current) clearTimeout(giftEffectTimerRef.current);
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'voice_room:leave', roomId: activeRoom.id }));
      }
    };
  }, [activeRoom?.id, roomGiftEffectsEnabled, speakerAudioMuted]);

  // Keep selected gift valid when sheet opens
  useEffect(() => {
    if (!selectedGiftId && gifts.length > 0) {
      setSelectedGiftId(gifts[0].id);
    }
  }, [gifts, selectedGiftId]);

  const sendRoomChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom || !chatInput.trim()) return;
    const text = chatInput.trim();
    setChatInput('');
    setScreenCleared(false);

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'voice_room:chat',
          roomId: activeRoom.id,
          text,
          entryType: 'chat',
          bubbleImageUrl: myEquippedBubble?.imageUrl,
          bubbleTextColor: myEquippedBubble?.textColor,
        }),
      );
    } else {
      setRoomChat((prev) => [
        ...prev.slice(-49),
        {
          id: `${Date.now()}`,
          senderUid: currentUser?.uid,
          senderName: currentUser?.displayName || 'Guest',
          senderLevel: currentUser?.level || 1,
          bubbleImageUrl: myEquippedBubble?.imageUrl,
          bubbleTextColor: myEquippedBubble?.textColor,
          entryType: 'chat',
          text,
          createdAt: new Date().toISOString(),
        },
      ]);
    }
  };

  const sendQuickEmoji = (emoji: string) => {
    if (!activeRoom) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'voice_room:chat',
          roomId: activeRoom.id,
          text: emoji,
          entryType: 'chat',
          bubbleImageUrl: myEquippedBubble?.imageUrl,
          bubbleTextColor: myEquippedBubble?.textColor,
        }),
      );
    } else {
      setRoomChat((prev) => [
        ...prev.slice(-49),
        {
          id: `${Date.now()}`,
          senderUid: currentUser?.uid,
          senderName: currentUser?.displayName || 'Guest',
          senderLevel: currentUser?.level || 1,
          text: emoji,
          createdAt: new Date().toISOString(),
        },
      ]);
    }
  };

  if (activeRoom) {
    const perms = getRoomUserPermissions(activeRoom, currentUser?.uid);
    const isHost = perms.isHost;
    const isModerator =
      perms.isHost || perms.isAdmin || (currentUser ? activeRoom.moderatorUids.includes(currentUser.uid) : false);
    const seatCount: 8 | 12 | 13 =
      activeRoom.seatCount === 8 || activeRoom.seatCount === 12 ? activeRoom.seatCount : 13;
    const micMode = activeRoom.micMode || 'free';
    const requireMicApproval = Boolean(activeRoom.requireMicApproval);
    const effectTheme = activeRoom.effectTheme || 'nebula_violet';
    const hostUser = users.find((u) => u.uid === activeRoom.hostUid);
    const rawHostSeat = activeRoom.seats.find((s) => s.seatIndex === 0);
    const hostSeat = rawHostSeat || {
      seatIndex: 0,
      occupantUid: activeRoom.hostUid,
      occupantName: activeRoom.hostName,
      occupantLevel: hostUser?.level || 1,
      isMuted: false,
      isLocked: false,
    };

    const numberedSeats = buildResizedSeats(activeRoom, seatCount);
    const mySeat = currentUser
      ? (hostSeat.occupantUid === currentUser.uid ? hostSeat : numberedSeats.find((s) => s.occupantUid === currentUser.uid))
      : undefined;

    const rocketProgress = calculateRocketProgress(activeRoom.rocketEnergy || 0);
    const contributorsList = [...(activeRoom.contributors || [])].sort((a, b) => b.coins - a.coins);
    const numericRoomId = activeRoom.numericRoomId || activeRoom.id.replace(/\D/g, '').slice(-6) || '135568';
    const totalRoomUsers = Math.max(1, getVoiceRoomParticipantCount(activeRoom));
    const roomScore = activeRoom.roomScore || contributorsList.reduce((sum, c) => sum + c.coins, 0);

    const activeBans = (activeRoom.bannedUsers || []).filter((b) => {
      if (!b.bannedUntil) return true;
      const tMs = new Date(b.bannedUntil).getTime();
      return Number.isNaN(tMs) || tMs > Date.now();
    });

    const roomAdmins = activeRoom.roomAdmins || [];

    // Combined list of unique participants currently in room (host + seated + listeners)
    const participantMap = new Map<
      string,
      { uid: string; name: string; level: number; seatIndex: number | null; user?: UserProfile }
    >();
    participantMap.set(activeRoom.hostUid, {
      uid: activeRoom.hostUid,
      name: activeRoom.hostName,
      level: hostUser?.level || 1,
      seatIndex: hostSeat.occupantUid === activeRoom.hostUid ? 0 : null,
      user: hostUser,
    });
    for (const s of [hostSeat, ...numberedSeats]) {
      if (!s.occupantUid) continue;
      const u = users.find((x) => x.uid === s.occupantUid);
      participantMap.set(s.occupantUid, {
        uid: s.occupantUid,
        name: s.occupantName || u?.displayName || 'Speaker',
        level: s.occupantLevel || u?.level || 1,
        seatIndex: s.seatIndex,
        user: u,
      });
    }
    for (const l of activeRoom.listeners || []) {
      if (!participantMap.has(l.uid)) {
        const u = users.find((x) => x.uid === l.uid);
        participantMap.set(l.uid, {
          uid: l.uid,
          name: l.name || u?.displayName || 'Listener',
          level: l.level || u?.level || 1,
          seatIndex: null,
          user: u,
        });
      }
    }
    const roomParticipants = Array.from(participantMap.values());

    const pushSystemChatNotice = (text: string) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'voice_room:chat',
            roomId: activeRoom.id,
            text,
            entryType: 'join',
          }),
        );
      } else {
        setRoomChat((prev) => [
          ...prev.slice(-49),
          {
            id: `sys_${Date.now()}`,
            senderName: 'TOMOX',
            entryType: 'join',
            text,
            createdAt: new Date().toISOString(),
          },
        ]);
      }
    };

    const requestMic = () => {
      if (!currentUser) return;
      if (activeRoom.micRequests.some((r) => r.uid === currentUser.uid)) {
        onNotify?.(isAr ? 'تم إرسال طلب المايك بالفعل.' : 'Mic request already pending.');
        return;
      }
      onUpdateRoom({
        ...activeRoom,
        micRequests: [...activeRoom.micRequests, { uid: currentUser.uid, name: currentUser.displayName }],
      });
      onNotify?.(isAr ? 'تم إرسال طلب الصعود للمايك للمضيف.' : 'Mic request sent to the room host.');
    };

    const takeMicSeat = (targetSeatIndex: number) => {
      if (!currentUser) return;
      if (targetSeatIndex === 0 && !perms.isHost && !perms.manageMics) return;
      const baseSeats = [hostSeat, ...numberedSeats];
      const nextSeats = baseSeats.map((s) => {
        if (s.seatIndex === targetSeatIndex) {
          return {
            ...s,
            occupantUid: currentUser.uid,
            occupantName: currentUser.displayName,
            occupantLevel: currentUser.level,
            isMuted: false,
            isLocked: false,
          };
        }
        if (s.occupantUid === currentUser.uid) {
          const { occupantLevel: _omit, ...rest } = s;
          return { ...rest, occupantUid: null, occupantName: null, isMuted: false };
        }
        return s;
      });
      onUpdateRoom({
        ...activeRoom,
        seats: nextSeats,
        micRequests: activeRoom.micRequests.filter((r) => r.uid !== currentUser.uid),
      });
      setSelectedSeatMenu(null);
      onNotify?.(
        isAr
          ? targetSeatIndex === 0
            ? 'انتقل حسابك إلى مقعد المضيف.'
            : `انتقل حسابك إلى المايك #${targetSeatIndex}.`
          : `Moved your account to Mic #${targetSeatIndex}.`,
      );
    };

    const inviteUserToSeat = (
      targetSeatIndex: number,
      targetUser: { uid: string; name: string; level?: number },
    ) => {
      if (!perms.manageMics) return;
      const baseSeats = [hostSeat, ...numberedSeats];
      const nextSeats = baseSeats.map((s) => {
        if (s.seatIndex === targetSeatIndex) {
          return {
            ...s,
            occupantUid: targetUser.uid,
            occupantName: targetUser.name,
            occupantLevel: targetUser.level || 1,
            isMuted: false,
            isLocked: false,
          };
        }
        if (s.occupantUid === targetUser.uid) {
          const { occupantLevel: _omit, ...rest } = s;
          return { ...rest, occupantUid: null, occupantName: null, isMuted: false };
        }
        return s;
      });
      onUpdateRoom({
        ...activeRoom,
        seats: nextSeats,
        micRequests: activeRoom.micRequests.filter((r) => r.uid !== targetUser.uid),
      });
      pushSystemChatNotice(
        isAr
          ? `تمت دعوة ${targetUser.name} إلى المايك #${targetSeatIndex} 🎙️`
          : `Invited ${targetUser.name} to Mic #${targetSeatIndex} 🎙️`,
      );
      setInviteSeatIndex(null);
      setSelectedSeatMenu(null);
    };

    const handleSeatTap = (seatIndex: number) => {
      const seat =
        seatIndex === 0 ? hostSeat : numberedSeats.find((s) => s.seatIndex === seatIndex);
      if (!seat) return;
      // Occupied seat OR authorized mic moderator opens interactive seat menu
      if (seat.occupantUid || perms.isHost || perms.manageMics) {
        setSelectedSeatMenu(seatIndex);
        return;
      }
      if (!currentUser) {
        onNotify?.(t.common.signInRequired);
        return;
      }
      if (seat.isLocked) {
        onNotify?.(isAr ? 'هذا المايك مقفل من قبل المشرف.' : 'This mic slot is locked.');
        return;
      }
      if (micMode === 'invite' || requireMicApproval) {
        requestMic();
        return;
      }
      takeMicSeat(seatIndex);
    };

    const approveMicRequest = (reqUid: string, reqName: string) => {
      if (!perms.manageMics) return;
      const openSeat = numberedSeats.find((s) => !s.occupantUid && !s.isLocked);
      if (!openSeat) return;
      const reqUser = users.find((u) => u.uid === reqUid);
      const nextSeats = buildResizedSeats(activeRoom, seatCount);
      const mergedSeats = [
        hostSeat,
        ...nextSeats.map((s) =>
          s.seatIndex === openSeat.seatIndex
            ? {
                ...s,
                occupantUid: reqUid,
                occupantName: reqName,
                occupantLevel: reqUser?.level || 1,
                isMuted: false,
              }
            : s,
        ),
      ];
      onUpdateRoom({
        ...activeRoom,
        micRequests: activeRoom.micRequests.filter((r) => r.uid !== reqUid),
        seats: mergedSeats,
      });
    };

    const rejectMicRequest = (reqUid: string) => {
      if (!perms.manageMics) return;
      onUpdateRoom({
        ...activeRoom,
        micRequests: activeRoom.micRequests.filter((r) => r.uid !== reqUid),
      });
    };

    const toggleSeatMute = (seatIndex: number) => {
      const targetSeat = seatIndex === 0 ? hostSeat : numberedSeats.find((s) => s.seatIndex === seatIndex);
      if (!targetSeat) return;
      const isSelf = targetSeat.occupantUid === currentUser?.uid;
      if (!isSelf && !perms.kickFromSeat) return;
      const baseSeats = [hostSeat, ...numberedSeats];
      onUpdateRoom({
        ...activeRoom,
        seats: baseSeats.map((s) =>
          s.seatIndex === seatIndex ? { ...s, isMuted: !s.isMuted } : s,
        ),
      });
      setSelectedSeatMenu(null);
    };

    const toggleSeatLock = (seatIndex: number) => {
      if (!perms.manageMics || seatIndex === 0) return;
      const baseSeats = [hostSeat, ...numberedSeats];
      onUpdateRoom({
        ...activeRoom,
        seats: baseSeats.map((s) =>
          s.seatIndex === seatIndex ? { ...s, isLocked: !s.isLocked } : s,
        ),
      });
      setSelectedSeatMenu(null);
    };

    const removeSpeaker = (seatIndex: number) => {
      const targetSeat = seatIndex === 0 ? hostSeat : numberedSeats.find((s) => s.seatIndex === seatIndex);
      const isSelf = targetSeat?.occupantUid === currentUser?.uid;
      if (!perms.kickFromSeat && !isSelf) return;
      if (seatIndex === 0 && !isSelf && !perms.isHost) return;
      const baseSeats = [hostSeat, ...numberedSeats];
      onUpdateRoom({
        ...activeRoom,
        seats: baseSeats.map((s) => {
          if (s.seatIndex === seatIndex) {
            const { occupantLevel: _omit, ...rest } = s;
            return { ...rest, occupantUid: null, occupantName: null, isMuted: false };
          }
          return s;
        }),
      });
      if (targetSeat?.occupantName && !isSelf) {
        pushSystemChatNotice(
          isAr
            ? `تم إنزال ${targetSeat.occupantName} من المقعد.`
            : `${targetSeat.occupantName} was removed from the mic seat.`,
        );
      }
      setSelectedSeatMenu(null);
    };

    const banUserFromRoom = (
      targetUid: string,
      targetName: string,
      durationHours: 6 | 24 | null,
    ) => {
      if (!perms.banUsers) return;
      if (targetUid === activeRoom.hostUid || targetUid === currentUser?.uid) return;
      const bannedUntil = durationHours
        ? new Date(Date.now() + durationHours * 3600_000).toISOString()
        : null;
      const banEntry: RoomBanEntry = {
        uid: targetUid,
        name: targetName,
        bannedUntil,
        bannedBy: currentUser?.uid || activeRoom.hostUid,
        reason: durationHours ? `${durationHours}h` : 'permanent',
      };
      const baseSeats = [hostSeat, ...numberedSeats].map((s) => {
        if (s.occupantUid === targetUid) {
          const { occupantLevel: _omit, ...rest } = s;
          return { ...rest, occupantUid: null, occupantName: null, isMuted: false };
        }
        return s;
      });
      const nextAdmins = roomAdmins.filter((a) => a.uid !== targetUid);
      onUpdateRoom({
        ...activeRoom,
        seats: baseSeats,
        listeners: activeRoom.listeners.filter((l) => l.uid !== targetUid),
        micRequests: activeRoom.micRequests.filter((r) => r.uid !== targetUid),
        roomAdmins: nextAdmins,
        moderatorUids: Array.from(new Set([activeRoom.hostUid, ...nextAdmins.map((a) => a.uid)])),
        bannedUsers: [...activeBans.filter((b) => b.uid !== targetUid), banEntry],
      });
      const durLabel = durationHours
        ? isAr
          ? `${durationHours} ساعات`
          : `${durationHours}h`
        : isAr
          ? 'دائم'
          : 'Permanent';
      pushSystemChatNotice(
        isAr
          ? `تم طرد ${targetName} من الغرفة (${durLabel}).`
          : `${targetName} was banned from the room (${durLabel}).`,
      );
      setSelectedSeatMenu(null);
      setSelectedParticipantUid(null);
      onNotify?.(
        isAr ? `تم طرد ${targetName} (${durLabel}).` : `Banned ${targetName} (${durLabel}).`,
      );
    };

    const unbanUserFromRoom = (targetUid: string) => {
      if (!perms.banUsers) return;
      onUpdateRoom({
        ...activeRoom,
        bannedUsers: activeBans.filter((b) => b.uid !== targetUid),
      });
      onNotify?.(isAr ? 'تم فك الحظر عن العضو.' : 'User unbanned from room.');
    };

    const upsertRoomAdmin = (
      targetUser: { uid: string; name: string },
      nextPermissions: RoomAdminPermissions,
    ) => {
      if (!perms.isHost || targetUser.uid === activeRoom.hostUid) return;
      const existing = roomAdmins.find((a) => a.uid === targetUser.uid);
      const nextAdmins = existing
        ? roomAdmins.map((a) =>
            a.uid === targetUser.uid ? { ...a, permissions: nextPermissions } : a,
          )
        : [
            ...roomAdmins,
            {
              uid: targetUser.uid,
              name: targetUser.name,
              addedAt: new Date().toISOString(),
              permissions: nextPermissions,
            },
          ];
      onUpdateRoom({
        ...activeRoom,
        roomAdmins: nextAdmins,
        moderatorUids: Array.from(new Set([activeRoom.hostUid, ...nextAdmins.map((a) => a.uid)])),
      });
    };

    const removeRoomAdmin = (targetUid: string) => {
      if (!perms.isHost || targetUid === activeRoom.hostUid) return;
      const nextAdmins = roomAdmins.filter((a) => a.uid !== targetUid);
      onUpdateRoom({
        ...activeRoom,
        roomAdmins: nextAdmins,
        moderatorUids: Array.from(new Set([activeRoom.hostUid, ...nextAdmins.map((a) => a.uid)])),
      });
    };

    const handleRoomCoverUpload = async (file: File | undefined) => {
      if (!file || !perms.isHost) return;
      setBgUploading(true);
      try {
        const reader = new FileReader();
        const dataUrl: string = await new Promise((resolve, reject) => {
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Failed to read image'));
          reader.readAsDataURL(file);
        });
        const token = await auth.currentUser?.getIdToken().catch(() => null);
        if (!token) {
          onNotify?.(t.common.signInRequired);
          return;
        }
        const res = await fetch('/api/media/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ dataUrl, kind: 'room_cover' }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          onNotify?.(err.error || (isAr ? 'تعذر رفع خلفية الغرفة' : 'Background upload failed'));
          return;
        }
        const data = (await res.json()) as { url?: string };
        if (data.url) {
          onUpdateRoom({ ...activeRoom, coverUrl: data.url });
          onNotify?.(isAr ? 'تم تحديث خلفية الغرفة بنجاح.' : 'Room background updated.');
        }
      } finally {
        setBgUploading(false);
      }
    };

    const updateRoomSeatCount = (nextCount: 8 | 12 | 13) => {
      const resized = buildResizedSeats(activeRoom, nextCount);
      onUpdateRoom({
        ...activeRoom,
        seatCount: nextCount,
        seats: [hostSeat, ...resized],
      });
    };

    const handleShareRoom = () => {
      const shareText = `${activeRoom.title} — ID:${numericRoomId}`;
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(shareText).catch(() => null);
      }
      onNotify?.(isAr ? `تم نسخ بيانات الغرفة (${numericRoomId})` : `Copied room ID ${numericRoomId}`);
    };

    const filteredGifts = gifts.filter((g) => {
      if (!g.available) return false;
      if (giftCategoryTab === 'all') return true;
      return g.category === giftCategoryTab;
    });

    const activeGift = gifts.find((g) => g.id === selectedGiftId) || filteredGifts[0] || gifts[0];
    const seatedRecipientsMap = new Map<string, { uid: string; name: string; avatar?: string; badge: string }>();
    seatedRecipientsMap.set(activeRoom.hostUid, {
      uid: activeRoom.hostUid,
      name: activeRoom.hostName,
      avatar: activeRoom.hostAvatar || hostUser?.avatarUrl,
      badge: isAr ? 'المضيف' : 'Host',
    });
    for (const s of numberedSeats) {
      if (!s.occupantUid || seatedRecipientsMap.has(s.occupantUid)) continue;
      const u = users.find((x) => x.uid === s.occupantUid);
      seatedRecipientsMap.set(s.occupantUid, {
        uid: s.occupantUid,
        name: s.occupantName || u?.displayName || 'Speaker',
        avatar: u?.avatarUrl,
        badge: String(s.seatIndex),
      });
    }
    const seatedRecipients = Array.from(seatedRecipientsMap.values());

    const handleConfirmQuickGift = async () => {
      if (!activeGift || giftSending) return;
      const recipient =
        selectedGiftRecipientUid === 'ALL'
          ? seatedRecipients[0]
          : seatedRecipients.find((r) => r.uid === selectedGiftRecipientUid) || seatedRecipients[0];
      if (!recipient) return;

      if (onSendRoomGift) {
        setGiftSending(true);
        try {
          await onSendRoomGift(recipient.uid, recipient.name, activeGift, giftQuantity, activeRoom.id);
          lastLocalGiftTriggerRef.current = Date.now();
          triggerRoomGiftOverlay({
            id: `local_gift_${Date.now()}`,
            roomId: activeRoom.id,
            senderName: currentUser?.displayName || 'TOMOX',
            giftName: isAr ? activeGift.nameAr : activeGift.nameEn,
            quantity: giftQuantity,
            imageUrl: activeGift.imageUrl,
            animationUrl: activeGift.animationUrl,
            theme: activeGift.theme,
          });
          setShowGiftSheet(false);
        } finally {
          setGiftSending(false);
        }
      } else {
        setShowGiftSheet(false);
        onOpenGiftForRoom(recipient.uid, recipient.name, activeRoom.id);
      }
    };

    const seatActionTarget =
      selectedSeatMenu !== null
        ? selectedSeatMenu === 0
          ? hostSeat
          : numberedSeats.find((s) => s.seatIndex === selectedSeatMenu) || null
        : null;

    const seatActionUser = seatActionTarget?.occupantUid
      ? users.find((u) => u.uid === seatActionTarget.occupantUid)
      : undefined;

    const seat0User = hostSeat.occupantUid
      ? users.find((u) => u.uid === hostSeat.occupantUid)
      : undefined;

    return (
      <div
        data-testid="voice-room-fullscreen"
        className="fixed inset-0 z-50 bg-[#070a18] text-white flex flex-col justify-between overflow-y-auto overflow-x-hidden"
      >
        {/* Atmospheric Fullscreen Room Backdrop */}
        <div
          className={`absolute inset-0 ${ROOM_EFFECT_BACKGROUNDS[effectTheme]}`}
          aria-hidden="true"
        />
        {(() => {
          const bgCandidate = validImg(activeRoom.coverUrl) || validImg(hostUser?.coverUrl) || validImg(activeRoom.hostAvatar);
          if (!bgCandidate) return null;
          return (
            <>
              <img
                src={bgCandidate}
                alt=""
                onError={() => markBrokenImage(bgCandidate)}
                className="hidden"
              />
              <div
                className="absolute inset-0 bg-cover bg-center opacity-50 pointer-events-none transition-all duration-500"
                style={{
                  backgroundImage: `url(${bgCandidate})`,
                }}
                aria-hidden="true"
              />
            </>
          );
        })()}
        <div
          className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/30 to-black/85 pointer-events-none"
          aria-hidden="true"
        />

        {/* Top Header Bar */}
        <header className="relative z-10 px-4 pt-4 pb-2 flex items-start justify-between gap-3">
          {/* Action Icons Cluster */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectRoom(null)}
              aria-label={t.voiceRooms.leaveRoom}
              title={t.voiceRooms.leaveRoom}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-rose-500/80 border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Power className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleShareRoom}
              aria-label={isAr ? 'مشاركة الغرفة' : 'Share room'}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowSettingsSheet(true)}
              aria-label={isAr ? 'إعدادات الغرفة' : 'Room settings'}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
            {(perms.isHost || perms.banUsers) && (
              <button
                type="button"
                onClick={() => {
                  setAdminPanelTab(perms.isHost ? 'admins' : 'bans');
                  setShowAdminsModal(true);
                }}
                aria-label={isAr ? 'مشرفو الغرفة والمحظورون' : 'Room admins & bans'}
                title={isAr ? 'مشرفو الغرفة والمحظورون' : 'Room admins & bans'}
                className="w-9 h-9 rounded-full bg-violet-600/35 hover:bg-violet-600/60 border border-violet-300/35 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Shield className="w-4 h-4 text-violet-200" />
              </button>
            )}
          </div>

          {/* Room Identity & Score */}
          <div className="flex flex-col items-end gap-1.5 min-w-0">
            <div className="flex items-center gap-2.5 max-w-full">
              <div className="text-end min-w-0">
                <h1 className="text-sm sm:text-base font-extrabold truncate max-w-[175px] sm:max-w-[260px]">
                  {activeRoom.title}
                </h1>
                <div className="flex items-center justify-end gap-2 text-[11px] text-slate-200 font-mono">
                  <button
                    type="button"
                    onClick={() => setShowParticipantsModal(true)}
                    aria-label={isAr ? 'المتواجدون في الغرفة' : 'Room participants'}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/45 hover:bg-black/65 border border-white/15 cursor-pointer"
                  >
                    <span>{totalRoomUsers}</span>
                    <Users className="w-3 h-3 text-emerald-300" />
                  </button>
                  <span>ID:{numericRoomId}</span>
                </div>
              </div>
              <div className="w-11 h-11 rounded-2xl overflow-hidden border-2 border-violet-400/60 bg-slate-900 shrink-0 flex items-center justify-center">
                {(() => {
                  const thumbUrl = validImg(activeRoom.coverUrl) || validImg(activeRoom.hostAvatar) || validImg(hostUser?.avatarUrl);
                  return thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={activeRoom.title}
                      onError={() => markBrokenImage(thumbUrl)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-bold text-sm">{activeRoom.hostName.slice(0, 2)}</span>
                  );
                })()}
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              <button
                type="button"
                onClick={() => setShowContributorsModal(true)}
                className="px-2.5 py-1 rounded-full bg-black/45 hover:bg-black/65 border border-amber-400/35 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3 h-3 text-slate-300" />
                <span className="font-mono text-amber-300">{formatCompactMetric(roomScore)}</span>
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
              </button>
              <span className="px-2.5 py-1 rounded-full bg-black/45 border border-white/15 text-[11px] font-semibold inline-flex items-center gap-1">
                <span>{activeRoom.topic || (isAr ? 'موسيقى' : 'Music')}</span>
                <Mic className="w-3 h-3 text-fuchsia-400" />
              </span>
            </div>
          </div>
        </header>

        {/* In-Room Gift Video & Sound Effect Stage */}
        {roomGiftEffectsEnabled && activeRoomGiftEffect && (
          <div
            data-testid="room-gift-effect-overlay"
            className="fixed inset-0 z-40 pointer-events-none flex flex-col items-center justify-center p-4"
          >
            <div className="relative max-w-sm w-full flex flex-col items-center gap-3">
              {isGiftVideoMedia(activeRoomGiftEffect.animationUrl) ? (
                <div className="relative w-full max-w-[320px] rounded-3xl overflow-hidden border border-amber-300/60 shadow-[0_0_45px_rgba(245,158,11,0.45)] bg-black/75 pointer-events-auto">
                  <video
                    ref={giftVideoRef}
                    key={activeRoomGiftEffect.id}
                    src={activeRoomGiftEffect.animationUrl}
                    autoPlay
                    playsInline
                    muted={speakerAudioMuted || giftVideoMutedFallback}
                    onPlay={() => {
                      const el = giftVideoRef.current;
                      if (el && !speakerAudioMuted && el.muted) {
                        el.muted = false;
                        el.play().catch(() => setGiftVideoMutedFallback(true));
                      }
                    }}
                    onEnded={() => setActiveRoomGiftEffect(null)}
                    className="w-full max-h-[52vh] object-contain"
                  />
                  {giftVideoMutedFallback && !speakerAudioMuted && (
                    <button
                      type="button"
                      onClick={() => {
                        setGiftVideoMutedFallback(false);
                        if (giftVideoRef.current) {
                          giftVideoRef.current.muted = false;
                          void giftVideoRef.current.play().catch(() => null);
                        }
                      }}
                      className="absolute top-3 end-3 px-2.5 py-1 rounded-full bg-black/75 border border-amber-400/60 text-amber-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تفعيل الصوت' : 'Unmute'}</span>
                    </button>
                  )}
                </div>
              ) : activeRoomGiftEffect.animationUrl ? (
                <div className="relative p-3 rounded-3xl bg-black/55 backdrop-blur-md border border-fuchsia-400/50 shadow-[0_0_45px_rgba(192,38,211,0.45)] animate-bounce">
                  <img
                    src={activeRoomGiftEffect.animationUrl}
                    alt={activeRoomGiftEffect.giftName}
                    className="w-44 h-44 object-contain rounded-2xl"
                  />
                </div>
              ) : (
                <div className="relative p-5 rounded-full bg-gradient-to-tr from-violet-700/75 via-fuchsia-600/70 to-amber-500/75 backdrop-blur-md border border-amber-300/60 shadow-[0_0_50px_rgba(245,158,11,0.5)] animate-bounce">
                  <GiftVisualSvg
                    theme={activeRoomGiftEffect.theme || 'tomox_nova'}
                    imageUrl={activeRoomGiftEffect.imageUrl}
                    size={96}
                  />
                </div>
              )}

              <div className="px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-500/95 via-fuchsia-600/95 to-violet-600/95 border border-amber-300/70 shadow-xl text-xs font-extrabold text-white flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                <span>
                  {activeRoomGiftEffect.senderName} → {activeRoomGiftEffect.giftName} ×{activeRoomGiftEffect.quantity}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Host Stage + Numbered Microphone Grid */}
        <div className="relative z-10 px-3 sm:px-6 pt-3 pb-2 space-y-4">
          {/* Host Seat Centered (Seat 0 — shows occupant or empty host mic if host moved to numbered mic) */}
          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={() => handleSeatTap(0)}
              className="group relative flex flex-col items-center cursor-pointer"
            >
              {hostSeat.occupantUid ? (
                <>
                  <div className="relative w-16 h-16 rounded-full p-0.5 bg-gradient-to-tr from-amber-400 via-fuchsia-500 to-cyan-400 shadow-[0_0_24px_rgba(168,85,247,0.45)]">
                    <div className="w-full h-full rounded-full bg-[#130f26] overflow-hidden flex items-center justify-center">
                      {(() => {
                        const seat0Img =
                          validImg(seat0User?.avatarUrl) ||
                          (hostSeat.occupantUid === activeRoom.hostUid ? validImg(activeRoom.hostAvatar) : '');
                        return seat0Img ? (
                          <img
                            src={seat0Img}
                            alt={hostSeat.occupantName || activeRoom.hostName}
                            onError={() => markBrokenImage(seat0Img)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-lg font-extrabold text-amber-200">
                            {(hostSeat.occupantName || activeRoom.hostName).slice(0, 1)}
                          </span>
                        );
                      })()}
                    </div>
                    <span className="absolute -bottom-1 -end-1 w-5 h-5 rounded-full bg-amber-500 border-2 border-[#120d26] flex items-center justify-center">
                      {hostSeat.isMuted ? (
                        <MicOff className="w-2.5 h-2.5 text-white" />
                      ) : (
                        <Crown className="w-2.5 h-2.5 text-white" />
                      )}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1">
                    <span className="text-xs font-bold text-slate-100 max-w-[120px] truncate">
                      {hostSeat.occupantName || activeRoom.hostName}
                    </span>
                    {seat0User?.isVerified && <VerifiedBadge size="xs" />}
                  </div>
                  <span className="text-[10px] text-slate-300/90">
                    {hostSeat.occupantUid === activeRoom.hostUid
                      ? isAr ? 'صاحب الغرفة' : 'Room Host'
                      : isAr ? 'مايك التاج' : 'Crown Mic'}
                  </span>
                </>
              ) : (
                <>
                  <div className="relative w-16 h-16 rounded-full border-2 border-dashed border-amber-400/60 bg-white/10 hover:bg-white/15 flex items-center justify-center">
                    <Crown className="w-6 h-6 text-amber-300" />
                  </div>
                  <span className="mt-1.5 text-xs font-bold text-amber-200">
                    {isAr ? 'مايك صاحب الغرفة' : 'Host Mic'}
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Numbered Mic Grid (1..12 matching Fungo's 4 columns x 3 rows = 13 total with Host) */}
          <div className="grid grid-cols-4 gap-x-2 gap-y-4 sm:gap-x-4 max-w-xl mx-auto">
            {numberedSeats.map((seat) => {
              const seatUser = seat.occupantUid
                ? users.find((u) => u.uid === seat.occupantUid)
                : undefined;
              const isOccupied = Boolean(seat.occupantUid);
              return (
                <button
                  key={seat.seatIndex}
                  type="button"
                  onClick={() => handleSeatTap(seat.seatIndex)}
                  className="flex flex-col items-center gap-1 group cursor-pointer"
                >
                  <div
                    className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center transition-transform group-hover:scale-105 ${
                      isOccupied
                        ? 'p-0.5 bg-gradient-to-tr from-violet-500 via-cyan-400 to-fuchsia-500 shadow-[0_0_18px_rgba(56,189,248,0.35)]'
                        : 'border border-white/20 bg-white/5 hover:bg-white/15'
                    }`}
                  >
                    {isOccupied ? (
                      <div className="w-full h-full rounded-full bg-[#131833] overflow-hidden flex items-center justify-center">
                        {validImg(seatUser?.avatarUrl) ? (
                          <img
                            src={validImg(seatUser?.avatarUrl)}
                            alt={seat.occupantName || ''}
                            onError={() => markBrokenImage(seatUser?.avatarUrl)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-sm font-bold text-white">
                            {(seat.occupantName || 'T').slice(0, 1)}
                          </span>
                        )}
                      </div>
                    ) : seat.isLocked ? (
                      <Lock className="w-4 h-4 text-slate-300/80" />
                    ) : (
                      <Mic className="w-4 h-4 text-slate-300/80" />
                    )}

                    {isOccupied && (
                      <span
                        className={`absolute -bottom-0.5 -end-0.5 w-4 h-4 rounded-full border border-[#0f1328] flex items-center justify-center ${
                          seat.isMuted ? 'bg-rose-500' : 'bg-emerald-500'
                        }`}
                      >
                        {seat.isMuted ? (
                          <MicOff className="w-2.5 h-2.5 text-white" />
                        ) : (
                          <Mic className="w-2.5 h-2.5 text-white" />
                        )}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-center gap-0.5 max-w-full">
                    <span className="text-[11px] font-semibold text-slate-200 truncate max-w-[70px]">
                      {isOccupied ? seat.occupantName : seat.seatIndex}
                    </span>
                    {seatUser?.isVerified && <VerifiedBadge size="xs" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Lower Stage: Floating Rocket/Recharge Shortcuts + Scrolling Room Chat + Bottom Dock */}
        <div className="relative z-10 px-3 sm:px-5 pb-4 pt-2 space-y-3 mt-auto">
          <div className="flex items-end justify-between gap-3">
            {/* Live Scrolling Room Chat Feed */}
            <div className="flex-1 min-w-0 space-y-2">
              {!screenCleared && (
                <>
                  <div className="max-h-44 overflow-y-auto space-y-1.5 pe-1">
                    {roomChat.map((entry) => {
                      const hasBubble = Boolean(entry.bubbleImageUrl);
                      return (
                        <div key={entry.id} className="flex items-start gap-1.5">
                          {hasBubble ? (
                            <div
                              className="relative rounded-2xl px-3.5 py-2 text-xs font-semibold shadow-md bg-cover bg-center border border-white/15 max-w-[85%]"
                              style={{
                                backgroundImage: `linear-gradient(rgba(9,13,30,0.45), rgba(9,13,30,0.55)), url(${entry.bubbleImageUrl})`,
                                color: entry.bubbleTextColor || '#FFFFFF',
                              }}
                            >
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {entry.senderLevel && (
                                  <LevelTierBadge level={entry.senderLevel} size="xs" customTiers={customTiers} />
                                )}
                                <span className="font-extrabold">{entry.senderName}:</span>
                                <span>{entry.text}</span>
                              </div>
                            </div>
                          ) : (
                            <div className="rounded-xl bg-black/45 backdrop-blur-sm border border-white/10 px-3 py-1.5 text-xs max-w-[90%]">
                              <span className="inline-flex items-center gap-1 me-1.5 align-middle">
                                {entry.senderLevel && (
                                  <LevelTierBadge level={entry.senderLevel} size="xs" customTiers={customTiers} />
                                )}
                                <span className="font-bold text-amber-300">{entry.senderName}</span>
                              </span>
                              <span className={entry.entryType === 'join' ? 'text-cyan-200' : 'text-slate-100'}>
                                {entry.text}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/45 border border-white/10 text-[10px] text-slate-200">
                    <span>{isAr ? 'الجميع' : 'Everyone'}</span>
                  </div>
                </>
              )}
            </div>

            {/* Right/End Floating Interactive Widgets (Daily Recharge & Rocket Launch) */}
            <div className="flex flex-col items-end gap-2 shrink-0">
              {onOpenWallet && (
                <button
                  type="button"
                  onClick={onOpenWallet}
                  className="px-2.5 py-1.5 rounded-2xl bg-gradient-to-br from-amber-500/85 to-rose-600/85 border border-amber-300/60 shadow-lg flex flex-col items-center gap-0.5 text-[10px] font-bold cursor-pointer hover:brightness-110"
                >
                  <Wallet className="w-4 h-4 text-amber-100" />
                  <span>{isAr ? 'الشحن اليومي' : 'Daily Topup'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setRocketSelectedLv(rocketProgress.level);
                  setShowRocketModal(true);
                }}
                className="w-20 p-2 rounded-2xl bg-[#13193b]/90 hover:bg-[#1a224f] border border-fuchsia-500/50 shadow-[0_0_20px_rgba(192,38,211,0.3)] flex flex-col items-center gap-1 cursor-pointer"
              >
                <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-violet-600 to-cyan-400 flex items-center justify-center shadow">
                  <Rocket className="w-5 h-5 text-white" />
                </div>
                <span className="text-[10px] font-extrabold text-amber-300">
                  LV.{rocketProgress.level}
                </span>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden border border-white/10">
                  <div
                    className="h-full bg-gradient-to-r from-fuchsia-500 to-pink-400 transition-all"
                    style={{ width: `${Math.max(8, rocketProgress.percent)}%` }}
                  />
                </div>
                <span className="text-[10px] font-mono text-fuchsia-200">
                  {rocketProgress.percent}%
                </span>
              </button>
            </div>
          </div>

          {/* Bottom Control Dock (Fungo Style) */}
          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2">
            {/* Chat Input */}
            <form onSubmit={sendRoomChat} className="flex-1 min-w-[160px] flex items-center gap-1.5">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={isAr ? 'تحدث في الغرفة...' : 'Say something...'}
                className="flex-1 min-w-0 py-2 px-3 rounded-full bg-black/50 border border-white/15 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-400"
              />
              <button
                type="submit"
                aria-label={t.messaging.send}
                className="w-9 h-9 rounded-full bg-violet-600 hover:bg-violet-500 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>

            {/* Quick Action Buttons */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => sendQuickEmoji('🔥')}
                title={isAr ? 'تفاعل سريع' : 'Quick reaction'}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-sm cursor-pointer"
              >
                😍
              </button>

              <button
                type="button"
                onClick={() => {
                  if (mySeat) {
                    toggleSeatMute(mySeat.seatIndex);
                  } else {
                    requestMic();
                  }
                }}
                aria-label={mySeat ? (mySeat.isMuted ? t.messaging.unmute : t.messaging.mute) : t.voiceRooms.requestMic}
                title={mySeat ? (mySeat.isMuted ? t.messaging.unmute : t.messaging.mute) : t.voiceRooms.requestMic}
                className={`w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer ${
                  mySeat
                    ? mySeat.isMuted
                      ? 'bg-rose-600/80 border-rose-400'
                      : 'bg-emerald-600/80 border-emerald-400'
                    : 'bg-white/10 hover:bg-white/20 border-white/15'
                }`}
              >
                {mySeat ? (
                  mySeat.isMuted ? (
                    <MicOff className="w-4 h-4" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )
                ) : (
                  <Hand className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setSpeakerAudioMuted((m) => !m)}
                aria-label={speakerAudioMuted ? 'Unmute room speaker' : 'Mute room speaker'}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
              >
                {speakerAudioMuted ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-slate-200" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowRequestsModal(true)}
                aria-label={t.voiceRooms.micRequests}
                className="relative w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
              >
                <Users className="w-4 h-4" />
                {activeRoom.micRequests.length > 0 && (
                  <span className="absolute -top-1 -end-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-[10px] font-bold flex items-center justify-center">
                    {activeRoom.micRequests.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setPartyTab('party');
                  setShowPartySheet(true);
                }}
                aria-label={isAr ? 'أدوات الحزب والمتجر' : 'Party & Store tools'}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
              >
                <LayoutGrid className="w-4 h-4 text-amber-300" />
              </button>

              <button
                type="button"
                onClick={() => setShowGiftSheet(true)}
                aria-label={t.feed.sendGift}
                className="w-10 h-10 rounded-full bg-gradient-to-tr from-fuchsia-600 via-violet-600 to-amber-500 border border-amber-300/60 shadow-lg flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
              >
                <Gift className="w-5 h-5 text-white" />
              </button>
            </div>
          </div>
        </div>

        {/* 1) Seat Action Popover Modal (Empty Slot Menu + Occupied Moderation Menu) */}
        {seatActionTarget && (
          <div
            className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
            onClick={() => setSelectedSeatMenu(null)}
          >
            <div
              className="w-full max-w-sm rounded-3xl bg-[#111633] border border-white/15 p-5 space-y-4 text-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {!seatActionTarget.occupantUid ? (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-11 h-11 rounded-full bg-violet-600/30 border border-violet-400/50 flex items-center justify-center">
                        {seatActionTarget.isLocked ? (
                          <Lock className="w-5 h-5 text-amber-300" />
                        ) : (
                          <Mic className="w-5 h-5 text-cyan-300" />
                        )}
                      </div>
                      <div>
                        <h3 className="font-bold text-sm">
                          {seatActionTarget.seatIndex === 0
                            ? isAr ? 'مايك صاحب الغرفة' : 'Host Crown Mic'
                            : isAr ? `المايك رقم #${seatActionTarget.seatIndex}` : `Mic Slot #${seatActionTarget.seatIndex}`}
                        </h3>
                        <p className="text-[11px] text-slate-300">
                          {seatActionTarget.isLocked
                            ? isAr ? 'مقفل حالياً' : 'Currently locked'
                            : isAr ? 'متاح للصعود أو الدعوة' : 'Open for mic actions'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedSeatMenu(null)}
                      className="p-1.5 rounded-full bg-white/10 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {currentUser && (perms.isHost || perms.manageMics) && (
                      <button
                        type="button"
                        onClick={() => takeMicSeat(seatActionTarget.seatIndex)}
                        className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 hover:brightness-110 text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Mic className="w-4 h-4" />
                        <span>{isAr ? 'أخذ المايك (الانتقال لهذا المقعد)' : 'Take This Mic'}</span>
                      </button>
                    )}

                    {perms.manageMics && (
                      <button
                        type="button"
                        onClick={() => {
                          setInviteSeatIndex(seatActionTarget.seatIndex);
                          setSelectedSeatMenu(null);
                        }}
                        className="py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <UserPlus className="w-4 h-4 text-emerald-300" />
                        <span>{isAr ? 'دعوة عضو إلى المايك' : 'Invite User to Mic'}</span>
                      </button>
                    )}

                    {perms.manageMics && seatActionTarget.seatIndex !== 0 && (
                      <button
                        type="button"
                        onClick={() => toggleSeatLock(seatActionTarget.seatIndex)}
                        className="py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {seatActionTarget.isLocked ? (
                          <Unlock className="w-4 h-4 text-emerald-300" />
                        ) : (
                          <Lock className="w-4 h-4 text-amber-300" />
                        )}
                        <span>
                          {seatActionTarget.isLocked
                            ? isAr ? 'فتح المايك' : 'Unlock Mic'
                            : isAr ? 'قفل المايك' : 'Lock Mic'}
                        </span>
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-11 h-11 rounded-full bg-violet-700 flex items-center justify-center font-bold overflow-hidden shrink-0">
                        {seatActionUser?.avatarUrl ? (
                          <img src={seatActionUser.avatarUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          (seatActionTarget.occupantName || '?').slice(0, 1)
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-sm truncate">{seatActionTarget.occupantName}</span>
                          {seatActionUser?.isVerified && <VerifiedBadge size="xs" />}
                        </div>
                        {seatActionUser && (
                          <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                            <LevelTierBadge level={seatActionUser.level} size="xs" customTiers={customTiers} />
                            <UserIdentityBadges user={seatActionUser} size="xs" customTiers={customTiers} />
                          </div>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedSeatMenu(null)}
                      className="p-1.5 rounded-full bg-white/10 cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGiftRecipientUid(seatActionTarget.occupantUid!);
                        setSelectedSeatMenu(null);
                        setShowGiftSheet(true);
                      }}
                      className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-fuchsia-600 to-violet-600 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      <span>{t.feed.sendGift}</span>
                    </button>

                    {onMessageUser && seatActionTarget.occupantUid !== currentUser?.uid && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetUid = seatActionTarget.occupantUid!;
                          const targetName = seatActionTarget.occupantName || 'TOMOX';
                          setSelectedSeatMenu(null);
                          onMessageUser({
                            uid: targetUid,
                            displayName: targetName,
                            username: seatActionUser?.username,
                          });
                        }}
                        className="py-2.5 px-3 rounded-xl bg-cyan-600/85 hover:bg-cyan-500 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-4 h-4" />
                        <span>{t.messaging.messageUser}</span>
                      </button>
                    )}

                    {onViewProfile && (
                      <button
                        type="button"
                        onClick={() => {
                          const uid = seatActionTarget.occupantUid!;
                          setSelectedSeatMenu(null);
                          onViewProfile(uid);
                        }}
                        className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <UserCheck className="w-4 h-4 text-violet-300" />
                        <span>{isAr ? 'الملف الشخصي' : 'Profile'}</span>
                      </button>
                    )}

                    {(perms.kickFromSeat || seatActionTarget.occupantUid === currentUser?.uid) && (
                      <button
                        type="button"
                        onClick={() => toggleSeatMute(seatActionTarget.seatIndex)}
                        className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {seatActionTarget.isMuted ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                        <span>{seatActionTarget.isMuted ? t.messaging.unmute : t.messaging.mute}</span>
                      </button>
                    )}

                    {seatActionTarget.seatIndex !== 0 &&
                      (perms.kickFromSeat || seatActionTarget.occupantUid === currentUser?.uid) && (
                        <button
                          type="button"
                          onClick={() => removeSpeaker(seatActionTarget.seatIndex)}
                          className="py-2.5 px-3 rounded-xl bg-rose-600/85 hover:bg-rose-600 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <UserX className="w-4 h-4" />
                          <span>
                            {seatActionTarget.occupantUid === currentUser?.uid
                              ? isAr ? 'مغادرة المايك' : 'Leave Seat'
                              : isAr ? 'طرد من المقعد' : 'Kick from Seat'}
                          </span>
                        </button>
                      )}

                    {perms.manageMics && seatActionTarget.seatIndex !== 0 && (
                      <button
                        type="button"
                        onClick={() => toggleSeatLock(seatActionTarget.seatIndex)}
                        className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {seatActionTarget.isLocked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                        <span>{seatActionTarget.isLocked ? t.voiceRooms.unlockSeats : t.voiceRooms.lockSeats}</span>
                      </button>
                    )}
                  </div>

                  {/* Timed & Permanent Room Ban Controls */}
                  {perms.banUsers &&
                    seatActionTarget.occupantUid !== activeRoom.hostUid &&
                    seatActionTarget.occupantUid !== currentUser?.uid && (
                      <div className="pt-3 border-t border-white/10 space-y-2">
                        <div className="text-[11px] font-bold text-rose-300 flex items-center gap-1.5">
                          <Ban className="w-3.5 h-3.5" />
                          <span>{isAr ? 'طرد أو حظر من الغرفة' : 'Remove / Ban from Room'}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              banUserFromRoom(
                                seatActionTarget.occupantUid!,
                                seatActionTarget.occupantName || 'User',
                                6,
                              )
                            }
                            className="py-2 px-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-amber-200 text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Clock className="w-3 h-3" />
                            <span>{isAr ? 'طرد 6 ساعات' : 'Kick 6h'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              banUserFromRoom(
                                seatActionTarget.occupantUid!,
                                seatActionTarget.occupantName || 'User',
                                24,
                              )
                            }
                            className="py-2 px-2 rounded-xl bg-orange-500/20 hover:bg-orange-500/35 border border-orange-400/40 text-orange-200 text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Clock className="w-3 h-3" />
                            <span>{isAr ? 'طرد 24 ساعة' : 'Kick 24h'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              banUserFromRoom(
                                seatActionTarget.occupantUid!,
                                seatActionTarget.occupantName || 'User',
                                null,
                              )
                            }
                            className="py-2 px-2 rounded-xl bg-rose-600/35 hover:bg-rose-600/55 border border-rose-400/50 text-rose-100 text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Ban className="w-3 h-3" />
                            <span>{isAr ? 'حظر دائم' : 'Perm Ban'}</span>
                          </button>
                        </div>
                      </div>
                    )}
                </>
              )}
            </div>
          </div>
        )}

        {/* 2) Room Settings Bottom Sheet (إعدادات الغرفة + الخلفية + المشرفين) */}
        {showSettingsSheet && (
          <div
            className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-end justify-center"
            onClick={() => setShowSettingsSheet(false)}
          >
            <div
              className="w-full max-w-lg rounded-t-3xl bg-white text-slate-900 p-6 space-y-5 shadow-2xl max-h-[88vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold">{isAr ? 'إعدادات الغرفة' : 'Room Settings'}</h2>
                <button
                  type="button"
                  onClick={() => setShowSettingsSheet(false)}
                  className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4 text-sm">
                {/* Owner Room Background Upload */}
                {perms.isHost && (
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold flex items-center gap-1.5">
                        <ImageIcon className="w-4 h-4 text-violet-600" />
                        <span>{isAr ? 'خلفية الغرفة' : 'Room Background'}</span>
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          ref={bgFileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void handleRoomCoverUpload(file);
                            e.target.value = '';
                          }}
                        />
                        <button
                          type="button"
                          disabled={bgUploading}
                          onClick={() => bgFileInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-full bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {bgUploading
                              ? isAr ? 'جاري الرفع...' : 'Uploading...'
                              : isAr ? 'تغيير الخلفية' : 'Change Background'}
                          </span>
                        </button>
                        {activeRoom.coverUrl && (
                          <button
                            type="button"
                            onClick={() => onUpdateRoom({ ...activeRoom, coverUrl: '' })}
                            className="px-2.5 py-1.5 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                          >
                            {isAr ? 'إزالة' : 'Reset'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between py-1">
                  <span className="font-bold">{isAr ? 'نوع الغرفة' : 'Room Type'}</span>
                  <span className="text-slate-500 font-medium">
                    {isAr ? 'غرفة الدردشة الصوتية' : 'Voice Chat Room'}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1">
                  <span className="font-bold">{isAr ? 'وضع الميكروفون' : 'Mic Mode'}</span>
                  <div className="flex items-center gap-1.5">
                    {(['invite', 'free'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        disabled={!perms.editSettings}
                        onClick={() => onUpdateRoom({ ...activeRoom, micMode: m })}
                        className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer disabled:opacity-50 ${
                          micMode === m
                            ? 'bg-violet-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {m === 'invite' ? (isAr ? 'وضع الدعوة' : 'Invite') : isAr ? 'حر' : 'Open'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between py-1">
                  <span className="font-bold">
                    {isAr ? 'عضو الغرفة بحاجة إلى الموافقة' : 'Members require approval'}
                  </span>
                  <button
                    type="button"
                    disabled={!perms.editSettings}
                    onClick={() =>
                      onUpdateRoom({ ...activeRoom, requireMicApproval: !requireMicApproval })
                    }
                    className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer disabled:opacity-50 ${
                      requireMicApproval ? 'bg-violet-600' : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        requireMicApproval ? 'translate-x-5 rtl:-translate-x-5' : ''
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between py-1">
                  <span className="font-bold">{isAr ? 'عدد المقاعد' : 'Seat Layout'}</span>
                  <div className="flex items-center gap-1.5">
                    {([8, 12, 13] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        disabled={!perms.editSettings}
                        onClick={() => updateRoomSeatCount(cnt)}
                        className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer disabled:opacity-50 ${
                          seatCount === cnt
                            ? 'bg-violet-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {isAr ? `${cnt} شخصا` : `${cnt} Seats`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between py-1">
                  <span className="font-bold">{isAr ? 'تبديل التأثير' : 'Room Effect'}</span>
                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    {(
                      [
                        { id: 'nebula_violet', label: isAr ? 'بنفسجي' : 'Nebula' },
                        { id: 'royal_rose', label: isAr ? 'رومانسي' : 'Rose' },
                        { id: 'aurora_cyan', label: isAr ? 'أزرق' : 'Aurora' },
                        { id: 'obsidian_gold', label: isAr ? 'ذهبي' : 'Gold' },
                      ] as const
                    ).map((eff) => (
                      <button
                        key={eff.id}
                        type="button"
                        disabled={!perms.editSettings}
                        onClick={() => onUpdateRoom({ ...activeRoom, effectTheme: eff.id })}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                          effectTheme === eff.id
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {eff.label}
                      </button>
                    ))}
                  </div>
                </div>

                {(perms.isHost || perms.banUsers) && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowSettingsSheet(false);
                      setAdminPanelTab(perms.isHost ? 'admins' : 'bans');
                      setShowAdminsModal(true);
                    }}
                    className="w-full py-2.5 px-4 rounded-2xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-700 text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Shield className="w-4 h-4" />
                    <span>{isAr ? 'إدارة مشرفي الغرفة والمحظورين' : 'Manage Room Admins & Bans'}</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateRoom({ ...activeRoom, musicPlaying: !activeRoom.musicPlaying })
                  }
                  className="flex flex-col items-center gap-1.5 py-2 rounded-2xl hover:bg-slate-50 cursor-pointer"
                >
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center ${
                      activeRoom.musicPlaying ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <Music className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold">{isAr ? 'موسيقى' : 'Music'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setScreenCleared((s) => !s);
                    setShowSettingsSheet(false);
                  }}
                  className="flex flex-col items-center gap-1.5 py-2 rounded-2xl hover:bg-slate-50 cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center">
                    <Eraser className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold">{isAr ? 'مسح الشاشة' : 'Clear Screen'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 3) Rocket Launch Modal (إطلاق الصاروخ matching Fungo Rocket Stage) */}
        {showRocketModal && (
          <div
            className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setShowRocketModal(false)}
          >
            <div
              className="relative w-full max-w-md rounded-3xl border border-fuchsia-500/40 bg-gradient-to-b from-[#170f38] via-[#100b29] to-[#0b081d] text-white overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Top Controls */}
              <div className="flex items-center justify-between px-4 pt-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRocketModal(false)}
                    className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRocketRules(true)}
                    className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                    title={isAr ? 'قواعد الصاروخ' : 'Rocket rules'}
                  >
                    <HelpCircle className="w-4 h-4 text-fuchsia-300" />
                  </button>
                </div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-xs font-bold text-amber-300">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>{isAr ? 'ملك الصواريخ' : 'Rocket King'}</span>
                </div>
              </div>

              {/* Main Stage + LV.1..LV.5 Selector */}
              <div className="px-4 py-4 flex items-center gap-3">
                {/* Rocket Pad */}
                <div className="flex-1 flex flex-col items-center text-center">
                  <div className="relative w-32 h-36 flex items-center justify-center">
                    <div className="absolute bottom-2 w-28 h-7 rounded-full bg-cyan-400/25 blur-md" />
                    <div className="relative z-10 w-20 h-28 rounded-3xl bg-gradient-to-b from-violet-400 via-indigo-500 to-fuchsia-600 border-2 border-cyan-300/70 shadow-[0_0_32px_rgba(192,38,211,0.5)] flex flex-col items-center justify-center gap-1">
                      <Rocket className="w-10 h-10 text-white drop-shadow" />
                      <span className="text-[11px] font-black text-amber-200">
                        LV.{rocketSelectedLv}
                      </span>
                    </div>
                  </div>

                  {/* Energy Progress Bar */}
                  <div className="w-full max-w-[230px] space-y-1.5 mt-2">
                    <div className="w-full h-5 rounded-full bg-slate-900 border border-white/15 overflow-hidden relative">
                      <div
                        className="h-full bg-gradient-to-r from-fuchsia-500 via-pink-500 to-violet-400 transition-all"
                        style={{ width: `${Math.max(8, rocketProgress.percent)}%` }}
                      />
                      <span className="absolute inset-0 flex items-center justify-center text-xs font-extrabold">
                        ⚡ {rocketProgress.percent}%
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300">
                      {isAr
                        ? `الطاقة: ${formatCompactMetric(rocketProgress.energy)} · إطلاقات اليوم: ${activeRoom.rocketLaunchCount || 0}`
                        : `Energy: ${formatCompactMetric(rocketProgress.energy)} · Launches: ${activeRoom.rocketLaunchCount || 0}`}
                    </p>
                  </div>
                </div>

                {/* Vertical LV.5 .. LV.1 Badges */}
                <div className="flex flex-col gap-1.5 shrink-0">
                  {[5, 4, 3, 2, 1].map((lv) => (
                    <button
                      key={lv}
                      type="button"
                      onClick={() => setRocketSelectedLv(lv)}
                      className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer ${
                        rocketSelectedLv === lv
                          ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <Rocket className="w-3 h-3" />
                      <span>LV.{lv}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Rewards Strip (Top1 / Top2 / Top3 / In Room) */}
              <div className="bg-[#120d2f] border-t border-white/10 p-4 space-y-3">
                <div className="text-center text-xs font-extrabold text-amber-300">
                  {isAr ? 'جائزة المستوى' : 'Tier Rewards'} LV.{rocketSelectedLv}
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                    <Coins className="w-5 h-5 text-amber-400 mx-auto" />
                    <div className="text-xs font-extrabold text-amber-200">
                      {rocketSelectedLv * 15}k
                    </div>
                    <div className="text-[10px] text-slate-300">{isAr ? 'عملات Top1' : 'Top1 Coins'}</div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                    <Flame className="w-5 h-5 text-fuchsia-400 mx-auto" />
                    <div className="text-xs font-extrabold text-fuchsia-200">
                      {(rocketSelectedLv * 1.8).toFixed(1)}k
                    </div>
                    <div className="text-[10px] text-slate-300">EXP</div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                    <Crown className="w-5 h-5 text-cyan-400 mx-auto" />
                    <div className="text-xs font-extrabold text-cyan-200">
                      {isAr ? '3 أيام' : '3 Days'}
                    </div>
                    <div className="text-[10px] text-slate-300">{isAr ? 'إطار الصاروخ' : 'Rocket Frame'}</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowRocketModal(false);
                    setShowGiftSheet(true);
                  }}
                  className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-fuchsia-600 to-violet-600 hover:brightness-110 text-xs font-extrabold cursor-pointer"
                >
                  {isAr ? 'أرسل هدية لرفع طاقة الصاروخ 🚀' : 'Send Gift to Fuel Rocket 🚀'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 3B) Rocket Rules Modal (قواعد الصاروخ matching Fungo 1-6) */}
        {showRocketRules && (
          <div
            className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4"
            onClick={() => setShowRocketRules(false)}
          >
            <div
              className="w-full max-w-md rounded-3xl bg-[#181236] border border-fuchsia-400/40 p-6 space-y-3 text-white text-xs leading-relaxed"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-amber-300">
                  {isAr ? 'قواعد إطلاق الصاروخ' : 'Rocket Launch Rules'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowRocketRules(false)}
                  className="p-1 rounded-full bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="list-decimal ps-5 space-y-2 text-slate-200">
                <li>
                  {isAr
                    ? 'إرسال الهدايا داخل الغرفة يضيف طاقة إلى صاروخ الغرفة (1 عملة = 1 طاقة).'
                    : 'Sending gifts inside the room fuels the room rocket (1 coin = 1 energy).'}
                </li>
                <li>
                  {isAr
                    ? 'عند امتلاء الطاقة 100% يتم إطلاق الصاروخ تلقائياً والارتقاء إلى المستوى التالي (حتى LV.5).'
                    : 'At 100% energy, the rocket launches automatically and advances to the next tier (up to LV.5).'}
                </li>
                <li>
                  {isAr
                    ? 'أعلى 3 مساهمين (Top1 / Top2 / Top3) والمشاركون في الغرفة يحصلون على مكافآت عملات، EXP، وإطار الصاروخ.'
                    : 'Top 3 contributors and active room listeners receive Coins, EXP, and Rocket Frame rewards.'}
                </li>
                <li>
                  {isAr
                    ? 'يتم حفظ طاقة الصاروخ وتحديث قائمة المساهمين بشكل فوري للجميع داخل الغرفة.'
                    : 'Rocket energy and contributor rankings update in real time for all room members.'}
                </li>
              </ol>
            </div>
          </div>
        )}

        {/* 4) Contribution Leaderboard Modal (قائمة المساهمات) */}
        {showContributorsModal && (
          <div
            className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowContributorsModal(false)}
          >
            <div
              className="w-full max-w-md rounded-3xl bg-gradient-to-b from-[#2b1f0f] via-[#1c150c] to-[#120e0a] border border-amber-500/40 text-white overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-amber-500/20">
                <button
                  type="button"
                  onClick={() => setShowContributorsModal(false)}
                  className="p-1.5 rounded-full bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                <h2 className="text-base font-extrabold text-amber-200">
                  {isAr ? 'قائمة المساهمات' : 'Room Contributors'}
                </h2>
                <div className="flex items-center gap-1 bg-black/40 p-1 rounded-full border border-amber-400/20">
                  <button
                    type="button"
                    onClick={() => setContribPeriod('today')}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer ${
                      contribPeriod === 'today' ? 'bg-amber-500 text-slate-950' : 'text-amber-200'
                    }`}
                  >
                    {isAr ? 'اليوم' : 'Today'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setContribPeriod('weekly')}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer ${
                      contribPeriod === 'weekly' ? 'bg-amber-500 text-slate-950' : 'text-amber-200'
                    }`}
                  >
                    {isAr ? 'الأسبوع' : 'Weekly'}
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-4">
                {contributorsList.length === 0 ? (
                  <div className="text-center py-8 space-y-2 text-amber-100/80">
                    <Trophy className="w-10 h-10 text-amber-400 mx-auto" />
                    <p className="text-sm font-bold">
                      {isAr ? 'كن أول المساهمين في هذه الغرفة!' : 'Be the first contributor in this room!'}
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Top 3 Podium */}
                    <div className="grid grid-cols-3 gap-2 items-end pt-2">
                      {[1, 0, 2].map((rankIdx) => {
                        const entry = contributorsList[rankIdx];
                        if (!entry) return <div key={rankIdx} />;
                        const rankNum = rankIdx + 1;
                        return (
                          <div
                            key={entry.uid}
                            className={`rounded-2xl border p-2.5 text-center space-y-1.5 ${
                              rankNum === 1
                                ? 'bg-amber-500/20 border-amber-400/70 -mt-3 pb-4'
                                : 'bg-white/5 border-white/10'
                            }`}
                          >
                            <div className="text-[11px] font-black text-amber-300">TOP {rankNum}</div>
                            <div className="w-11 h-11 rounded-full mx-auto bg-amber-900/60 border border-amber-400/50 overflow-hidden flex items-center justify-center font-bold">
                              {entry.avatarUrl ? (
                                <img src={entry.avatarUrl} alt={entry.name} className="w-full h-full object-cover" />
                              ) : (
                                entry.name.slice(0, 1)
                              )}
                            </div>
                            <div className="text-xs font-bold truncate">{entry.name}</div>
                            <div className="text-[11px] font-mono text-amber-300">
                              🪙 {formatCompactMetric(entry.coins)}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Rank #4+ */}
                    {contributorsList.slice(3).map((entry, idx) => (
                      <div
                        key={entry.uid}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono font-bold text-amber-300">#{idx + 4}</span>
                          <span className="font-bold">{entry.name}</span>
                        </div>
                        <span className="font-mono text-amber-300">🪙 {entry.coins.toLocaleString()}</span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 5) Party Tools & Store Drawer (حزب & متجر العناصر) */}
        {showPartySheet && (
          <div
            className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-end justify-center"
            onClick={() => setShowPartySheet(false)}
          >
            <div
              className="w-full max-w-lg rounded-t-3xl bg-[#111536] border-t border-white/15 p-5 space-y-4 text-white"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPartyTab('party')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                      partyTab === 'party' ? 'bg-violet-600 text-white' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {isAr ? 'حزب الغرفة' : 'Room Party'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPartyTab('store')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                      partyTab === 'store' ? 'bg-violet-600 text-white' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {isAr ? 'متجر العناصر' : 'Item Store'}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPartySheet(false)}
                  className="p-1.5 rounded-full bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {partyTab === 'store' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-center">
                  {onOpenBubblesStore && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowPartySheet(false);
                        onOpenBubblesStore();
                      }}
                      className="p-4 rounded-2xl bg-gradient-to-br from-violet-600/30 to-fuchsia-600/20 border border-violet-400/40 hover:brightness-110 space-y-2 cursor-pointer"
                    >
                      <Sparkles className="w-6 h-6 text-fuchsia-300 mx-auto" />
                      <div className="text-xs font-bold">{t.nav.bubblesStore}</div>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowPartySheet(false);
                      setShowGiftSheet(true);
                    }}
                    className="p-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 space-y-2 cursor-pointer"
                  >
                    <Gift className="w-6 h-6 text-amber-300 mx-auto" />
                    <div className="text-xs font-bold">{isAr ? 'متجر الهدايا' : 'Gift Store'}</div>
                  </button>
                  {onOpenWallet && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowPartySheet(false);
                        onOpenWallet();
                      }}
                      className="p-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 space-y-2 cursor-pointer"
                    >
                      <Wallet className="w-6 h-6 text-emerald-300 mx-auto" />
                      <div className="text-xs font-bold">{t.nav.wallet}</div>
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPartySheet(false);
                      setShowRocketModal(true);
                    }}
                    className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 space-y-1.5 cursor-pointer"
                  >
                    <Rocket className="w-6 h-6 text-fuchsia-400 mx-auto" />
                    <div className="text-[11px] font-bold">{isAr ? 'إطلاق الصاروخ' : 'Rocket'}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateRoom({ ...activeRoom, musicPlaying: !activeRoom.musicPlaying });
                      setShowPartySheet(false);
                    }}
                    className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 space-y-1.5 cursor-pointer"
                  >
                    <Music className="w-6 h-6 text-cyan-400 mx-auto" />
                    <div className="text-[11px] font-bold">{isAr ? 'موسيقى' : 'Music'}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPartySheet(false);
                      setShowContributorsModal(true);
                    }}
                    className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 space-y-1.5 cursor-pointer"
                  >
                    <Trophy className="w-6 h-6 text-amber-400 mx-auto" />
                    <div className="text-[11px] font-bold">{isAr ? 'المساهمات' : 'Rankings'}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sendQuickEmoji('🗳️ ' + (isAr ? 'تصويت: من يستحق نجم الغرفة؟' : 'Vote: Best speaker?'));
                      setShowPartySheet(false);
                    }}
                    className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 space-y-1.5 cursor-pointer"
                  >
                    <Vote className="w-6 h-6 text-emerald-400 mx-auto" />
                    <div className="text-[11px] font-bold">{isAr ? 'تصويت' : 'Vote'}</div>
                  </button>
                  <button
                    type="button"
                    data-testid="toggle-room-gift-effects"
                    onClick={toggleRoomGiftEffects}
                    className={`col-span-3 sm:col-span-4 p-3 rounded-2xl border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      roomGiftEffectsEnabled
                        ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-100'
                        : 'bg-rose-500/15 border-rose-400/40 text-rose-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {roomGiftEffectsEnabled ? (
                        <Sparkles className="w-5 h-5 text-amber-300 shrink-0" />
                      ) : (
                        <VolumeX className="w-5 h-5 text-rose-300 shrink-0" />
                      )}
                      <span className="text-xs font-bold">{t.voiceRooms.giftEffectsToggle}</span>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                        roomGiftEffectsEnabled
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-rose-600 text-white'
                      }`}
                    >
                      {roomGiftEffectsEnabled ? t.voiceRooms.giftEffectsOn : t.voiceRooms.giftEffectsOff}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 6) In-Room Quick Gift Sheet */}
        {showGiftSheet && (
          <div
            className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-end justify-center"
            onClick={() => setShowGiftSheet(false)}
          >
            <div
              className="w-full max-w-xl rounded-t-3xl bg-[#101433] border-t border-fuchsia-500/40 p-5 space-y-4 text-white"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Promo Banner */}
              <div className="rounded-2xl bg-gradient-to-r from-violet-700/80 via-fuchsia-600/80 to-amber-500/80 px-4 py-2 flex items-center justify-between text-xs font-extrabold">
                <div className="flex items-center gap-2">
                  <Rocket className="w-4 h-4 text-amber-200" />
                  <span>{isAr ? 'هدية صاروخية · تضيف طاقة للصاروخ و EXP' : 'Rocket Gift · Fuels Rocket & EXP'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGiftSheet(false)}
                  className="p-1 rounded-full bg-black/25 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Recipient Strip */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedGiftRecipientUid('ALL')}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 cursor-pointer ${
                    selectedGiftRecipientUid === 'ALL'
                      ? 'bg-violet-600 text-white'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {isAr ? 'المضيف' : 'Host'}
                </button>
                {seatedRecipients.map((r) => (
                  <button
                    key={r.uid}
                    type="button"
                    onClick={() => setSelectedGiftRecipientUid(r.uid)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 border cursor-pointer ${
                      selectedGiftRecipientUid === r.uid
                        ? 'bg-fuchsia-600/35 border-fuchsia-400 text-white'
                        : 'bg-white/5 border-white/10 text-slate-300'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-slate-800 flex items-center justify-center text-[10px] font-bold">
                      {r.badge}
                    </span>
                    <span className="max-w-[90px] truncate">{r.name}</span>
                  </button>
                ))}
              </div>

              {/* Categories */}
              <div className="flex items-center gap-2 text-xs">
                {(
                  [
                    { id: 'all', label: isAr ? 'الكل' : 'All' },
                    { id: 'luxury', label: isAr ? 'فاخرة' : 'Luxury' },
                    { id: 'premium', label: isAr ? 'مميزة' : 'Premium' },
                    { id: 'basic', label: isAr ? 'أساسية' : 'Basic' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setGiftCategoryTab(cat.id)}
                    className={`px-3 py-1 rounded-full font-bold cursor-pointer ${
                      giftCategoryTab === cat.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-white/5 text-slate-300'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Gifts Grid */}
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-56 overflow-y-auto">
                {filteredGifts.map((gift) => {
                  const selected = activeGift?.id === gift.id;
                  return (
                    <button
                      key={gift.id}
                      type="button"
                      onClick={() => setSelectedGiftId(gift.id)}
                      className={`rounded-2xl p-2.5 border flex flex-col items-center gap-1.5 text-center transition-all cursor-pointer ${
                        selected
                          ? 'bg-violet-600/30 border-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.3)]'
                          : 'bg-white/5 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      <GiftVisualSvg theme={gift.theme} imageUrl={gift.imageUrl} size={42} />
                      <div className="text-[11px] font-bold truncate w-full">
                        {isAr ? gift.nameAr : gift.nameEn}
                      </div>
                      <div className="text-[10px] font-mono text-amber-300">
                        🪙 {gift.priceUnits}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Footer: Balance + Quantity + Send */}
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                <div className="text-xs font-mono text-amber-300 flex items-center gap-1.5">
                  <Coins className="w-4 h-4" />
                  <span>
                    {((wallet?.rechargeBalance || 0) + (wallet?.rewardsBalance || 0)).toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {[1, 5, 10, 99].map((qty) => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => setGiftQuantity(qty)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold cursor-pointer ${
                        giftQuantity === qty ? 'bg-violet-600 text-white' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      x{qty}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={giftSending || !activeGift}
                    onClick={handleConfirmQuickGift}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-fuchsia-600 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    {giftSending ? '...' : isAr ? 'إرسال' : 'Send'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 7) Mic Requests Modal */}
        {showRequestsModal && (
          <div
            className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowRequestsModal(false)}
          >
            <div
              className="w-full max-w-md rounded-3xl bg-[#111633] border border-white/15 p-5 space-y-4 text-white"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold">
                  {t.voiceRooms.micRequests} ({activeRoom.micRequests.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setShowRequestsModal(false)}
                  className="p-1.5 rounded-full bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {activeRoom.micRequests.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">{t.common.noData}</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {activeRoom.micRequests.map((req) => {
                    const reqUser = users.find((u) => u.uid === req.uid);
                    return (
                      <div
                        key={req.uid}
                        className="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-bold text-xs truncate">{req.name}</span>
                          {reqUser?.isVerified && <VerifiedBadge size="xs" />}
                          {reqUser && (
                            <LevelTierBadge level={reqUser.level} size="xs" customTiers={customTiers} />
                          )}
                        </div>
                        {perms.manageMics && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => approveMicRequest(req.uid, req.name)}
                              className="p-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => rejectMicRequest(req.uid)}
                              className="p-1.5 rounded-lg bg-rose-600 text-white cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 8) Invite User to Specific Mic Seat Modal */}
        {inviteSeatIndex !== null && (
          <div
            className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setInviteSeatIndex(null)}
          >
            <div
              className="w-full max-w-md rounded-3xl bg-[#111633] border border-white/15 p-5 space-y-4 text-white"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold">
                  {isAr ? `دعوة عضو للمايك #${inviteSeatIndex}` : `Invite User to Mic #${inviteSeatIndex}`}
                </h2>
                <button
                  type="button"
                  onClick={() => setInviteSeatIndex(null)}
                  className="p-1.5 rounded-full bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="search"
                value={participantSearch}
                onChange={(e) => setParticipantSearch(e.target.value)}
                placeholder={isAr ? 'ابحث بالاسم أو المعرف...' : 'Search by name or @username...'}
                className="w-full py-2 px-3 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
              />
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {(() => {
                  const pool = new Map<string, { uid: string; name: string; level: number; user?: UserProfile }>();
                  for (const p of roomParticipants) {
                    if (p.uid !== activeRoom.hostUid) pool.set(p.uid, p);
                  }
                  for (const u of users) {
                    if (!u.isSuspended && u.uid !== activeRoom.hostUid && !pool.has(u.uid)) {
                      pool.set(u.uid, { uid: u.uid, name: u.displayName, level: u.level, user: u });
                    }
                  }
                  const q = participantSearch.trim().toLowerCase();
                  const list = Array.from(pool.values()).filter(
                    (entry) =>
                      !q ||
                      entry.name.toLowerCase().includes(q) ||
                      (entry.user?.username || '').toLowerCase().includes(q) ||
                      (entry.user?.numericId || '').toLowerCase().includes(q),
                  );
                  if (list.length === 0) {
                    return <p className="text-xs text-slate-400 text-center py-4">{t.common.noData}</p>;
                  }
                  return list.slice(0, 20).map((entry) => (
                    <div
                      key={entry.uid}
                      className="p-2.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-xs truncate">{entry.name}</span>
                        {entry.user?.isVerified && <VerifiedBadge size="xs" />}
                        <LevelTierBadge level={entry.level} size="xs" customTiers={customTiers} />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          inviteUserToSeat(inviteSeatIndex, {
                            uid: entry.uid,
                            name: entry.name,
                            level: entry.level,
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold shrink-0 cursor-pointer"
                      >
                        {isAr ? 'دعوة وصعود' : 'Invite'}
                      </button>
                    </div>
                  ));
                })()}
              </div>
            </div>
          </div>
        )}

        {/* 9) Room Participants Modal (المتواجدون في الغرفة) */}
        {showParticipantsModal && (
          <div
            className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => {
              setShowParticipantsModal(false);
              setSelectedParticipantUid(null);
            }}
          >
            <div
              className="w-full max-w-md rounded-3xl bg-[#111633] border border-white/15 p-5 space-y-4 text-white"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold">
                  {isAr ? `المتواجدون في الغرفة (${roomParticipants.length})` : `In Room (${roomParticipants.length})`}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowParticipantsModal(false);
                    setSelectedParticipantUid(null);
                  }}
                  className="p-1.5 rounded-full bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {roomParticipants.map((p) => {
                  const isRoomAdmin = roomAdmins.some((a) => a.uid === p.uid);
                  const isExpanded = selectedParticipantUid === p.uid;
                  return (
                    <div
                      key={p.uid}
                      className="p-3 rounded-2xl bg-white/5 border border-white/10 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-violet-700 flex items-center justify-center text-xs font-bold overflow-hidden shrink-0">
                            {p.user?.avatarUrl ? (
                              <img src={p.user.avatarUrl} alt="" className="w-full h-full object-cover" />
                            ) : (
                              p.name.slice(0, 1)
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className="font-bold text-xs truncate">{p.name}</span>
                              {p.user?.isVerified && <VerifiedBadge size="xs" />}
                              <LevelTierBadge level={p.level} size="xs" customTiers={customTiers} />
                              {p.uid === activeRoom.hostUid && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                                  {isAr ? 'المالك' : 'Host'}
                                </span>
                              )}
                              {isRoomAdmin && (
                                <span className="px-1.5 py-0.5 rounded bg-violet-500/25 text-violet-200 text-[10px] font-bold">
                                  {isAr ? 'مشرف' : 'Admin'}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-slate-400">
                              {p.seatIndex !== null
                                ? p.seatIndex === 0
                                  ? isAr ? 'على مقعد المضيف' : 'On Host Mic'
                                  : isAr ? `على المايك #${p.seatIndex}` : `On Mic #${p.seatIndex}`
                                : isAr ? 'مستمع' : 'Listener'}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedParticipantUid(isExpanded ? null : p.uid)}
                          className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold cursor-pointer shrink-0"
                        >
                          {isExpanded ? (isAr ? 'إخفاء' : 'Hide') : (isAr ? 'خيارات' : 'Actions')}
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/10">
                          {onMessageUser && p.uid !== currentUser?.uid && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowParticipantsModal(false);
                                onMessageUser({
                                  uid: p.uid,
                                  displayName: p.name,
                                  username: p.user?.username,
                                });
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-cyan-600/80 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>{t.messaging.messageUser}</span>
                            </button>
                          )}
                          {onViewProfile && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowParticipantsModal(false);
                                onViewProfile(p.uid);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-white/10 text-[11px] font-semibold cursor-pointer"
                            >
                              {isAr ? 'الملف الشخصي' : 'Profile'}
                            </button>
                          )}
                          {perms.kickFromSeat && p.seatIndex !== null && p.seatIndex !== 0 && (
                            <button
                              type="button"
                              onClick={() => removeSpeaker(p.seatIndex!)}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-600/80 text-[11px] font-bold cursor-pointer"
                            >
                              {isAr ? 'طرد من المقعد' : 'Kick Seat'}
                            </button>
                          )}
                          {perms.banUsers && p.uid !== activeRoom.hostUid && p.uid !== currentUser?.uid && (
                            <>
                              <button
                                type="button"
                                onClick={() => banUserFromRoom(p.uid, p.name, 6)}
                                className="px-2.5 py-1.5 rounded-lg bg-amber-500/25 text-amber-200 text-[11px] font-bold cursor-pointer"
                              >
                                {isAr ? 'طرد 6 ساعات' : 'Kick 6h'}
                              </button>
                              <button
                                type="button"
                                onClick={() => banUserFromRoom(p.uid, p.name, 24)}
                                className="px-2.5 py-1.5 rounded-lg bg-orange-500/25 text-orange-200 text-[11px] font-bold cursor-pointer"
                              >
                                {isAr ? 'طرد 24 ساعة' : 'Kick 24h'}
                              </button>
                              <button
                                type="button"
                                onClick={() => banUserFromRoom(p.uid, p.name, null)}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-600/40 text-rose-100 text-[11px] font-bold cursor-pointer"
                              >
                                {isAr ? 'حظر دائم' : 'Perm Ban'}
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 10) Room Admins & Banned Users Modal */}
        {showAdminsModal && (
          <div
            className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowAdminsModal(false)}
          >
            <div
              className="w-full max-w-lg rounded-3xl bg-[#111633] border border-white/15 p-5 space-y-4 text-white max-h-[86vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield className="w-5 h-5 text-violet-300" />
                  <h2 className="text-base font-extrabold">
                    {isAr ? 'إدارة مشرفي الغرفة والمحظورين' : 'Room Admins & Bans'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdminsModal(false)}
                  className="p-1.5 rounded-full bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                {perms.isHost && (
                  <button
                    type="button"
                    onClick={() => setAdminPanelTab('admins')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                      adminPanelTab === 'admins' ? 'bg-violet-600 text-white' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {isAr ? `المشرفون (${roomAdmins.length})` : `Admins (${roomAdmins.length})`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAdminPanelTab('bans')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                    adminPanelTab === 'bans' ? 'bg-rose-600 text-white' : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {isAr ? `المحظورون (${activeBans.length})` : `Banned (${activeBans.length})`}
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pe-1">
                {adminPanelTab === 'admins' && perms.isHost ? (
                  <>
                    {/* Current Admins with Permission Toggles */}
                    {roomAdmins.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-xs font-bold text-slate-300">
                          {isAr ? 'المشرفون الحاليون والصلاحيات' : 'Current Admins & Permissions'}
                        </div>
                        {roomAdmins.map((adm) => {
                          const permItems: Array<{ key: keyof RoomAdminPermissions; label: string }> = [
                            { key: 'manageMics', label: isAr ? 'دعوة وقفل المايك' : 'Invite & Lock Mics' },
                            { key: 'kickFromSeat', label: isAr ? 'طرد من المقعد' : 'Kick from Seat' },
                            { key: 'banUsers', label: isAr ? 'طرد وحظر من الغرفة' : 'Room Bans (6h/24h)' },
                            { key: 'editSettings', label: isAr ? 'إعدادات الغرفة' : 'Room Settings' },
                          ];
                          return (
                            <div
                              key={adm.uid}
                              className="p-3 rounded-2xl bg-white/5 border border-white/10 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-xs">{adm.name}</span>
                                <button
                                  type="button"
                                  onClick={() => removeRoomAdmin(adm.uid)}
                                  className="px-2.5 py-1 rounded-lg bg-rose-600/30 text-rose-200 text-[11px] font-bold cursor-pointer"
                                >
                                  {isAr ? 'إزالة الإشراف' : 'Remove'}
                                </button>
                              </div>
                              <div className="grid grid-cols-2 gap-1.5">
                                {permItems.map((item) => {
                                  const checked = adm.permissions[item.key];
                                  return (
                                    <button
                                      key={item.key}
                                      type="button"
                                      onClick={() =>
                                        upsertRoomAdmin(
                                          { uid: adm.uid, name: adm.name },
                                          { ...adm.permissions, [item.key]: !checked },
                                        )
                                      }
                                      className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold flex items-center justify-between gap-1 cursor-pointer ${
                                        checked
                                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                                          : 'bg-white/5 border-white/10 text-slate-400'
                                      }`}
                                    >
                                      <span className="truncate">{item.label}</span>
                                      {checked && <Check className="w-3 h-3 shrink-0" />}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Add New Admin */}
                    <div className="space-y-2 pt-2 border-t border-white/10">
                      <div className="text-xs font-bold text-slate-300">
                        {isAr ? 'إضافة مشرف جديد للغرفة' : 'Add Room Admin'}
                      </div>
                      <input
                        type="search"
                        value={adminSearch}
                        onChange={(e) => setAdminSearch(e.target.value)}
                        placeholder={isAr ? 'ابحث باسم العضو أو ID...' : 'Search user by name or ID...'}
                        className="w-full py-2 px-3 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                      />
                      <div className="space-y-1.5 max-h-48 overflow-y-auto">
                        {users
                          .filter(
                            (u) =>
                              !u.isSuspended &&
                              u.uid !== activeRoom.hostUid &&
                              !roomAdmins.some((a) => a.uid === u.uid) &&
                              (!adminSearch.trim() ||
                                u.displayName.toLowerCase().includes(adminSearch.trim().toLowerCase()) ||
                                u.username.toLowerCase().includes(adminSearch.trim().toLowerCase()) ||
                                (u.numericId || '').toLowerCase().includes(adminSearch.trim().toLowerCase())),
                          )
                          .slice(0, 12)
                          .map((u) => (
                            <div
                              key={u.uid}
                              className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-bold text-xs truncate">{u.displayName}</span>
                                <LevelTierBadge level={u.level} size="xs" customTiers={customTiers} />
                              </div>
                              <button
                                type="button"
                                  onClick={() =>
                                    upsertRoomAdmin(
                                      { uid: u.uid, name: u.displayName },
                                      {
                                        manageMics: true,
                                        kickFromSeat: true,
                                        banUsers: true,
                                        editSettings: false,
                                      },
                                    )
                                  }
                                className="px-3 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-[11px] font-bold cursor-pointer shrink-0"
                              >
                                {isAr ? 'تعيين مشرف' : 'Make Admin'}
                              </button>
                            </div>
                          ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-2">
                    {activeBans.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-6">
                        {isAr ? 'لا يوجد محظورون في الغرفة حالياً.' : 'No banned users in this room.'}
                      </p>
                    ) : (
                      activeBans.map((ban) => (
                        <div
                          key={ban.uid}
                          className="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-xs truncate">{ban.name}</div>
                            <div className="text-[11px] text-rose-300">
                              {formatRoomBanRemaining(ban.bannedUntil, lang)}
                            </div>
                          </div>
                          {perms.banUsers && (
                            <button
                              type="button"
                              onClick={() => unbanUserFromRoom(ban.uid)}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold cursor-pointer shrink-0"
                            >
                              {isAr ? 'فك الحظر' : 'Unban'}
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-cyan-500 text-white flex items-center justify-center">
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold">{t.voiceRooms.title}</h1>
            <p className="text-xs text-slate-500">
              {isAr
                ? 'غرف صوتية حتى 13 مقعداً · صاروخ تفاعلي · قائمة مساهمات مباشرة'
                : 'Up to 13 voice mics · Interactive Rocket · Live Contributor Rankings'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCreateRoom}
          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t.voiceRooms.createRoom}</span>
        </button>
      </div>

      {rooms.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0C1226] p-10 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-tr from-violet-600/20 to-cyan-500/20 border border-violet-500/30 flex items-center justify-center">
            <Radio className="w-8 h-8 text-violet-400" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold">{isAr ? 'لا توجد غرف صوتية مفتوحة حالياً' : 'No live voice rooms yet'}</h2>
            <p className="text-xs text-slate-500">
              {isAr
                ? 'أنشئ غرفتك الصوتية الآن بصورة خاصة ليتمكن الجميع من الدخول والتفاعل فوراً.'
                : 'Create your voice room now with a custom cover so anyone can tap to join.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateRoom}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-110 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.voiceRooms.createRoom}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {rooms.map((room) => {
            const hostUser = users.find((u) => u.uid === room.hostUid);
            const rocketInfo = calculateRocketProgress(room.rocketEnergy || 0);
            const participantCount = Math.max(1, getVoiceRoomParticipantCount(room));
            const roomImage = validImg(room.coverUrl) || validImg(room.hostAvatar) || validImg(hostUser?.avatarUrl) || validImg(hostUser?.coverUrl);
            const roomHostImg = validImg(room.hostAvatar) || validImg(hostUser?.avatarUrl);
            const seatedAvatarMap = new Map<string, { uid: string; name: string; avatarUrl?: string }>();
            for (const s of room.seats) {
              if (!s.occupantUid || seatedAvatarMap.has(s.occupantUid)) continue;
              const u = users.find((x) => x.uid === s.occupantUid);
              seatedAvatarMap.set(s.occupantUid, {
                uid: s.occupantUid,
                name: s.occupantName || 'T',
                avatarUrl: validImg(u?.avatarUrl) || undefined,
              });
              if (seatedAvatarMap.size >= 4) break;
            }
            const seatedAvatars = Array.from(seatedAvatarMap.values());

            return (
              <button
                key={room.id}
                type="button"
                data-testid="voice-room-card"
                onClick={() => onSelectRoom(room.id)}
                className="group w-full text-start rounded-3xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-[#0d1229] text-white shadow-lg hover:shadow-violet-500/20 hover:border-violet-500/60 transition-all cursor-pointer flex flex-col"
              >
                {/* Room Visual Cover Header */}
                <div className="relative h-40 w-full overflow-hidden bg-gradient-to-br from-violet-900 via-[#161a42] to-indigo-950">
                  {roomImage ? (
                    <img
                      src={roomImage}
                      alt={room.title}
                      onError={() => markBrokenImage(roomImage)}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-[radial-gradient(circle_at_30%_25%,rgba(139,92,246,0.45),transparent_55%),radial-gradient(circle_at_80%_75%,rgba(6,182,212,0.3),transparent_50%)]">
                      <Radio className="w-12 h-12 text-white/35" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0d1229] via-[#0d1229]/30 to-black/35" />

                  {/* Top Row: Topic + Rocket LV on start, Live Numeric Headcount on end */}
                  <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[11px] font-bold text-cyan-200 truncate max-w-[130px]">
                        {room.topic}
                      </span>
                      <span className="px-2 py-1 rounded-full bg-fuchsia-600/80 border border-fuchsia-300/40 text-[10px] font-extrabold text-white inline-flex items-center gap-1 shrink-0">
                        <Rocket className="w-3 h-3" />
                        <span>LV.{rocketInfo.level}</span>
                      </span>
                    </div>

                    {/* Clear Numeric Occupants Pill */}
                    <span
                      className="px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md border border-emerald-400/45 text-xs font-extrabold text-white inline-flex items-center gap-1.5 shrink-0 tabular-nums"
                      aria-label={`${participantCount} ${isAr ? 'متواجدين' : 'inside'}`}
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <Users className="w-3.5 h-3.5 text-emerald-300" />
                      <span>{participantCount}</span>
                    </span>
                  </div>

                  {/* Bottom Row on Image: Host Avatar + Room ID */}
                  <div className="absolute bottom-2.5 inset-x-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-9 h-9 rounded-xl overflow-hidden border-2 border-violet-400/70 bg-slate-900 shrink-0 flex items-center justify-center font-bold text-xs">
                        {roomHostImg ? (
                          <img
                            src={roomHostImg}
                            alt={room.hostName}
                            onError={() => markBrokenImage(roomHostImg)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>{room.hostName.slice(0, 1)}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white flex items-center gap-1 truncate">
                          <span className="truncate">{room.hostName}</span>
                          {hostUser?.isVerified && <VerifiedBadge size="xs" />}
                        </div>
                        <div className="text-[10px] font-mono text-slate-300">
                          ID:{room.numericRoomId || room.id.replace(/\D/g, '').slice(-6) || '1001'}
                        </div>
                      </div>
                    </div>

                    <span className="px-2 py-0.5 rounded-full bg-black/55 border border-amber-400/35 text-[11px] font-mono text-amber-300 shrink-0">
                      🏆 {formatCompactMetric(room.roomScore || 0)}
                    </span>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h2 className="text-base font-extrabold text-white truncate group-hover:text-violet-300 transition-colors">
                      {room.title}
                    </h2>
                    {hostUser && (
                      <div className="mt-1.5 flex items-center gap-1 flex-wrap">
                        <UserIdentityBadges user={hostUser} size="xs" customTiers={customTiers} />
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                    <div className="flex items-center -space-x-2 rtl:space-x-reverse">
                      {seatedAvatars.map((sa) => (
                        <div
                          key={sa.uid}
                          className="w-7 h-7 rounded-full border-2 border-[#0d1229] bg-violet-700 overflow-hidden flex items-center justify-center text-[10px] font-bold text-white"
                        >
                          {sa.avatarUrl ? (
                            <img
                              src={sa.avatarUrl}
                              alt={sa.name}
                              onError={() => markBrokenImage(sa.avatarUrl)}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            sa.name.slice(0, 1)
                          )}
                        </div>
                      ))}
                      <span className="ps-3 rtl:pe-3 text-xs font-bold text-slate-300 tabular-nums">
                        {participantCount} {isAr ? 'متواجد' : 'in room'}
                      </span>
                    </div>

                    <span className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 group-hover:brightness-110 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0">
                      <Radio className="w-3.5 h-3.5" />
                      <span>{t.voiceRooms.joinRoom}</span>
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
