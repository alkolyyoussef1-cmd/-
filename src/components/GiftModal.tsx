import React, { useEffect, useState } from 'react';
import { X, Volume2, VolumeX, Sparkles, Coins } from 'lucide-react';
import { TRANSLATIONS, formatLocalizedNumber } from '../i18n/index.ts';
import { calculateGiftCommission, calculateGiftSendXp, DEFAULT_GIFT_XP_PER_1000 } from '../lib/tomoxEngine.ts';
import type { GiftCategory, GiftItem, LanguageCode, WalletState } from '../types/tomox.ts';
import { GiftVisualSvg } from './TomoxArtwork.tsx';

interface GiftModalProps {
  lang: LanguageCode;
  gifts: GiftItem[];
  wallet: WalletState | null;
  recipientUid: string;
  recipientName: string;
  contextType: 'profile' | 'post' | 'voice_room' | 'gift_store';
  contextId: string;
  initialGiftId?: string;
  commissionRatePercent: number;
  currentGiftsSentProgressUnits?: number;
  giftXpPer1000?: number;
  effectsEnabled: boolean;
  reducedMotion: boolean;
  muteSound: boolean;
  onToggleEffects: () => void;
  onToggleReducedMotion: () => void;
  onToggleMuteSound: () => void;
  onClose: () => void;
  onConfirmSendGift: (payload: {
    gift: GiftItem;
    quantity: number;
    recipientUid: string;
    recipientName: string;
    contextType: 'profile' | 'post' | 'voice_room' | 'gift_store';
    contextId: string;
  }) => Promise<void>;
}

