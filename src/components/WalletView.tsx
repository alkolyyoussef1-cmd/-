import React, { useEffect, useState } from 'react';
import { Wallet, ArrowDownToLine, AlertTriangle, CheckCircle2, Coins, ArrowRightLeft } from 'lucide-react';
import { TRANSLATIONS, formatLocalizedDate, formatLocalizedNumber } from '../i18n/index.ts';
import {
  calculateEarningsToCoins,
  calculateWithdrawalAmounts,
  EARNINGS_CONVERSION_PRESETS,
  EARNINGS_TO_COINS_MAX_INPUT,
  EARNINGS_TO_COINS_MIN_INPUT,
} from '../lib/tomoxEngine.ts';
import type {
  GiftTransaction,
  LanguageCode,
  PlatformConfig,
  TopupOrder,
  WalletLedgerEntry,
  WalletState,
  WithdrawalRequest,
} from '../types/tomox.ts';

interface WalletViewProps {
  lang: LanguageCode;
  currentUserUid?: string | null;
  wallet: WalletState | null;
  ledger: WalletLedgerEntry[];
  giftTransactions: GiftTransaction[];
  topupOrders: TopupOrder[];
  withdrawals: WithdrawalRequest[];
  config: PlatformConfig;
  onOpenRecharge: () => void;
  onConvertEarningsToCoins?: (earningsInput: number) => Promise<void>;
  onSubmitWithdrawal: (payload: {
    method: WithdrawalRequest['method'];
    destinationMasked: string;
    amountUnits: number;
  }) => Promise<void>;
  onCancelWithdrawal: (id: string) => Promise<void>;
}

