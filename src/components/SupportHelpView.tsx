import React, { useState } from 'react';
import { Headphones, HelpCircle, Search, Send, CheckCircle2, Bot } from 'lucide-react';
import { TRANSLATIONS, formatLocalizedDate } from '../i18n/index.ts';
import type { LanguageCode, SupportTicket, UserProfile } from '../types/tomox.ts';

interface SupportHelpViewProps {
  lang: LanguageCode;
  currentUser: UserProfile | null;
  tickets: SupportTicket[];
  onSubmitTicket: (payload: {
    category: SupportTicket['category'];
    subject: string;
    message: string;
  }) => Promise<void>;
  onOpenAssistant?: () => void;
}

export function SupportHelpView({
  lang,
  currentUser,
  tickets,
  onSubmitTicket,
  onOpenAssistant,
}: SupportHelpViewProps) {
  const t = TRANSLATIONS[lang];
  const [faqSearch, setFaqSearch] = useState('');
  const [category, setCategory] = useState<SupportTicket['category']>('account');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedOk, setSubmittedOk] = useState(false);

  const faqs =
    lang === 'ar'
      ? [
          {
            q: 'كيف يتم احتساب شحن العملات بالجنيه المصري؟',
            a: 'السعر الرسمي الأساسي هو 1000 عملة مقابل 100 جنيه مصري (0.10 جنيه لكل عملة) بدون أي رسوم أو ضرائب مخفية، ويُحدَّد السعر رسمياً من إدارة المنصة.',
          },
          {
            q: 'متى تُضاف العملات إلى رصيدي بعد الشحن؟',
            a: 'لا تُضاف العملات قبل تأكيد الدفع الحقيقي من مزود الدفع المرتبط بالخادم. الطلبات غير المكتملة تبقى بحالة «بانتظار الدفع».',
          },
          {
            q: 'كيف يعمل نظام شارات المستويات (LV 1–14)؟',
            a: 'المجموعة الأولى (LV 1–14) تستخدم هوية لونية موحدة مع تدرج واضح في النجوم والجواهر والأجنحة كلما ارتفع مستواك عبر التفاعل والمهام.',
          },
          {
            q: 'كيف يتم ترتيب العائلات أسبوعياً بشكل عادل؟',
            a: 'يجمع الترتيب بين الأعضاء النشطين، التفاعل الحقيقي، المهام، الفعاليات، ونسبة مقيدة من الهدايا مع فحص آلي يمنع الاحتكار.',
          },
        ]
      : [
          {
            q: 'How is TOMOX Coin top-up priced in EGP?',
            a: 'The official base rate is 1000 Coins = 100 EGP (0.10 EGP per coin) with zero hidden fees or taxes.',
          },
          {
            q: 'When are purchased coins credited to my wallet?',
            a: 'Coins are credited strictly after verified server-side payment confirmation from the configured payment gateway.',
          },
          {
            q: 'How do Level Badges (LV 1–14) work?',
            a: 'Group 1 (LV 1–14) shares a cohesive blue metallic identity while progressively adding stars, crown gems, and wings as your XP grows.',
          },
          {
            q: 'How are weekly family rankings calculated fairly?',
            a: 'Rankings combine weekly active members, authentic engagement, missions, events, and a capped gift share with anti-manipulation protection.',
          },
        ];

  const filteredFaqs = faqs.filter(
    (item) =>
      !faqSearch.trim() ||
      item.q.toLowerCase().includes(faqSearch.toLowerCase()) ||
      item.a.toLowerCase().includes(faqSearch.toLowerCase()),
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    setSubmitting(true);
    setSubmittedOk(false);
    try {
      await onSubmitTicket({
        category,
        subject: subject.trim(),
        message: message.trim(),
      });
      setSubject('');
      setMessage('');
      setSubmittedOk(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 flex items-center justify-between gap-4 flex-wrap">
        <div className="space-y-1.5">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Headphones className="w-5 h-5 text-violet-500" />
            <span>{t.support.title}</span>
          </h1>
          <p className="text-xs text-slate-500">
            {lang === 'ar'
              ? 'ابحث في مركز المساعدة، اسأل المساعد الذكي، أو افتح تذكرة دعم لمتابعتها مع فريق الإدارة.'
              : 'Search the Help Center, ask TOMOX AI Assistant, or submit a support ticket.'}
          </p>
        </div>
        {onOpenAssistant && (
          <button
            type="button"
            onClick={onOpenAssistant}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Bot className="w-4 h-4" />
            <span>{t.assistant.title}</span>
          </button>
        )}
      </div>

      {/* Help Center FAQs */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4">
        <h2 className="text-base font-bold flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-cyan-500" />
          <span>{t.support.faqTitle}</span>
        </h2>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
          <input
            type="search"
            value={faqSearch}
            onChange={(e) => setFaqSearch(e.target.value)}
            placeholder={t.common.search}
            className="w-full py-2.5 ps-9 pe-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
          />
        </div>

        <div className="space-y-2.5">
          {filteredFaqs.map((item, idx) => (
            <div key={idx} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 space-y-1">
              <div className="text-sm font-bold">{item.q}</div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Open Support Ticket */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3 text-xs"
        >
          <h2 className="text-base font-bold">{t.support.newTicket}</h2>

          {submittedOk && (
            <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-500 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تم استلام التذكرة بنجاح.' : 'Support ticket submitted.'}</span>
            </div>
          )}

          <div>
            <label className="block font-semibold mb-1">{t.explore.categories}</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as SupportTicket['category'])}
              className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            >
              <option value="account">{lang === 'ar' ? 'الحساب والملف الشخصي' : 'Account & Profile'}</option>
              <option value="payments">{lang === 'ar' ? 'المحفظة وشحن العملات' : 'Payments & Recharge'}</option>
              <option value="gifts">{lang === 'ar' ? 'الهدايا' : 'Digital Gifts'}</option>
              <option value="families">{lang === 'ar' ? 'العائلات والترتيب' : 'Families & Rankings'}</option>
              <option value="safety">{lang === 'ar' ? 'الأمان والبلاغات' : 'Safety & Moderation'}</option>
              <option value="technical">{lang === 'ar' ? 'مشكلة تقنية' : 'Technical Issue'}</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1">{t.support.subject}</label>
            <input
              required
              minLength={3}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">{t.support.message}</label>
            <textarea
              required
              minLength={6}
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !currentUser}
            className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submitting ? t.common.loading : t.support.submitTicket}</span>
          </button>
        </form>

        <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3">
          <h2 className="text-base font-bold">{t.support.ticketsTitle}</h2>
          {tickets.length === 0 ? (
            <p className="text-xs text-slate-500">{t.common.noData}</p>
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {tickets.map((tk) => (
                <div key={tk.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">{tk.subject}</span>
                    <span className="font-mono text-violet-500">{tk.status}</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{tk.message}</p>
                  {tk.adminReply && (
                    <div className="p-2 rounded-lg bg-violet-500/10 border border-violet-500/30 text-violet-400">
                      <strong>{lang === 'ar' ? 'رد الدعم:' : 'Support Reply:'}</strong> {tk.adminReply}
                    </div>
                  )}
                  <div className="text-[11px] text-slate-400">{formatLocalizedDate(tk.createdAt, lang)}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
