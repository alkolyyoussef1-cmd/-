import React, { useState } from 'react';
import {
  Globe,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
  Cloud,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { doc, getDoc, writeBatch } from 'firebase/firestore';
import {
  auth,
  db,
  registerWithEmail,
  sendResetEmail,
  signInWithEmail,
  signInWithGoogle,
} from '../lib/firebase.ts';
import { LANGUAGE_META, TRANSLATIONS } from '../i18n/index.ts';
import { generateStandardNumericId, getLevelFromXp, validateUsername } from '../lib/tomoxEngine.ts';
import type { LanguageCode, UserProfile, WalletState } from '../types/tomox.ts';
import { TomoxLogoMark, TomoxWordmark } from './TomoxArtwork.tsx';

interface AuthScreenProps {
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  onBrowsePublic: () => void;
}

export function AuthScreen({ lang, onChangeLang, onBrowsePublic }: AuthScreenProps) {
  const t = TRANSLATIONS[lang];
  const isRtl = LANGUAGE_META[lang].dir === 'rtl';
  const [authTab, setAuthTab] = useState<'google' | 'email' | 'phone'>('google');
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim() || password.length < 8) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى إدخال بريد إلكتروني صحيح وكلمة مرور من 8 أحرف على الأقل.'
          : 'Enter a valid email and a password of at least 8 characters.',
      );
      return;
    }
    setLoading(true);
    try {
      if (isRegisterMode) {
        await registerWithEmail(email.trim(), password);
      } else {
        await signInWithEmail(email.trim(), password);
      }
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(`${t.auth.providerNotEnabledTitle}: ${t.auth.providerNotEnabledBody}`);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorMsg(
        lang === 'ar' ? 'أدخل بريدك الإلكتروني أولاً لاستعادة كلمة المرور.' : 'Enter your email address first.',
      );
      return;
    }
    try {
      await sendResetEmail(email.trim());
      setInfoMsg(
        lang === 'ar' ? 'تم إرسال رابط استعادة كلمة المرور إلى بريدك.' : 'Password reset link sent to your email.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send reset email.');
    }
  };

  const handlePhoneNotice = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!phone.trim() || phone.trim().length < 7) {
      setErrorMsg(lang === 'ar' ? 'أدخل رقم هاتف دولي صحيح.' : 'Enter a valid international phone number.');
      return;
    }
    setInfoMsg(`${t.auth.providerNotEnabledTitle}: ${t.auth.providerNotEnabledBody}`);
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50 dark:bg-[#060A18] text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-3 sm:gap-8 border-b border-slate-200 dark:border-slate-800/80">
        <div className="flex items-center gap-2 shrink-0">
          <TomoxLogoMark size={32} />
          <TomoxWordmark size="md" />
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <label htmlFor="auth-lang" className="sr-only">
            {t.settings.language}
          </label>
          <div className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326]">
            <Globe className="w-4 h-4 text-violet-500 shrink-0" />
            <select
              id="auth-lang"
              value={lang}
              onChange={(e) => onChangeLang(e.target.value as LanguageCode)}
              className="bg-transparent text-xs font-medium focus:outline-none cursor-pointer"
            >
              <option value="ar" className="dark:bg-slate-900">العربية</option>
              <option value="en" className="dark:bg-slate-900">English</option>
              <option value="tr" className="dark:bg-slate-900">Türkçe</option>
            </select>
          </div>
          <button
            type="button"
            onClick={onBrowsePublic}
            className="px-3 sm:px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.auth.browsePublic}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Brand Visual & Pillars */}
        <section className="lg:col-span-7 space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-wider text-violet-600 dark:text-violet-400">
              {t.brand.arabicName} · {t.brand.tagline}
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight text-slate-900 dark:text-white">
              {t.auth.welcomeTitle}
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
              {t.auth.welcomeDesc}
            </p>
          </div>

          {!imgFailed ? (
            <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#070B1E] shadow-xl">
              <img
                src="/assets/aistudio/file_00000000d8a082108ecc4062b0eb00d4_67d3b14a.png"
                alt="TOMOX Global Social Platform"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-auto max-h-[380px] object-cover"
              />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl p-8 border border-slate-200 dark:border-slate-800 bg-[#0B1228] text-white flex items-center gap-6">
                <TomoxLogoMark size={64} />
                <div>
                  <div className="text-2xl font-bold">{t.brand.name}</div>
                  <div className="text-sm text-slate-300">{t.brand.subtitle}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { icon: Zap, label: t.auth.featureSpeed },
                  { icon: ShieldCheck, label: t.auth.featurePrivacy },
                  { icon: Users, label: t.auth.featureGlobal },
                  { icon: Cloud, label: t.auth.featureSync },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0C1226] space-y-2"
                  >
                    <item.icon className="w-5 h-5 text-violet-500" />
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-200 leading-snug">
                      {item.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Auth Card */}
        <section className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex items-center gap-3">
              <TomoxLogoMark size={40} />
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  {isRegisterMode ? t.auth.createAccount : t.auth.loginAction}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t.brand.subtitle}</p>
              </div>
            </div>

            {/* Auth Method Switcher */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setAuthTab('google')}
                className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  authTab === 'google'
                    ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Google
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('email')}
                className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  authTab === 'email'
                    ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'ar' ? 'البريد' : 'Email'}
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('phone')}
                className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  authTab === 'phone'
                    ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'ar' ? 'الهاتف' : 'Phone'}
              </button>
            </div>

            {errorMsg && (
              <div role="alert" className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {infoMsg && (
              <div className="p-3 rounded-xl border border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-300 text-xs flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{infoMsg}</span>
              </div>
            )}

            {authTab === 'google' && (
              <div className="space-y-4">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                  className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{loading ? t.common.loading : t.auth.continueGoogle}</span>
                </button>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t.auth.appleNotice}
                </p>
              </div>
            )}

            {authTab === 'email' && (
              <form onSubmit={handleEmailSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="email-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {t.auth.emailLabel}
                  </label>
                  <div className="relative">
                    <Mail className={`w-4 h-4 text-slate-400 absolute top-3 ${isRtl ? 'right-3' : 'left-3'}`} />
                    <input
                      id="email-input"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className={`w-full py-2.5 ${isRtl ? 'pr-9 pl-3' : 'pl-9 pr-3'} rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500`}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="password-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {t.auth.passwordLabel}
                  </label>
                  <input
                    id="password-input"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm transition-colors cursor-pointer"
                >
                  {loading ? t.common.loading : isRegisterMode ? t.auth.registerAction : t.auth.loginAction}
                </button>
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => setIsRegisterMode(!isRegisterMode)}
                    className="text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                  >
                    {isRegisterMode ? t.auth.loginAction : t.auth.createAccount}
                  </button>
                  <button
                    type="button"
                    onClick={handlePasswordReset}
                    className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {t.auth.forgotPassword}
                  </button>
                </div>
              </form>
            )}

            {authTab === 'phone' && (
              <form onSubmit={handlePhoneNotice} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="phone-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {t.auth.phoneLabel}
                  </label>
                  <div className="relative">
                    <Phone className={`w-4 h-4 text-slate-400 absolute top-3 ${isRtl ? 'right-3' : 'left-3'}`} />
                    <input
                      id="phone-input"
                      type="tel"
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+966 50 000 0000"
                      className={`w-full py-2.5 ${isRtl ? 'pr-9 pl-3' : 'pl-9 pr-3'} rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500`}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="otp-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {t.auth.otpCodeLabel}
                  </label>
                  <input
                    id="otp-input"
                    type="text"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="123456"
                    className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-blue-600 hover:opacity-90 text-white font-semibold text-sm transition-colors cursor-pointer"
                >
                  {t.auth.sendCode}
                </button>
              </form>
            )}

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>TOMOX Global Platform</span>
              <button
                type="button"
                onClick={onBrowsePublic}
                className="inline-flex items-center gap-1 text-violet-600 dark:text-violet-400 font-semibold hover:underline cursor-pointer"
              >
                <span>{t.auth.browsePublic}</span>
                {isRtl ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

const INTEREST_OPTIONS = [
  'الصوتيات',
  'التقنية',
  'الألعاب',
  'الثقافة',
  'التصوير',
  'الرياضة',
  'السفر',
  'الإبداع',
];

interface OnboardingWizardProps {
  uid: string;
  email: string;
  initialDisplayName: string;
  initialPhoto: string;
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  onCompleted: (profile: UserProfile, wallet: WalletState) => void;
}

export function OnboardingWizard({
  uid,
  email,
  initialDisplayName,
  initialPhoto,
  lang,
  onChangeLang,
  onCompleted,
}: OnboardingWizardProps) {
  const t = TRANSLATIONS[lang];
  const [step, setStep] = useState(1);
  const [username, setUsername] = useState(
    (email.split('@')[0] || 'tomox_user').toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 20),
  );
  const [displayName, setDisplayName] = useState(initialDisplayName || 'عضو توموكس');
  const [country, setCountry] = useState('SA');
  const [bio, setBio] = useState('');
  const [interests, setInterests] = useState<string[]>(['التقنية', 'الصوتيات']);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const toggleInterest = (item: string) => {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item].slice(0, 6),
    );
  };

  const handleFinish = async () => {
    setError(null);
    const validation = validateUsername(username);
    if (!validation.valid) {
      setError(validation.reason || t.onboarding.usernameHint);
      setStep(2);
      return;
    }
    if (!displayName.trim()) {
      setError(lang === 'ar' ? 'يرجى إدخال الاسم الظاهر.' : 'Display name is required.');
      setStep(2);
      return;
    }
    setSaving(true);
    try {
      const usernameSnap = await getDoc(doc(db, 'usernames', validation.normalized));
      if (usernameSnap.exists() && usernameSnap.data()?.uid !== uid) {
        setError(t.onboarding.usernameTaken);
        setStep(2);
        setSaving(false);
        return;
      }

      const now = new Date().toISOString();
      const lvl = getLevelFromXp(120);
      const profile: UserProfile = {
        uid,
        numericId: generateStandardNumericId(),
        username: validation.normalized,
        displayName: displayName.trim().slice(0, 80),
        bio: bio.trim().slice(0, 400),
        country,
        language: lang,
        avatarUrl: initialPhoto || '',
        coverUrl: '',
        xp: 120,
        level: lvl.level,
        tierName: lvl.tierKey,
        badges: ['عضو مؤسس'],
        interests,
        frameStyle: 'standard',
        isVerified: false,
        isSuspended: false,
        isRestricted: false,
        role: 'user',
        followersCount: 0,
        followingCount: 0,
        friendsCount: 0,
        postsCount: 0,
        giftsReceivedCount: 0,
        visibility: 'public',
        whoCanMessage: 'everyone',
        showOnlineStatus: true,
        showGiftsReceived: true,
        twoFactorEnabled: false,
        createdAt: now,
      };

      const wallet: WalletState = {
        uid,
        rechargeBalance: 0,
        availableEarnings: 0,
        pendingEarnings: 0,
        rewardsBalance: 25, // Welcome starter reward units (<= 100 rule cap)
        currency: 'TMX',
        updatedAt: now,
      };

      const batch = writeBatch(db);
      batch.set(doc(db, 'usernames', validation.normalized), { uid, createdAt: now });
      batch.set(doc(db, 'users', uid), profile);
      batch.set(doc(db, 'users', uid, 'private', 'settings'), {
        uid,
        email: auth.currentUser?.email || email || '',
        twoFactorEnabled: false,
        deactivated: false,
        blockedUids: [],
        updatedAt: now,
      });
      batch.set(doc(db, 'wallets', uid), wallet);
      await batch.commit();

      onCompleted(profile, wallet);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#060A18] flex items-center justify-center p-6">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <TomoxLogoMark size={32} />
            <h1 className="text-lg font-bold">{t.onboarding.title}</h1>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {t.onboarding.stepLabel} {step} / 3
          </span>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 text-xs">
            {error}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">{t.onboarding.chooseLang}</h2>
            <div className="grid grid-cols-3 gap-3">
              {(['ar', 'en', 'tr'] as LanguageCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeLang(code)}
                  className={`p-3 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                    lang === code
                      ? 'border-violet-500 bg-violet-500/10 text-violet-600 dark:text-violet-300'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                  }`}
                >
                  {LANGUAGE_META[code].label}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div>
              <label htmlFor="onb-username" className="block text-xs font-medium mb-1">
                {t.onboarding.chooseUsername}
              </label>
              <input
                id="onb-username"
                dir="ltr"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
              <p className="text-[11px] text-slate-500 mt-1">{t.onboarding.usernameHint}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="onb-display" className="block text-xs font-medium mb-1">
                  {t.onboarding.displayName}
                </label>
                <input
                  id="onb-display"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
              <div>
                <label htmlFor="onb-country" className="block text-xs font-medium mb-1">
                  {t.onboarding.country}
                </label>
                <select
                  id="onb-country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                >
                  <option value="SA">Saudi Arabia</option>
                  <option value="AE">UAE</option>
                  <option value="EG">Egypt</option>
                  <option value="JO">Jordan</option>
                  <option value="TR">Turkey</option>
                  <option value="GB">United Kingdom</option>
                  <option value="US">United States</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="onb-bio" className="block text-xs font-medium mb-1">
                {t.onboarding.bio}
              </label>
              <textarea
                id="onb-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">{t.onboarding.interests}</h2>
            <div className="flex flex-wrap gap-2">
              {INTEREST_OPTIONS.map((item) => {
                const active = interests.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleInterest(item)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'border-violet-500 bg-violet-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              {t.onboarding.back}
            </button>
          ) : (
            <div />
          )}
          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
            >
              {t.onboarding.next}
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleFinish}
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? t.common.loading : t.onboarding.finish}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
