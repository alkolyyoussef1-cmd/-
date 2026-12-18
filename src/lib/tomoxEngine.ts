import type {
  CustomTitleStyle,
  LevelTierRule,
  PostFilterPreset,
  PostItem,
  PresetBadgeDefinition,
  SpecialIdStyle,
  UserInterestProfile,
  WithdrawalStatus,
} from '../types/tomox.ts';

export const MIN_LEVEL = 1;
export const MAX_LEVEL = 1000;
export const MIN_COMMISSION_PERCENT = 10;
export const MAX_COMMISSION_PERCENT = 15;
export const DEFAULT_EGP_PER_1000_COINS = 100;
export const DEFAULT_GIFT_XP_PER_1000 = 50;

export interface LevelProgressInfo {
  level: number;
  tierKey: 'novice' | 'explorer' | 'vanguard' | 'sovereign' | 'legend';
  currentXp: number;
  xpIntoCurrentLevel: number;
  xpRequiredForNextLevel: number;
  progressPercent: number;
  unlockedBenefits: string[];
}

export interface LevelBadgePalette {
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  bgDeep: string;
  rimStart: string;
  rimMid: string;
  rimEnd: string;
  gemColor: string;
  starColor: string;
  groupTitleAr: string;
  groupTitleEn: string;
}

export interface LevelBadgeSpec {
  level: number;
  groupIndex: number;
  isGroupOne: boolean; // LV 1..14
  starCount: number; // 1..5 progressive stars on right
  crownGems: number; // 1..4 progressive gems in crown
  wingTier: 0 | 1 | 2 | 3 | 4; // Progressive metallic side wings up to LV 1000
  hasCrystalDiamond: boolean; // Faceted crystal diamond unlocked at LV 100+
  rimDetailLevel: 1 | 2 | 3 | 4; // Rim bevel & accent progression
  accentSparkle: boolean;
  palette: LevelBadgePalette;
}

export const LEVEL_TIER_GROUPS: Array<{
  groupIndex: number;
  minLevel: number;
  maxLevel: number;
  palette: LevelBadgePalette;
}> = [
  {
    groupIndex: 1,
    minLevel: 1,
    maxLevel: 14,
    palette: {
      bgStart: '#08163F',
      bgMid: '#123C96',
      bgEnd: '#1D4ED8',
      bgDeep: '#0D286B',
      rimStart: '#93C5FD',
      rimMid: '#38BDF8',
      rimEnd: '#E0F2FE',
      gemColor: '#38BDF8',
      starColor: '#E0F2FE',
      groupTitleAr: 'المجموعة الأولى — الياقوت الأزرق (LV 1–14)',
      groupTitleEn: 'Group 1 — Royal Cobalt (LV 1–14)',
    },
  },
  {
    groupIndex: 2,
    minLevel: 15,
    maxLevel: 29,
    palette: {
      bgStart: '#2A0845',
      bgMid: '#6D28D9',
      bgEnd: '#C026D3',
      bgDeep: '#1E1B4B',
      rimStart: '#FDE68A',
      rimMid: '#F59E0B',
      rimEnd: '#E0E7FF',
      gemColor: '#38BDF8',
      starColor: '#FDE68A',
      groupTitleAr: 'المجموعة الثانية — التاج الذهبي (LV 15–29)',
      groupTitleEn: 'Group 2 — Sovereign Crown (LV 15–29)',
    },
  },
  {
    groupIndex: 3,
    minLevel: 30,
    maxLevel: 39,
    palette: {
      bgStart: '#052E2B',
      bgMid: '#0F766E',
      bgEnd: '#0D9488',
      bgDeep: '#042F2E',
      rimStart: '#5EEAD4',
      rimMid: '#2DD4BF',
      rimEnd: '#CCFBF1',
      gemColor: '#2DD4BF',
      starColor: '#CCFBF1',
      groupTitleAr: 'المجموعة الثالثة — الزمرد السيان (LV 30–39)',
      groupTitleEn: 'Group 3 — Radiant Emerald (LV 30–39)',
    },
  },
  {
    groupIndex: 4,
    minLevel: 40,
    maxLevel: 49,
    palette: {
      bgStart: '#451A03',
      bgMid: '#B45309',
      bgEnd: '#D97706',
      bgDeep: '#78350F',
      rimStart: '#FDE68A',
      rimMid: '#F59E0B',
      rimEnd: '#FEF3C7',
      gemColor: '#FBBF24',
      starColor: '#FEF3C7',
      groupTitleAr: 'المجموعة الرابعة — الذهب الشمسي (LV 40–49)',
      groupTitleEn: 'Group 4 — Solar Gold (LV 40–49)',
    },
  },
  {
    groupIndex: 5,
    minLevel: 50,
    maxLevel: 59,
    palette: {
      bgStart: '#4C0519',
      bgMid: '#BE123C',
      bgEnd: '#E11D48',
      bgDeep: '#881337',
      rimStart: '#FDA4AF',
      rimMid: '#FB7185',
      rimEnd: '#FFE4E6',
      gemColor: '#FB7185',
      starColor: '#FFE4E6',
      groupTitleAr: 'المجموعة الخامسة — العنقاء القرمزية (LV 50–59)',
      groupTitleEn: 'Group 5 — Crimson Phoenix (LV 50–59)',
    },
  },
  {
    groupIndex: 6,
    minLevel: 60,
    maxLevel: 99,
    palette: {
      bgStart: '#111827',
      bgMid: '#374151',
      bgEnd: '#92400E',
      bgDeep: '#030712',
      rimStart: '#FCD34D',
      rimMid: '#F59E0B',
      rimEnd: '#FEF9C3',
      gemColor: '#FBBF24',
      starColor: '#FEF9C3',
      groupTitleAr: 'المجموعة السادسة — الأوبسيديان الذهبي (LV 60–99)',
      groupTitleEn: 'Group 6 — Obsidian Gold (LV 60–99)',
    },
  },
  {
    groupIndex: 7,
    minLevel: 100,
    maxLevel: 199,
    palette: {
      bgStart: '#082F49',
      bgMid: '#0284C7',
      bgEnd: '#06B6D4',
      bgDeep: '#0C4A6E',
      rimStart: '#7DD3FC',
      rimMid: '#22D3EE',
      rimEnd: '#ECFEFF',
      gemColor: '#22D3EE',
      starColor: '#ECFEFF',
      groupTitleAr: 'المجموعة السابعة — الكريستال السماوي (LV 100–199)',
      groupTitleEn: 'Group 7 — Crystal Aurora (LV 100–199)',
    },
  },
  {
    groupIndex: 8,
    minLevel: 200,
    maxLevel: 299,
    palette: {
      bgStart: '#1E293B',
      bgMid: '#475569',
      bgEnd: '#38BDF8',
      bgDeep: '#0F172A',
      rimStart: '#E2E8F0',
      rimMid: '#38BDF8',
      rimEnd: '#FFFFFF',
      gemColor: '#38BDF8',
      starColor: '#FFFFFF',
      groupTitleAr: 'المجموعة الثامنة — البلاتين السيادي (LV 200–299)',
      groupTitleEn: 'Group 8 — Sovereign Platinum (LV 200–299)',
    },
  },
  {
    groupIndex: 9,
    minLevel: 300,
    maxLevel: 399,
    palette: {
      bgStart: '#2E1065',
      bgMid: '#6D28D9',
      bgEnd: '#4338CA',
      bgDeep: '#1E1B4B',
      rimStart: '#DDD6FE',
      rimMid: '#A855F7',
      rimEnd: '#FFFFFF',
      gemColor: '#E879F9',
      starColor: '#F3E8FF',
      groupTitleAr: 'المجموعة التاسعة — أجنحة الكون البنفسجية (LV 300–399)',
      groupTitleEn: 'Group 9 — Cosmic Violet Wings (LV 300–399)',
    },
  },
  {
    groupIndex: 10,
    minLevel: 400,
    maxLevel: 499,
    palette: {
      bgStart: '#422006',
      bgMid: '#B45309',
      bgEnd: '#F59E0B',
      bgDeep: '#1C1917',
      rimStart: '#FEF08A',
      rimMid: '#FBBF24',
      rimEnd: '#FFFFFF',
      gemColor: '#FDE047',
      starColor: '#FEF9C3',
      groupTitleAr: 'المجموعة العاشرة — أجنحة الذهب الملكية (LV 400–499)',
      groupTitleEn: 'Group 10 — Solaris Golden Wings (LV 400–499)',
    },
  },
  {
    groupIndex: 11,
    minLevel: 500,
    maxLevel: 699,
    palette: {
      bgStart: '#0C1938',
      bgMid: '#1D4ED8',
      bgEnd: '#06B6D4',
      bgDeep: '#04122B',
      rimStart: '#BAE6FD',
      rimMid: '#38BDF8',
      rimEnd: '#FFFFFF',
      gemColor: '#67E8F9',
      starColor: '#ECFEFF',
      groupTitleAr: 'المجموعة الحادية عشرة — الأجنحة السماوية الخالدة (LV 500–699)',
      groupTitleEn: 'Group 11 — Azure Celestial Wings (LV 500–699)',
    },
  },
  {
    groupIndex: 12,
    minLevel: 700,
    maxLevel: 899,
    palette: {
      bgStart: '#3B0764',
      bgMid: '#7E22CE',
      bgEnd: '#EC4899',
      bgDeep: '#1E0536',
      rimStart: '#FDE68A',
      rimMid: '#C084FC',
      rimEnd: '#FDF4FF',
      gemColor: '#F472B6',
      starColor: '#FEF9C3',
      groupTitleAr: 'المجموعة الثانية عشرة — السيادة الأرجوانية (LV 700–899)',
      groupTitleEn: 'Group 12 — Imperial Amethyst Wings (LV 700–899)',
    },
  },
  {
    groupIndex: 13,
    minLevel: 900,
    maxLevel: 1000,
    palette: {
      bgStart: '#180B04',
      bgMid: '#9A3412',
      bgEnd: '#F59E0B',
      bgDeep: '#451A03',
      rimStart: '#FEF08A',
      rimMid: '#FBBF24',
      rimEnd: '#FFFFFF',
      gemColor: '#FEF08A',
      starColor: '#FFFFFF',
      groupTitleAr: 'المجموعة الثالثة عشرة — القمة الذهبية المطلقة (LV 900–1000)',
      groupTitleEn: 'Group 13 — Supreme Molten Gold (LV 900–1000)',
    },
  },
];

