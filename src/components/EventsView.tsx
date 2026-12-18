import React from 'react';
import { Calendar, Plus, Check, Sparkles } from 'lucide-react';
import { TRANSLATIONS, formatLocalizedDate, formatLocalizedNumber } from '../i18n/index.ts';
import type { EventMemoryItem, LanguageCode, UserProfile } from '../types/tomox.ts';

interface EventsViewProps {
  lang: LanguageCode;
  currentUser: UserProfile | null;
  events: EventMemoryItem[];
  onToggleAttend: (eventId: string) => void;
  onAddMemory: (eventId: string) => void;
  onOpenCreateEvent: () => void;
}

export function EventsView({
  lang,
  currentUser,
  events,
  onToggleAttend,
  onAddMemory,
  onOpenCreateEvent,
}: EventsViewProps) {
  const t = TRANSLATIONS[lang];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Calendar className="w-5 h-5 text-cyan-500" />
          <span>{t.events.title}</span>
        </h1>
        <button
          type="button"
          onClick={onOpenCreateEvent}
          className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t.events.createEvent}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {events.map((ev) => {
          const isAttending = currentUser ? ev.attendees.includes(currentUser.uid) : false;
          return (
            <article
              key={ev.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] overflow-hidden flex flex-col justify-between"
            >
              {ev.bannerUrl && (
                <div className="relative h-40 w-full overflow-hidden bg-slate-900">
                  <img src={ev.bannerUrl} alt={ev.title} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0C1226]/90 via-transparent to-black/25" />
                  {ev.aiGenerated && (
                    <span className="absolute top-3 start-3 px-2.5 py-1 rounded-full bg-violet-600/90 text-white text-[10px] font-bold inline-flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      <span>TOMOX Event</span>
                    </span>
                  )}
                </div>
              )}

              <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <div
                    className="text-xs font-semibold"
                    style={{ color: ev.themeHex || undefined }}
                  >
                    {t.events.categories[ev.category]} · {formatLocalizedDate(ev.eventDate, lang)}
                  </div>
                  <h2 className="text-base font-bold">{ev.title}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {ev.description}
                  </p>
                  {ev.rewardsSummary && (
                    <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-600 dark:text-amber-300 font-semibold">
                      🎁 {ev.rewardsSummary}
                    </div>
                  )}
                  {ev.rankPrizes && ev.rankPrizes.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pt-1">
                      {ev.rankPrizes.map((rp) => (
                        <div
                          key={`${rp.rank}_${rp.label}`}
                          className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-[11px]"
                        >
                          <div className="font-bold text-violet-500">{rp.label}</div>
                          <div className="text-slate-600 dark:text-slate-300 truncate">
                            {rp.rewardCoins ? `🪙 ${formatLocalizedNumber(rp.rewardCoins, lang)}` : ''}
                            {rp.rewardCoins && rp.badgeOrFrame ? ' · ' : ''}
                            {rp.badgeOrFrame || ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <span className="text-slate-500 tabular-nums">
                    {formatLocalizedNumber(ev.attendees.length, lang)} · {formatLocalizedNumber(ev.memoriesCount, lang)}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onAddMemory(ev.id)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-violet-500" />
                      <span>{t.events.addMemory}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleAttend(ev.id)}
                      className={`px-3.5 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        isAttending
                          ? 'bg-emerald-600 text-white'
                          : 'bg-violet-600 hover:bg-violet-500 text-white'
                      }`}
                    >
                      {isAttending && <Check className="w-3.5 h-3.5" />}
                      <span>{isAttending ? t.events.attending : t.events.rsvp}</span>
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