export function WalletView({
  lang,
  currentUserUid,
  wallet,
  ledger,
  giftTransactions,
  topupOrders,
  withdrawals,
  config,
  onOpenRecharge,
  onConvertEarningsToCoins,
  onSubmitWithdrawal,
  onCancelWithdrawal,
}: WalletViewProps) {
  const t = TRANSLATIONS[lang];
  const [gatewayStatus, setGatewayStatus] = useState<{
    stripeConfigured: boolean;
    moyasarConfigured: boolean;
    liveTopUpsEnabled: boolean;
  } | null>(null);
  const [ledgerFilter, setLedgerFilter] = useState<'all' | 'topup' | 'sent' | 'received'>('all');
  const [method, setMethod] = useState<WithdrawalRequest['method']>('bank_transfer');
  const [destination, setDestination] = useState('');
  const [amount, setAmount] = useState(config.minWithdrawalUnits);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const [convertInput, setConvertInput] = useState<number>(40_000);
  const [converting, setConverting] = useState(false);
  const [convertMsg, setConvertMsg] = useState<string | null>(null);
  const [convertErr, setConvertErr] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/payments/status')
      .then((r) => r.json())
      .then((d) => setGatewayStatus(d))
      .catch(() =>
        setGatewayStatus({ stripeConfigured: false, moyasarConfigured: false, liveTopUpsEnabled: false }),
      );
  }, []);

  const preview = calculateWithdrawalAmounts(amount, config.withdrawalFeePercent);

  const totalPurchasedCoins =
    ledger
      .filter((l) => l.type === 'topup_credit' && l.status === 'completed')
      .reduce((s, l) => s + Math.max(0, l.amount), 0) +
    topupOrders
      .filter((o) => o.status === 'verified')
      .reduce((s, o) => s + o.coinsAmount, 0);

  const totalReceivedCoins = giftTransactions
    .filter((tx) => currentUserUid && tx.recipientUid === currentUserUid)
    .reduce((s, tx) => s + tx.recipientNetUnits, 0);

  const totalSpentCoins = giftTransactions
    .filter((tx) => currentUserUid && tx.senderUid === currentUserUid)
    .reduce((s, tx) => s + tx.grossUnits, 0);

  const filteredLedger = ledger.filter((entry) => {
    if (ledgerFilter === 'all') return true;
    if (ledgerFilter === 'topup') {
      return entry.type === 'topup_credit' || entry.type === 'topup_pending' || entry.type === 'earnings_convert_in';
    }
    if (ledgerFilter === 'sent') return entry.type === 'gift_send' || entry.type === 'earnings_convert_out';
    if (ledgerFilter === 'received') return entry.type === 'gift_receive' || entry.type === 'reward_credit';
    return true;
  });

  const conversionQuote = calculateEarningsToCoins(convertInput);

  const handleConvertEarnings = async (e: React.FormEvent) => {
    e.preventDefault();
    setConvertMsg(null);
    setConvertErr(null);
    if (!wallet) {
      setConvertErr(t.common.signInRequired);
      return;
    }
    if (!onConvertEarningsToCoins) return;
    if (convertInput < EARNINGS_TO_COINS_MIN_INPUT) {
      setConvertErr(
        lang === 'ar'
          ? `الحد الأدنى للتحويل هو ${formatLocalizedNumber(EARNINGS_TO_COINS_MIN_INPUT, lang)}`
          : `Minimum conversion is ${formatLocalizedNumber(EARNINGS_TO_COINS_MIN_INPUT, lang)}`,
      );
      return;
    }
    if (convertInput > EARNINGS_TO_COINS_MAX_INPUT) {
      setConvertErr(t.wallet.convertMaxHint);
      return;
    }
    if (convertInput > wallet.availableEarnings) {
      setConvertErr(
        lang === 'ar' ? 'الأرباح المتاحة غير كافية لإتمام هذا التحويل.' : 'Insufficient available earnings.',
      );
      return;
    }
    setConverting(true);
    try {
      await onConvertEarningsToCoins(conversionQuote.inputEarnings);
      setConvertMsg(
        `${t.wallet.convertSuccess} (+${formatLocalizedNumber(conversionQuote.outputCoins, lang)} ${t.common.units})`,
      );
    } catch (err) {
      setConvertErr(err instanceof Error ? err.message : 'Conversion failed.');
    } finally {
      setConverting(false);
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErrMsg(null);
    if (!wallet) {
      setErrMsg(t.common.signInRequired);
      return;
    }
    if (destination.trim().length < 4) {
      setErrMsg(lang === 'ar' ? 'يرجى إدخال بيانات الحساب المستلم.' : 'Destination account details are required.');
      return;
    }
    if (amount < config.minWithdrawalUnits) {
      setErrMsg(
        lang === 'ar'
          ? `الحد الأدنى للسحب هو ${config.minWithdrawalUnits} عملة.`
          : `Minimum withdrawal is ${config.minWithdrawalUnits} Coins.`,
      );
      return;
    }
    if (amount > wallet.availableEarnings) {
      setErrMsg(
        lang === 'ar' ? 'المبلغ المطلوب يتجاوز الأرباح المتاحة للسحب.' : 'Amount exceeds available earnings.',
      );
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitWithdrawal({
        method,
        destinationMasked: destination.trim(),
        amountUnits: Math.floor(amount),
      });
      setDestination('');
      setMsg(t.wallet.withdrawalNotice);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to submit withdrawal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Separate Balances Strip + Summary Totals */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Wallet className="w-5 h-5 text-violet-500" />
            <span>{t.wallet.title}</span>
          </h1>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-slate-500">{wallet?.currency || 'TMX'}</span>
            <button
              type="button"
              onClick={onOpenRecharge}
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>{t.nav.recharge}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: t.wallet.rechargeBalance, value: wallet?.rechargeBalance ?? 0 },
            { label: t.wallet.availableEarnings, value: wallet?.availableEarnings ?? 0 },
            { label: t.wallet.pendingEarnings, value: wallet?.pendingEarnings ?? 0 },
            { label: t.wallet.rewardsBalance, value: wallet?.rewardsBalance ?? 0 },
          ].map((box, i) => (
            <div
              key={i}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex flex-col justify-between gap-2"
            >
              <div className="text-xs text-slate-500 leading-snug flex items-center justify-between gap-1">
                <span>{box.label}</span>
                <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums leading-none flex items-baseline gap-1.5">
                <span>{formatLocalizedNumber(box.value, lang)}</span>
                <span className="text-[11px] font-sans font-semibold text-amber-500">{t.common.units}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Purchased / Received / Spent Ledger Aggregates */}
        <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40">
            <div className="text-slate-500">{lang === 'ar' ? 'العملات المشتراة' : 'Purchased Coins'}</div>
            <div className="text-base font-bold font-mono tabular-nums text-blue-500 mt-0.5">
              {formatLocalizedNumber(totalPurchasedCoins, lang)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40">
            <div className="text-slate-500">{lang === 'ar' ? 'العملات المستلمة' : 'Received Coins'}</div>
            <div className="text-base font-bold font-mono tabular-nums text-emerald-500 mt-0.5">
              {formatLocalizedNumber(totalReceivedCoins, lang)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40">
            <div className="text-slate-500">{lang === 'ar' ? 'العملات المنفقة' : 'Spent Coins'}</div>
            <div className="text-base font-bold font-mono tabular-nums text-rose-500 mt-0.5">
              {formatLocalizedNumber(totalSpentCoins, lang)}
            </div>
          </div>
        </div>
      </section>

      {/* Convert Available Earnings to Recharge Coins (40% Rate, Max 10M per Trade) */}
      <section
        data-testid="earnings-to-coins-converter"
        className="rounded-2xl border border-violet-500/35 bg-gradient-to-br from-white via-violet-50/40 to-cyan-50/40 dark:from-[#0C1226] dark:via-[#111637] dark:to-[#0A162D] p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4 text-violet-500" />
              <span>{t.wallet.convertTitle}</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{t.wallet.convertSubtitle}</p>
          </div>
          <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-600 dark:text-amber-300 text-xs font-bold">
            40% · {t.wallet.convertRateHint}
          </span>
        </div>

        {/* Preset Tiers */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {EARNINGS_CONVERSION_PRESETS.map((presetAmount) => {
            const active = Math.floor(convertInput) === presetAmount;
            const presetCoins = calculateEarningsToCoins(presetAmount).outputCoins;
            return (
              <button
                key={presetAmount}
                type="button"
                onClick={() => setConvertInput(presetAmount)}
                className={`px-2.5 py-2.5 rounded-xl border text-center transition-all cursor-pointer min-w-0 ${
                  active
                    ? 'border-violet-500 bg-violet-600 text-white shadow-md'
                    : 'border-slate-200 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/70 hover:border-violet-400'
                }`}
              >
                <div className="text-[11px] sm:text-xs font-mono font-bold truncate" dir="ltr">
                  {formatLocalizedNumber(presetAmount, lang)}
                </div>
                <div
                  className={`text-[10.5px] font-mono mt-0.5 truncate ${
                    active ? 'text-amber-200' : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                  dir="ltr"
                >
                  → {formatLocalizedNumber(presetCoins, lang)}
                </div>
              </button>
            );
          })}
        </div>

        {convertErr && (
          <div role="alert" className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 text-xs">
            {convertErr}
          </div>
        )}
        {convertMsg && (
          <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-500 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{convertMsg}</span>
          </div>
        )}

        <form onSubmit={handleConvertEarnings} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5">
            <label htmlFor="convert-earnings-input" className="block text-xs font-medium mb-1">
              {t.wallet.convertAmountLabel}
            </label>
            <input
              id="convert-earnings-input"
              type="number"
              min={EARNINGS_TO_COINS_MIN_INPUT}
              max={EARNINGS_TO_COINS_MAX_INPUT}
              step={100}
              value={convertInput}
              onChange={(e) => setConvertInput(Math.max(0, Number(e.target.value) || 0))}
              className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums"
            />
          </div>

          <div className="md:col-span-4 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">{t.wallet.convertPreview}:</span>
            <span className="text-base font-extrabold font-mono text-emerald-500 tabular-nums">
              {formatLocalizedNumber(conversionQuote.outputCoins, lang)} {t.common.units}
            </span>
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={converting || !onConvertEarningsToCoins}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 hover:brightness-110 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {converting ? t.common.loading : t.wallet.convertAction}
            </button>
          </div>
        </form>
        <p className="text-[11px] text-slate-500">{t.wallet.convertMaxHint}</p>
      </section>

      {/* Honest Payment Provider Status */}
      <section className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-5 space-y-2">
        <div className="flex items-center gap-2 text-sm font-bold text-amber-600 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{t.wallet.paymentGatewayTitle}</span>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {gatewayStatus?.liveTopUpsEnabled ? 'Live payment gateway connected.' : t.wallet.paymentNotConnected}
        </p>
        <p className="text-[11px] font-mono text-slate-500">
          Required keys: STRIPE_SECRET_KEY / MOYASAR_SECRET_KEY · Rate: 1000 {t.common.units} ={' '}
          {config.coinExchangeRateEgpPer1000 || 100} EGP
        </p>
      </section>

      {/* Withdrawal Request & Ledger History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <ArrowDownToLine className="w-4 h-4 text-blue-500" />
            <span>{t.wallet.requestWithdrawal}</span>
          </h2>

          {errMsg && (
            <div role="alert" className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 text-xs">
              {errMsg}
            </div>
          )}
          {msg && (
            <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-500 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{msg}</span>
            </div>
          )}

          <form onSubmit={handleWithdraw} className="space-y-3">
            <div>
              <label htmlFor="wd-method" className="block text-xs font-medium mb-1">
                {t.wallet.method}
              </label>
              <select
                id="wd-method"
                value={method}
                onChange={(e) => setMethod(e.target.value as WithdrawalRequest['method'])}
                className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              >
                <option value="bank_transfer">Bank Transfer (IBAN)</option>
                <option value="stc_pay">STC Pay</option>
                <option value="paypal">PayPal</option>
                <option value="wise">Wise</option>
              </select>
            </div>

            <div>
              <label htmlFor="wd-dest" className="block text-xs font-medium mb-1">
                {t.wallet.destination}
              </label>
              <input
                id="wd-dest"
                dir="ltr"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="SA00 0000 ... / email"
                className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>

            <div>
              <label htmlFor="wd-amount" className="block text-xs font-medium mb-1">
                {t.wallet.amount}
              </label>
              <input
                id="wd-amount"
                type="number"
                min={config.minWithdrawalUnits}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value) || 0)}
                className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono tabular-nums"
              />
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 text-xs space-y-1">
              <div className="flex justify-between">
                <span>
                  {t.wallet.estimatedFee} ({config.withdrawalFeePercent}%)
                </span>
                <span className="font-mono tabular-nums">{preview.feeUnits}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span>{t.wallet.netPayout}</span>
                <span className="font-mono tabular-nums">{preview.netUnits}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
            >
              {submitting ? t.common.loading : t.wallet.submitWithdrawal}
            </button>
          </form>
        </section>

        {/* Withdrawal Requests & Filtered Ledger History */}
        <section className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3">
            <h2 className="text-base font-bold">{t.wallet.withdrawals}</h2>
            {withdrawals.length === 0 ? (
              <p className="text-xs text-slate-500">{t.common.noData}</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {withdrawals.map((w) => (
                  <div key={w.id} className="py-3 flex items-center justify-between gap-3 text-xs flex-wrap">
                    <div>
                      <div className="font-semibold">
                        {w.method} · <span className="font-mono tabular-nums">{w.amountUnits}</span>
                      </div>
                      <div className="text-slate-500">{formatLocalizedDate(w.createdAt, lang)}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-violet-500">{t.wallet.statuses[w.status]}</span>
                      {w.status === 'submitted' && (
                        <button
                          type="button"
                          onClick={() => onCancelWithdrawal(w.id)}
                          className="text-rose-500 hover:underline cursor-pointer"
                        >
                          {t.common.cancel}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-base font-bold">{t.wallet.transactions}</h2>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
                {(
                  [
                    { id: 'all', label: t.explore.all },
                    { id: 'topup', label: lang === 'ar' ? 'الشحن' : 'Recharge' },
                    { id: 'sent', label: lang === 'ar' ? 'المرسلة' : 'Sent' },
                    { id: 'received', label: lang === 'ar' ? 'المستلمة' : 'Received' },
                  ] as const
                ).map((flt) => (
                  <button
                    key={flt.id}
                    type="button"
                    onClick={() => setLedgerFilter(flt.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      ledgerFilter === flt.id
                        ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white'
                        : 'text-slate-500'
                    }`}
                  >
                    {flt.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredLedger.length === 0 ? (
              <p className="text-xs text-slate-500">{t.common.noData}</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                {filteredLedger.map((entry) => (
                  <div key={entry.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold">{entry.note}</div>
                      <div className="text-slate-500">
                        {entry.id} · {entry.status} · {formatLocalizedDate(entry.createdAt, lang)}
                      </div>
                    </div>
                    <div
                      className={`font-mono tabular-nums font-bold ${
                        entry.amount >= 0 ? 'text-emerald-500' : 'text-rose-500'
                      }`}
                    >
                      {entry.amount >= 0 ? `+${entry.amount}` : entry.amount} {entry.currency}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
