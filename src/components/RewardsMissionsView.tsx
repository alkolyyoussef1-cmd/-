import React from 'react';
import { Award, CheckCircle2, Coins, Trophy } from 'lucide-react';
import { TRANSLATIONS, formatLocalizedNumber } from '../i18n/index.ts';
import { MAX_LEVEL, getLevelFromXp } from '../lib/tomoxEngine.ts';
import type { LanguageCode, MissionItem, UserProfile } from '../types/tomox.ts';
import { LevelTierBadge } from './TomoxArtwork.tsx';

interface RewardsMissionsViewProps {
  lang: LanguageCode;
  currentUser: UserProfile | null;
  missions: MissionItem[];
  claimedMissionIds: string[];
  onClaimMission: (mission: MissionItem) => Promise<void>;
}

export function RewardsMissionsView({
  lang,
  currentUser,
  missions,
  claimedMissionIds,
  onClaimMission,
}: RewardsMissionsViewProps) {
  const t = TRANSLATIONS[lang];
  const levelInfo = getLevelFromXp(currentUser?.xp ?? 0);

  return (
    <div className="space-y-6">
      {/* Level 1-530 Progression Card */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-6 space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="text-xs text-slate-500">{t.missions.levelTitle} (1–{MAX_LEVEL})</div>
            <div className="flex items-center gap-3 mt-1">
              <h1 className="text-2xl font-extrabold font-mono tabular-nums">
                {t.common.level} {levelInfo.level}
              </h1>
              <LevelTierBadge level={levelInfo.level} />
            </div>
          </div>
          <div className="text-end">
            <div className="text-xs text-slate-500">{t.missions.xpProgress}</div>
            <div className="text-sm font-mono tabular-nums font-bold">
              {formatLocalizedNumber(levelInfo.xpIntoCurrentLevel, lang)} / {formatLocalizedNumber(levelInfo.xpRequiredForNextLevel, lang)} XP
            </div>
          </div>
        </div>

        <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-900 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-violet-600 to-cyan-500 transition-all"
            style={{ width: `${levelInfo.progressPercent}%` }}
          />
        </div>

        <div className="pt-2 space-y-2">
          <div className="text-xs font-semibold text-slate-500">{t.missions.unlockedBenefits}</div>
          <div className="flex flex-wrap gap-2">
            {levelInfo.unlockedBenefits.map((b, i) => (
              <span key={i} className="text-xs px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900">
                {b}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Missions List */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Award className="w-5 h-5 text-violet-500" />
          <span>{t.missions.title}</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {missions.map((mission) => {
            const isClaimed = claimedMissionIds.includes(mission.id);
            const title = lang === 'ar' ? mission.titleAr : lang === 'tr' ? mission.titleTr : mission.titleEn;
            const desc = lang === 'ar' ? mission.descriptionAr : mission.descriptionEn;
            return (
              <div
                key={mission.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="text-xs text-violet-600 dark:text-violet-400 font-semibold">
                    {t.missions.periods[mission.period]}
                  </div>
                  <h3 className="font-bold text-sm">{title}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{desc}</p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-xs font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-amber-500" />
                    <span>+{mission.rewardUnits} {t.common.units} · +{mission.xpReward} XP</span>
                  </div>
                  {isClaimed ? (
                    <span className="text-xs font-semibold text-emerald-500 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" />
                      {t.missions.claimed}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onClaimMission(mission)}
                      className="px-3.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      {t.missions.claimReward}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Competitions Summary */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3">
        <h2 className="text-base font-bold flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-500" />
          <span>{t.missions.competitions}</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900">
            <div className="font-bold">{t.families.periods.daily}</div>
            <p className="text-slate-500 mt-1">
              {lang === 'ar'
                ? 'أوسمة التفاعل اليومي وتحدي الغرف الصوتية.'
                : 'Daily engagement badges and voice room participation.'}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900">
            <div className="font-bold">{t.families.periods.weekly}</div>
            <p className="text-slate-500 mt-1">
              {lang === 'ar'
                ? 'ترتيب أفضل 20 عائلة وكأس المساهمين الموثق.'
                : 'Top 20 weekly families leaderboard and contributor trophies.'}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900">
            <div className="font-bold">{t.families.periods.monthly}</div>
            <p className="text-slate-500 mt-1">
              {lang === 'ar'
                ? 'إطارات مخصصة وهدايا تذكارية باسم الفائز أو شعار العائلة.'
                : 'Custom profile frames and personalized family crest emblems.'}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