/**
 * Deterministic progression specification for ALL Level Badges (LV 1-1000)
 * inspired by imo / Douyin horizontal metallic badges.
 */
export function getLevelBadgeSpec(level: number, customTiers?: LevelTierRule[]): LevelBadgeSpec {
  const safeLevel = Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, Math.floor(Number.isFinite(level) ? level : 1)));
  const group =
    LEVEL_TIER_GROUPS.find((g) => safeLevel >= g.minLevel && safeLevel <= g.maxLevel) ||
    LEVEL_TIER_GROUPS[LEVEL_TIER_GROUPS.length - 1];

  const customRule = customTiers?.find((t) => safeLevel >= t.minLevel && safeLevel <= t.maxLevel);
  const palette: LevelBadgePalette = customRule
    ? {
        ...group.palette,
        bgStart: customRule.primaryHex,
        bgMid: customRule.secondaryHex,
        bgEnd: customRule.primaryHex,
        bgDeep: customRule.primaryHex,
        rimStart: customRule.accentHex,
        rimMid: customRule.accentHex,
        rimEnd: '#FFFFFF',
        gemColor: customRule.accentHex,
        groupTitleAr: `${customRule.nameAr} (LV ${customRule.minLevel}–${customRule.maxLevel})`,
        groupTitleEn: `${customRule.nameEn} (LV ${customRule.minLevel}–${customRule.maxLevel})`,
      }
    : group.palette;

  const isGroupOne = safeLevel >= 1 && safeLevel <= 14;
  const groupSpan = Math.max(1, group.maxLevel - group.minLevel);
  const ratio = (safeLevel - group.minLevel) / groupSpan;

  let starCount = 1;
  let wingTier: 0 | 1 | 2 | 3 | 4 = 0;
  let crownGems = 1;
  let rimDetailLevel: 1 | 2 | 3 | 4 = 1;

  if (isGroupOne) {
    if (safeLevel >= 2 && safeLevel <= 3) starCount = 2;
    else if (safeLevel >= 4 && safeLevel <= 7) starCount = 3;
    else if (safeLevel >= 8 && safeLevel <= 11) starCount = 4;
    else if (safeLevel >= 12) starCount = 5;

    if (safeLevel >= 5 && safeLevel <= 8) wingTier = 1;
    else if (safeLevel >= 9 && safeLevel <= 11) wingTier = 2;
    else if (safeLevel >= 12) wingTier = 3;

    if (safeLevel >= 4 && safeLevel <= 7) crownGems = 2;
    else if (safeLevel >= 8 && safeLevel <= 11) crownGems = 3;
    else if (safeLevel >= 12) crownGems = 4;

    if (safeLevel >= 4 && safeLevel <= 7) rimDetailLevel = 2;
    else if (safeLevel >= 8 && safeLevel <= 11) rimDetailLevel = 3;
    else if (safeLevel >= 12) rimDetailLevel = 4;
  } else {
    starCount = Math.min(5, Math.max(1, Math.floor(ratio * 4) + 2));
    if (safeLevel >= 300) {
      wingTier = 4;
    } else if (safeLevel >= 100) {
      wingTier = 3;
    } else {
      wingTier = (group.groupIndex >= 5 ? Math.min(3, Math.floor(ratio * 2) + 2) : Math.min(3, Math.floor(ratio * 3) + 1)) as
        | 0
        | 1
        | 2
        | 3
        | 4;
    }
    crownGems = Math.min(4, Math.max(2, Math.floor(ratio * 3) + 2));
    rimDetailLevel = (group.groupIndex >= 4 ? Math.min(4, Math.floor(ratio * 2) + 3) : Math.min(4, Math.floor(ratio * 3) + 2)) as
      | 1
      | 2
      | 3
      | 4;
  }

  return {
    level: safeLevel,
    groupIndex: group.groupIndex,
    isGroupOne,
    starCount,
    crownGems,
    wingTier,
    hasCrystalDiamond: safeLevel >= 100,
    rimDetailLevel,
    accentSparkle: isGroupOne ? safeLevel >= 6 : true,
    palette,
  };
}

export interface CoinTopupCalculation {
  coinsAmount: number;
  ratePer1000: number;
  egpPerCoin: number;
  subtotalEgp: number;
  hiddenFeesEgp: number;
  totalEgp: number;
}

/**
 * Pure EGP top-up pricing calculator.
 * Default base rate: 1000 coins = 100 EGP (0.10 EGP per coin), zero hidden fees or taxes.
 */
