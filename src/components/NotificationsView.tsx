import React from 'react';
import {
  Bell,
  CheckCheck,
  Gift,
  Heart,
  MessageCircle,
  MessageSquare,
  Share2,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { TRANSLATIONS, formatLocalizedDate } from '../i18n/index.ts';
import type { LanguageCode, NotificationItem } from '../types/tomox.ts';
import { TomoxLogoMark } from './TomoxArtwork.tsx';

interface NotificationsViewProps {
  lang: LanguageCode;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onMarkOneRead: (id: string) => void;
  onOpenPost?: (postId: string) => void;
  onOpenConversation?: (convId: string) => void;
  onOpenTargetView?: (targetView: NonNullable<NotificationItem['targetView']>) => void;
}

function renderNotifIcon(category: NotificationItem['category']) {
  if (category === 'like') return <Heart className="w-4 h-4 text-rose-500" />;
  if (category === 'comment') return <MessageCircle className="w-4 h-4 text-sky-500" />;
  if (category === 'message') return <MessageSquare className="w-4 h-4 text-cyan-500" />;
  if (category === 'share') return <Share2 className="w-4 h-4 text-emerald-500" />;
  if (category === 'gift') return <Gift className="w-4 h-4 text-amber-500" />;
  if (category === 'bubble') return <Sparkles className="w-4 h-4 text-fuchsia-500" />;
  if (category === 'admin_alert') return <ShieldAlert className="w-4 h-4 text-amber-500" />;
  if (category === 'family_invite' || category === 'family_announcement' || category === 'follower') {
    return <Users className="w-4 h-4 text-violet-500" />;
  }
  return <Bell className="w-4 h-4 text-violet-500" />;
}

export function NotificationsView({
  lang,
  notifications,
  onMarkAllRead,
  onMarkOneRead,
  onOpenPost,
  onOpenConversation,
  onOpenTargetView,
}: NotificationsViewProps) {
  const t = TRANSLATIONS[lang];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Bell className="w-5 h-5 text-violet-500" />
          <span>{t.nav.notifications}</span>
        </h1>
        <button
          type="button"
          onClick={onMarkAllRead}
          className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <CheckCheck className="w-4 h-4 text-emerald-500" />
          <span>{lang === 'ar' ? 'تحديد الكل كمقروء' : 'Mark all read'}</span>
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] divide-y divide-slate-100 dark:divide-slate-800">
        {notifications.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-500">{t.common.noData}</p>
        ) : (
          notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                onMarkOneRead(n.id);
                if (n.conversationId && onOpenConversation) {
                  onOpenConversation(n.conversationId);
                } else if (n.postId && onOpenPost) {
                  onOpenPost(n.postId);
                } else if (n.targetView && onOpenTargetView) {
                  onOpenTargetView(n.targetView);
                }
              }}
              className={`w-full text-start p-4 flex items-start justify-between gap-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-900/60 cursor-pointer ${
                n.read ? 'opacity-75' : 'bg-violet-500/5'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="relative w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0 mt-0.5 overflow-visible">
                  {n.actorAvatar ? (
                    <img
                      src={n.actorAvatar}
                      alt={n.actorName || 'TOMOX'}
                      className="w-10 h-10 rounded-full object-cover"
                    />
                  ) : (
                    renderNotifIcon(n.category)
                  )}
                  <span className="absolute -bottom-1 -end-1 w-4 h-4 rounded-full bg-[#090D1F] ring-2 ring-white dark:ring-[#0C1226] flex items-center justify-center">
                    <TomoxLogoMark size={12} />
                  </span>
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="text-sm font-semibold">{n.title}</div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{n.body}</p>
                </div>
              </div>
              <span className="text-[11px] text-slate-400 shrink-0">
                {formatLocalizedDate(n.createdAt, lang)}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
