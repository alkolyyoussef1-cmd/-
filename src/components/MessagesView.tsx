import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Film,
  Image as ImageIcon,
  Lock,
  Mic,
  MicOff,
  Pencil,
  Phone,
  PhoneOff,
  Radio,
  Reply,
  Search,
  Send,
  Smile,
  Sparkles,
  Square,
  Trash2,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { auth, db } from '../lib/firebase.ts';
import { TRANSLATIONS, formatLocalizedDate } from '../i18n/index.ts';
import {
  canSendVoiceMessage,
  getDisplayUserId,
  VOICE_MESSAGE_MIN_LEVEL,
} from '../lib/tomoxEngine.ts';
import type {
  ChatBubbleItem,
  ChatMessage,
  ConversationItem,
  LanguageCode,
  LevelTierRule,
  UserProfile,
} from '../types/tomox.ts';
import { LevelTierBadge, UserIdentityBadges, VerifiedBadge } from './TomoxArtwork.tsx';

export interface RtcSignalPacket {
  nonce: number;
  type:
    | 'rtc:call_accept'
    | 'rtc:call_reject'
    | 'rtc:call_end'
    | 'rtc:offer'
    | 'rtc:answer'
    | 'rtc:ice'
    | 'rtc:peer_offline';
  callId?: string;
  fromUid?: string;
  fromName?: string;
  targetUid?: string;
  answer?: RTCSessionDescriptionInit;
  offer?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

export interface AcceptedIncomingCall {
  callId: string;
  fromUid: string;
  fromName: string;
  mode: 'voice' | 'video';
  offer: RTCSessionDescriptionInit;
}

export interface SendMessageAttachment {
  attachmentType: 'image' | 'video' | 'voice' | 'file';
  mediaUrl: string;
  attachmentLabel?: string;
  durationSec?: number;
}

interface MessagesViewProps {
  lang: LanguageCode;
  currentUser: UserProfile | null;
  users: UserProfile[];
  conversations: ConversationItem[];
  activeConvId?: string | null;
  chatFocusNonce?: number;
  messagesByConv: Record<string, ChatMessage[]>;
  onlineUids: string[];
  typingUsers: Record<string, string>;
  wsRef: React.MutableRefObject<WebSocket | null>;
  rtcSignals: RtcSignalPacket[];
  onAckRtcSignals: (nonces: number[]) => void;
  customTiers?: LevelTierRule[];
  chatBubbles?: ChatBubbleItem[];
  acceptedIncomingCall: AcceptedIncomingCall | null;
  onConsumeIncomingCall: () => void;
  onSyncMessages?: (convId: string, msgs: ChatMessage[]) => void;
  onSendMessage: (
    convId: string,
    text: string,
    replyTo?: ChatMessage | null,
    attachment?: SendMessageAttachment,
  ) => Promise<void>;
  onEditMessage: (convId: string, msgId: string, newText: string) => Promise<void>;
  onDeleteMessage: (convId: string, msgId: string) => Promise<void>;
  onReactMessage: (convId: string, msgId: string, emoji: string) => Promise<void>;
  onStartConversation: (targetUser: UserProfile) => Promise<string | null>;
  onOpenVoiceRooms: () => void;
  onOpenBubblesStore?: () => void;
  onOpenProfile?: (uid: string) => void;
  onOpenAssistant?: () => void;
  onSelectConvId?: (convId: string) => void;
  onFullscreenChatChange?: (open: boolean) => void;
}

function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed reading file'));
    reader.readAsDataURL(file);
  });
}

