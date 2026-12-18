import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  Users,
  FileText,
  Building2,
  Radio,
  Calendar,
  Copy,
  Check,
  ArrowUpRight,
  Hash,
  MessageSquare,
} from 'lucide-react';
import { TRANSLATIONS, formatLocalizedDate, formatLocalizedNumber } from '../i18n/index.ts';
import { getDisplayUserId, getTrendingHashtags } from '../lib/tomoxEngine.ts';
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

type SearchTab = 'all' | 'people' | 'posts' | 'pages' | 'rooms';

interface GlobalSearchModalProps {
  lang: LanguageCode;
  users: UserProfile[];
  posts: PostItem[];
  families: FamilyItem[];
  voiceRooms: VoiceRoom[];
  events: EventMemoryItem[];
  customTiers?: LevelTierRule[];
  onClose: () => void;
  onSelectProfile: (uid: string) => void;
  onMessageUser?: (user: UserProfile) => void;
  onSelectPost: (postId: string) => void;
  onOpenFamily: (familyId: string) => void;
  onJoinVoiceRoom: (roomId: string) => void;
  onOpenEvents: () => void;
}

const RECENT_SEARCH_KEY = 'tomox_global_search_recent';

export function GlobalSearchModal({
  lang,
  users,
  posts,
  families,
  voiceRooms,
  events,
  customTiers,
  onClose,
  onSelectProfile,
  onMessageUser,
  onSelectPost,
  onOpenFamily,
  onJoinVoiceRoom,
  onOpenEvents,
}: GlobalSearchModalProps) {
  const t = TRANSLATIONS[lang];
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [queryText, setQueryText] = useState('');
  const [activeTab, setActiveTab] = useState<SearchTab>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [recentQueries, setRecentQueries] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_SEARCH_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    inputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const rawQ = queryText.trim();
  const q = rawQ.toLowerCase().replace(/^[@#]/, '');
  const trendingTags = useMemo(() => getTrendingHashtags(posts, 7), [posts]);

  const recordSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    const updated = [clean, ...recentQueries.filter((x) => x !== clean)].slice(0, 6);
    setRecentQueries(updated);
    try {
      localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage failures
    }
  };

  const handleCopyId = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const matchedUsers = useMemo(() => {
    const visibleUsers = users.filter((u) => !u.isSuspended);
    if (!q) return visibleUsers.slice(0, 6);
    return visibleUsers
      .map((u) => {
        const uidLower = u.uid.toLowerCase();
        const numLower = (u.numericId || '').toLowerCase();
        const specLower = (u.specialId || '').toLowerCase();
        const usernameLower = u.username.toLowerCase();
        const nameLower = u.displayName.toLowerCase();
        let score = 0;
        if (uidLower === q || numLower === q || (specLower && specLower === q) || usernameLower === q) score = 100;
        else if (uidLower.includes(q) || numLower.includes(q) || (specLower && specLower.includes(q))) score = 80;
        else if (usernameLower.includes(q) || nameLower.includes(q)) score = 60;
        else if (u.bio.toLowerCase().includes(q) || (u.interests || []).some((i) => i.toLowerCase().includes(q))) {
          score = 30;
        }
        return { item: u, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.item);
  }, [users, q]);

  const matchedPosts = useMemo(() => {
    const visiblePosts = posts.filter((p) => !p.isBanned);
    if (!q) return visiblePosts.slice(0, 6);
    return visiblePosts
      .map((p) => {
        const author = users.find((u) => u.uid === p.authorId);
        let score = 0;
        const tags = (p.hashtags || []).map((h) => h.toLowerCase());
        if (tags.includes(q)) score += 140;
        else if (tags.some((h) => h.includes(q))) score += 90;
        if (
          p.id.toLowerCase().includes(q) ||
          p.authorId.toLowerCase().includes(q) ||
          (author?.numericId || '').toLowerCase().includes(q) ||
          (author?.specialId || '').toLowerCase().includes(q)
        ) {
          score += 75;
        }
        if (p.authorName.toLowerCase().includes(q) || p.authorUsername.toLowerCase().includes(q)) score += 60;
        if (p.content.toLowerCase().includes(q)) score += 50;
        if (p.familyName && p.familyName.toLowerCase().includes(q)) score += 35;
        if (score > 0 && !p.isSeeded) score += 45;
        return { post: p, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.post);
  }, [posts, users, q]);

  const matchedFamilies = useMemo(() => {
    if (!q) return families.slice(0, 6);
    return families.filter(
      (f) =>
        f.id.toLowerCase().includes(q) ||
        f.slug.toLowerCase().includes(q) ||
        f.name.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q),
    );
  }, [families, q]);

  const matchedRooms = useMemo(() => {
    if (!q) return voiceRooms.slice(0, 4);
    return voiceRooms.filter(
      (r) =>
        r.id.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.topic.toLowerCase().includes(q) ||
        r.hostName.toLowerCase().includes(q),
    );
  }, [voiceRooms, q]);

  const matchedEvents = useMemo(() => {
    if (!q) return events.slice(0, 4);
    return events.filter(
      (ev) =>
        ev.id.toLowerCase().includes(q) ||
        ev.title.toLowerCase().includes(q) ||
        ev.description.toLowerCase().includes(q),
    );
  }, [events, q]);

  const totalResults =
    matchedUsers.length +
    matchedPosts.length +
    matchedFamilies.length +
    matchedRooms.length +
    matchedEvents.length;

  const tabs: Array<{ id: SearchTab; label: string; count: number }> = [
    { id: 'all', label: t.searchModal.tabs.all, count: totalResults },
    { id: 'people', label: t.searchModal.tabs.people, count: matchedUsers.length },
    { id: 'posts', label: t.searchModal.tabs.posts, count: matchedPosts.length },
    { id: 'pages', label: t.searchModal.tabs.pages, count: matchedFamilies.length },
    { id: 'rooms', label: t.searchModal.tabs.rooms, count: matchedRooms.length + matchedEvents.length },
  ];

  const showPeople = activeTab === 'all' || activeTab === 'people';
  const showPosts = activeTab === 'all' || activeTab === 'posts';
  const showPages = activeTab === 'all' || activeTab === 'pages';
  const showRooms = activeTab === 'all' || activeTab === 'rooms';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.searchModal.title}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl mt-4 sm:mt-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] shadow-2xl overflow-hidden flex flex-col max-h-[86vh]"
      >
        {/* Top Search Input Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-violet-500 absolute top-3.5 start-3.5 pointer-events-none" />
              <input
                ref={inputRef}
                type="search"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && queryText.trim()) {
                    recordSearch(queryText.trim());
                  }
                }}
                placeholder={t.searchModal.placeholder}
                className="w-full py-2.5 ps-10 pe-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
            <button
              type="button"
              aria-label={t.common.close}
              onClick={onClose}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!q && recentQueries.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span className="text-slate-500">{t.explore.recentSearches}:</span>
              {recentQueries.map((item) => (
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
          )}

          {!q && trendingTags.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              <span className="text-slate-500 inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                <Hash className="w-3.5 h-3.5 text-violet-500" />
                <span>{t.feed.trendingTags}:</span>
              </span>
              {trendingTags.map((item) => (
                <button
                  key={item.tag}
                  type="button"
                  onClick={() => setQueryText(`#${item.tag}`)}
                  className="px-2.5 py-1 rounded-lg bg-violet-500/10 text-violet-600 dark:text-cyan-300 hover:bg-violet-500/20 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  #{item.tag}
                </button>
              ))}
            </div>
          )}

          {/* Category Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 overflow-x-auto">
            {tabs.map((tb) => (
              <button
                key={tb.id}
                type="button"
                onClick={() => setActiveTab(tb.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeTab === tb.id
                    ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>{tb.label}</span>
                <span className="font-mono text-[11px] opacity-80">({tb.count})</span>
              </button>
            ))}
          </div>
        </div>

        {/* Categorized Search Results */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-6">
          {totalResults === 0 && (
            <div className="py-12 text-center text-sm text-slate-500">
              {t.searchModal.noResults}
            </div>
          )}

          {/* People Section */}
          {showPeople && matchedUsers.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-violet-500" />
                <span>{t.searchModal.tabs.people}</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {matchedUsers.slice(0, activeTab === 'people' ? 20 : 4).map((user) => {
                  const idInfo = getDisplayUserId(user);
                  return (
                    <div
                      key={user.uid}
                      onClick={() => {
                        if (queryText.trim()) recordSearch(queryText.trim());
                        onSelectProfile(user.uid);
                        onClose();
                      }}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-violet-500/60 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {user.avatarUrl ? (
                          <img
                            src={user.avatarUrl}
                            alt={user.displayName}
                            className="w-10 h-10 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-600 to-blue-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
                            {user.displayName.slice(0, 1)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-sm truncate">{user.displayName}</span>
                            {user.isVerified && <VerifiedBadge size="xs" />}
                            <LevelTierBadge level={user.level} size="xs" customTiers={customTiers} />
                            <UserIdentityBadges user={user} size="xs" customTiers={customTiers} />
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-2 flex-wrap" dir="ltr">
                            <span>@{user.username}</span>
                            {!idInfo.isSpecial && (
                              <>
                                <span>·</span>
                                <span className="font-mono text-[10px] text-violet-500">ID: {idInfo.value}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {onMessageUser && (
                          <button
                            type="button"
                            title={t.messaging.messageUser}
                            aria-label={`${t.messaging.messageUser} ${user.displayName}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (queryText.trim()) recordSearch(queryText.trim());
                              onMessageUser(user);
                              onClose();
                            }}
                            className="p-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 hover:bg-cyan-500/20 cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          title={t.searchModal.copyId}
                          onClick={(e) => handleCopyId(e, idInfo.value)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-violet-500 shrink-0 cursor-pointer"
                        >
                          {copiedId === idInfo.value ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Posts Section */}
          {showPosts && matchedPosts.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-blue-500" />
                <span>{t.searchModal.tabs.posts}</span>
              </h3>
              <div className="space-y-2.5">
                {matchedPosts.slice(0, activeTab === 'posts' ? 20 : 4).map((post) => {
                  const authorProfile = users.find((u) => u.uid === post.authorId);
                  return (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => {
                        if (queryText.trim()) recordSearch(queryText.trim());
                        onSelectPost(post.id);
                        onClose();
                      }}
                      className="w-full text-start p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500/60 bg-slate-50/70 dark:bg-slate-900/60 space-y-1.5 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-xs">{post.authorName}</span>
                          {(authorProfile?.isVerified ?? post.authorVerified) && <VerifiedBadge size="xs" />}
                          <LevelTierBadge level={authorProfile?.level ?? post.authorLevel} size="xs" customTiers={customTiers} />
                          {authorProfile && <UserIdentityBadges user={authorProfile} size="xs" customTiers={customTiers} />}
                          <span className="text-[11px] text-slate-500" dir="ltr">
                            @{post.authorUsername}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {formatLocalizedDate(post.createdAt, lang)}
                        </span>
                      </div>
                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 line-clamp-2">
                      {post.content}
                    </p>
                    <div className="text-[11px] text-slate-500 flex items-center gap-3">
                      <span>{formatLocalizedNumber(post.likesCount, lang)} {t.feed.like}</span>
                      <span>{formatLocalizedNumber(post.commentsCount, lang)} {t.feed.comment}</span>
                      {post.familyName && <span className="text-violet-500">{post.familyName}</span>}
                    </div>
                  </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Pages / Families Section */}
          {showPages && matchedFamilies.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-cyan-500" />
                <span>{t.searchModal.tabs.pages}</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {matchedFamilies.slice(0, activeTab === 'pages' ? 20 : 4).map((fam) => (
                  <button
                    key={fam.id}
                    type="button"
                    onClick={() => {
                      if (queryText.trim()) recordSearch(queryText.trim());
                      onOpenFamily(fam.id);
                      onClose();
                    }}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-cyan-500/60 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between gap-3 text-start cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FamilyCrestSvg symbol={fam.logoSymbol} size={38} />
                      <div className="min-w-0">
                        <div className="font-bold text-sm truncate">{fam.name}</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {formatLocalizedNumber(fam.memberCount, lang)} {t.families.members} · ID: {fam.id}
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Voice Rooms & Events Section */}
          {showRooms && (matchedRooms.length > 0 || matchedEvents.length > 0) && (
            <section className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-emerald-500" />
                <span>{t.searchModal.tabs.rooms}</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {matchedRooms.map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => {
                      if (queryText.trim()) recordSearch(queryText.trim());
                      onJoinVoiceRoom(room.id);
                      onClose();
                    }}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500/60 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between gap-3 text-start cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate">{room.title}</div>
                      <div className="text-xs text-slate-500 truncate">{room.hostName} · {room.topic}</div>
                    </div>
                    <Radio className="w-4 h-4 text-emerald-500 shrink-0" />
                  </button>
                ))}
                {matchedEvents.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      if (queryText.trim()) recordSearch(queryText.trim());
                      onOpenEvents();
                      onClose();
                    }}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-cyan-500/60 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between gap-3 text-start cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate">{ev.title}</div>
                      <div className="text-xs text-slate-500 truncate">{formatLocalizedDate(ev.eventDate, lang)}</div>
                    </div>
                    <Calendar className="w-4 h-4 text-cyan-500 shrink-0" />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
