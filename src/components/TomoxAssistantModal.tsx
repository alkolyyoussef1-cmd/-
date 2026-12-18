import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/index.ts';
import type { LanguageCode } from '../types/tomox.ts';

interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface TomoxAssistantModalProps {
  lang: LanguageCode;
  onClose: () => void;
}

function formatCleanAssistantText(raw: string): string {
  return raw
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/^\s*\*\s+/gm, '• ')
    .trim();
}

export function TomoxAssistantModal({ lang, onClose }: TomoxAssistantModalProps) {
  const t = TRANSLATIONS[lang];
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: t.assistant.welcome,
    },
  ]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading]);

  const starterPrompts =
    lang === 'ar'
      ? [
          'كيف أشحن العملات أو أسحب الأرباح؟',
          'كيف أضيف مشرفين أو أغير خلفية الغرفة الصوتية؟',
          'كيف تعمل شارات المستويات والرسائل الصوتية؟',
        ]
      : lang === 'tr'
        ? [
            'Nasıl jeton yüklerim veya çekim talebi açarım?',
            'Ses odasına nasıl yönetici eklenir?',
            'Seviye rozetleri ve sesli mesaj nasıl açılır?',
          ]
        : [
            'How do I recharge coins or withdraw earnings?',
            'How do I add room admins and change room background?',
            'How do level badges and voice notes unlock?',
          ];

  const sendQuestion = async (questionText: string) => {
    const clean = questionText.trim();
    if (!clean || loading) return;

    const userEntry: AssistantMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: clean,
    };
    const nextMessages = [...messages, userEntry];
    setMessages(nextMessages);
    setDraft('');
    setLoading(true);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: clean,
          lang,
          history: nextMessages
            .filter((m) => m.id !== 'welcome')
            .slice(-6)
            .map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      clearTimeout(timeoutId);
      const rawText = await res.text();
      let data: { reply?: string; error?: string } = {};
      try {
        data = JSON.parse(rawText) as { reply?: string; error?: string };
      } catch {
        data = {};
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text:
            data.reply ||
            data.error ||
            (lang === 'ar'
              ? 'أهلاً بك في خدمة عملاء TOMOX! يمكنك أيضاً فتح تذكرة دعم فني وسنرد عليك فوراً.'
              : 'Welcome to TOMOX Support! Please try your question again or open a support ticket.'),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text:
            lang === 'ar'
              ? 'تعذر الاتصال بخادم المساعد الذكي. تأكد من اتصالك وحاول مجدداً.'
              : 'Network error reaching the AI assistant.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.assistant.title}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg h-[82vh] sm:h-[600px] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-gradient-to-r from-violet-600/15 via-blue-600/10 to-cyan-500/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 text-white flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-sm truncate flex items-center gap-1.5">
                <span>{t.assistant.title}</span>
                <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {t.assistant.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={onClose}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div ref={scrollRef} className="flex-1 p-4 space-y-3 overflow-y-auto">
          {messages.map((m) => (
            <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-violet-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200/70 dark:border-slate-800'
                }`}
              >
                {m.role === 'assistant' ? formatCleanAssistantText(m.text) : m.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-900 text-xs text-slate-500">
                {t.assistant.thinking}
              </div>
            </div>
          )}
        </div>

        {messages.length <= 2 && (
          <div className="px-4 pb-2 flex flex-wrap items-center gap-1.5">
            {starterPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendQuestion(prompt)}
                className="px-3 py-1.5 rounded-xl border border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-300 text-[11px] font-medium text-start hover:bg-violet-500/20 cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(draft);
          }}
          className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t.assistant.placeholder}
            className="flex-1 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm"
          />
          <button
            type="submit"
            disabled={loading || !draft.trim()}
            className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{t.assistant.send}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