export function calculateCoinsToEgp(
  coinsAmount: number,
  ratePer1000: number = DEFAULT_EGP_PER_1000_COINS,
): CoinTopupCalculation {
  const safeCoins = Math.max(0, Math.floor(Number.isFinite(coinsAmount) ? coinsAmount : 0));
  const safeRate = Math.max(1, Number.isFinite(ratePer1000) ? ratePer1000 : DEFAULT_EGP_PER_1000_COINS);
  const egpPerCoin = Math.round((safeRate / 1000) * 10000) / 10000;
  const totalEgp = Math.round(((safeCoins * safeRate) / 1000) * 100) / 100;
  return {
    coinsAmount: safeCoins,
    ratePer1000: safeRate,
    egpPerCoin,
    subtotalEgp: totalEgp,
    hiddenFeesEgp: 0,
    totalEgp,
  };
}

/**
 * XP required solely to advance FROM `level` TO `level + 1`.
 * - LV 1 -> LV 2: 100 XP
 * - LV 2 -> LV 3: 500 XP
 * - Every level afterwards grows progressively harder:
 *   step(l) = 100 + 300*(l-1) + 100*(l-1)^2
 */
export function xpStepForNextLevel(level: number): number {
  const l = Math.max(MIN_LEVEL, Math.min(MAX_LEVEL - 1, Math.floor(level)));
  const d = l - 1;
  return 100 + 300 * d + 100 * d * d;
}

/**
 * Cumulative XP required to reach `level`:
 * - LV 1: 0 XP
 * - LV 2: 100 XP
 * - LV 3: 600 XP (+500 XP)
 * - LV 4: 1700 XP (+1100 XP)
 */
export function totalXpForLevel(level: number): number {
  const clamped = Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, Math.floor(level)));
  if (clamped <= 1) return 0;
  const n = clamped - 1;
  // Exact closed-form sum of (100 + 300*d + 100*d^2) for d = 0..n-1
  return 100 * n + 150 * n * (n - 1) + Math.round((100 * (n - 1) * n * (2 * n - 1)) / 6);
}

/**
 * Calculates XP awarded for throwing/sending gifts:
 * Every 1000 gift units sent grants 50 XP (default) with carry-over across sends.
 */
export function calculateGiftSendXp(
  prevProgressUnits: number,
  sentGiftUnits: number,
  xpPer1000: number = DEFAULT_GIFT_XP_PER_1000,
): {
  xpAwarded: number;
  nextProgressUnits: number;
  unitsToNextBonus: number;
  completedThousands: number;
} {
  const safePrev = Math.max(0, Math.floor(Number.isFinite(prevProgressUnits) ? prevProgressUnits : 0));
  const safeSent = Math.max(0, Math.floor(Number.isFinite(sentGiftUnits) ? sentGiftUnits : 0));
  const safeXpPer1000 = Math.max(1, Math.floor(Number.isFinite(xpPer1000) ? xpPer1000 : DEFAULT_GIFT_XP_PER_1000));

  const combined = safePrev + safeSent;
  const completedThousands = Math.floor(combined / 1000);
  const nextProgressUnits = combined % 1000;
  const xpAwarded = completedThousands * safeXpPer1000;
  return {
    xpAwarded,
    nextProgressUnits,
    unitsToNextBonus: 1000 - nextProgressUnits,
    completedThousands,
  };
}

export function getLevelFromXp(xp: number): LevelProgressInfo {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  let low = MIN_LEVEL;
  let high = MAX_LEVEL;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (totalXpForLevel(mid) <= safeXp) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }

  const level = low;
  const currentThreshold = totalXpForLevel(level);
  const nextThreshold = level < MAX_LEVEL ? totalXpForLevel(level + 1) : currentThreshold;
  const span = Math.max(1, nextThreshold - currentThreshold);
  const xpIntoCurrentLevel = safeXp - currentThreshold;
  const progressPercent = level >= MAX_LEVEL ? 100 : Math.min(100, Math.round((xpIntoCurrentLevel / span) * 100));

  let tierKey: LevelProgressInfo['tierKey'] = 'novice';
  if (level >= 400) tierKey = 'legend';
  else if (level >= 200) tierKey = 'sovereign';
  else if (level >= 100) tierKey = 'vanguard';
  else if (level >= 30) tierKey = 'explorer';

  const unlockedBenefits: string[] = ['Standard Profile Frame'];
  if (level >= 10) unlockedBenefits.push('Voice Room Priority Seat Request');
  if (level >= 15) unlockedBenefits.push('Sovereign Crown Crest');
  if (level >= 30) unlockedBenefits.push('Radiant Emerald Crest');
  if (level >= 50) unlockedBenefits.push('Crimson Phoenix Wings');
  if (level >= 100) unlockedBenefits.push('Faceted Crystal Diamond');
  if (level >= 300) unlockedBenefits.push('Cosmic Violet Wings');
  if (level >= 500) unlockedBenefits.push('Azure Celestial Wings');
  if (level >= 900) unlockedBenefits.push('Supreme Molten Gold (LV 1000)');

  return {
    level,
    tierKey,
    currentXp: safeXp,
    xpIntoCurrentLevel,
    xpRequiredForNextLevel: level >= MAX_LEVEL ? 0 : span,
    progressPercent,
    unlockedBenefits,
  };
}

export interface CommissionSplit {
  grossUnits: number;
  commissionRatePercent: number;
  commissionUnits: number;
  recipientNetUnits: number;
}

export function calculateGiftCommission(
  unitPrice: number,
  quantity: number,
  commissionRatePercent: number,
): CommissionSplit {
  const safePrice = Math.max(1, Math.floor(unitPrice));
  const safeQty = Math.max(1, Math.min(10000, Math.floor(quantity)));
  const safeRate = Math.max(0, Math.min(30, Number(commissionRatePercent) || 12));

  const grossUnits = safePrice * safeQty;
  const commissionUnits = Math.round((grossUnits * safeRate) / 100);
  const recipientNetUnits = Math.max(0, grossUnits - commissionUnits);

  return {
    grossUnits,
    commissionRatePercent: safeRate,
    commissionUnits,
    recipientNetUnits,
  };
}

export interface FamilyActivityMetrics {
  activeMembersWeekly: number;
  genuinePostsAndComments: number;
  completedMissionsCount: number;
  communityEventsCount: number;
  verifiedAchievementsCount: number;
  eligibleGiftUnits: number;
  suspiciousBurstPenalty: number;
}

export function calculateBalancedFamilyScore(metrics: FamilyActivityMetrics): number {
  const activityScore = Math.max(0, metrics.activeMembersWeekly) * 18;
  const engagementScore = Math.max(0, metrics.genuinePostsAndComments) * 6;
  const missionScore = Math.max(0, metrics.completedMissionsCount) * 45;
  const communityScore = Math.max(0, metrics.communityEventsCount) * 60;
  const achievementScore = Math.max(0, metrics.verifiedAchievementsCount) * 80;

  const nonFinancialTotal =
    activityScore + engagementScore + missionScore + communityScore + achievementScore;

  const rawGiftScore = Math.floor(Math.sqrt(Math.max(0, metrics.eligibleGiftUnits)) * 12);
  const maxAllowedGiftScore = Math.max(150, Math.floor(nonFinancialTotal * 0.45));
  const cappedGiftScore = Math.min(rawGiftScore, maxAllowedGiftScore);

  const penalty = Math.max(0, metrics.suspiciousBurstPenalty);
  return Math.max(0, nonFinancialTotal + cappedGiftScore - penalty);
}

