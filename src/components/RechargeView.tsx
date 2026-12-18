import React, { useState } from 'react';
import { Coins, Calculator, CheckCircle2, AlertTriangle, ArrowRight, ShieldCheck } from 'lucide-react';
import { TRANSLATIONS, formatLocalizedDate, formatLocalizedNumber } from '../i18n/index.ts';
import { calculateCoinsToEgp } from '../lib/tomoxEngine.ts';
import type { LanguageCode, PlatformConfig, TopupOrder, WalletState } from '../types/tomox.ts';

interface RechargeViewProps {
  lang: LanguageCode;
  wallet: WalletState | null;
  config: PlatformConfig;
  topupOrders: TopupOrder[];
  onInitiateTopup: (coinsAmount: number) => Promise<{
    order: TopupOrder;
    configured: boolean;
    message: string;
  }>;
}

const PRESET_COINS = [500, 1000, 2500, 5000, 10000];

export function RechargeView({
  lang,
  wallet,
  config,
  topupOrders,
  onInitiateTopup,
}: RechargeViewProps) {
  const t = TRANSLATIONS[lang];
  const [coinsInput, setCoinsInput] = useState<number>(1000);
  const [step, setStep] = useState<'select' | 'review' | 'result'>('select');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    order: TopupOrder;
    configured: boolean;
    message: string;
  } | null>(null);

  const ratePer1000 = config.coinExchangeRateEgpPer1000 || 100;
  const quote = calculateCoinsToEgp(coinsInput, ratePer1000);
  const currentTotal = (wallet?.rechargeBalance ?? 0) + (wallet?.rewardsBalance ?? 0);

  const handleProceed = async () => {
    setError(null);
    if (!Number.isFinite(coinsInput) || coinsInput < 10) {
      setError(
        lang === 'ar'
          ? 'الحد الأدنى للشحن هو 10 عملات.'
          : 'Minimum recharge is 10 coins.',
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await onInitiateTopup(Math.floor(coinsInput));
      setResult(res);
      setStep('result');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to initiate top-up order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Header */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Coins className="w-5 h-5 text-amber-500" />
            <span>{t.recharge.title}</span>
          </h1>
          <div className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold">
            {t.recharge.currentBalance}:{' '}
            <span className="font-mono tabular-nums font-bold text-violet-500">
              {formatLocalizedNumber(currentTotal, lang)}
            </span>{' '}
            {t.common.units}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-between gap-3 flex-wrap text-xs">
          <div>
            <div className="font-bold text-blue-600 dark:text-blue-300">
              {t.recharge.exchangeRate}
            </div>
            <div className="text-slate-600 dark:text-slate-300 mt-0.5">
              {formatLocalizedNumber(1000, lang)} {t.common.units} ={' '}
              <span className="font-mono font-bold">{formatLocalizedNumber(ratePer1000, lang)} EGP</span>{' '}
              ({quote.egpPerCoin.toFixed(2)} EGP / {lang === 'ar' ? 'عملة' : 'coin'})
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
            <ShieldCheck className="w-4 h-4" />
            <span>{t.recharge.noHiddenFees}</span>
          </span>
        </div>
      </section>

      {/* Step 1 / 2 / 3 Calculator & Honest Payment Flow */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-5">
        {step === 'select' && (
          <>
            <div className="space-y-2">
              <label htmlFor="recharge-coins-input" className="block text-xs font-semibold">
                {t.recharge.coinsInput}
              </label>
              <div className="flex flex-wrap gap-2">
                {PRESET_COINS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCoinsInput(preset)}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-mono tabular-nums font-bold cursor-pointer ${
                      coinsInput === preset
                        ? 'border-violet-500 bg-violet-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 hover:border-violet-500/50'
                    }`}
                  >
                    {formatLocalizedNumber(preset, lang)}
                  </button>
                ))}
              </div>
              <input
                id="recharge-coins-input"
                type="number"
                min={10}
                max={1000000}
                value={coinsInput}
                onChange={(e) => setCoinsInput(Math.max(0, Number(e.target.value) || 0))}
                className="w-full py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-base font-mono tabular-nums font-bold"
              />
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <Calculator className="w-4 h-4 text-violet-500" />
                <span>{t.recharge.calculatedAmount}</span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-2xl font-extrabold font-mono tabular-nums text-emerald-500">
                  {quote.totalEgp.toFixed(2)} EGP
                </span>
                <span className="text-xs text-slate-500">{t.recharge.noHiddenFees}</span>
              </div>
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 text-xs">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setError(null);
                if (coinsInput < 10) {
                  setError(lang === 'ar' ? 'الحد الأدنى للشحن هو 10 عملات.' : 'Minimum 10 coins.');
                  return;
                }
                setStep('review');
              }}
              className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{t.recharge.reviewStep}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </>
        )}

        {step === 'review' && (
          <div className="space-y-4">
            <h2 className="text-base font-bold">{t.recharge.reviewStep}</h2>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">{t.recharge.coinsInput}</span>
                <span className="font-mono tabular-nums font-bold">
                  {formatLocalizedNumber(quote.coinsAmount, lang)} {t.common.units}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t.recharge.exchangeRate}</span>
                <span className="font-mono tabular-nums">1000 = {ratePer1000} EGP</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{lang === 'ar' ? 'الرسوم' : 'Fees'}</span>
                <span className="text-emerald-500 font-semibold">0.00 EGP</span>
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between text-sm font-bold">
                <span>{t.recharge.calculatedAmount}</span>
                <span className="font-mono tabular-nums text-emerald-500">
                  {quote.totalEgp.toFixed(2)} EGP
                </span>
              </div>
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 text-xs">
                {error}
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep('select')}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                {t.onboarding.back}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleProceed}
                className="flex-1 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
              >
                {submitting ? t.common.loading : t.recharge.proceedPayment}
              </button>
            </div>
          </div>
        )}

        {step === 'result' && result && (
          <div className="space-y-4">
            <div
              className={`p-4 rounded-xl border space-y-2 ${
                result.configured
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-amber-500/40 bg-amber-500/10'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-bold">
                {result.configured ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                )}
                <span>{t.recharge.providerTitle}</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                {result.configured ? result.message : t.recharge.awaitingPaymentNotice}
              </p>
              <div className="text-[11px] font-mono text-slate-500 space-y-0.5 pt-1">
                <div>Order ID: {result.order.id}</div>
                <div>Status: {result.order.status}</div>
                <div>
                  Amount: {result.order.coinsAmount} coins / {result.order.egpAmount.toFixed(2)} EGP
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep('select')}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              {lang === 'ar' ? 'إنشاء طلب شحن جديد' : 'Create Another Order'}
            </button>
          </div>
        )}
      </section>

      {/* Top-Up Order History */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3">
        <h2 className="text-base font-bold">
          {lang === 'ar' ? 'طلبات شحن العملات' : 'Coin Top-Up Orders'}
        </h2>
        {topupOrders.length === 0 ? (
          <p className="text-xs text-slate-500">{t.common.noData}</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {topupOrders.map((order) => (
              <div key={order.id} className="py-3 flex items-center justify-between gap-3 text-xs flex-wrap">
                <div>
                  <div className="font-bold">
                    {formatLocalizedNumber(order.coinsAmount, lang)} {t.common.units} ·{' '}
                    <span className="font-mono text-emerald-500">{order.egpAmount.toFixed(2)} EGP</span>
                  </div>
                  <div className="text-slate-500">
                    {order.id} · {formatLocalizedDate(order.createdAt, lang)}
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                    order.status === 'verified'
                      ? 'bg-emerald-500/15 text-emerald-500'
                      : 'bg-amber-500/15 text-amber-500'
                  }`}
                >
                  {order.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
