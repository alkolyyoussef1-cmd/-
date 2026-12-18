import React, { useState } from 'react';
import { Search, MapPin, Trash2, Users, Radio, Calendar, UserPlus, UserCheck, MessageSquare } from 'lucide-react';
import { TRANSLATIONS, formatLocalizedDate, formatLocalizedNumber } from '../i18n/index.ts';
import { getDisplayUserId, getVoiceRoomParticipantCount } from '../lib/tomoxEngine.ts';
import type {
  EventMemoryItem,
  FamilyItem,
  LanguageCode,
  LevelTierRule,
  PostItem,
  UserProfile,
  VoiceRoom,
} from '../types/tomox.ts';
import { FamilyCrestSvg, LevelTierBadge, UserIdentityBadges, VerifiedBadge } from './TomoxArtwork.tsx';

interface ExploreViewProps {
  lang: LanguageCode;
  users: UserProfile[];
  posts: PostItem[];
  families: FamilyItem[];
  voiceRooms: VoiceRoom[];
  events: EventMemoryItem[];
  followingIds: string[];
  customTiers?: LevelTierRule[];
  onToggleFollow: (uid: string) => void;
  onSelectProfile: (uid: string) => void;
  onMessageUser?: (user: UserProfile) => void;
  onOpenFamily: (familyId: string) => void;
  onJoinVoiceRoom: (roomId: string) => void;
  onOpenEvents: () => void;
}

const HISTORY_STORAGE_KEY = 'tomox_search_history';