const VALID_WITHDRAWAL_TRANSITIONS: Record<WithdrawalStatus, WithdrawalStatus[]> = {
  submitted: ['under_review', 'approved', 'rejected', 'cancelled'],
  under_review: ['approved', 'rejected', 'cancelled'],
  approved: ['processing', 'paid', 'rejected'],
  processing: ['paid', 'rejected'],
  paid: [],
  rejected: [],
  cancelled: [],
};

export function canTransitionWithdrawalStatus(
  from: WithdrawalStatus,
  to: WithdrawalStatus,
): boolean {
  return VALID_WITHDRAWAL_TRANSITIONS[from]?.includes(to) ?? false;
}

export function calculateWithdrawalAmounts(
  requestedUnits: number,
  feePercent: number,
): { amountUnits: number; feeUnits: number; netUnits: number } {
  const amountUnits = Math.max(0, Math.floor(requestedUnits));
  const clampedFee = Math.max(0, Math.min(20, feePercent));
  const feeUnits = Math.round((amountUnits * clampedFee) / 100);
  const netUnits = Math.max(0, amountUnits - feeUnits);
  return { amountUnits, feeUnits, netUnits };
}

export const USERNAME_PATTERN = /^[a-z0-9_]{3,24}$/;
export const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export function validateUsername(raw: string): { valid: boolean; normalized: string; reason?: string } {
  const normalized = raw.trim().toLowerCase().replace(/^@/, '');
  if (!USERNAME_PATTERN.test(normalized)) {
    return {
      valid: false,
      normalized,
      reason: 'Username must be 3–24 characters using lowercase letters, numbers, or underscores.',
    };
  }
  return { valid: true, normalized };
}

