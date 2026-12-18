import React, { useEffect, useMemo, useState } from 'react';
import {
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  Gift,
  Flag,
  Pencil,
  Trash2,
  Plus,
  Send,
  X,
  Hash,
  Sparkles,
} from 'lucide-react';
import { TRANSLATIONS, formatLocalizedDate, formatLocalizedNumber } from '../i18n/index.ts';
import {
  getMediaFilterCss,
  getTrendingHashtags,
  rankFeedPosts,
} from '../lib/tomoxEngine.ts';
import type {
  CommentItem,
  LanguageCode,
  LevelTierRule,
  PostItem,
  StoryItem,
  UserInterestProfile,
  UserProfile,
} from '../types/tomox.ts';
import { LevelTierBadge, UserIdentityBadges, VerifiedBadge } from './TomoxArtwork.tsx';

interface FeedViewProps {
  lang: LanguageCode;
  currentUser: UserProfile | null;
  users?: UserProfile[];
  posts: PostItem[];
  stories: StoryItem[];
  commentsByPost: Record<string, CommentItem[]>;
  followingIds: string[];
  customTiers?: LevelTierRule[];
  interestProfile?: UserInterestProfile;
  highlightedPostId?: string | null;
  onToggleLike: (postId: string) => void;
  onToggleSave: (postId: string) => void;
  onVotePoll: (postId: string, optionId: string) => void;
  onAddComment: (postId: string, content: string, parentId?: string) => void;
  onEditPost: (postId: string, content: string) => void;
  onDeletePost: (postId: string) => void;
  onSharePost: (post: PostItem) => void;
  onTagClick?: (tag: string) => void;
  onOpenGiftForTarget: (targetUid: string, targetName: string, contextType: 'post', contextId: string) => void;
  onOpenReport: (targetType: 'post', targetId: string) => void;
  onOpenCreate: (tab?: 'post' | 'story' | 'poll') => void;
  onSelectProfile: (uid: string) => void;
  onExpandComments?: (postId: string) => void;
}

type FeedSection = 'recommended' | 'following' | 'popular' | 'family' | 'friends';

function isVideoPostMedia(post: PostItem, url: string): boolean {
  if (post.mediaType === 'video' || post.kind === 'video' || post.kind === 'short_video') return true;
  return /\.(mp4|webm)(\?|$)/i.test(url) || url.startsWith('data:video/');
}