export function ExploreView({
  lang,
  users,
  posts,
  families,
  voiceRooms,
  events,
  followingIds,
  customTiers,
  onToggleFollow,
  onSelectProfile,
  onMessageUser,
  onOpenFamily,
  onJoinVoiceRoom,
  onOpenEvents,
}: ExploreViewProps) {
  const t = TRANSLATIONS[lang];
  const [queryText, setQueryText] = useState('');
  const [category, setCategory] = useState<'all' | 'tribe' | 'gaming' | 'community' | 'friends'>('all');
  const [locationConsent, setLocationConsent] = useState(false);
  const [locationLabel, setLocationLabel] = useState<string | null>(null);
  const [searchHistory, setSearchHistory] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const q = queryText.trim().toLowerCase();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = queryText.trim();
    if (!trimmed) return;
    const next = [trimmed, ...searchHistory.filter((item) => item !== trimmed)].slice(0, 6);
    setSearchHistory(next);
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage failures
    }
  };

  const clearHistory = () => {
    setSearchHistory([]);
    try {
      localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const handleEnableLocation = () => {
    if (!locationConsent && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLocationConsent(true);
          setLocationLabel(`${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}`);
        },
        () => {
          setLocationConsent(false);
          setLocationLabel(lang === 'ar' ? 'تم رفض إذن الموقع' : 'Location permission declined');
        },
      );
    } else {
      setLocationConsent(false);
      setLocationLabel(null);
    }
  };

  const matchedUsers = users.filter(
    (u) =>
      !u.isSuspended &&
      (!q ||
        u.uid.toLowerCase().includes(q) ||
        (u.numericId || '').toLowerCase().includes(q) ||
        (u.specialId || '').toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.bio.toLowerCase().includes(q)),
  );

  const matchedFamilies = families.filter(
    (f) =>
      (category === 'all' || f.category === category) &&
      (!q ||
        f.id.toLowerCase().includes(q) ||
        f.slug.toLowerCase().includes(q) ||
        f.name.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q)),
  );

  const matchedPosts = posts.filter(
    (p) =>
      !p.isBanned &&
      (!q ||
        p.id.toLowerCase().includes(q) ||
        p.authorId.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        p.hashtags.some((h) => h.toLowerCase().includes(q))),
  );

  const allHashtags = Array.from(new Set(posts.flatMap((p) => p.hashtags))).slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h1 className="text-xl font-bold">{t.explore.title}</h1>
          <button
            type="button"
            onClick={handleEnableLocation}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              locationConsent
                ? 'border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>{locationLabel || t.explore.nearbyConsent}</span>
          </button>
        </div>

        <form onSubmit={handleSearchSubmit} className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder={t.explore.searchPlaceholder}
            className="w-full py-3 ps-10 pe-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </form>

        {searchHistory.length > 0 && (
          <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-slate-500">{t.explore.recentSearches}:</span>
              {searchHistory.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setQueryText(item)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  {item}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={clearHistory}
              className="text-rose-500 inline-flex items-center gap-1 hover:underline cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.explore.clearHistory}</span>
            </button>
          </div>
        )}

        {/* Categories & Hashtags */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 overflow-x-auto">
          {(['all', 'tribe', 'gaming', 'community', 'friends'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                category === cat
                  ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {cat === 'all' ? t.explore.all : t.explore.categoryLabels[cat]}
            </button>
          ))}
        </div>

        {allHashtags.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            {allHashtags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setQueryText(tag)}
                className="text-xs text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Popular Accounts */}
      <section className="space-y-3">
        <h2 className="text-base font-bold">{t.explore.popularUsers}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {matchedUsers.slice(0, 6).map((user) => {
            const isFollowing = followingIds.includes(user.uid);
            return (
              <div
                key={user.uid}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectProfile(user.uid)}
                    className="w-11 h-11 rounded-full bg-gradient-to-br from-violet-600 to-blue-600 text-white font-bold flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    {user.displayName.slice(0, 1)}
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => onSelectProfile(user.uid)}
                        className="font-semibold text-sm truncate hover:underline cursor-pointer"
                      >
                        {user.displayName}
                      </button>
                      {user.isVerified && <VerifiedBadge size="xs" />}
                      <LevelTierBadge level={user.level} size="xs" customTiers={customTiers} />
                      <UserIdentityBadges user={user} size="xs" customTiers={customTiers} />
                    </div>
                    <p className="text-xs text-slate-500 truncate" dir="ltr">
                      {(() => {
                        const idInfo = getDisplayUserId(user);
                        return idInfo.isSpecial ? `@${user.username}` : `@${user.username} · ID: ${idInfo.value}`;
                      })()}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mt-1">
                      {user.bio}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleFollow(user.uid)}
                    className={`flex-1 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      isFollowing
                        ? 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        : 'bg-violet-600 text-white hover:bg-violet-500'
                    }`}
                  >
                    {isFollowing ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                    <span>{isFollowing ? t.explore.following : t.explore.follow}</span>
                  </button>
                  {onMessageUser && (
                    <button
                      type="button"
                      onClick={() => onMessageUser(user)}
                      className="px-3 py-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-600 dark:text-cyan-300 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{t.messaging.messageUser}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Popular Families */}
      <section className="space-y-3">
        <h2 className="text-base font-bold flex items-center gap-2">
          <Users className="w-4 h-4 text-violet-500" />
          <span>{t.explore.popularFamilies}</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {matchedFamilies.map((fam) => (
            <button
              key={fam.id}
              type="button"
              onClick={() => onOpenFamily(fam.id)}
              className="text-start rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-4 hover:border-violet-500/60 transition-colors flex items-center gap-4 cursor-pointer"
            >
              <FamilyCrestSvg symbol={fam.logoSymbol} size={46} />
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm truncate">{fam.name}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                  <span>{formatLocalizedNumber(fam.memberCount, lang)} {t.families.members}</span>
                  <span>·</span>
                  <span className="tabular-nums">{t.families.rank} #{fam.currentRank}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1 mt-1">
                  {fam.description}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Active Voice Rooms & Featured Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Radio className="w-4 h-4 text-blue-500" />
            <span>{t.explore.popularRooms}</span>
          </h2>
          <div className="space-y-2.5">
            {voiceRooms.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">{t.common.noData}</p>
            ) : (
              voiceRooms.map((room) => {
                const count = Math.max(1, getVoiceRoomParticipantCount(room));
                const roomImg = room.coverUrl || room.hostAvatar;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => onJoinVoiceRoom(room.id)}
                    className="w-full text-start p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-violet-500/60 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-gradient-to-br from-violet-700 to-indigo-800 shrink-0 flex items-center justify-center text-white font-bold">
                        {roomImg ? (
                          <img src={roomImg} alt={room.title} className="w-full h-full object-cover" />
                        ) : (
                          <Radio className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">{room.title}</div>
                        <div className="text-xs text-slate-500 truncate">{room.hostName} · {room.topic}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2 py-1 rounded-full bg-emerald-500/15 text-emerald-500 text-xs font-bold inline-flex items-center gap-1 tabular-nums">
                        <Users className="w-3.5 h-3.5" />
                        <span>{count}</span>
                      </span>
                      <span className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold whitespace-nowrap">
                        {t.voiceRooms.joinRoom}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Calendar className="w-4 h-4 text-cyan-500" />
              <span>{t.explore.featuredEvents}</span>
            </h2>
            <button
              type="button"
              onClick={onOpenEvents}
              className="text-xs text-violet-600 dark:text-violet-400 font-semibold hover:underline cursor-pointer"
            >
              {t.nav.events}
            </button>
          </div>
          <div className="space-y-2.5">
            {events.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={onOpenEvents}
                className="w-full text-start p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-violet-500/60 flex items-center gap-3 transition-colors cursor-pointer"
              >
                {ev.bannerUrl && (
                  <img
                    src={ev.bannerUrl}
                    alt={ev.title}
                    className="w-12 h-12 rounded-xl object-cover shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="font-semibold text-sm truncate">{ev.title}</div>
                  <div className="text-xs text-slate-500 truncate">
                    {formatLocalizedDate(ev.eventDate, lang)}
                    {ev.rewardsSummary ? ` · 🎁 ${ev.rewardsSummary}` : ''}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Trending Posts */}
      <section className="space-y-3">
        <h2 className="text-base font-bold">{t.explore.trendingPosts}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {matchedPosts.slice(0, 4).map((p) => {
            const author = users.find((u) => u.uid === p.authorId);
            return (
              <div key={p.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-4 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-slate-900 dark:text-slate-100">{p.authorName}</span>
                    {(author?.isVerified ?? p.authorVerified) && <VerifiedBadge size="xs" />}
                    <LevelTierBadge level={author?.level ?? p.authorLevel} size="xs" customTiers={customTiers} />
                    {author && <UserIdentityBadges user={author} size="xs" customTiers={customTiers} />}
                  </div>
                  <span>{formatLocalizedNumber(p.likesCount, lang)} {t.feed.like}</span>
                </div>
                <p className="text-sm line-clamp-3">{p.content}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