export function extractHashtags(text: string): string[] {
  const matches = text.match(/#[\p{L}\p{N}_]{2,32}/gu) ?? [];
  return Array.from(new Set(matches.map((m) => m.slice(1).toLowerCase()))).slice(0, 10);
}

export const MEDIA_FILTER_PRESETS: Array<{
  id: PostFilterPreset;
  labelAr: string;
  labelEn: string;
  cssFilter: string;
}> = [
  { id: 'none', labelAr: 'أصلي', labelEn: 'Original', cssFilter: 'none' },
  { id: 'vivid', labelAr: 'مشبع', labelEn: 'Vivid', cssFilter: 'saturate(1.45) contrast(1.08)' },
  { id: 'warm', labelAr: 'دافئ', labelEn: 'Warm', cssFilter: 'sepia(0.28) saturate(1.25) brightness(1.04)' },
  { id: 'cool', labelAr: 'بارد', labelEn: 'Cool', cssFilter: 'hue-rotate(15deg) saturate(1.15) contrast(1.05)' },
  { id: 'noir', labelAr: 'أبيض وأسود', labelEn: 'Noir B&W', cssFilter: 'grayscale(1) contrast(1.2)' },
  { id: 'vintage', labelAr: 'كلاسيكي', labelEn: 'Vintage', cssFilter: 'sepia(0.5) contrast(0.95) brightness(0.96)' },
  { id: 'cinema', labelAr: 'سينمائي', labelEn: 'Cinema', cssFilter: 'contrast(1.18) saturate(1.18) brightness(0.94)' },
];

export function getMediaFilterCss(filter?: PostFilterPreset): string {
  if (!filter || filter === 'none') return 'none';
  return MEDIA_FILTER_PRESETS.find((p) => p.id === filter)?.cssFilter || 'none';
}

export function createEmptyInterestProfile(): UserInterestProfile {
  return { tagScores: {}, kindScores: {}, authorScores: {} };
}

export function recordInterestFromPost(
  prev: UserInterestProfile,
  post: PostItem,
  weight: number = 2,
): UserInterestProfile {
  const safeWeight = Math.max(1, Math.min(10, Math.floor(weight)));
  const tagScores = { ...(prev.tagScores || {}) };
  for (const rawTag of post.hashtags || []) {
    const tag = rawTag.toLowerCase();
    tagScores[tag] = Math.min(100, (tagScores[tag] || 0) + safeWeight);
  }
  const kindScores = { ...(prev.kindScores || {}) };
  kindScores[post.kind] = Math.min(100, (kindScores[post.kind] || 0) + safeWeight);

  const authorScores = { ...(prev.authorScores || {}) };
  authorScores[post.authorId] = Math.min(100, (authorScores[post.authorId] || 0) + safeWeight);

  return { tagScores, kindScores, authorScores };
}

export function getTrendingHashtags(
  posts: PostItem[],
  maxItems: number = 10,
): Array<{ tag: string; count: number; score: number }> {
  const map = new Map<string, { count: number; score: number }>();
  for (const post of posts) {
    if (post.isBanned) continue;
    const engagement = (post.likesCount || 0) + (post.commentsCount || 0) * 2 + (post.sharesCount || 0) * 3;
    const realBoost = post.isSeeded ? 1 : 2.5;
    for (const rawTag of post.hashtags || []) {
      const tag = rawTag.toLowerCase();
      const prev = map.get(tag) || { count: 0, score: 0 };
      map.set(tag, {
        count: prev.count + 1,
        score: prev.score + Math.round((10 + engagement) * realBoost),
      });
    }
  }
  return Array.from(map.entries())
    .map(([tag, val]) => ({ tag, count: val.count, score: val.score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, maxItems);
}

/**
 * Facebook / TikTok-style personalized feed ranker:
 * - Real user posts (!isSeeded) rank ahead of demo/seeded posts
 * - Hashtags boost discoverability and match user's tracked/profile interests
 * - Content kind affinity (video/photo/poll/text) & author affinity adapt dynamically
 * - Freshness + engagement velocity keep active posts at the top
 */
export function computePostFeedScore(
  post: PostItem,
  opts: {
    nowMs?: number;
    followingIds: string[];
    currentUid?: string;
    profileInterests?: string[];
    interestProfile?: UserInterestProfile;
  },
): number {
  const nowMs = opts.nowMs ?? Date.now();
  const createdMs = new Date(post.createdAt).getTime();
  const ageHours = Number.isFinite(createdMs) ? Math.max(0, (nowMs - createdMs) / 3_600_000) : 72;

  // Real posts always get a substantial priority lift over seeded showcase content
  let score = post.isSeeded ? 0 : 1200;

  // Recency decay (fresh real posts appear right at the top)
  score += Math.max(0, 300 - ageHours * 6);

  // Hashtag discovery boost
  const tags = (post.hashtags || []).map((t) => t.toLowerCase());
  if (tags.length > 0) {
    score += Math.min(80, tags.length * 22);
  }

  // TikTok/Facebook-style personalized interest matching
  const tagScores = opts.interestProfile?.tagScores || {};
  for (const tag of tags) {
    if (tagScores[tag]) {
      score += Math.min(450, tagScores[tag] * 35);
    }
  }
  for (const interest of opts.profileInterests || []) {
    const clean = interest.trim().toLowerCase();
    if (!clean) continue;
    if (tags.some((t) => t.includes(clean) || clean.includes(t)) || post.content.toLowerCase().includes(clean)) {
      score += 140;
    }
  }

  // Preferred media format & author affinity
  const kindScore = opts.interestProfile?.kindScores?.[post.kind] || 0;
  score += Math.min(200, kindScore * 16);

  const authorAffinity = opts.interestProfile?.authorScores?.[post.authorId] || 0;
  score += Math.min(260, authorAffinity * 22);

  if (opts.followingIds.includes(post.authorId)) {
    score += 130;
  }
  if (opts.currentUid && post.authorId === opts.currentUid && !post.isSeeded) {
    score += 90;
  }

  // Engagement velocity
  score += Math.min(
    240,
    (post.likesCount || 0) * 1.2 + (post.commentsCount || 0) * 3 + (post.sharesCount || 0) * 4,
  );

  return Math.round(score);
}

export function rankFeedPosts(
  posts: PostItem[],
  opts: {
    followingIds: string[];
    currentUid?: string;
    profileInterests?: string[];
    interestProfile?: UserInterestProfile;
    activeHashtag?: string | null;
    realOnly?: boolean;
  },
): PostItem[] {
  const nowMs = Date.now();
  const activeTag = opts.activeHashtag?.trim().toLowerCase().replace(/^#/, '') || '';

  const filtered = posts.filter((p) => {
    if (p.isBanned) return false;
    if (opts.realOnly && p.isSeeded) return false;
    if (activeTag) {
      const hasTag =
        (p.hashtags || []).some((h) => h.toLowerCase() === activeTag) ||
        p.content.toLowerCase().includes(`#${activeTag}`);
      if (!hasTag) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    const scoreB = computePostFeedScore(b, { ...opts, nowMs });
    const scoreA = computePostFeedScore(a, { ...opts, nowMs });
    if (scoreB !== scoreA) return scoreB - scoreA;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

/**
 * Checks whether a numeric ID looks like a "special / vanity" pattern
 * (e.g. repeating digits 777777, monotonic runs 123456/654321, or >=3 trailing zeros).
 */
export function isSpecialNumericPattern(idStr: string): boolean {
  const s = idStr.trim();
  if (!/^\d{6,7}$/.test(s)) return true;
  if (/^(\d)\1+$/.test(s)) return true;
  if (/000$/.test(s)) return true;
  // Consecutive ascending or descending sequence across the whole string
  let asc = true;
  let desc = true;
  for (let i = 1; i < s.length; i++) {
    const diff = Number(s[i]) - Number(s[i - 1]);
    if (diff !== 1) asc = false;
    if (diff !== -1) desc = false;
  }
  if (asc || desc) return true;
  // Alternating pair (e.g. 121212, 4747474)
  if (/^(\d)(\d)(\1\2)+(\1)?$/.test(s)) return true;
  // Fewer than 3 unique digits (e.g. 112211, 888988)
  if (new Set(s.split('')).size < 3) return true;
  return false;
}

/**
 * Generates an ordinary random 6- or 7-digit numeric ID that avoids vanity/special patterns.
 */
export function generateStandardNumericId(rng: () => number = Math.random): string {
  for (let attempt = 0; attempt < 60; attempt++) {
    const isSeven = rng() >= 0.5;
    const min = isSeven ? 1_000_000 : 100_000;
    const span = isSeven ? 8_999_999 : 899_999;
    const candidate = String(min + Math.floor(rng() * span));
    if (!isSpecialNumericPattern(candidate)) {
      return candidate;
    }
  }
  return '482915';
}

export function fallbackNumericIdFromUid(uid: string): string {
  let hash = 2166136261;
  for (let i = 0; i < uid.length; i++) {
    hash ^= uid.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const positive = Math.abs(hash) % 899999 + 100000;
  return String(positive);
}

export function getDisplayUserId(user: {
  uid: string;
  numericId?: string;
  specialId?: string;
}): { value: string; isSpecial: boolean } {
  if (user.specialId && user.specialId.trim()) {
    return { value: user.specialId.trim(), isSpecial: true };
  }
  if (user.numericId && user.numericId.trim()) {
    return { value: user.numericId.trim(), isSpecial: false };
  }
  return { value: fallbackNumericIdFromUid(user.uid), isSpecial: false };
}

export const SPECIAL_ID_THEMES: Record<
  SpecialIdStyle,
  {
    labelAr: string;
    labelEn: string;
    bgStart: string;
    bgMid: string;
    bgEnd: string;
    rimStart: string;
    rimEnd: string;
    textHex: string;
    accentHex: string;
  }
> = {
  royal_gold: {
    labelAr: 'ذهبي ملكي',
    labelEn: 'Royal Gold',
    bgStart: '#451A03',
    bgMid: '#78350F',
    bgEnd: '#291504',
    rimStart: '#FDE68A',
    rimEnd: '#D97706',
    textHex: '#FEF3C7',
    accentHex: '#FBBF24',
  },
  obsidian_cyan: {
    labelAr: 'أوبسيديان سماوي',
    labelEn: 'Obsidian Cyan',
    bgStart: '#082F49',
    bgMid: '#0F172A',
    bgEnd: '#041C2C',
    rimStart: '#67E8F9',
    rimEnd: '#0284C7',
    textHex: '#E0F2FE',
    accentHex: '#22D3EE',
  },
  crimson_vip: {
    labelAr: 'ياقوتي VIP',
    labelEn: 'Crimson VIP',
    bgStart: '#4C0519',
    bgMid: '#881337',
    bgEnd: '#2E0310',
    rimStart: '#FDA4AF',
    rimEnd: '#E11D48',
    textHex: '#FFE4E6',
    accentHex: '#FB7185',
  },
  diamond_prism: {
    labelAr: 'ماسي بلوري',
    labelEn: 'Diamond Prism',
    bgStart: '#1E1B4B',
    bgMid: '#312E81',
    bgEnd: '#0F172A',
    rimStart: '#E0E7FF',
    rimEnd: '#818CF8',
    textHex: '#F8FAFC',
    accentHex: '#A5B4FC',
  },
};

export const CUSTOM_TITLE_THEMES: Record<
  CustomTitleStyle,
  {
    labelAr: string;
    labelEn: string;
    bgStart: string;
    bgMid: string;
    bgEnd: string;
    rimStart: string;
    rimEnd: string;
    textHex: string;
    accentHex: string;
  }
> = {
  owner_crown: {
    labelAr: 'تاج المالك الذهبي',
    labelEn: 'Owner Gold Crown',
    bgStart: '#3B0764',
    bgMid: '#6B21A8',
    bgEnd: '#1E1B4B',
    rimStart: '#FDE047',
    rimEnd: '#A855F7',
    textHex: '#FEF9C3',
    accentHex: '#FACC15',
  },
  super_admin: {
    labelAr: 'سوبر أدمن نيون',
    labelEn: 'Super Admin Neon',
    bgStart: '#172554',
    bgMid: '#1D4ED8',
    bgEnd: '#091536',
    rimStart: '#38BDF8',
    rimEnd: '#6366F1',
    textHex: '#EFF6FF',
    accentHex: '#38BDF8',
  },
  royal_violet: {
    labelAr: 'بنفسجي ملكي',
    labelEn: 'Royal Violet',
    bgStart: '#2E1065',
    bgMid: '#5B21B6',
    bgEnd: '#1A083B',
    rimStart: '#DDD6FE',
    rimEnd: '#7C3AED',
    textHex: '#F5F3FF',
    accentHex: '#C4B5FD',
  },
  emerald_elite: {
    labelAr: 'نخبة زمردي',
    labelEn: 'Emerald Elite',
    bgStart: '#022C22',
    bgMid: '#065F46',
    bgEnd: '#031F19',
    rimStart: '#6EE7B7',
    rimEnd: '#10B981',
    textHex: '#ECFDF5',
    accentHex: '#34D399',
  },
  crimson_flame: {
    labelAr: 'شعلة قرمزية',
    labelEn: 'Crimson Flame',
    bgStart: '#450A0A',
    bgMid: '#991B1B',
    bgEnd: '#2B0707',
    rimStart: '#FCA5A5',
    rimEnd: '#EF4444',
    textHex: '#FEF2F2',
    accentHex: '#F87171',
  },
};

export const PRESET_BADGES_CATALOG: PresetBadgeDefinition[] = [
  // Top Ranks (Winged Gold & Violet Crystal)
  ...(['TOP 1', 'TOP 2', 'TOP 3', 'TOP 4', 'TOP 5', 'TOP 6', 'TOP 7', 'TOP 8', 'TOP 9', 'TOP 10'] as const).map(
    (label, idx): PresetBadgeDefinition => ({
      id: `rank_gold_${idx + 1}`,
      label,
      category: 'rank',
      style: 'winged_gold',
    }),
  ),
  { id: 'rank_violet_20', label: 'TOP 20', category: 'rank', style: 'violet_crystal' },
  { id: 'rank_violet_50', label: 'TOP 50', category: 'rank', style: 'violet_crystal' },
  { id: 'rank_violet_100', label: 'TOP 100', category: 'rank', style: 'violet_crystal' },

  // VIP & Membership Tiers
  { id: 'vip_gold', label: 'VIP', category: 'vip', style: 'winged_gold', accentHex: '#FBBF24' },
  { id: 'vip_plus', label: 'VIP PLUS', category: 'vip', style: 'winged_gold', accentHex: '#F59E0B' },
  { id: 'super_vip', label: 'SUPER VIP', category: 'vip', style: 'violet_crystal' },
  { id: 'royal_member', label: 'ROYAL MEMBER', category: 'vip', style: 'winged_gold' },
  { id: 'diamond_member', label: 'DIAMOND MEMBER', category: 'vip', style: 'winged_gold' },
  { id: 'platinum_member', label: 'PLATINUM MEMBER', category: 'vip', style: 'winged_gold' },
  { id: 'gold_member', label: 'GOLD MEMBER', category: 'vip', style: 'winged_gold' },
  { id: 'silver_member', label: 'SILVER MEMBER', category: 'vip', style: 'winged_gold' },
  { id: 'bronze_member', label: 'BRONZE MEMBER', category: 'vip', style: 'winged_gold' },
  { id: 'new_member', label: 'NEW MEMBER', category: 'vip', style: 'winged_gold' },

  // Prestige & Leadership (Winged Gold + Violet Crystal)
  { id: 'owner', label: 'OWNER', category: 'admin', style: 'winged_gold', accentHex: '#FACC15' },
  { id: 'founder', label: 'FOUNDER', category: 'admin', style: 'winged_gold' },
  { id: 'president', label: 'PRESIDENT', category: 'admin', style: 'winged_gold' },
  { id: 'king', label: 'KING', category: 'vip', style: 'winged_gold' },
  { id: 'leader', label: 'LEADER', category: 'admin', style: 'winged_gold' },
  { id: 'boss', label: 'BOSS', category: 'admin', style: 'winged_gold' },
  { id: 'master', label: 'MASTER', category: 'vip', style: 'winged_gold' },
  { id: 'hero', label: 'HERO', category: 'community', style: 'winged_gold' },
  { id: 'super_star', label: 'SUPER STAR', category: 'creator', style: 'star_medallion' },
  { id: 'champion', label: 'CHAMPION', category: 'rank', style: 'winged_gold' },
  { id: 'elite', label: 'ELITE', category: 'vip', style: 'violet_crystal' },
  { id: 'ambassador', label: 'AMBASSADOR', category: 'community', style: 'winged_gold' },
  { id: 'star', label: 'STAR', category: 'creator', style: 'star_medallion' },
  { id: 'legend', label: 'LEGEND', category: 'vip', style: 'violet_crystal' },
  { id: 'creator', label: 'CREATOR', category: 'creator', style: 'winged_gold' },
  { id: 'content_creator', label: 'CONTENT CREATOR', category: 'creator', style: 'violet_crystal' },
  { id: 'legendary', label: 'LEGENDARY', category: 'vip', style: 'violet_crystal' },
  { id: 'mythic', label: 'MYTHIC', category: 'vip', style: 'violet_crystal' },
  { id: 'epic', label: 'EPIC', category: 'vip', style: 'violet_crystal' },
  { id: 'rare', label: 'RARE', category: 'vip', style: 'violet_crystal' },
  { id: 'special', label: 'SPECIAL', category: 'vip', style: 'star_medallion' },
  { id: 'premium', label: 'PREMIUM', category: 'vip', style: 'winged_gold' },
  { id: 'ultimate', label: 'ULTIMATE', category: 'vip', style: 'violet_crystal' },
  { id: 'supreme', label: 'SUPREME', category: 'vip', style: 'winged_gold' },
  { id: 'star_of_week', label: 'STAR OF WEEK', category: 'rank', style: 'winged_gold' },
  { id: 'star_of_month', label: 'STAR OF MONTH', category: 'rank', style: 'winged_gold' },
  { id: 'support_hero', label: 'SUPPORT HERO', category: 'support', style: 'winged_gold' },

  // Best * Awards
  { id: 'best_supporter', label: 'BEST SUPPORTER', category: 'community', style: 'winged_gold' },
  { id: 'best_contributor', label: 'BEST CONTRIBUTOR', category: 'community', style: 'winged_gold' },
  { id: 'best_member', label: 'BEST MEMBER', category: 'community', style: 'winged_gold' },
  { id: 'best_active', label: 'BEST ACTIVE', category: 'community', style: 'winged_gold' },
  { id: 'best_fan', label: 'BEST FAN', category: 'community', style: 'winged_gold' },
  { id: 'best_guest', label: 'BEST GUEST', category: 'community', style: 'winged_gold' },
  { id: 'best_player', label: 'BEST PLAYER', category: 'community', style: 'winged_gold' },
  { id: 'best_seller', label: 'BEST SELLER', category: 'community', style: 'winged_gold' },
  { id: 'best_helper', label: 'BEST HELPER', category: 'support', style: 'winged_gold' },
  { id: 'best_donor', label: 'BEST DONOR', category: 'community', style: 'winged_gold' },
  { id: 'best_giver', label: 'BEST GIVER', category: 'community', style: 'winged_gold' },
  { id: 'best_friend', label: 'BEST FRIEND', category: 'community', style: 'winged_gold' },
  { id: 'best_partner', label: 'BEST PARTNER', category: 'community', style: 'winged_gold' },
  { id: 'best_leader', label: 'BEST LEADER', category: 'admin', style: 'winged_gold' },
  { id: 'best_admin', label: 'BEST ADMIN', category: 'admin', style: 'winged_gold' },
  { id: 'best_moderator', label: 'BEST MODERATOR', category: 'admin', style: 'winged_gold' },
  { id: 'best_developer', label: 'BEST DEVELOPER', category: 'admin', style: 'winged_gold' },

  // Arabic Official & Community Badges (Matching Attached Sheets 1-4)
  { id: 'ar_tech_support', label: 'الدعم الفني', category: 'support', style: 'winged_gold' },
  { id: 'ar_support', label: 'الدعم', category: 'support', style: 'winged_gold' },
  { id: 'ar_support_team', label: 'فريق الدعم', category: 'support', style: 'winged_gold' },
  { id: 'ar_customer_service', label: 'خدمة العملاء', category: 'support', style: 'winged_gold' },
  { id: 'ar_management', label: 'الإدارة', category: 'admin', style: 'winged_gold' },
  { id: 'ar_supervision', label: 'الإشراف', category: 'admin', style: 'winged_gold' },
  { id: 'ar_official', label: 'المسؤول', category: 'admin', style: 'winged_gold' },
  { id: 'ar_general_manager', label: 'المدير العام', category: 'admin', style: 'winged_gold' },
  { id: 'ar_app_admin', label: 'إدارة التطبيق', category: 'admin', style: 'winged_gold' },
  { id: 'ar_help_center', label: 'مركز المساعدة', category: 'support', style: 'winged_gold' },
  { id: 'ar_fast_support', label: 'الدعم السريع', category: 'support', style: 'winged_gold' },
  { id: 'ar_help', label: 'المساعدة', category: 'support', style: 'winged_gold' },
  { id: 'ar_complaints', label: 'الشكاوى', category: 'support', style: 'winged_gold' },
  { id: 'ar_contact', label: 'التواصل', category: 'support', style: 'winged_gold' },
  { id: 'ar_inquiries', label: 'الإستفسارات', category: 'support', style: 'winged_gold' },
  { id: 'ar_follow_up', label: 'المتابعة', category: 'support', style: 'winged_gold' },
  { id: 'ar_work_team', label: 'فريق العمل', category: 'admin', style: 'winged_gold' },
  { id: 'ar_moderator', label: 'مشرف', category: 'admin', style: 'winged_gold' },
  { id: 'ar_observer', label: 'مراقب', category: 'admin', style: 'winged_gold' },
  { id: 'ar_developer', label: 'المطور', category: 'admin', style: 'winged_gold' },
  { id: 'ar_creative', label: 'مبدع', category: 'creator', style: 'violet_crystal' },
  { id: 'ar_star', label: 'نجم', category: 'creator', style: 'star_medallion' },
  { id: 'ar_top_management', label: 'الإدارة العليا', category: 'admin', style: 'winged_gold' },
  { id: 'ar_general_supervision', label: 'الإشراف العام', category: 'admin', style: 'winged_gold' },
  { id: 'ar_daily_follow', label: 'المتابعة اليومية', category: 'support', style: 'winged_gold' },
  { id: 'ar_ops_room', label: 'غرفة العمليات', category: 'admin', style: 'winged_gold' },
  { id: 'ar_director_office', label: 'مكتب المدير', category: 'admin', style: 'winged_gold' },
  { id: 'ar_complaints_suggestions', label: 'الشكاوى والمقترحات', category: 'support', style: 'winged_gold' },
  { id: 'ar_fast_contact', label: 'التواصل السريع', category: 'support', style: 'winged_gold' },
  { id: 'ar_general_inquiries', label: 'الإستفسارات العامة', category: 'support', style: 'winged_gold' },
  { id: 'ar_instant_help', label: 'المساعدة الفورية', category: 'support', style: 'winged_gold' },
  { id: 'ar_star_today', label: 'نجم اليوم', category: 'rank', style: 'star_medallion' },
  { id: 'ar_star_tomorrow', label: 'نجم الغد', category: 'rank', style: 'violet_crystal' },
  { id: 'ar_hero_week', label: 'بطل الأسبوع', category: 'rank', style: 'winged_gold' },
  { id: 'ar_hero_month', label: 'بطل الشهر', category: 'rank', style: 'winged_gold' },
  { id: 'ar_support_ambassador', label: 'سفير الدعم', category: 'support', style: 'winged_gold' },
  { id: 'ar_success_maker', label: 'صانع النجاح', category: 'creator', style: 'winged_gold' },
  { id: 'ar_content_creator', label: 'مبدع المحتوى', category: 'creator', style: 'violet_crystal' },
  { id: 'ar_interaction_star', label: 'نجم التفاعل', category: 'community', style: 'violet_crystal' },
  { id: 'ar_best_interaction', label: 'أفضل تفاعل', category: 'community', style: 'winged_gold' },
  { id: 'ar_best_attendance', label: 'أفضل حضور', category: 'community', style: 'winged_gold' },
  { id: 'ar_best_performance', label: 'أفضل أداء', category: 'community', style: 'winged_gold' },
];

export function findPresetBadge(labelOrId: string): PresetBadgeDefinition | undefined {
  const clean = labelOrId.trim().toLowerCase();
  if (!clean) return undefined;
  return PRESET_BADGES_CATALOG.find(
    (b) => b.id.toLowerCase() === clean || b.label.toLowerCase() === clean,
  );
}

export const VOICE_MESSAGE_MIN_LEVEL = 46;

export const CHAT_BUBBLE_RECOMMENDED_SPEC = {
  widthPx: 480,
  heightPx: 180,
  aspectRatio: '8:3',
  maxFileSizeMb: 4,
  formats: ['PNG', 'WEBP'],
} as const;

export function canSendVoiceMessage(user?: { level?: number } | null): boolean {
  if (!user) return false;
  const lvl = Number(user.level ?? 0);
  return Number.isFinite(lvl) && lvl >= VOICE_MESSAGE_MIN_LEVEL;
}

export const ROCKET_LEVEL_THRESHOLDS = [0, 5000, 15000, 40000, 100000, 220000] as const;

export interface RocketProgressInfo {
  level: 1 | 2 | 3 | 4 | 5;
  energy: number;
  levelStartEnergy: number;
  levelTargetEnergy: number;
  progressPercent: number;
  percent: number;
  launchCount: number;
}

export function calculateRocketProgress(totalEnergy: number): RocketProgressInfo {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalEnergy) ? totalEnergy : 0));
  const maxTierThreshold = ROCKET_LEVEL_THRESHOLDS[5];
  const launchCount = Math.floor(safe / maxTierThreshold);
  const cycleEnergy = safe % maxTierThreshold;

  let level: 1 | 2 | 3 | 4 | 5 = 1;
  if (cycleEnergy >= ROCKET_LEVEL_THRESHOLDS[4]) level = 5;
  else if (cycleEnergy >= ROCKET_LEVEL_THRESHOLDS[3]) level = 4;
  else if (cycleEnergy >= ROCKET_LEVEL_THRESHOLDS[2]) level = 3;
  else if (cycleEnergy >= ROCKET_LEVEL_THRESHOLDS[1]) level = 2;

  const levelStartEnergy = ROCKET_LEVEL_THRESHOLDS[level - 1];
  const levelTargetEnergy = ROCKET_LEVEL_THRESHOLDS[level];
  const span = Math.max(1, levelTargetEnergy - levelStartEnergy);
  const progressPercent = Math.min(
    100,
    Math.max(0, Math.round(((cycleEnergy - levelStartEnergy) / span) * 100)),
  );

  return {
    level,
    energy: safe,
    levelStartEnergy,
    levelTargetEnergy,
    progressPercent,
    percent: progressPercent,
    launchCount,
  };
}

export function formatCompactMetric(value: number): string {
  const n = Math.max(0, Number.isFinite(value) ? value : 0);
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.floor(n));
}

export function getVoiceRoomParticipantCount(room: {
  seats?: Array<{ occupantUid?: string | null }>;
  listeners?: Array<{ uid?: string }>;
}): number {
  const uids = new Set<string>();
  for (const s of room.seats || []) {
    if (s.occupantUid) uids.add(s.occupantUid);
  }
  for (const l of room.listeners || []) {
    if (l.uid) uids.add(l.uid);
  }
  return uids.size;
}

export interface ResolvedRoomPermissions {
  isHost: boolean;
  isAdmin: boolean;
  manageMics: boolean;
  kickFromSeat: boolean;
  banUsers: boolean;
  editSettings: boolean;
}

export function getRoomUserPermissions(
  room: {
    hostUid: string;
    moderatorUids?: string[];
    roomAdmins?: Array<{
      uid: string;
      permissions?: {
        manageMics?: boolean;
        kickFromSeat?: boolean;
        banUsers?: boolean;
        editSettings?: boolean;
      };
    }>;
  },
  uid?: string | null,
): ResolvedRoomPermissions {
  if (!uid) {
    return {
      isHost: false,
      isAdmin: false,
      manageMics: false,
      kickFromSeat: false,
      banUsers: false,
      editSettings: false,
    };
  }
  if (uid === room.hostUid) {
    return {
      isHost: true,
      isAdmin: true,
      manageMics: true,
      kickFromSeat: true,
      banUsers: true,
      editSettings: true,
    };
  }
  const entry = room.roomAdmins?.find((a) => a.uid === uid);
  if (entry) {
    const p = entry.permissions || {};
    const manageMics = Boolean(p.manageMics);
    const kickFromSeat = Boolean(p.kickFromSeat);
    const banUsers = Boolean(p.banUsers);
    const editSettings = Boolean(p.editSettings);
    return {
      isHost: false,
      isAdmin: manageMics || kickFromSeat || banUsers || editSettings,
      manageMics,
      kickFromSeat,
      banUsers,
      editSettings,
    };
  }
  if (room.moderatorUids?.includes(uid)) {
    return {
      isHost: false,
      isAdmin: true,
      manageMics: true,
      kickFromSeat: true,
      banUsers: true,
      editSettings: true,
    };
  }
  return {
    isHost: false,
    isAdmin: false,
    manageMics: false,
    kickFromSeat: false,
    banUsers: false,
    editSettings: false,
  };
}

export function getActiveRoomBan<
  T extends { uid: string; bannedUntil: string | null },
>(
  room: { bannedUsers?: T[] },
  uid?: string | null,
  nowMs: number = Date.now(),
): T | null {
  if (!uid || !Array.isArray(room.bannedUsers)) return null;
  const entry = room.bannedUsers.find((b) => b.uid === uid);
  if (!entry) return null;
  if (entry.bannedUntil === null) return entry;
  const untilMs = Date.parse(entry.bannedUntil);
  if (!Number.isFinite(untilMs)) return null;
  return untilMs > nowMs ? entry : null;
}

export function formatRoomBanRemaining(
  bannedUntil: string | null,
  lang: 'ar' | 'en' | 'tr' = 'ar',
  nowMs: number = Date.now(),
): string {
  if (bannedUntil === null) {
    return lang === 'ar' ? 'حظر دائم' : lang === 'tr' ? 'Kalıcı yasak' : 'Permanent ban';
  }
  const diffMs = Math.max(0, Date.parse(bannedUntil) - nowMs);
  const totalMins = Math.max(1, Math.ceil(diffMs / 60_000));
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (lang === 'ar') {
    return hours > 0 ? `${hours} س ${mins > 0 ? `${mins} د` : ''}`.trim() : `${mins} د`;
  }
  if (lang === 'tr') {
    return hours > 0 ? `${hours} sa ${mins > 0 ? `${mins} dk` : ''}`.trim() : `${mins} dk`;
  }
  return hours > 0 ? `${hours}h ${mins > 0 ? `${mins}m` : ''}`.trim() : `${mins}m`;
}

export const EARNINGS_TO_COINS_RATE = 0.4;
export const EARNINGS_TO_COINS_MIN_INPUT = 1_000;
export const EARNINGS_TO_COINS_MAX_INPUT = 10_000_000;
export const EARNINGS_CONVERSION_PRESETS = [
  40_000,
  100_000,
  300_000,
  400_000,
  1_000_000,
  3_000_000,
  10_000_000,
] as const;

export interface EarningsConversionResult {
  valid: boolean;
  inputEarnings: number;
  outputCoins: number;
  rate: number;
  maxPerConversion: number;
  reason?: 'too_low' | 'exceeds_max' | 'insufficient_balance';
}

export function calculateEarningsToCoins(
  rawAmount: number,
  availableEarnings?: number,
): EarningsConversionResult {
  const inputEarnings = Number.isFinite(rawAmount) ? Math.floor(rawAmount) : 0;
  const outputCoins = Math.max(0, Math.floor(inputEarnings * EARNINGS_TO_COINS_RATE));

  if (inputEarnings < EARNINGS_TO_COINS_MIN_INPUT) {
    return {
      valid: false,
      inputEarnings,
      outputCoins,
      rate: EARNINGS_TO_COINS_RATE,
      maxPerConversion: EARNINGS_TO_COINS_MAX_INPUT,
      reason: 'too_low',
    };
  }
  if (inputEarnings > EARNINGS_TO_COINS_MAX_INPUT) {
    return {
      valid: false,
      inputEarnings,
      outputCoins: Math.floor(EARNINGS_TO_COINS_MAX_INPUT * EARNINGS_TO_COINS_RATE),
      rate: EARNINGS_TO_COINS_RATE,
      maxPerConversion: EARNINGS_TO_COINS_MAX_INPUT,
      reason: 'exceeds_max',
    };
  }
  if (typeof availableEarnings === 'number' && availableEarnings < inputEarnings) {
    return {
      valid: false,
      inputEarnings,
      outputCoins,
      rate: EARNINGS_TO_COINS_RATE,
      maxPerConversion: EARNINGS_TO_COINS_MAX_INPUT,
      reason: 'insufficient_balance',
    };
  }

  return {
    valid: true,
    inputEarnings,
    outputCoins,
    rate: EARNINGS_TO_COINS_RATE,
    maxPerConversion: EARNINGS_TO_COINS_MAX_INPUT,
  };
}

export type StaffCapabilityTier = 'owner' | 'super_admin' | 'support' | 'user';

export interface StaffCapabilities {
  tier: StaffCapabilityTier;
  isOwner: boolean;
  canAccessDashboard: boolean;
  canModerateUsersAndPosts: boolean;
  canHandleSupportTickets: boolean;
  canManageEconomyAndRoles: boolean;
  canUseAiEventBuilder: boolean;
}

export function resolveStaffCapabilityTier(
  role?: string | null,
  isVerifiedOwner?: boolean,
): StaffCapabilityTier {
  if (isVerifiedOwner || role === 'admin') return 'owner';
  if (role === 'super_admin') return 'super_admin';
  if (role === 'support') return 'support';
  return 'user';
}

export function getStaffCapabilities(tier: StaffCapabilityTier): StaffCapabilities {
  if (tier === 'owner') {
    return {
      tier,
      isOwner: true,
      canAccessDashboard: true,
      canModerateUsersAndPosts: true,
      canHandleSupportTickets: true,
      canManageEconomyAndRoles: true,
      canUseAiEventBuilder: true,
    };
  }
  if (tier === 'super_admin') {
    return {
      tier,
      isOwner: false,
      canAccessDashboard: true,
      canModerateUsersAndPosts: true,
      canHandleSupportTickets: false,
      canManageEconomyAndRoles: false,
      canUseAiEventBuilder: false,
    };
  }
  if (tier === 'support') {
    return {
      tier,
      isOwner: false,
      canAccessDashboard: true,
      canModerateUsersAndPosts: false,
      canHandleSupportTickets: true,
      canManageEconomyAndRoles: false,
      canUseAiEventBuilder: false,
    };
  }
  return {
    tier: 'user',
    isOwner: false,
    canAccessDashboard: false,
    canModerateUsersAndPosts: false,
    canHandleSupportTickets: false,
    canManageEconomyAndRoles: false,
    canUseAiEventBuilder: false,
  };
}