export function FeedView({
  lang,
  currentUser,
  users = [],
  posts,
  stories,
  commentsByPost,
  followingIds,
  customTiers,
  interestProfile,
  highlightedPostId,
  onToggleLike,
  onToggleSave,
  onVotePoll,
  onAddComment,
  onEditPost,
  onDeletePost,
  onSharePost,
  onTagClick,
  onOpenGiftForTarget,
  onOpenReport,
  onOpenCreate,
  onSelectProfile,
  onExpandComments,
}: FeedViewProps) {
  const t = TRANSLATIONS[lang];
  const [section, setSection] = useState<FeedSection>('recommended');
  const [activeHashtag, setActiveHashtag] = useState<string | null>(null);
  const [realOnly, setRealOnly] = useState(false);
  const [activeStory, setActiveStory] = useState<StoryItem | null>(null);
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  useEffect(() => {
    if (!highlightedPostId) return;
    setSection('recommended');
    setActiveHashtag(null);
    setRealOnly(false);
    const timer = setTimeout(() => {
      const el = document.getElementById(`post-${highlightedPostId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
    return () => clearTimeout(timer);
  }, [highlightedPostId]);

  const trendingTags = useMemo(() => getTrendingHashtags(posts, 8), [posts]);

  const realPostsCount = useMemo(
    () => posts.filter((p) => !p.isBanned && !p.isSeeded).length,
    [posts],
  );

  const orderedPosts = useMemo(() => {
    const base = posts.filter((post) => {
      if (post.isBanned) return false;
      if (realOnly && post.isSeeded) return false;
      if (section === 'following') {
        return followingIds.includes(post.authorId) || post.authorId === currentUser?.uid;
      }
      if (section === 'family') {
        return Boolean(post.familyId);
      }
      if (section === 'friends') {
        return post.visibility === 'friends' || followingIds.includes(post.authorId);
      }
      return true;
    });

    if (section === 'popular') {
      const filteredTag = activeHashtag
        ? base.filter(
            (p) =>
              p.hashtags.some((h) => h.toLowerCase() === activeHashtag.toLowerCase()) ||
              p.content.toLowerCase().includes(`#${activeHashtag.toLowerCase()}`),
          )
        : base;
      return [...filteredTag].sort((a, b) => {
        const realWeight = (b.isSeeded ? 0 : 1000) - (a.isSeeded ? 0 : 1000);
        if (realWeight !== 0) return realWeight;
        return b.likesCount + b.commentsCount - (a.likesCount + a.commentsCount);
      });
    }

    return rankFeedPosts(base, {
      followingIds,
      currentUid: currentUser?.uid,
      profileInterests: currentUser?.interests,
      interestProfile,
      activeHashtag,
      realOnly,
    });
  }, [posts, realOnly, section, followingIds, currentUser, interestProfile, activeHashtag]);

  const handleHashtagPress = (rawTag: string) => {
    const clean = rawTag.replace(/^#/, '').toLowerCase();
    setActiveHashtag((prev) => (prev === clean ? null : clean));
    onTagClick?.(clean);
  };

  const renderContentWithHashtags = (text: string) => {
    const parts = text.split(/(#[\p{L}\p{N}_]{2,32})/gu);
    return parts.map((part, idx) => {
      if (part.startsWith('#') && part.length > 2) {
        return (
          <button
            key={idx}
            type="button"
            onClick={() => handleHashtagPress(part)}
            className="text-violet-600 dark:text-cyan-400 font-semibold hover:underline cursor-pointer"
          >
            {part}
          </button>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  return (
    <div className="space-y-5">
      {/* Stories Strip */}
      <section aria-label={t.feed.stories} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-4">
        <div className="flex items-center gap-3 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => onOpenCreate('story')}
            className="shrink-0 w-24 h-32 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-violet-500 flex flex-col items-center justify-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
          >
            <span className="w-9 h-9 rounded-full bg-violet-600 text-white flex items-center justify-center">
              <Plus className="w-4 h-4" />
            </span>
            <span className="px-1 text-center truncate max-w-full">{t.feed.addStory}</span>
          </button>

          {stories.map((story) => (
            <button
              key={story.id}
              type="button"
              onClick={() => setActiveStory(story)}
              className={`shrink-0 w-24 h-32 rounded-xl bg-gradient-to-br ${story.accentGradient} p-2.5 text-white flex flex-col justify-between text-start cursor-pointer hover:opacity-95 transition-opacity`}
            >
              <span className="w-7 h-7 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-xs font-bold">
                {story.authorName.slice(0, 1)}
              </span>
              <span className="text-[11px] font-semibold leading-tight line-clamp-2">
                {story.authorName}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Quick Composer Trigger */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpenCreate('post')}
          className="flex-1 text-start px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
        >
          {t.feed.whatsOnMind}
        </button>
        <button
          type="button"
          onClick={() => onOpenCreate('poll')}
          className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          {t.create.pollTab}
        </button>
      </div>

      {/* Trending Hashtags Discovery Strip */}
      {trendingTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-slate-500 inline-flex items-center gap-1 whitespace-nowrap shrink-0">
            <Hash className="w-3.5 h-3.5 text-violet-500" />
            <span>{t.feed.trendingTags}:</span>
          </span>
          {trendingTags.map((item) => {
            const isSelected = activeHashtag === item.tag;
            return (
              <button
                key={item.tag}
                type="button"
                onClick={() => handleHashtagPress(item.tag)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-violet-500 bg-violet-600 text-white'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] text-slate-600 dark:text-slate-300 hover:border-violet-500/60'
                }`}
              >
                #{item.tag}
              </button>
            );
          })}
          {activeHashtag && (
            <button
              type="button"
              onClick={() => setActiveHashtag(null)}
              className="px-2.5 py-1.5 rounded-xl text-[11px] text-rose-500 border border-rose-500/30 hover:bg-rose-500/10 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.feed.clearTagFilter}
            </button>
          )}
        </div>
      )}

      {/* Feed Section Tabs + Real Member Posts Filter */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0C1226] border border-slate-200 dark:border-slate-800">
          {(
            [
              ['recommended', t.feed.recommended],
              ['following', t.feed.following],
              ['popular', t.feed.popular],
              ['family', t.feed.familyActivity],
              ['friends', t.feed.friendsActivity],
            ] as Array<[FeedSection, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                section === key
                  ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setRealOnly((prev) => !prev)}
          className={`px-3 py-2 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
            realOnly
              ? 'border-emerald-500 bg-emerald-500/15 text-emerald-500'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] text-slate-600 dark:text-slate-300'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{t.feed.realOnly}</span>
          {realPostsCount > 0 && <span className="font-mono opacity-80">({realPostsCount})</span>}
        </button>
      </div>

      {/* Posts List */}
      {orderedPosts.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-10 text-center space-y-3">
          <p className="text-sm text-slate-500 dark:text-slate-400">{t.feed.emptyFeed}</p>
          <button
            type="button"
            onClick={() => onOpenCreate('post')}
            className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-semibold cursor-pointer"
          >
            {t.create.submit}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {orderedPosts.map((post) => {
            const isLiked = currentUser ? post.likedBy.includes(currentUser.uid) : false;
            const isSaved = currentUser ? post.savedBy.includes(currentUser.uid) : false;
            const isMine = currentUser?.uid === post.authorId;
            const authorProfile = users.find((u) => u.uid === post.authorId);
            const isVerified = authorProfile ? authorProfile.isVerified : Boolean(post.authorVerified);
            const authorLevel = authorProfile?.level ?? post.authorLevel;
            const postComments = commentsByPost[post.id] || [];
            const totalPollVotes = (post.pollOptions || []).reduce((acc, opt) => acc + opt.votes, 0);
            const userVote = currentUser ? post.votedOptionByUser?.[currentUser.uid] : undefined;
            const filterCss = getMediaFilterCss(post.mediaFilter);

            return (
              <article
                id={`post-${post.id}`}
                key={post.id}
                className={`rounded-2xl border bg-white dark:bg-[#0C1226] p-5 space-y-4 transition-all ${
                  highlightedPostId === post.id
                    ? 'border-violet-500 ring-2 ring-violet-500/35'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {/* Author Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectProfile(post.authorId)}
                      className="w-10 h-10 rounded-full overflow-hidden bg-gradient-to-br from-violet-600 to-blue-600 text-white font-bold text-sm flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      {post.authorAvatar ? (
                        <img src={post.authorAvatar} alt={post.authorName} className="w-full h-full object-cover" />
                      ) : (
                        post.authorName.slice(0, 1)
                      )}
                    </button>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onSelectProfile(post.authorId)}
                          className="font-semibold text-sm text-slate-900 dark:text-white hover:underline truncate cursor-pointer"
                        >
                          {post.authorName}
                        </button>
                        {isVerified && <VerifiedBadge size="xs" />}
                        <LevelTierBadge level={authorLevel} size="xs" customTiers={customTiers} />
                        {authorProfile && <UserIdentityBadges user={authorProfile} size="xs" customTiers={customTiers} />}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                        <span dir="ltr">@{post.authorUsername}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatLocalizedDate(post.createdAt, lang)}</span>
                        {post.familyName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-violet-600 dark:text-violet-400 font-medium">
                              {post.familyName}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {isMine && (
                      <>
                        <button
                          type="button"
                          aria-label={t.feed.edit}
                          onClick={() => {
                            setEditingPostId(post.id);
                            setEditDraft(post.content);
                          }}
                          className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={t.feed.delete}
                          onClick={() => onDeletePost(post.id)}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    {!isMine && (
                      <button
                        type="button"
                        aria-label={t.feed.report}
                        onClick={() => onOpenReport('post', post.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-amber-500 cursor-pointer"
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Content or Inline Edit */}
                {editingPostId === post.id ? (
                  <div className="space-y-2">
                    <textarea
                      rows={3}
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onEditPost(post.id, editDraft);
                          setEditingPostId(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        {t.common.save}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPostId(null)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer"
                      >
                        {t.common.cancel}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm sm:text-[15px] leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-wrap">
                    {renderContentWithHashtags(post.content)}
                  </p>
                )}

                {/* Poll Block */}
                {post.pollOptions && post.pollOptions.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {post.pollOptions.map((option) => {
                      const pct =
                        totalPollVotes > 0 ? Math.round((option.votes / totalPollVotes) * 100) : 0;
                      const selected = userVote === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => onVotePoll(post.id, option.id)}
                          className={`w-full relative overflow-hidden rounded-xl border p-3 text-start transition-colors cursor-pointer ${
                            selected
                              ? 'border-violet-500 bg-violet-500/10'
                              : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                          }`}
                        >
                          <div
                            className="absolute inset-y-0 start-0 bg-violet-500/15 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                          <div className="relative flex items-center justify-between gap-3 text-xs sm:text-sm">
                            <span className="font-medium">{option.label}</span>
                            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-300">
                              {pct}%
                            </span>
                          </div>
                        </button>
                      );
                    })}
                    <p className="text-xs text-slate-500 tabular-nums">
                      {formatLocalizedNumber(totalPollVotes, lang)} {t.feed.votes}
                    </p>
                  </div>
                )}

                {/* Rich Photo / Video Media with Filter & Optional Overlay */}
                {post.mediaUrls && post.mediaUrls.length > 0 && (
                  <div className={`grid gap-2 ${post.mediaUrls.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                    {post.mediaUrls.map((url, idx) => {
                      const isVideo = isVideoPostMedia(post, url);
                      return (
                        <div
                          key={idx}
                          className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950"
                        >
                          {isVideo ? (
                            <video
                              src={url}
                              controls
                              playsInline
                              style={{ filter: filterCss }}
                              className="w-full max-h-96 object-contain"
                            />
                          ) : (
                            <img
                              src={url}
                              alt={post.authorName}
                              referrerPolicy="no-referrer"
                              style={{ filter: filterCss }}
                              className="w-full max-h-96 object-cover"
                            />
                          )}
                          {idx === 0 && post.mediaOverlay?.text && (
                            <div
                              style={{ color: post.mediaOverlay.color }}
                              className={`absolute inset-x-4 px-3 py-1.5 rounded-lg bg-black/50 backdrop-blur-xs text-center font-bold text-sm sm:text-base pointer-events-none ${
                                post.mediaOverlay.position === 'top'
                                  ? 'top-3'
                                  : post.mediaOverlay.position === 'center'
                                    ? 'top-1/2 -translate-y-1/2'
                                    : 'bottom-3'
                              }`}
                            >
                              {post.mediaOverlay.text}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Action Bar */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleLike(post.id)}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        isLiked
                          ? 'text-rose-500 bg-rose-500/10'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                      <span className="tabular-nums">{formatLocalizedNumber(post.likesCount, lang)}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const nextOpen = openCommentsPostId === post.id ? null : post.id;
                        setOpenCommentsPostId(nextOpen);
                        if (nextOpen) onExpandComments?.(nextOpen);
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span className="tabular-nums">{formatLocalizedNumber(post.commentsCount, lang)}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSharePost(post)}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" />
                      <span className="tabular-nums">{formatLocalizedNumber(post.sharesCount, lang)}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenGiftForTarget(post.authorId, post.authorName, 'post', post.id)
                      }
                      className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold text-violet-600 dark:text-violet-400 hover:bg-violet-500/10 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      <span>{t.feed.sendGift}</span>
                    </button>

                    <button
                      type="button"
                      aria-label={t.feed.save}
                      onClick={() => onToggleSave(post.id)}
                      className={`min-h-[40px] p-2 rounded-lg transition-colors cursor-pointer ${
                        isSaved
                          ? 'text-blue-500 bg-blue-500/10'
                          : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>

                {/* Expandable Comments */}
                {openCommentsPostId === post.id && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={commentDraft}
                        onChange={(e) => setCommentDraft(e.target.value)}
                        placeholder={t.feed.writeComment}
                        className="flex-1 py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!commentDraft.trim()) return;
                          onAddComment(post.id, commentDraft.trim());
                          setCommentDraft('');
                        }}
                        className="min-h-[38px] px-3 rounded-xl bg-violet-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{t.feed.publish}</span>
                      </button>
                    </div>
                    <div className="space-y-2">
                      {postComments.map((c) => {
                        const commentAuthor = users.find((u) => u.uid === c.authorId);
                        return (
                          <div key={c.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 text-xs space-y-1">
                            <div className="flex items-center justify-between gap-2 text-slate-500">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-semibold text-slate-900 dark:text-slate-100">
                                  {c.authorName}
                                </span>
                                {commentAuthor?.isVerified && <VerifiedBadge size="xs" />}
                                <LevelTierBadge
                                  level={commentAuthor?.level ?? (c.authorLevel || 1)}
                                  size="xs"
                                  customTiers={customTiers}
                                />
                                {commentAuthor && (
                                  <UserIdentityBadges user={commentAuthor} size="xs" customTiers={customTiers} />
                                )}
                              </div>
                              <span>{formatLocalizedDate(c.createdAt, lang)}</span>
                            </div>
                            <p className="text-slate-700 dark:text-slate-300">{c.content}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Story Modal */}
      {activeStory && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-sm rounded-3xl bg-gradient-to-br ${activeStory.accentGradient} p-6 text-white space-y-8 shadow-2xl`}>
            <div className="flex items-center justify-between">
              <div>
                <div className="font-bold text-sm">{activeStory.authorName}</div>
                <div className="text-[11px] opacity-80">{formatLocalizedDate(activeStory.createdAt, lang)}</div>
              </div>
              <button
                type="button"
                aria-label={t.common.close}
                onClick={() => setActiveStory(null)}
                className="p-2 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-lg font-medium leading-relaxed py-8">{activeStory.caption}</p>
          </div>
        </div>
      )}
    </div>
  );
}