export function MessagesView({
  lang,
  currentUser,
  users,
  conversations,
  activeConvId,
  chatFocusNonce = 0,
  messagesByConv,
  onlineUids,
  typingUsers,
  wsRef,
  rtcSignals,
  onAckRtcSignals,
  customTiers,
  chatBubbles = [],
  acceptedIncomingCall,
  onConsumeIncomingCall,
  onSyncMessages,
  onSendMessage,
  onEditMessage,
  onDeleteMessage,
  onReactMessage,
  onStartConversation,
  onOpenVoiceRooms,
  onOpenBubblesStore,
  onOpenProfile,
  onOpenAssistant,
  onSelectConvId,
  onFullscreenChatChange,
}: MessagesViewProps) {
  const t = TRANSLATIONS[lang];
  const isAr = lang === 'ar';
  const [selectedConvId, setSelectedConvId] = useState<string | null>(
    activeConvId ?? null,
  );
  // Fullscreen single-pane toggle so clicking any chat opens focused fullscreen chat cleanly
  const [chatFullscreenOpen, setChatFullscreenOpen] = useState<boolean>(Boolean(activeConvId));

  const [searchTerm, setSearchTerm] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [replyTarget, setReplyTarget] = useState<ChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Voice Note Recording State (LV 46+ required)
  const [recordingVoice, setRecordingVoice] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordStreamRef = useRef<MediaStream | null>(null);
  const recordDurationRef = useRef<number>(0);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const voiceUnlocked = canSendVoiceMessage(currentUser);

  // Bidirectional WebRTC Call State
  const [callState, setCallState] = useState<{
    active: boolean;
    callId: string;
    mode: 'voice' | 'video';
    peerUid: string;
    peerName: string;
    status: 'requesting_media' | 'ringing' | 'connecting' | 'connected' | 'error';
    errorText?: string;
    muted: boolean;
    cameraOff: boolean;
    startedAt?: number;
  } | null>(null);
  const [callSeconds, setCallSeconds] = useState(0);

  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const peerConnRef = useRef<RTCPeerConnection | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const callMetaRef = useRef<{ callId: string; peerUid: string } | null>(null);
  const threadBottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (activeConvId) {
      setSelectedConvId(activeConvId);
      setChatFullscreenOpen(true);
    } else {
      setChatFullscreenOpen(false);
    }
  }, [activeConvId, chatFocusNonce]);

  const activeConv = conversations.find((c) => c.id === selectedConvId) || null;
  const activeMessages = activeConv ? messagesByConv[activeConv.id] || [] : [];

  useEffect(() => {
    onFullscreenChatChange?.(Boolean(chatFullscreenOpen && activeConv));
    return () => onFullscreenChatChange?.(false);
  }, [chatFullscreenOpen, activeConv?.id, onFullscreenChatChange]);

  const bubblesById = useMemo(() => {
    const map = new Map<string, ChatBubbleItem>();
    for (const b of chatBubbles) map.set(b.id, b);
    return map;
  }, [chatBubbles]);

  const getConversationPeer = (conv: ConversationItem) => {
    const peerUid = conv.participantIds.find((id) => id !== currentUser?.uid) || '';
    const peerUser = peerUid ? users.find((u) => u.uid === peerUid) : undefined;
    const peerName =
      peerUser?.displayName ||
      (peerUid && conv.participantNames?.[peerUid]) ||
      conv.title ||
      'TOMOX';
    return { peerUid, peerUser, peerName };
  };

  const activePeer = activeConv ? getConversationPeer(activeConv) : null;

  // Firestore real-time message listener for active non-seeded conversations
  useEffect(() => {
    if (!currentUser || !activeConv || activeConv.id.startsWith('seed_') || !onSyncMessages) return;
    const msgQuery = query(
      collection(db, 'conversations', activeConv.id, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(60),
    );
    const unsub = onSnapshot(
      msgQuery,
      (snap) => {
        if (snap.empty) return;
        const msgs = snap.docs.map((d) => d.data() as ChatMessage);
        onSyncMessages(activeConv.id, msgs);
      },
      () => {
        // Ignore if conversation doc isn't created yet
      },
    );
    return () => unsub();
  }, [currentUser?.uid, activeConv?.id]);

  // Auto-scroll active thread
  useEffect(() => {
    threadBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length, activeConv?.id]);

  // Call duration timer
  useEffect(() => {
    if (callState?.status !== 'connected') {
      setCallSeconds(0);
      return;
    }
    const timer = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [callState?.status]);

  // Cleanup active recorder on unmount
  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      if (recordStreamRef.current) {
        recordStreamRef.current.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, []);

  // Attach media streams to video/audio elements whenever callState changes
  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }
    if (remoteAudioRef.current && remoteStreamRef.current) {
      remoteAudioRef.current.srcObject = remoteStreamRef.current;
    }
  }, [callState]);

  const cleanupCallResources = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((tr) => tr.stop());
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    if (peerConnRef.current) {
      peerConnRef.current.close();
      peerConnRef.current = null;
    }
    pendingIceRef.current = [];
    callMetaRef.current = null;
    setCallState(null);
  };

  const endCall = (notifyRemote: boolean = true) => {
    if (notifyRemote && callMetaRef.current && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'rtc:call_end',
          targetUid: callMetaRef.current.peerUid,
          callId: callMetaRef.current.callId,
        }),
      );
    }
    cleanupCallResources();
  };

  const createConfiguredPeerConnection = async (peerUid: string, callId: string) => {
    const rtcRes = await fetch('/api/rtc/config');
    const rtcCfg = (await rtcRes.json()) as { iceServers: RTCIceServer[] };
    const pc = new RTCPeerConnection({ iceServers: rtcCfg.iceServers });
    peerConnRef.current = pc;
    callMetaRef.current = { callId, peerUid };

    const remoteStream = new MediaStream();
    remoteStreamRef.current = remoteStream;

    pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((track) => remoteStream.addTrack(track));
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
      if (remoteAudioRef.current) remoteAudioRef.current.srcObject = remoteStream;
      setCallState((prev) => (prev ? { ...prev, status: 'connected' } : null));
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'rtc:ice',
            targetUid: peerUid,
            callId,
            candidate: event.candidate.toJSON(),
          }),
        );
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        setCallState((prev) => (prev ? { ...prev, status: 'connected' } : null));
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        cleanupCallResources();
      }
    };

    return pc;
  };

  const requestCallMedia = async (mode: 'voice' | 'video'): Promise<{ stream: MediaStream; actualMode: 'voice' | 'video' }> => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('getUserMedia unavailable');
    }
    if (mode === 'video') {
      try {
        const videoStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
        return { stream: videoStream, actualMode: 'video' };
      } catch {
        const audioOnlyStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        return { stream: audioOnlyStream, actualMode: 'voice' };
      }
    }
    const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    return { stream: audioStream, actualMode: 'voice' };
  };

  const startCall = async (mode: 'voice' | 'video') => {
    if (!activeConv || !currentUser) return;
    const { peerUid, peerName } = getConversationPeer(activeConv);
    if (!peerUid || peerUid === 'peer') return;
    const callId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    setCallState({
      active: true,
      callId,
      mode,
      peerUid,
      peerName,
      status: 'requesting_media',
      muted: false,
      cameraOff: mode === 'voice',
    });

    if (!navigator.mediaDevices?.getUserMedia) {
      setCallState((prev) =>
        prev ? { ...prev, status: 'error', errorText: t.messaging.permissionError } : null,
      );
      return;
    }

    try {
      const { stream, actualMode } = await requestCallMedia(mode);
      localStreamRef.current = stream;

      const pc = await createConfiguredPeerConnection(peerUid, callId);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'rtc:call_invite',
            targetUid: peerUid,
            callId,
            mode: actualMode,
            offer,
          }),
        );
        setCallState((prev) =>
          prev
            ? {
                ...prev,
                mode: actualMode,
                cameraOff: actualMode === 'voice',
                status: 'ringing',
                errorText: undefined,
              }
            : null,
        );
      } else {
        setCallState((prev) =>
          prev
            ? {
                ...prev,
                status: 'error',
                errorText: t.messaging.noRemotePeer,
              }
            : null,
        );
      }
    } catch {
      setCallState((prev) =>
        prev ? { ...prev, status: 'error', errorText: t.messaging.permissionError } : null,
      );
    }
  };

  // Answer accepted incoming call
  useEffect(() => {
    if (!acceptedIncomingCall || !currentUser) return;
    const incoming = acceptedIncomingCall;
    onConsumeIncomingCall();

    (async () => {
      setCallState({
        active: true,
        callId: incoming.callId,
        mode: incoming.mode,
        peerUid: incoming.fromUid,
        peerName: incoming.fromName,
        status: 'connecting',
        muted: false,
        cameraOff: incoming.mode === 'voice',
      });

      if (!navigator.mediaDevices?.getUserMedia) {
        setCallState((prev) =>
          prev ? { ...prev, status: 'error', errorText: t.messaging.permissionError } : null,
        );
        return;
      }

      try {
        const { stream, actualMode } = await requestCallMedia(incoming.mode);
        localStreamRef.current = stream;

        const pc = await createConfiguredPeerConnection(incoming.fromUid, incoming.callId);
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));

        await pc.setRemoteDescription(new RTCSessionDescription(incoming.offer));
        for (const cand of pendingIceRef.current) {
          await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => null);
        }
        pendingIceRef.current = [];

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({
              type: 'rtc:call_accept',
              targetUid: incoming.fromUid,
              callId: incoming.callId,
              answer,
            }),
          );
        }
        setCallState((prev) =>
          prev
            ? {
                ...prev,
                mode: actualMode,
                cameraOff: actualMode === 'voice',
                status: 'connected',
              }
            : null,
        );
      } catch {
        setCallState((prev) =>
          prev ? { ...prev, status: 'error', errorText: t.messaging.permissionError } : null,
        );
      }
    })();
  }, [acceptedIncomingCall]);

  // Process ALL queued incoming WebRTC signaling responses FIFO
  useEffect(() => {
    if (!rtcSignals || rtcSignals.length === 0) return;
    const acked: number[] = [];

    (async () => {
      for (const sig of rtcSignals) {
        acked.push(sig.nonce);
        const pc = peerConnRef.current;

        if (sig.type === 'rtc:call_accept' && sig.answer && pc) {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(sig.answer));
            for (const cand of pendingIceRef.current) {
              await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => null);
            }
            pendingIceRef.current = [];
            setCallState((prev) => (prev ? { ...prev, status: 'connected' } : null));
          } catch {
            // Ignore duplicate SDP state errors
          }
        } else if (sig.type === 'rtc:ice' && sig.candidate) {
          if (pc && pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(sig.candidate)).catch(() => null);
          } else {
            pendingIceRef.current.push(sig.candidate);
          }
        } else if (sig.type === 'rtc:call_reject' || sig.type === 'rtc:call_end') {
          cleanupCallResources();
        } else if (sig.type === 'rtc:peer_offline') {
          setCallState((prev) =>
            prev ? { ...prev, status: 'error', errorText: t.messaging.noRemotePeer } : null,
          );
        }
      }
      if (acked.length > 0) {
        onAckRtcSignals(acked);
      }
    })();
  }, [rtcSignals]);

  const uploadChatBlob = async (
    blob: Blob,
    kind: 'chat_image' | 'chat_video' | 'chat_audio',
  ): Promise<string | null> => {
    const token = await auth.currentUser?.getIdToken().catch(() => null);
    if (!token) {
      setMediaNotice(isAr ? 'يرجى تسجيل الدخول لإرسال الوسائط.' : 'Please sign in to send media.');
      return null;
    }
    const dataUrl = await fileToDataUrl(blob);
    const resp = await fetch('/api/media/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ dataUrl, kind }),
    });
    const json = (await resp.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!resp.ok || !json.url) {
      setMediaNotice(json.error || (isAr ? 'تعذر رفع الملف.' : 'Failed to upload media.'));
      return null;
    }
    return json.url;
  };

  const handleFileAttachment = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'chat_image' | 'chat_video',
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeConv) return;
    if (file.size > 16 * 1024 * 1024) {
      setMediaNotice(isAr ? 'الحد الأقصى لحجم الملف هو 16 ميجابايت.' : 'Max file size is 16MB.');
      return;
    }
    setUploadingMedia(true);
    setMediaNotice(null);
    try {
      const url = await uploadChatBlob(file, kind);
      if (!url) return;
      const attachmentType = kind === 'chat_video' ? 'video' : 'image';
      const fallbackText =
        attachmentType === 'video'
          ? isAr
            ? '🎬 فيديو'
            : '🎬 Video'
          : isAr
            ? '📷 صورة'
            : '📷 Photo';
      await onSendMessage(activeConv.id, draft.trim() || fallbackText, replyTarget, {
        attachmentType,
        mediaUrl: url,
        attachmentLabel: file.name,
      });
      setDraft('');
      setReplyTarget(null);
    } finally {
      setUploadingMedia(false);
    }
  };

  const stopRecordingAndSend = async (cancelOnly: boolean = false) => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    const rec = mediaRecorderRef.current;
    mediaRecorderRef.current = null;

    if (!rec) {
      setRecordingVoice(false);
      setRecordSeconds(0);
      return;
    }

    if (cancelOnly) {
      rec.onstop = null;
      if (rec.state !== 'inactive') rec.stop();
      recordStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      recordStreamRef.current = null;
      recordedChunksRef.current = [];
      setRecordingVoice(false);
      setRecordSeconds(0);
      return;
    }

    if (rec.state !== 'inactive') {
      rec.stop();
    }
  };

  const handleToggleVoiceRecord = async () => {
    if (!activeConv) return;
    if (!voiceUnlocked) {
      setMediaNotice(
        `${t.messaging.voiceLockedHint} (LV ${currentUser?.level || 1} / ${VOICE_MESSAGE_MIN_LEVEL})`,
      );
      return;
    }

    if (recordingVoice) {
      await stopRecordingAndSend(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMediaNotice(t.messaging.permissionError);
      return;
    }

    setMediaNotice(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordStreamRef.current = stream;
      recordedChunksRef.current = [];
      recordDurationRef.current = 0;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        recordStreamRef.current = null;
        setRecordingVoice(false);
        const duration = Math.max(1, recordDurationRef.current);
        setRecordSeconds(0);

        const blob = new Blob(recordedChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        recordedChunksRef.current = [];
        if (blob.size < 200) return;

        setUploadingMedia(true);
        try {
          const url = await uploadChatBlob(blob, 'chat_audio');
          if (!url) return;
          await onSendMessage(
            activeConv.id,
            isAr ? `🎤 رسالة صوتية (${duration}ث)` : `🎤 Voice note (${duration}s)`,
            replyTarget,
            {
              attachmentType: 'voice',
              mediaUrl: url,
              durationSec: duration,
            },
          );
          setReplyTarget(null);
        } finally {
          setUploadingMedia(false);
        }
      };

      recorder.start(250);
      setRecordingVoice(true);
      setRecordSeconds(0);
      recordTimerRef.current = setInterval(() => {
        recordDurationRef.current += 1;
        setRecordSeconds((prev) => {
          const next = prev + 1;
          if (next >= 120) {
            stopRecordingAndSend(false);
          }
          return next;
        });
      }, 1000);
    } catch {
      setMediaNotice(t.messaging.permissionError);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !draft.trim()) return;
    const text = draft.trim();
    setDraft('');
    if (editingMsg) {
      await onEditMessage(activeConv.id, editingMsg.id, text);
      setEditingMsg(null);
      return;
    }
    await onSendMessage(activeConv.id, text, replyTarget);
    setReplyTarget(null);
  };

  const filteredConversations = conversations.filter((c) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    const { peerName, peerUser } = getConversationPeer(c);
    return (
      peerName.toLowerCase().includes(q) ||
      c.title.toLowerCase().includes(q) ||
      (peerUser?.username || '').toLowerCase().includes(q) ||
      (peerUser?.numericId || '').toLowerCase().includes(q) ||
      (peerUser?.specialId || '').toLowerCase().includes(q)
    );
  });

  const selectableMembers = users.filter((u) => {
    if (u.uid === currentUser?.uid) return false;
    const q = memberSearch.trim().toLowerCase().replace(/^@/, '');
    if (!q) return true;
    return (
      u.displayName.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.uid.toLowerCase().includes(q) ||
      (u.numericId || '').toLowerCase().includes(q) ||
      (u.specialId || '').toLowerCase().includes(q)
    );
  });

  const formatDuration = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-xl font-bold">{t.messaging.title}</h1>
        <div className="flex items-center gap-2 flex-wrap">
          {onOpenAssistant && (
            <button
              type="button"
              onClick={onOpenAssistant}
              className="px-3.5 py-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-600 dark:text-cyan-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Bot className="w-4 h-4" />
              <span>{t.assistant.title}</span>
            </button>
          )}
          {onOpenBubblesStore && (
            <button
              type="button"
              onClick={onOpenBubblesStore}
              className="px-3.5 py-2 rounded-xl border border-violet-500/40 bg-violet-600/10 hover:bg-violet-600/20 text-violet-600 dark:text-violet-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{t.messaging.chatBubbles}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenVoiceRooms}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Radio className="w-4 h-4" />
            <span>{t.voiceRooms.title}</span>
          </button>
        </div>
      </div>

      {/* Clean Inbox View — Opening any chat launches fullscreen focused chat */}
      <div className="space-y-4">
        <aside className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-4 flex flex-col gap-3 overflow-hidden min-h-[540px] max-h-[78vh]">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t.messaging.searchChats}
              className="w-full py-2 ps-9 pe-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>

          <div className="space-y-1.5 flex-1 overflow-y-auto pr-0.5">
            {filteredConversations.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                {isAr ? 'لا توجد محادثات بعد — اختر عضواً للبدء.' : 'No conversations yet — select a member below.'}
              </p>
            ) : (
              filteredConversations.map((conv) => {
                const { peerUid, peerUser, peerName } = getConversationPeer(conv);
                const isOnline = peerUid ? onlineUids.includes(peerUid) : false;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setSelectedConvId(conv.id);
                      setChatFullscreenOpen(true);
                      onSelectConvId?.(conv.id);
                    }}
                    className={`w-full text-start p-3 rounded-xl transition-colors flex items-center gap-3 cursor-pointer ${
                      activeConv?.id === conv.id && chatFullscreenOpen
                        ? 'bg-violet-600/15 border border-violet-500/40'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-900 border border-transparent'
                    }`}
                  >
                    <div className="relative w-10 h-10 rounded-full bg-gradient-to-tr from-violet-600 to-blue-600 text-white font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden">
                      {peerUser?.avatarUrl ? (
                        <img src={peerUser.avatarUrl} alt={peerName} className="w-full h-full object-cover" />
                      ) : (
                        peerName.slice(0, 1)
                      )}
                      {isOnline && (
                        <span className="absolute bottom-0 end-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#0C1226]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="font-semibold text-sm truncate">{peerName}</span>
                          {peerUser?.isVerified && <VerifiedBadge size="xs" />}
                        </div>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {formatLocalizedDate(conv.lastMessageAt, lang)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{conv.lastMessage}</p>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Start New Chat with Real Registered Members */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 shrink-0">
            <span className="text-[11px] font-semibold text-slate-500 block">{t.messaging.newChat}</span>
            <input
              type="search"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder={
                isAr
                  ? 'ابحث بالاسم أو @المعرف أو ID...'
                  : lang === 'tr'
                    ? 'İsim, @kullanıcı veya ID ara...'
                    : 'Search name, @username, or ID...'
              }
              className="w-full py-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px]"
            />
            {selectableMembers.length === 0 ? (
              <p className="text-[11px] text-slate-500 py-1.5">
                {isAr ? 'لا يوجد مستخدمون مسجلون آخرون بعد.' : 'No other real registered users yet.'}
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {selectableMembers.slice(0, 12).map((u) => {
                  const isOnline = onlineUids.includes(u.uid);
                  const idInfo = getDisplayUserId(u);
                  return (
                    <button
                      key={u.uid}
                      type="button"
                      onClick={async () => {
                        const id = await onStartConversation(u);
                        if (id) {
                          setSelectedConvId(id);
                          setChatFullscreenOpen(true);
                          onSelectConvId?.(id);
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] whitespace-nowrap hover:border-violet-500 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {isOnline && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />}
                      <span>{u.displayName}</span>
                      {u.isVerified && <VerifiedBadge size="xs" />}
                      <span className="font-mono text-[10px] text-slate-400" dir="ltr">
                        #{idInfo.value}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* Active Chat Thread — Fullscreen focused overlay on Desktop & Mobile */}
        {chatFullscreenOpen && activeConv && (
          <section
            data-testid="fullscreen-chat-view"
            className="fixed inset-0 z-50 bg-white dark:bg-[#080d1d] flex flex-col h-[100dvh] overflow-hidden"
          >
            <>
              {/* Chat Header */}
              <div className="p-3.5 sm:p-4 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0C1226]/95 backdrop-blur-md flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setChatFullscreenOpen(false);
                      setSelectedConvId(null);
                      onSelectConvId?.('');
                    }}
                    aria-label={t.messaging.backToChats}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                  >
                    {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    disabled={!activePeer?.peerUid || !onOpenProfile}
                    onClick={() => {
                      if (activePeer?.peerUid && onOpenProfile) {
                        onOpenProfile(activePeer.peerUid);
                      }
                    }}
                    className="flex items-center gap-2.5 min-w-0 text-start hover:opacity-90 cursor-pointer disabled:cursor-default"
                  >
                    <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-violet-600 to-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden">
                      {activePeer?.peerUser?.avatarUrl ? (
                        <img
                          src={activePeer.peerUser.avatarUrl}
                          alt={activePeer.peerName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        (activePeer?.peerName || activeConv.title).slice(0, 1)
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h2 className="font-bold text-sm truncate hover:underline">
                          {activePeer?.peerName || activeConv.title}
                        </h2>
                        {activePeer?.peerUser?.isVerified && <VerifiedBadge size="xs" />}
                        {activePeer?.peerUser && (
                          <>
                            <LevelTierBadge level={activePeer.peerUser.level} size="xs" customTiers={customTiers} />
                            <UserIdentityBadges user={activePeer.peerUser} size="xs" customTiers={customTiers} />
                          </>
                        )}
                      </div>
                      {typingUsers[activeConv.id] && (
                        <p className="text-[11px] text-violet-500">{t.messaging.typing}</p>
                      )}
                    </div>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label={t.messaging.voiceCall}
                    onClick={() => startCall('voice')}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Phone className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={t.messaging.videoCall}
                    onClick={() => startCall('video')}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Video className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Messages Area */}
              <div className="flex-1 p-4 space-y-3 overflow-y-auto bg-slate-50/40 dark:bg-[#080d1d]/50">
                {activeMessages.map((msg) => {
                  const isMine = msg.senderId === currentUser?.uid;
                  const senderUser = users.find((u) => u.uid === msg.senderId);
                  const liveBubble = msg.bubbleId
                    ? bubblesById.get(msg.bubbleId)
                    : senderUser?.equippedBubbleId
                      ? bubblesById.get(senderUser.equippedBubbleId)
                      : undefined;
                  const bubbleImageUrl = msg.bubbleImageUrl || liveBubble?.imageUrl;
                  const bubbleTextColor = msg.bubbleTextColor || liveBubble?.textColor || '#FFFFFF';

                  return (
                    <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`max-w-[82%] sm:max-w-[70%] rounded-2xl text-sm space-y-2 shadow-sm ${
                          bubbleImageUrl
                            ? 'bg-cover bg-center border border-white/20 px-5 py-3.5 shadow-lg'
                            : isMine
                              ? 'bg-violet-600 text-white px-4 py-2.5'
                              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 px-4 py-2.5'
                        }`}
                        style={
                          bubbleImageUrl
                            ? {
                                backgroundImage: `linear-gradient(rgba(10,14,32,0.42), rgba(10,14,32,0.52)), url(${bubbleImageUrl})`,
                                color: bubbleTextColor,
                              }
                            : undefined
                        }
                      >
                        {msg.replyToPreview && (
                          <div className="text-[11px] opacity-80 border-b border-white/20 pb-1">
                            {msg.replyToPreview}
                          </div>
                        )}

                        {!msg.deleted && msg.mediaUrl && msg.attachmentType === 'image' && (
                          <button
                            type="button"
                            onClick={() => setLightboxImage(msg.mediaUrl!)}
                            className="block rounded-xl overflow-hidden border border-white/20 cursor-pointer"
                          >
                            <img
                              src={msg.mediaUrl}
                              alt={msg.attachmentLabel || 'Chat photo'}
                              className="max-h-64 w-auto object-cover"
                            />
                          </button>
                        )}

                        {!msg.deleted && msg.mediaUrl && msg.attachmentType === 'video' && (
                          <video
                            src={msg.mediaUrl}
                            controls
                            playsInline
                            className="rounded-xl max-h-64 w-full bg-black border border-white/20"
                          />
                        )}

                        {!msg.deleted && msg.mediaUrl && msg.attachmentType === 'voice' && (
                          <div className="flex flex-col gap-1 min-w-[210px]">
                            <audio src={msg.mediaUrl} controls className="w-full h-9" />
                            {msg.durationSec && (
                              <span className="text-[10px] opacity-80 font-mono">
                                🎤 {formatDuration(msg.durationSec)}
                              </span>
                            )}
                          </div>
                        )}

                        <p className={`${msg.deleted ? 'italic opacity-70' : ''} break-words`}>
                          {msg.deleted ? (isAr ? 'تم حذف الرسالة' : 'Message deleted') : msg.text}
                        </p>

                        <div className="flex items-center justify-between gap-3 text-[10px] opacity-80">
                          <span>{formatLocalizedDate(msg.createdAt, lang)}</span>
                          {Object.keys(msg.reactions || {}).length > 0 && (
                            <span>
                              {Object.entries(msg.reactions)
                                .map(([em, list]) => `${em} ${list.length}`)
                                .join(' ')}
                            </span>
                          )}
                        </div>
                      </div>

                      {!msg.deleted && (
                        <div className="flex items-center gap-1 mt-1 text-slate-400">
                          <button
                            type="button"
                            aria-label="React"
                            onClick={() => onReactMessage(activeConv.id, msg.id, '❤️')}
                            className="p-1 hover:text-rose-500 cursor-pointer"
                          >
                            <Smile className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Reply"
                            onClick={() => setReplyTarget(msg)}
                            className="p-1 hover:text-violet-500 cursor-pointer"
                          >
                            <Reply className="w-3.5 h-3.5" />
                          </button>
                          {isMine && (
                            <>
                              <button
                                type="button"
                                aria-label="Edit"
                                onClick={() => {
                                  setEditingMsg(msg);
                                  setDraft(msg.text);
                                }}
                                className="p-1 hover:text-blue-500 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Delete"
                                onClick={() => onDeleteMessage(activeConv.id, msg.id)}
                                className="p-1 hover:text-rose-500 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                <div ref={threadBottomRef} />
              </div>

              {/* Status / Lock / Reply Banners */}
              {mediaNotice && (
                <div className="px-4 py-2 bg-amber-500/10 border-t border-amber-500/30 text-amber-600 dark:text-amber-300 text-xs flex items-center justify-between gap-2 shrink-0">
                  <span>{mediaNotice}</span>
                  <button
                    type="button"
                    onClick={() => setMediaNotice(null)}
                    className="p-0.5 hover:opacity-75 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {(replyTarget || editingMsg) && (
                <div className="px-4 py-2 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs shrink-0">
                  <span className="truncate">
                    {editingMsg ? t.feed.edit : t.feed.reply}: {(editingMsg || replyTarget)?.text}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setReplyTarget(null);
                      setEditingMsg(null);
                    }}
                    className="text-rose-500 cursor-pointer"
                  >
                    {t.common.cancel}
                  </button>
                </div>
              )}

              {/* Hidden Media Inputs */}
              <input
                ref={imageInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => handleFileAttachment(e, 'chat_image')}
                className="hidden"
              />
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                onChange={(e) => handleFileAttachment(e, 'chat_video')}
                className="hidden"
              />

              {/* Composer Toolbar */}
              {recordingVoice ? (
                <div className="p-3 border-t border-rose-500/30 bg-rose-500/10 flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2 text-rose-600 dark:text-rose-300 text-xs font-bold">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                    <span>{t.messaging.recordingNow}</span>
                    <span className="font-mono">{formatDuration(recordSeconds)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => stopRecordingAndSend(true)}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      {t.common.cancel}
                    </button>
                    <button
                      type="button"
                      onClick={() => stopRecordingAndSend(false)}
                      className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>{t.messaging.tapStopSend}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSend}
                  className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-1.5 sm:gap-2 shrink-0"
                >
                  <button
                    type="button"
                    disabled={uploadingMedia}
                    onClick={() => imageInputRef.current?.click()}
                    title={t.messaging.sendPhoto}
                    aria-label={t.messaging.sendPhoto}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-50"
                  >
                    <ImageIcon className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={uploadingMedia}
                    onClick={() => videoInputRef.current?.click()}
                    title={t.messaging.sendVideo}
                    aria-label={t.messaging.sendVideo}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-50"
                  >
                    <Film className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={uploadingMedia}
                    onClick={handleToggleVoiceRecord}
                    title={voiceUnlocked ? t.messaging.voiceRecord : t.messaging.voiceLockedHint}
                    aria-label={t.messaging.voiceRecord}
                    className={`px-2 py-2 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                      voiceUnlocked
                        ? 'border-violet-500/40 bg-violet-600/10 text-violet-600 dark:text-violet-300 hover:bg-violet-600/20'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 text-slate-400'
                    }`}
                  >
                    {voiceUnlocked ? (
                      <Mic className="w-4 h-4" />
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5 text-amber-500" />
                        <span className="font-mono text-[10px]">LV46+</span>
                      </>
                    )}
                  </button>

                  <input
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      if (wsRef.current?.readyState === WebSocket.OPEN && currentUser) {
                        wsRef.current.send(
                          JSON.stringify({
                            type: 'chat:typing',
                            conversationId: activeConv.id,
                            recipientIds: activeConv.participantIds,
                            isTyping: e.target.value.length > 0,
                          }),
                        );
                      }
                    }}
                    placeholder={
                      uploadingMedia
                        ? isAr
                          ? 'جاري رفع الملف...'
                          : 'Uploading media...'
                        : t.messaging.typeMessage
                    }
                    className="flex-1 min-w-0 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />

                  <button
                    type="submit"
                    disabled={uploadingMedia}
                    className="px-3.5 sm:px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{t.messaging.send}</span>
                  </button>
                </form>
              )}
            </>
          </section>
        )}
      </div>

      {/* Image Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 end-4 p-2 rounded-full bg-white/10 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage}
            alt="Media preview"
            className="max-w-full max-h-[85vh] rounded-2xl object-contain"
          />
        </div>
      )}

      {/* Real Bidirectional WebRTC Call Modal */}
      {callState && (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0B1228] text-white p-6 space-y-5 text-center">
            <div className="space-y-1">
              <div className="text-xs text-cyan-400">
                {callState.mode === 'video' ? t.messaging.videoCall : t.messaging.voiceCall}
              </div>
              <h3 className="text-xl font-bold">{callState.peerName}</h3>
              <p className="text-xs text-slate-300 font-mono">
                {callState.status === 'error'
                  ? callState.errorText
                  : callState.status === 'connected'
                    ? `${t.messaging.connected} · ${formatDuration(callSeconds)}`
                    : callState.status === 'ringing'
                      ? t.messaging.ringing
                      : t.messaging.connecting}
              </p>
            </div>

            <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

            {callState.mode === 'video' && !callState.errorText && (
              <div className="relative rounded-xl overflow-hidden bg-slate-900 border border-slate-800 h-56">
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover"
                />
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-24 h-28 rounded-lg object-cover border border-white/25 absolute bottom-2 end-2 bg-black"
                />
              </div>
            )}

            <div className="flex items-center justify-center gap-4 pt-2">
              <button
                type="button"
                aria-label={callState.muted ? t.messaging.unmute : t.messaging.mute}
                onClick={() => {
                  const nextMuted = !callState.muted;
                  localStreamRef.current?.getAudioTracks().forEach((tr) => {
                    tr.enabled = !nextMuted;
                  });
                  setCallState((prev) => (prev ? { ...prev, muted: nextMuted } : null));
                }}
                className="w-12 h-12 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
              >
                {callState.muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              {callState.mode === 'video' && (
                <button
                  type="button"
                  aria-label={callState.cameraOff ? t.messaging.cameraOn : t.messaging.cameraOff}
                  onClick={() => {
                    const nextOff = !callState.cameraOff;
                    localStreamRef.current?.getVideoTracks().forEach((tr) => {
                      tr.enabled = !nextOff;
                    });
                    setCallState((prev) => (prev ? { ...prev, cameraOff: nextOff } : null));
                  }}
                  className="w-12 h-12 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
                >
                  {callState.cameraOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                </button>
              )}

              <button
                type="button"
                aria-label={t.messaging.endCall}
                onClick={() => endCall(true)}
                className="w-12 h-12 rounded-full bg-rose-600 hover:bg-rose-500 flex items-center justify-center cursor-pointer"
              >
                <PhoneOff className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
