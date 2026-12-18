import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Plus,
  Image as ImageIcon,
  Video,
  Type,
  Sparkles,
  Upload,
  Hash,
} from 'lucide-react';
import { TRANSLATIONS } from '../i18n/index.ts';
import { MEDIA_FILTER_PRESETS, getMediaFilterCss } from '../lib/tomoxEngine.ts';
import type {
  FamilyCategory,
  LanguageCode,
  PostFilterPreset,
  PostKind,
  PostMediaOverlay,
} from '../types/tomox.ts';

type PostFormatMode = 'text' | 'text_card' | 'photo' | 'video';

const CARD_THEMES = [
  { id: 'violet', bg1: '#311068', bg2: '#1E3A8A', labelAr: 'بنفسجي ملكي', labelEn: 'Royal Violet' },
  { id: 'sunset', bg1: '#7C2D12', bg2: '#BE123C', labelAr: 'غروب دافئ', labelEn: 'Warm Sunset' },
  { id: 'ocean', bg1: '#064E3B', bg2: '#0284C7', labelAr: 'محيط سيان', labelEn: 'Ocean Cyan' },
  { id: 'midnight', bg1: '#0F172A', bg2: '#334155', labelAr: 'ليلي فاخر', labelEn: 'Midnight Slate' },
];

const OVERLAY_COLORS = ['#FFFFFF', '#FDE047', '#38BDF8', '#FDA4AF', '#0F172A'];

interface CreateModalProps {
  lang: LanguageCode;
  initialTab?: 'post' | 'story' | 'poll' | 'family' | 'room' | 'event';
  familyCreationFee: number;
  onClose: () => void;
  onCreatePost: (payload: {
    kind: PostKind;
    content: string;
    mediaUrl?: string;
    mediaType?: 'image' | 'video';
    mediaFilter?: PostFilterPreset;
    mediaOverlay?: PostMediaOverlay;
    visibility: 'public' | 'friends' | 'family';
    pollOptions?: string[];
  }) => Promise<void>;
  onCreateStory: (caption: string) => Promise<void>;
  onCreateFamily: (payload: {
    name: string;
    description: string;
    category: FamilyCategory;
    privacy: 'public' | 'private' | 'approval_required';
  }) => Promise<void>;
  onCreateVoiceRoom: (payload: {
    title: string;
    topic: string;
    privacy: 'public' | 'private' | 'password';
    coverUrl?: string;
  }) => Promise<void>;
  onCreateEvent: (payload: {
    title: string;
    description: string;
    eventDate: string;
    category: 'birthday' | 'family_celebration' | 'community' | 'anniversary' | 'memory';
  }) => Promise<void>;
}