export function GiftModal({
  lang,
  gifts,
  wallet,
  recipientUid,
  recipientName,
  contextType,
  contextId,
  initialGiftId,
  commissionRatePercent,
  currentGiftsSentProgressUnits = 0,
  giftXpPer1000 = DEFAULT_GIFT_XP_PER_1000,
  effectsEnabled,
  reducedMotion,
  muteSound,
  onToggleEffects,
  onToggleReducedMotion,
  onToggleMuteSound,
  onClose,
  onConfirmSendGift,
}: GiftModalProps) {
  const t = TRANSLATIONS[lang];
  const activeGifts = gifts.filter((g) => g.available && !g.deletedAt);
  const [category, setCategory] = useState<'all' | GiftCategory>('all');
  const [selectedGift, setSelectedGift] = useState<GiftItem>(
    () => activeGifts.find((g) => g.id === initialGiftId) || activeGifts[0] || gifts[0],
  );
  const [quantity, setQuantity] = useState(1);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialGiftId) {
      const found = activeGifts.find((g) => g.id === initialGiftId);
      if (found) setSelectedGift(found);
    }
  }, [initialGiftId]);

  const availableGifts = activeGifts.filter((g) => category === 'all' || g.category === category);
  const split = selectedGift
    ? calculateGiftCommission(selectedGift.priceUnits, quantity, commissionRatePercent)
    : null;
  const giftXpPreview = calculateGiftSendXp(currentGiftsSentProgressUnits, quantity, giftXpPer1000);
  const totalSpendable = (wallet?.rechargeBalance || 0) + (wallet?.rewardsBalance || 0);

  const handleSend = async () => {
    if (!selectedGift || !split) return;
    setError(null);
    if (totalSpendable < split.grossUnits) {
      setError(t.gifts.insufficientBalance);
      return;
    }
    setSending(true);
    try {
      await onConfirmSendGift({
        gift: selectedGift,
        quantity,
        recipientUid,
        recipientName,
        contextType,
        contextId,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gift transaction failed.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">{t.gifts.sendTitle}</h2>
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <span>{recipientName} ·</span>
              <Coins className="w-3.5 h-3.5 text-amber-500 inline" />
              <span>{formatLocalizedNumber(totalSpendable, lang)} {t.common.units}</span>
            </p>
          </div>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Visual Effect Controls */}
        <div className="flex items-center gap-3 flex-wrap text-xs p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={effectsEnabled} onChange={onToggleEffects} />
            <Sparkles className="w-3.5 h-3.5 text-violet-500" />
            <span>{t.gifts.effectsEnabled}</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={reducedMotion} onChange={onToggleReducedMotion} />
            <span>{t.gifts.reducedMotion}</span>
          </label>
          <button
            type="button"
            onClick={onToggleMuteSound}
            className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            {muteSound ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{t.gifts.muteSound}</span>
          </button>
        </div>

        {/* Categories */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 overflow-x-auto">
          {(['all', 'basic', 'premium', 'luxury', 'seasonal', 'limited', 'special_event', 'family', 'creator'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                category === cat
                  ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500'
              }`}
            >
              {t.gifts.categories[cat]}
            </button>
          ))}
        </div>

        {/* Gift Catalog Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {availableGifts.map((gift) => {
            const active = selectedGift?.id === gift.id;
            const title = lang === 'ar' ? gift.nameAr : lang === 'tr' ? gift.nameTr : gift.nameEn;
            return (
              <button
                key={gift.id}
                type="button"
                onClick={() => setSelectedGift(gift)}
                className={`p-3 rounded-xl border text-center space-y-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-violet-500 bg-violet-500/10'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                }`}
              >
                <div className="flex justify-center">
                  <GiftVisualSvg theme={gift.theme} imageUrl={gift.imageUrl} size={48} alt={title} />
                </div>
                <div className="text-xs font-bold truncate">{title}</div>
                <div className="text-xs font-mono tabular-nums text-violet-600 dark:text-violet-400">
                  {formatLocalizedNumber(gift.priceUnits, lang)} {t.common.units}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Gift Animation Preview */}
        {selectedGift?.animationUrl && (
          <div className="rounded-xl border border-violet-500/30 bg-slate-950 p-3 flex items-center gap-3">
            {/\.(mp4|webm)$/i.test(selectedGift.animationUrl) ? (
              <video
                src={selectedGift.animationUrl}
                autoPlay
                loop
                muted
                playsInline
                className="w-16 h-16 rounded-lg object-cover shrink-0"
              />
            ) : (
              <img
                src={selectedGift.animationUrl}
                alt={selectedGift.nameEn}
                className="w-16 h-16 rounded-lg object-cover shrink-0"
              />
            )}
            <div className="text-xs text-slate-200">
              <div className="font-bold">
                {lang === 'ar' ? selectedGift.nameAr : selectedGift.nameEn}
              </div>
              <div className="text-slate-400">
                {lang === 'ar' ? selectedGift.descriptionAr : selectedGift.descriptionEn}
              </div>
            </div>
          </div>
        )}

        {/* Review & Commission Breakdown */}
        {selectedGift && split && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="gift-qty" className="text-xs font-semibold">
                {t.gifts.quantity}
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                {[1, 5, 10, 100, 1000].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuantity(q)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono tabular-nums border cursor-pointer ${
                      quantity === q ? 'border-violet-500 bg-violet-600 text-white' : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    x{q}
                  </button>
                ))}
                <input
                  id="gift-qty"
                  type="number"
                  min={1}
                  max={10000}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Math.min(10000, Number(e.target.value) || 1)))}
                  className="w-20 py-1 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs font-mono tabular-nums text-center"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs space-y-1.5">
              <div className="font-semibold text-slate-500">{t.gifts.commissionBreakdown}</div>
              <div className="flex justify-between">
                <span>{t.gifts.totalCost}</span>
                <span className="font-mono tabular-nums font-bold">{split.grossUnits} {t.common.units}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>{t.gifts.platformCommission} ({split.commissionRatePercent}%)</span>
                <span className="font-mono tabular-nums">{split.commissionUnits} {t.common.units}</span>
              </div>
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                <span>{t.gifts.recipientNet}</span>
                <span className="font-mono tabular-nums">{split.recipientNetUnits} {t.common.units}</span>
              </div>
              <div className="mt-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-amber-600 dark:text-amber-300 font-semibold">
                  {lang === 'ar'
                    ? `مكافأة الخبرة: كل 1000 هدية = +${giftXpPer1000} XP`
                    : `Gift XP Bonus: every 1000 gifts = +${giftXpPer1000} XP`}
                </span>
                <span className="font-mono font-bold text-amber-500">
                  {giftXpPreview.xpAwarded > 0
                    ? `+${giftXpPreview.xpAwarded} XP`
                    : `${currentGiftsSentProgressUnits + quantity} / 1000`}
                </span>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div role="alert" className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 text-xs">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            disabled={sending || !selectedGift}
            onClick={handleSend}
            className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
          >
            {sending ? t.common.loading : t.gifts.confirmSend}
          </button>
        </div>
      </div>
    </div>
  );
}

export function GiftBurstOverlay({
  gift,
  senderName,
  recipientName,
  quantity,
  lang,
}: {
  gift: GiftItem;
  senderName: string;
  recipientName: string;
  quantity: number;
  lang: LanguageCode;
}) {
  const title = lang === 'ar' ? gift.nameAr : lang === 'tr' ? gift.nameTr : gift.nameEn;
  return (
    <div className="fixed inset-x-0 bottom-24 z-50 flex justify-center pointer-events-none px-4">
      <div className="animate-gift-burst rounded-2xl border border-violet-500/50 bg-[#0B1228]/95 text-white px-5 py-3.5 shadow-2xl flex items-center gap-4">
        {gift.animationUrl && /\.(mp4|webm)$/i.test(gift.animationUrl) ? (
          <video
            src={gift.animationUrl}
            autoPlay
            loop
            muted
            playsInline
            className="w-12 h-12 rounded-xl object-cover shrink-0"
          />
        ) : (
          <GiftVisualSvg theme={gift.theme} imageUrl={gift.imageUrl} size={48} alt={title} />
        )}
        <div>
          <div className="text-sm font-bold">
            {senderName} → {recipientName}
          </div>
          <div className="text-xs text-cyan-300">
            {title} × {quantity}
          </div>
        </div>
      </div>
    </div>
  );
}
