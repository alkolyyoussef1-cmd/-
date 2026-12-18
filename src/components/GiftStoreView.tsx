import React, { useState } from 'react';
import { Gift, Sparkles, Coins, Play, ArrowUpRight, ArrowDownLeft, Send } from 'lucide-react';
import { TRANSLATIONS, formatLocalizedDate, formatLocalizedNumber } from '../i18n/index.ts';
import { getDisplayUserId } from '../lib/tomoxEngine.ts';
import type {
  GiftCategory,
  GiftItem,
  GiftTransaction,
  LanguageCode,
  LevelTierRule,
  UserProfile,
  WalletState,
} from '../types/tomox.ts';
import { GiftVisualSvg, LevelTierBadge, UserIdentityBadges, VerifiedBadge } from './TomoxArtwork.tsx';

interface GiftStoreViewProps {
  lang: LanguageCode;
  currentUser: UserProfile | null;
  users: UserProfile[];
  gifts: GiftItem[];
  giftTransactions: GiftTransaction[];
  wallet: WalletState | null;
  blockedUids: string[];
  customTiers?: LevelTierRule[];
  onOpenRecharge: () => void;
  onSendGiftToRecipient: (gift: GiftItem, recipient: UserProfile) => void;
}

export function GiftStoreView({
  lang,
  currentUser,
  users,
  gifts,
  giftTransactions,
  wallet,
  blockedUids,
  customTiers,
  onOpenRecharge,
  onSendGiftToRecipient,
}: GiftStoreViewProps) {
  const t = TRANSLATIONS[lang];
  const [category, setCategory] = useState<'all' | GiftCategory>('all');
  const [tab, setTab] = useState<'catalog' | 'sent' | 'received'>('catalog');
  const [previewGift, setPreviewGift] = useState<GiftItem | null>(null);
  const [recipientUid, setRecipientUid] = useState<string>('');

  const availableGifts = gifts.filter(
    (g) => !g.deletedAt && g.available && (category === 'all' || g.category === category),
  );
  const eligibleRecipients = users.filter(
    (u) => u.uid !== currentUser?.uid && !blockedUids.includes(u.uid) && !u.isSuspended,
  );

  const selectedRecipient =
    eligibleRecipients.find((u) => u.uid === recipientUid) || eligibleRecipients[0] || null;

  const sentTxs = currentUser
    ? giftTransactions.filter((tx) => tx.senderUid === currentUser.uid)
    : [];
  const receivedTxs = currentUser
    ? giftTransactions.filter((tx) => tx.recipientUid === currentUser.uid)
    : [];

  const totalCoins = (wallet?.rechargeBalance ?? 0) + (wallet?.rewardsBalance ?? 0);

  const isVideoUrl = (url?: string) => Boolean(url && /\.(mp4|webm)$/i.test(url));

  return (
    <div className="space-y-6">
      {/* Header & Balance */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-violet-600/15 text-violet-500 flex items-center justify-center">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold">{t.nav.giftStore}</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.gifts.catalogTitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-amber-500" />
              <span className="font-mono tabular-nums">{formatLocalizedNumber(totalCoins, lang)}</span>
              <span className="text-slate-500">{t.common.units}</span>
            </div>
            <button
              type="button"
              onClick={onOpenRecharge}
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
            >
              {t.nav.recharge}
            </button>
          </div>
        </div>

        {/* Store Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
          {(
            [
              { id: 'catalog', label: t.gifts.catalogTitle },
              {
                id: 'sent',
                label: `${lang === 'ar' ? 'الهدايا المرسلة' : 'Sent Gifts'} (${sentTxs.length})`,
              },
              {
                id: 'received',
                label: `${lang === 'ar' ? 'الهدايا المستلمة' : 'Received Gifts'} (${receivedTxs.length})`,
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === item.id
                  ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {tab === 'catalog' && (
        <section className="space-y-4">
          {/* Categories */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#0C1226] border border-slate-200 dark:border-slate-800 overflow-x-auto">
            {(['all', 'basic', 'premium', 'luxury', 'seasonal', 'limited', 'special_event', 'family', 'creator'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    category === cat
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {t.gifts.categories[cat]}
                </button>
              ),
            )}
          </div>

          {/* Recipient quick selector */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-4 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <label htmlFor="gift-store-recipient" className="text-xs font-semibold">
                {lang === 'ar' ? 'اختر المستلم للهدية:' : 'Select Gift Recipient:'}
              </label>
              {selectedRecipient && (
                <div className="inline-flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-bold">{selectedRecipient.displayName}</span>
                  {selectedRecipient.isVerified && <VerifiedBadge size="xs" />}
                  <LevelTierBadge level={selectedRecipient.level} size="xs" customTiers={customTiers} />
                  <UserIdentityBadges user={selectedRecipient} size="xs" customTiers={customTiers} />
                </div>
              )}
            </div>
            <select
              id="gift-store-recipient"
              value={selectedRecipient?.uid || ''}
              onChange={(e) => setRecipientUid(e.target.value)}
              className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs min-w-[200px]"
            >
              {eligibleRecipients.length === 0 ? (
                <option value="">{lang === 'ar' ? 'لا يوجد مستخدمون مسجلون حالياً' : 'No registered members yet'}</option>
              ) : (
                eligibleRecipients.map((u) => {
                  const idInfo = getDisplayUserId(u);
                  return (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} (@{u.username}) · ID {idInfo.value} · LV {u.level}
                    </option>
                  );
                })
              )}
            </select>
          </div>

          {/* Gift Grid */}
          {availableGifts.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-8 text-center text-xs text-slate-500">
              {t.common.noData}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {availableGifts.map((gift) => {
                const title = lang === 'ar' ? gift.nameAr : lang === 'tr' ? gift.nameTr : gift.nameEn;
                const desc =
                  lang === 'ar'
                    ? gift.descriptionAr
                    : lang === 'tr'
                      ? gift.descriptionTr || gift.descriptionEn
                      : gift.descriptionEn;
                return (
                  <div
                    key={gift.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <GiftVisualSvg theme={gift.theme} imageUrl={gift.imageUrl} size={60} alt={title} />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-bold truncate">{title}</h3>
                          <span className="text-[10px] font-semibold text-violet-500 shrink-0">
                            {t.gifts.categories[gift.category]}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{desc}</p>
                        <div className="text-xs font-mono tabular-nums font-bold text-amber-500 inline-flex items-center gap-1">
                          <Coins className="w-3.5 h-3.5 text-amber-500" />
                          <span>{formatLocalizedNumber(gift.priceUnits, lang)} {t.common.units}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => setPreviewGift(gift)}
                        className="flex-1 py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 text-cyan-500" />
                        <span>{lang === 'ar' ? 'معاينة' : 'Preview'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!selectedRecipient}
                        onClick={() => selectedRecipient && onSendGiftToRecipient(gift, selectedRecipient)}
                        className="flex-1 py-2 px-3 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{t.feed.sendGift}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {(tab === 'sent' || tab === 'received') && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3">
          <h2 className="text-base font-bold flex items-center gap-2">
            {tab === 'sent' ? (
              <ArrowUpRight className="w-4 h-4 text-rose-500" />
            ) : (
              <ArrowDownLeft className="w-4 h-4 text-emerald-500" />
            )}
            <span>
              {tab === 'sent'
                ? lang === 'ar'
                  ? 'سجل الهدايا المرسلة'
                  : 'Sent Gifts Log'
                : lang === 'ar'
                  ? 'سجل الهدايا المستلمة'
                  : 'Received Gifts Log'}
            </span>
          </h2>
          {(tab === 'sent' ? sentTxs : receivedTxs).length === 0 ? (
            <p className="text-xs text-slate-500">{t.common.noData}</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(tab === 'sent' ? sentTxs : receivedTxs).map((tx) => (
                <div key={tx.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold">
                      {tx.giftName} × {tx.quantity}
                    </div>
                    <div className="text-slate-500">
                      {tab === 'sent' ? `→ ${tx.recipientName}` : `← ${tx.senderName}`} ·{' '}
                      {formatLocalizedDate(tx.createdAt, lang)}
                    </div>
                  </div>
                  <div className="text-end font-mono tabular-nums">
                    <div className={tab === 'sent' ? 'text-rose-500 font-bold' : 'text-emerald-500 font-bold'}>
                      {tab === 'sent' ? `-${tx.grossUnits}` : `+${tx.recipientNetUnits}`} {t.common.units}
                    </div>
                    <div className="text-[10px] text-slate-400">{tx.id}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Interactive Gift Preview Modal */}
      {previewGift && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-6 space-y-4 text-center">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-500">
              <Sparkles className="w-4 h-4" />
              <span>{lang === 'ar' ? 'معاينة تأثير الهدية' : 'Gift Effect Preview'}</span>
            </div>

            <div className="p-6 rounded-2xl bg-slate-950 border border-violet-500/40 flex flex-col items-center justify-center gap-3">
              {previewGift.animationUrl && isVideoUrl(previewGift.animationUrl) ? (
                <video
                  src={previewGift.animationUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-40 h-40 rounded-xl object-cover"
                />
              ) : previewGift.animationUrl ? (
                <img
                  src={previewGift.animationUrl}
                  alt={previewGift.nameEn}
                  className="w-40 h-40 rounded-xl object-cover animate-pulse"
                />
              ) : (
                <div className="animate-bounce">
                  <GiftVisualSvg
                    theme={previewGift.theme}
                    imageUrl={previewGift.imageUrl}
                    size={88}
                  />
                </div>
              )}
              <div className="text-base font-bold text-white">
                {lang === 'ar'
                  ? previewGift.nameAr
                  : lang === 'tr'
                    ? previewGift.nameTr
                    : previewGift.nameEn}
              </div>
              <div className="text-xs font-mono text-cyan-300">
                {formatLocalizedNumber(previewGift.priceUnits, lang)} {t.common.units} ·{' '}
                {previewGift.effectIntensity}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewGift(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                {t.common.close}
              </button>
              {selectedRecipient && (
                <button
                  type="button"
                  onClick={() => {
                    const g = previewGift;
                    setPreviewGift(null);
                    onSendGiftToRecipient(g, selectedRecipient);
                  }}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
                >
                  {t.feed.sendGift}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