export function CreateModal({
  lang,
  initialTab = 'post',
  familyCreationFee,
  onClose,
  onCreatePost,
  onCreateStory,
  onCreateFamily,
  onCreateVoiceRoom,
  onCreateEvent,
}: CreateModalProps) {
  const t = TRANSLATIONS[lang];
  const [tab, setTab] = useState(initialTab);
  const [postFormat, setPostFormat] = useState<PostFormatMode>('text');
  const [content, setContent] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [uploadedDataUrl, setUploadedDataUrl] = useState<string | null>(null);
  const [mediaFilter, setMediaFilter] = useState<PostFilterPreset>('none');
  const [overlayText, setOverlayText] = useState('');
  const [overlayColor, setOverlayColor] = useState('#FFFFFF');
  const [overlayPos, setOverlayPos] = useState<'top' | 'center' | 'bottom'>('center');
  const [cardThemeId, setCardThemeId] = useState('violet');
  const [visibility, setVisibility] = useState<'public' | 'friends' | 'family'>('public');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [title, setTitle] = useState('');
  const [famCategory, setFamCategory] = useState<FamilyCategory>('community');
  const [famPrivacy, setFamPrivacy] = useState<'public' | 'private' | 'approval_required'>('public');
  const [roomPrivacy, setRoomPrivacy] = useState<'public' | 'private' | 'password'>('public');
  const [roomCoverUrl, setRoomCoverUrl] = useState('');
  const [eventDate, setEventDate] = useState('2026-12-28T18:00');
  const [eventCategory, setEventCategory] = useState<'birthday' | 'family_celebration' | 'community' | 'anniversary' | 'memory'>('community');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const roomCoverInputRef = useRef<HTMLInputElement | null>(null);
  const cardCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeMediaSrc = uploadedDataUrl || mediaUrl.trim();
  const activeCardTheme = CARD_THEMES.find((c) => c.id === cardThemeId) || CARD_THEMES[0];

  // Render live "Text on Image" card canvas when in text_card mode
  useEffect(() => {
    if (tab !== 'post' || postFormat !== 'text_card') return;
    const canvas = cardCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, activeCardTheme.bg1);
    grad.addColorStop(1, activeCardTheme.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle decorative geometric accent rings
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.arc(w * 0.85, h * 0.18, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w * 0.14, h * 0.85, 95, 0, Math.PI * 2);
    ctx.fill();

    const textToRender = (overlayText.trim() || content.trim() || 'TOMOX · توموكس').slice(0, 140);
    ctx.fillStyle = overlayColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';

    const words = textToRender.split(/\s+/);
    const lines: string[] = [];
    let currentLine = '';
    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(testLine).width > w - 120 && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine);

    const lineHeight = 46;
    const baseY =
      overlayPos === 'top'
        ? 90
        : overlayPos === 'bottom'
          ? h - lines.length * lineHeight - 50
          : h / 2 - ((lines.length - 1) * lineHeight) / 2;

    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 12;
    lines.slice(0, 5).forEach((line, idx) => {
      ctx.fillText(line, w / 2, baseY + idx * lineHeight);
    });
    ctx.shadowBlur = 0;

    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText('TOMOX · توموكس', w / 2, h - 26);
  }, [tab, postFormat, activeCardTheme, overlayText, content, overlayColor, overlayPos]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = postFormat === 'video';
    const maxMb = isVideo ? 18 : 5;
    if (file.size > maxMb * 1024 * 1024) {
      setError(
        lang === 'ar'
          ? `الحد الأقصى لحجم الملف هو ${maxMb} ميجابايت.`
          : `Maximum file size is ${maxMb}MB.`,
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedDataUrl(reader.result);
        setMediaUrl('');
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const appendSuggestedTag = (tag: string) => {
    setContent((prev) => (prev.trim() ? `${prev.trim()} #${tag}` : `#${tag} `));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (tab === 'post') {
        const caption = content.trim() || overlayText.trim();
        if (!caption) {
          throw new Error(lang === 'ar' ? 'يرجى كتابة نص المنشور.' : 'Post content is required.');
        }

        if (postFormat === 'text_card') {
          const dataUrl = cardCanvasRef.current?.toDataURL('image/png');
          await onCreatePost({
            kind: 'photo',
            content: caption,
            mediaUrl: dataUrl,
            mediaType: 'image',
            mediaFilter,
            visibility,
          });
        } else if (postFormat === 'photo') {
          if (!activeMediaSrc) {
            throw new Error(
              lang === 'ar' ? 'يرجى رفع صورة أو إدخال رابط صورة.' : 'Please upload a photo or provide an image URL.',
            );
          }
          await onCreatePost({
            kind: 'photo',
            content: caption,
            mediaUrl: activeMediaSrc,
            mediaType: 'image',
            mediaFilter,
            ...(overlayText.trim()
              ? {
                  mediaOverlay: {
                    text: overlayText.trim(),
                    color: overlayColor,
                    position: overlayPos,
                  },
                }
              : {}),
            visibility,
          });
        } else if (postFormat === 'video') {
          if (!activeMediaSrc) {
            throw new Error(
              lang === 'ar' ? 'يرجى رفع فيديو أو إدخال رابط فيديو.' : 'Please upload a video or provide a video URL.',
            );
          }
          await onCreatePost({
            kind: 'video',
            content: caption,
            mediaUrl: activeMediaSrc,
            mediaType: 'video',
            mediaFilter,
            ...(overlayText.trim()
              ? {
                  mediaOverlay: {
                    text: overlayText.trim(),
                    color: overlayColor,
                    position: overlayPos,
                  },
                }
              : {}),
            visibility,
          });
        } else {
          await onCreatePost({
            kind: activeMediaSrc ? 'photo' : 'text',
            content: caption,
            mediaUrl: activeMediaSrc || undefined,
            ...(activeMediaSrc ? { mediaType: 'image' as const, mediaFilter } : {}),
            visibility,
          });
        }
      } else if (tab === 'poll') {
        const cleanOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
        if (!content.trim() || cleanOpts.length < 2) {
          throw new Error(lang === 'ar' ? 'أدخل سؤال الاستطلاع وخيارين على الأقل.' : 'Enter a question and at least 2 poll options.');
        }
        await onCreatePost({
          kind: 'poll',
          content: content.trim(),
          visibility,
          pollOptions: cleanOpts,
        });
      } else if (tab === 'story') {
        if (!content.trim()) throw new Error(lang === 'ar' ? 'أدخل نص القصة.' : 'Story caption is required.');
        await onCreateStory(content.trim());
      } else if (tab === 'family') {
        if (title.trim().length < 2) throw new Error(lang === 'ar' ? 'اسم العائلة مطلوب.' : 'Family name is required.');
        await onCreateFamily({
          name: title.trim(),
          description: content.trim(),
          category: famCategory,
          privacy: famPrivacy,
        });
      } else if (tab === 'room') {
        if (title.trim().length < 2) throw new Error(lang === 'ar' ? 'عنوان الغرفة مطلوب.' : 'Room title is required.');
        await onCreateVoiceRoom({
          title: title.trim(),
          topic: content.trim() || (lang === 'ar' ? 'حوار مجتمعي مفتوح' : 'Open community chat'),
          privacy: roomPrivacy,
          ...(roomCoverUrl.trim() ? { coverUrl: roomCoverUrl.trim() } : {}),
        });
      } else if (tab === 'event') {
        if (title.trim().length < 2) throw new Error(lang === 'ar' ? 'عنوان الفعالية مطلوب.' : 'Event title is required.');
        await onCreateEvent({
          title: title.trim(),
          description: content.trim(),
          eventDate: new Date(eventDate).toISOString(),
          category: eventCategory,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickTags = lang === 'ar' ? ['توموكس', 'ألعاب', 'موسيقى', 'تقنية', 'عائلات'] : ['tomox', 'gaming', 'music', 'tech', 'community'];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-6 space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{t.create.title}</h2>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 overflow-x-auto">
          {(
            [
              ['post', t.create.postTab],
              ['poll', t.create.pollTab],
              ['story', t.create.storyTab],
              ['family', t.create.familyTab],
              ['room', t.create.roomTab],
              ['event', t.create.eventTab],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                tab === key ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {tab === 'post' && (
            <div className="space-y-2">
              <span className="block text-xs font-medium text-slate-500">{t.create.formatLabel}</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    ['text', Type, t.create.formatText],
                    ['text_card', Sparkles, t.create.formatTextCard],
                    ['photo', ImageIcon, t.create.formatPhoto],
                    ['video', Video, t.create.formatVideo],
                  ] as const
                ).map(([mode, IconComp, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setPostFormat(mode);
                      setUploadedDataUrl(null);
                      setMediaUrl('');
                    }}
                    className={`p-2.5 rounded-xl border text-[11px] font-semibold flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                      postFormat === mode
                        ? 'border-violet-500 bg-violet-500/15 text-violet-600 dark:text-violet-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                    }`}
                  >
                    <IconComp className="w-4 h-4" />
                    <span className="text-center leading-tight">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {(tab === 'family' || tab === 'room' || tab === 'event') && (
            <div>
              <label htmlFor="create-title" className="block text-xs font-medium mb-1">
                {tab === 'family' ? t.families.createFamily : tab === 'room' ? t.voiceRooms.createRoom : t.events.createEvent}
              </label>
              <input
                id="create-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor="create-content" className="block text-xs font-medium mb-1">
              {t.create.contentLabel}
            </label>
            <textarea
              id="create-content"
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={tab === 'post' ? t.feed.whatsOnMind : ''}
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
            {tab === 'post' && (
              <div className="flex items-center gap-1.5 flex-wrap mt-2">
                <Hash className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                {quickTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => appendSuggestedTag(tag)}
                    className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-violet-500/15 hover:text-violet-500 text-[11px] cursor-pointer"
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Text on Image Card Editor */}
          {tab === 'post' && postFormat === 'text_card' && (
            <div className="space-y-3 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
              <canvas
                ref={cardCanvasRef}
                width={720}
                height={420}
                style={{ filter: getMediaFilterCss(mediaFilter) }}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 shadow-inner"
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CARD_THEMES.map((ct) => (
                  <button
                    key={ct.id}
                    type="button"
                    onClick={() => setCardThemeId(ct.id)}
                    style={{ background: `linear-gradient(135deg, ${ct.bg1}, ${ct.bg2})` }}
                    className={`py-2 px-2 rounded-lg text-[11px] font-bold text-white cursor-pointer ${
                      cardThemeId === ct.id ? 'ring-2 ring-cyan-400' : 'opacity-80'
                    }`}
                  >
                    {lang === 'ar' ? ct.labelAr : ct.labelEn}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Photo / Video Upload + URL + Filters + Overlay Controls */}
          {tab === 'post' && (postFormat === 'photo' || postFormat === 'video') && (
            <div className="space-y-3 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={postFormat === 'video' ? 'video/mp4,video/webm' : 'image/png,image/jpeg,image/webp,image/gif'}
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t.create.uploadMedia}</span>
                </button>
                <input
                  id="create-media"
                  type="url"
                  value={mediaUrl}
                  onChange={(e) => {
                    setMediaUrl(e.target.value);
                    setUploadedDataUrl(null);
                  }}
                  placeholder={t.create.mediaUrlLabel}
                  className="flex-1 min-w-[180px] py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
              </div>

              {activeMediaSrc && (
                <div className="relative rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-black">
                  {postFormat === 'video' ? (
                    <video
                      src={activeMediaSrc}
                      controls
                      playsInline
                      style={{ filter: getMediaFilterCss(mediaFilter) }}
                      className="w-full max-h-60 object-contain"
                    />
                  ) : (
                    <img
                      src={activeMediaSrc}
                      alt="Preview"
                      style={{ filter: getMediaFilterCss(mediaFilter) }}
                      className="w-full max-h-60 object-cover"
                    />
                  )}
                  {overlayText.trim() && (
                    <div
                      style={{ color: overlayColor }}
                      className={`absolute inset-x-4 px-3 py-1.5 rounded-lg bg-black/45 backdrop-blur-xs text-center font-bold text-sm pointer-events-none ${
                        overlayPos === 'top'
                          ? 'top-3'
                          : overlayPos === 'center'
                            ? 'top-1/2 -translate-y-1/2'
                            : 'bottom-3'
                      }`}
                    >
                      {overlayText}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Filter & Text Overlay Editor shared for text_card, photo, and video */}
          {tab === 'post' && postFormat !== 'text' && (
            <div className="space-y-3">
              <div>
                <span className="block text-xs font-medium mb-1.5">{t.create.filterLabel}</span>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {MEDIA_FILTER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setMediaFilter(preset.id)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer border ${
                        mediaFilter === preset.id
                          ? 'border-violet-500 bg-violet-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900'
                      }`}
                    >
                      {lang === 'ar' ? preset.labelAr : preset.labelEn}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                <div className="sm:col-span-6">
                  <label className="block text-[11px] font-medium mb-1">{t.create.overlayTextLabel}</label>
                  <input
                    type="text"
                    value={overlayText}
                    maxLength={140}
                    onChange={(e) => setOverlayText(e.target.value)}
                    placeholder={lang === 'ar' ? 'نص يظهر فوق الصورة...' : 'Overlay caption...'}
                    className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-medium mb-1">{t.create.overlayPosLabel}</label>
                  <select
                    value={overlayPos}
                    onChange={(e) => setOverlayPos(e.target.value as 'top' | 'center' | 'bottom')}
                    className="w-full py-2 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  >
                    <option value="top">{t.create.posTop}</option>
                    <option value="center">{t.create.posCenter}</option>
                    <option value="bottom">{t.create.posBottom}</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <span className="block text-[11px] font-medium mb-1">{t.create.overlayColorLabel}</span>
                  <div className="flex items-center gap-1.5">
                    {OVERLAY_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setOverlayColor(hex)}
                        style={{ backgroundColor: hex }}
                        className={`w-6 h-6 rounded-full border cursor-pointer ${
                          overlayColor === hex ? 'ring-2 ring-violet-500 border-white' : 'border-slate-400'
                        }`}
                        aria-label={hex}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'post' && (
            <div>
              <label htmlFor="create-vis" className="block text-xs font-medium mb-1">
                {t.create.visibilityLabel}
              </label>
              <select
                id="create-vis"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as 'public' | 'friends' | 'family')}
                className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              >
                <option value="public">{t.create.public}</option>
                <option value="friends">{t.create.friends}</option>
                <option value="family">{t.create.familyOnly}</option>
              </select>
            </div>
          )}

          {tab === 'poll' && (
            <div className="space-y-2">
              <span className="block text-xs font-medium">{t.create.pollOptionsLabel}</span>
              {pollOptions.map((opt, idx) => (
                <input
                  key={idx}
                  value={opt}
                  onChange={(e) => {
                    const next = [...pollOptions];
                    next[idx] = e.target.value;
                    setPollOptions(next);
                  }}
                  placeholder={`${idx + 1}.`}
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              ))}
              {pollOptions.length < 4 && (
                <button
                  type="button"
                  onClick={() => setPollOptions([...pollOptions, ''])}
                  className="text-xs text-violet-600 dark:text-violet-400 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.create.addOption}</span>
                </button>
              )}
            </div>
          )}

          {tab === 'family' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={famCategory}
                  onChange={(e) => setFamCategory(e.target.value as FamilyCategory)}
                  className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                >
                  <option value="community">Community</option>
                  <option value="friends">Friends</option>
                  <option value="gaming">Gaming</option>
                  <option value="creator">Creator</option>
                  <option value="tribe">Tribe</option>
                  <option value="custom">Custom</option>
                </select>
                <select
                  value={famPrivacy}
                  onChange={(e) => setFamPrivacy(e.target.value as 'public' | 'private' | 'approval_required')}
                  className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                >
                  <option value="public">{t.create.public}</option>
                  <option value="approval_required">Approval</option>
                  <option value="private">Private</option>
                </select>
              </div>
              <p className="text-xs text-slate-500">
                {lang === 'ar'
                  ? `رسوم إنشاء العائلة المكونة من المنصة: ${familyCreationFee} عملة`
                  : `Configured platform family creation fee: ${familyCreationFee} Coins`}
              </p>
            </div>
          )}

          {tab === 'room' && (
            <div className="space-y-3">
              <select
                value={roomPrivacy}
                onChange={(e) => setRoomPrivacy(e.target.value as 'public' | 'private' | 'password')}
                className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              >
                <option value="public">{t.voiceRooms.public}</option>
                <option value="private">{t.voiceRooms.private}</option>
                <option value="password">{t.voiceRooms.password}</option>
              </select>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {lang === 'ar' ? 'صورة الغرفة (اختياري)' : 'Room Cover Image (optional)'}
                  </span>
                  <button
                    type="button"
                    onClick={() => roomCoverInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-violet-600/15 hover:bg-violet-600/25 text-violet-700 dark:text-violet-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'اختيار صورة' : 'Upload Photo'}</span>
                  </button>
                  <input
                    ref={roomCoverInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 5 * 1024 * 1024) {
                        setError(lang === 'ar' ? 'الحد الأقصى لصورة الغرفة 5 ميجابايت.' : 'Max room cover size is 5MB.');
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          setRoomCoverUrl(reader.result);
                          setError(null);
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                </div>
                <input
                  value={roomCoverUrl.startsWith('data:') ? '' : roomCoverUrl}
                  onChange={(e) => setRoomCoverUrl(e.target.value)}
                  placeholder={lang === 'ar' ? 'أو الصق رابط صورة الغرفة...' : 'Or paste room image URL...'}
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
                {roomCoverUrl && (
                  <div className="relative h-28 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                    <img src={roomCoverUrl} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setRoomCoverUrl('')}
                      aria-label={lang === 'ar' ? 'إزالة الصورة' : 'Remove cover'}
                      className="absolute top-2 end-2 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'event' && (
            <div className="grid grid-cols-2 gap-3">
              <input
                type="datetime-local"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
              <select
                value={eventCategory}
                onChange={(e) => setEventCategory(e.target.value as typeof eventCategory)}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              >
                <option value="community">{t.events.categories.community}</option>
                <option value="family_celebration">{t.events.categories.family_celebration}</option>
                <option value="birthday">{t.events.categories.birthday}</option>
                <option value="anniversary">{t.events.categories.anniversary}</option>
                <option value="memory">{t.events.categories.memory}</option>
              </select>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
            >
              {submitting ? t.common.loading : t.create.submit}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
