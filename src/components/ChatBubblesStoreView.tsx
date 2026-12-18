import React, { useState } from 'react';
import { Check, Coins, MessageSquare, Sparkles, X } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/index.ts';
import type {
  ChatBubbleItem,
  LanguageCode,
  LevelTierRule,
  UserProfile,
  WalletAccount,
} from '../types/tomox.ts';
import { LevelTierBadge } from './TomoxArtwork.tsx';

interface ChatBubblesStoreViewProps {
  lang: LanguageCode;
  currentUser: UserProfile | null;
  wallet: WalletAccount | null;
  bubbles: ChatBubbleItem[];
  customTiers?: LevelTierRule[];
  onBuyBubble: (bubble: ChatBubbleItem) => Promise<void>;
  onEquipBubble: (bubbleId: string | null) => Promise<void>;
  onSignInPrompt: () => void;
}

export function ChatBubblesStoreView({
  lang,
  currentUser,
  wallet,
  bubbles,
  customTiers,
  onBuyBubble,
  onEquipBubble,
  onSignInPrompt,
}: ChatBubblesStoreViewProps) {
  const t = TRANSLATIONS[lang];
  const isAr = lang === 'ar';
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const visibleBubbles = bubbles.filter((b) => b.available !== false);
  const ownedIds = new Set(currentUser?.ownedBubbleIds || []);
  const equippedId = currentUser?.equippedBubbleId || '';
  const totalBalance = (wallet?.rechargeBalance || 0) + (wallet?.rewardsBalance || 0);
  const activePreviewBubble =
    visibleBubbles.find((b) => b.id === equippedId) || visibleBubbles[0] || null;

  const handleAction = async (bubble: ChatBubbleItem) => {
    if (!currentUser) {
      onSignInPrompt();
      return;
    }
    const isOwned = ownedIds.has(bubble.id) || bubble.priceCoins <= 0;
    setStatusMsg(null);
    setBusyId(bubble.id);
    try {
      if (equippedId === bubble.id) {
        await onEquipBubble(null);
        setStatusMsg(isAr ? 'تم إلغاء تفعيل الفقاعة.' : 'Chat bubble unequipped.');
      } else if (isOwned) {
        await onEquipBubble(bubble.id);
        setStatusMsg(
          isAr ? `تم تفعيل فقاعة "${bubble.nameAr}" بنجاح.` : `Equipped "${bubble.nameEn}".`,
        );
      } else {
        if (totalBalance < bubble.priceCoins) {
          setStatusMsg(
            isAr
              ? `رصيدك غير كافٍ (${totalBalance} / ${bubble.priceCoins} عملة).`
              : `Insufficient coins (${totalBalance} / ${bubble.priceCoins}).`,
          );
          return;
        }
        await onBuyBubble(bubble);
        setStatusMsg(
          isAr
            ? `تم شراء وتفعيل "${bubble.nameAr}" بنجاح!`
            : `Purchased and equipped "${bubble.nameEn}"!`,
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl border border-violet-500/30 bg-gradient-to-br from-[#121638] via-[#191544] to-[#0b1026] text-white p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-fuchsia-600 to-violet-500 flex items-center justify-center shadow-lg">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold">{t.nav.bubblesStore}</h1>
              <p className="text-xs text-slate-300">
                {isAr
                  ? 'اشترِ وفعّل فقاعات دردشة مميزة تظهر في الشات الخاص والغرف الصوتية'
                  : 'Purchase and equip custom chat bubbles for private chats & voice rooms'}
              </p>
            </div>
          </div>

          <div className="px-4 py-2 rounded-xl bg-black/40 border border-amber-400/35 text-xs font-mono font-bold text-amber-300 inline-flex items-center gap-2">
            <Coins className="w-4 h-4" />
            <span>{totalBalance.toLocaleString()} TMX</span>
          </div>
        </div>

        {/* Live Equipped Preview */}
        <div className="rounded-2xl bg-black/35 border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] uppercase tracking-wide text-cyan-300 font-bold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAr ? 'معاينة فقاعتك الحالية' : 'Active Bubble Preview'}</span>
            </div>
            {currentUser && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold">{currentUser.displayName}</span>
                <LevelTierBadge level={currentUser.level} size="xs" customTiers={customTiers} />
              </div>
            )}
          </div>

          {activePreviewBubble && equippedId === activePreviewBubble.id ? (
            <div
              className="rounded-2xl px-5 py-3 bg-cover bg-center border border-white/20 shadow-lg text-sm font-bold max-w-xs"
              style={{
                backgroundImage: `linear-gradient(rgba(10,14,32,0.42), rgba(10,14,32,0.52)), url(${activePreviewBubble.imageUrl})`,
                color: activePreviewBubble.textColor || '#FFFFFF',
              }}
            >
              {isAr ? 'أهلاً بالجميع في TOMOX ✨' : 'Hello everyone on TOMOX ✨'}
            </div>
          ) : (
            <div className="rounded-2xl px-4 py-2.5 bg-violet-600 text-white text-xs font-semibold">
              {isAr ? 'الفقاعة الافتراضية مفعلة حالياً' : 'Default TOMOX bubble currently active'}
            </div>
          )}
        </div>

        {equippedId && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => onEquipBubble(null)}
              className="px-3 py-1.5 rounded-xl border border-white/20 text-xs font-semibold inline-flex items-center gap-1 hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{isAr ? 'الرجوع للفقاعة الافتراضية' : 'Reset to Default Bubble'}</span>
            </button>
          </div>
        )}
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-violet-500/35 bg-violet-500/10 px-4 py-3 text-xs font-semibold text-violet-600 dark:text-violet-300">
          {statusMsg}
        </div>
      )}

      {/* Catalog Grid */}
      {visibleBubbles.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-10 text-center space-y-2">
          <Sparkles className="w-8 h-8 text-violet-500 mx-auto" />
          <h2 className="text-sm font-bold">
            {isAr ? 'لا توجد فقاعات متاحة في المتجر حالياً' : 'No chat bubbles in the store yet'}
          </h2>
          <p className="text-xs text-slate-500">
            {isAr
              ? 'يمكن لمالك المنصة إضافة فقاعات دردشة مخصصة من لوحة التحكم لتظهر هنا فوراً.'
              : 'Platform owner can upload custom chat bubbles from the Admin Dashboard.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleBubbles.map((bubble) => {
            const isOwned = ownedIds.has(bubble.id) || bubble.priceCoins <= 0;
            const isEquipped = equippedId === bubble.id;
            return (
              <div
                key={bubble.id}
                className={`rounded-2xl border p-4 space-y-4 flex flex-col justify-between transition-all ${
                  isEquipped
                    ? 'border-violet-500 bg-violet-500/5 shadow-lg'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm truncate">
                      {isAr ? bubble.nameAr : bubble.nameEn}
                    </h3>
                    {isEquipped ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 text-[10px] font-bold inline-flex items-center gap-1">
                        <Check className="w-3 h-3" />
                        <span>{isAr ? 'مفعلة' : 'Equipped'}</span>
                      </span>
                    ) : isOwned ? (
                      <span className="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-500 text-[10px] font-bold">
                        {isAr ? 'مملوكة' : 'Owned'}
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-500 text-[11px] font-mono font-bold">
                        🪙 {bubble.priceCoins.toLocaleString()}
                      </span>
                    )}
                  </div>

                  {/* Preview Sample */}
                  <div className="p-4 rounded-xl bg-slate-950/90 border border-slate-800 flex items-center justify-center min-h-[92px]">
                    <div
                      className="w-full rounded-2xl px-4 py-3 bg-cover bg-center border border-white/15 text-center text-xs font-bold shadow"
                      style={{
                        backgroundImage: `linear-gradient(rgba(10,14,32,0.38), rgba(10,14,32,0.48)), url(${bubble.imageUrl})`,
                        color: bubble.textColor || '#FFFFFF',
                      }}
                    >
                      {isAr ? 'مرحباً بكم في توموكس ✨' : 'Welcome to TOMOX ✨'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busyId === bubble.id}
                  onClick={() => handleAction(bubble)}
                  className={`w-full py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-colors disabled:opacity-50 ${
                    isEquipped
                      ? 'border border-rose-500/40 text-rose-500 hover:bg-rose-500/10'
                      : isOwned
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : 'bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 text-white'
                  }`}
                >
                  {busyId === bubble.id
                    ? '...'
                    : isEquipped
                      ? isAr
                        ? 'إلغاء التفعيل'
                        : 'Unequip'
                      : isOwned
                        ? isAr
                          ? 'تفعيل الفقاعة'
                          : 'Equip Bubble'
                        : isAr
                          ? `شراء (${bubble.priceCoins} عملة)`
                          : `Buy (${bubble.priceCoins} coins)`}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
