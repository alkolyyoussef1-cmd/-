import React, { useId } from 'react';
import {
  CUSTOM_TITLE_THEMES,
  findPresetBadge,
  getDisplayUserId,
  getLevelBadgeSpec,
  LEVEL_TIER_GROUPS,
  PRESET_BADGES_CATALOG,
  SPECIAL_ID_THEMES,
  xpStepForNextLevel,
} from '../lib/tomoxEngine.ts';
import type {
  CustomBadgeDefinition,
  CustomTitleStyle,
  GiftItem,
  LevelTierRule,
  PresetBadgeStyle,
  SpecialIdStyle,
} from '../types/tomox.ts';

export function TomoxLogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="tomoxSqBg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1B1F4B" />
          <stop offset="55%" stopColor="#0D1638" />
          <stop offset="100%" stopColor="#091D4A" />
        </linearGradient>
        <linearGradient id="tomoxTGrad" x1="14" y1="14" x2="50" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A855F7" />
          <stop offset="50%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#tomoxSqBg)" stroke="#334155" strokeWidth="1.5" />
      <path
        d="M17 19C17 16.8 18.8 15 21 15H49C49 20.5 44.5 25 39 25H34.5V37.5C34.5 43.2 29.8 48.5 23 50L26.2 25H17V19Z"
        fill="url(#tomoxTGrad)"
      />
    </svg>
  );
}

export function TomoxWordmark({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const textClass =
    size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-lg';
  return (
    <span className={`font-display font-extrabold tracking-tight ${textClass} whitespace-nowrap select-none`}>
      <span className="text-slate-900 dark:text-white">TOMO</span>
      <span className="bg-gradient-to-tr from-violet-500 via-blue-500 to-cyan-400 bg-clip-text text-transparent">
        X
      </span>
    </span>
  );
}

export function GiftVisualSvg({
  theme,
  size = 56,
  imageUrl,
  alt = 'Gift',
}: {
  theme: GiftItem['theme'];
  size?: number;
  imageUrl?: string;
  alt?: string;
}) {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={alt}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className="rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
      />
    );
  }
  if (theme === 'lion') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="#1E1B4B" stroke="#F59E0B" strokeWidth="2" />
        <path d="M32 14L44 22L48 34L40 48H24L16 34L20 22L32 14Z" fill="#F59E0B" fillOpacity="0.22" stroke="#FBBF24" strokeWidth="2" />
        <circle cx="26" cy="30" r="2.5" fill="#FDE68A" />
        <circle cx="38" cy="30" r="2.5" fill="#FDE68A" />
        <path d="M28 38L32 41L36 38" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (theme === 'dragon') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="#082F49" stroke="#38BDF8" strokeWidth="2" />
        <path d="M18 42C20 28 28 18 44 16C39 24 39 30 46 34C38 38 34 44 30 48C26 44 22 42 18 42Z" fill="#06B6D4" fillOpacity="0.3" stroke="#38BDF8" strokeWidth="2" />
        <circle cx="35" cy="24" r="2" fill="#E0F2FE" />
      </svg>
    );
  }
  if (theme === 'royal') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="#2E1065" stroke="#A78BFA" strokeWidth="2" />
        <path d="M16 42L20 22L32 32L44 22L48 42H16Z" fill="#8B5CF6" fillOpacity="0.35" stroke="#DDD6FE" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="32" cy="19" r="3" fill="#38BDF8" />
      </svg>
    );
  }
  if (theme === 'flower') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="#172554" stroke="#60A5FA" strokeWidth="2" />
        <circle cx="32" cy="22" r="7" fill="#A855F7" fillOpacity="0.5" />
        <circle cx="42" cy="32" r="7" fill="#3B82F6" fillOpacity="0.5" />
        <circle cx="32" cy="42" r="7" fill="#06B6D4" fillOpacity="0.5" />
        <circle cx="22" cy="32" r="7" fill="#8B5CF6" fillOpacity="0.5" />
        <circle cx="32" cy="32" r="5" fill="#F8FAFC" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="28" fill="#0F172A" stroke="#7C3AED" strokeWidth="2" />
      <path d="M32 14L37 27L50 32L37 37L32 50L27 37L14 32L27 27L32 14Z" fill="#7C3AED" fillOpacity="0.45" stroke="#38BDF8" strokeWidth="2" />
    </svg>
  );
}

export function FamilyCrestSvg({
  symbol,
  size = 44,
  avatarUrl,
}: {
  symbol: string;
  size?: number;
  avatarUrl?: string;
}) {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt="Family crest"
        style={{ width: size, height: size }}
        className="rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
      />
    );
  }
  const color =
    symbol === 'crest_lion'
      ? '#7C3AED'
      : symbol === 'crest_falcon'
        ? '#2563EB'
        : symbol === 'crest_dragon'
          ? '#0891B2'
          : '#4F46E5';
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M24 4L40 10V23C40 33.5 33.2 41.5 24 44C14.8 41.5 8 33.5 8 23V10L24 4Z" fill={color} fillOpacity="0.18" stroke={color} strokeWidth="2" />
      <path d="M24 14L30 24L24 34L18 24L24 14Z" fill={color} />
    </svg>
  );
}

/**
 * Bespoke horizontal metallic level crest (LV 1 – LV 1000) inspired by imo / Douyin badges.
 * Features 3D crown with gems, progressive side wings (up to LV 1000), and faceted crystal diamonds at LV 100+.
 */
export function LevelBadgeVisual({
  level,
  size = 'sm',
  customTiers,
}: {
  level: number;
  size?: 'xs' | 'sm' | 'md';
  customTiers?: LevelTierRule[];
}) {
  const uid = useId().replace(/:/g, '');
  const spec = getLevelBadgeSpec(level, customTiers);
  const clamped = spec.level;
  const pal = spec.palette;

  const dimensions =
    size === 'xs'
      ? { w: 82, h: 23 }
      : size === 'md'
        ? { w: 132, h: 35 }
        : { w: 96, h: 26 };

  const starPositions: Array<{ cx: number; cy: number; r: number }> =
    spec.starCount === 1
      ? [{ cx: 115, cy: 17, r: 4.1 }]
      : spec.starCount === 2
        ? [
            { cx: 111, cy: 14.2, r: 3.2 },
            { cx: 119, cy: 20, r: 3.1 },
          ]
        : spec.starCount === 3
          ? [
              { cx: 111, cy: 11.2, r: 2.8 },
              { cx: 119, cy: 17, r: 3.1 },
              { cx: 112, cy: 22.8, r: 2.8 },
            ]
          : spec.starCount === 4
            ? [
                { cx: 110, cy: 10.2, r: 2.6 },
                { cx: 118, cy: 14, r: 2.8 },
                { cx: 118, cy: 20.5, r: 2.8 },
                { cx: 110, cy: 23.8, r: 2.6 },
              ]
            : [
                { cx: 109, cy: 9.2, r: 2.4 },
                { cx: 118, cy: 12.2, r: 2.6 },
                { cx: 122, cy: 17, r: 2.9 },
                { cx: 118, cy: 21.8, r: 2.6 },
                { cx: 109, cy: 24.8, r: 2.4 },
              ];

  const makeStarPath = (cx: number, cy: number, r: number) => {
    const inner = r * 0.44;
    const pts: string[] = [];
    for (let i = 0; i < 10; i++) {
      const ang = (Math.PI / 5) * i - Math.PI / 2;
      const rad = i % 2 === 0 ? r : inner;
      pts.push(`${(cx + Math.cos(ang) * rad).toFixed(2)},${(cy + Math.sin(ang) * rad).toFixed(2)}`);
    }
    return `M${pts.join('L')}Z`;
  };

  const fontSize = clamped >= 1000 ? '10.6' : clamped >= 100 ? '11.8' : '14.5';
  const useGoldTrim = spec.groupIndex >= 2 && spec.groupIndex !== 3 && spec.groupIndex !== 7;

  return (
    <span
      dir="ltr"
      className="inline-flex items-center shrink-0 select-none align-middle"
      title={`TOMOX LV ${clamped}`}
    >
      <svg
        width={dimensions.w}
        height={dimensions.h}
        viewBox="0 0 138 34"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={`LV ${clamped}`}
      >
        <defs>
          <linearGradient id={`${uid}-bg`} x1="12" y1="4" x2="132" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={pal.bgStart} />
            <stop offset="48%" stopColor={pal.bgMid} />
            <stop offset="85%" stopColor={pal.bgEnd} />
            <stop offset="100%" stopColor={pal.bgDeep} />
          </linearGradient>

          <linearGradient id={`${uid}-rim`} x1="8" y1="3" x2="134" y2="31" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={pal.rimStart} />
            <stop offset="45%" stopColor={pal.rimMid} />
            <stop offset="100%" stopColor={pal.rimEnd} />
          </linearGradient>

          <linearGradient id={`${uid}-silver`} x1="10" y1="4" x2="32" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={useGoldTrim ? '#FEF3C7' : '#F8FAFC'} />
            <stop offset="50%" stopColor={useGoldTrim ? '#FBBF24' : '#CBD5E1'} />
            <stop offset="100%" stopColor={useGoldTrim ? '#B45309' : '#64748B'} />
          </linearGradient>

          <linearGradient id={`${uid}-gem`} x1="18" y1="5" x2="26" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="50%" stopColor={pal.gemColor} />
            <stop offset="100%" stopColor={pal.bgEnd} />
          </linearGradient>
        </defs>

        {/* Tier 4 outer celestial wing flourish (LV 300 - 1000) */}
        {spec.wingTier >= 4 && (
          <g opacity="0.92">
            <path
              d="M14 9L1 2L6 13L0 17L7 21L2 31L15 25"
              stroke={pal.rimStart}
              strokeWidth="1.5"
              strokeLinejoin="round"
              fill={pal.rimMid}
              fillOpacity="0.26"
            />
            <path
              d="M124 9L137 2L132 13L138 17L131 21L136 31L123 25"
              stroke={pal.rimStart}
              strokeWidth="1.5"
              strokeLinejoin="round"
              fill={pal.rimMid}
              fillOpacity="0.26"
            />
          </g>
        )}

        <path
          d="M20 5H119L132 17L119 29H20C12 29 6 23.8 6 17C6 10.2 12 5 20 5Z"
          fill={`url(#${uid}-bg)`}
          stroke={`url(#${uid}-rim)`}
          strokeWidth={spec.rimDetailLevel >= 3 ? '1.8' : '1.4'}
        />

        <path
          d="M26 7.2H117L127 16.2H26V7.2Z"
          fill={pal.rimMid}
          fillOpacity={0.14 + Math.min(0.22, clamped * 0.002)}
        />

        {spec.rimDetailLevel >= 2 && (
          <path
            d="M38 26.8H116.5L125 19"
            stroke={pal.rimStart}
            strokeOpacity={0.48}
            strokeWidth="1"
            strokeLinecap="round"
          />
        )}

        {spec.wingTier >= 1 && (
          <g>
            <path
              d="M8 13L2 10L5.5 16L2 20L8 21"
              stroke={`url(#${uid}-silver)`}
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill={pal.rimStart}
              fillOpacity="0.22"
            />
            <path
              d="M37 13L42 10L39 16L42 20L37 21"
              stroke={`url(#${uid}-silver)`}
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill={pal.rimStart}
              fillOpacity="0.22"
            />
          </g>
        )}
        {spec.wingTier >= 2 && (
          <g>
            <path d="M9 9.5L2 5.5L5.5 12.5" stroke={pal.rimEnd} strokeWidth="1.2" strokeLinecap="round" />
            <path d="M36 9.5L43 5.5L39.5 12.5" stroke={pal.rimEnd} strokeWidth="1.2" strokeLinecap="round" />
          </g>
        )}
        {spec.wingTier >= 3 && (
          <g>
            <path d="M11 25L4 28.5L10 22" stroke={pal.rimStart} strokeWidth="1.2" strokeLinecap="round" />
            <path d="M34 25L40 28.5L35 22" stroke={pal.rimStart} strokeWidth="1.2" strokeLinecap="round" />
          </g>
        )}

        <circle
          cx="22"
          cy="17"
          r="13"
          fill={pal.bgStart}
          stroke={`url(#${uid}-rim)`}
          strokeWidth="1.6"
        />

        <path
          d="M13.5 22.5L12 12.5L17.5 16.2L22 8.5L26.5 16.2L32 12.5L30.5 22.5H13.5Z"
          fill={`url(#${uid}-silver)`}
          stroke="#F8FAFC"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        <rect x="14" y="22.8" width="16" height="2.4" rx="1" fill="#E2E8F0" />

        <polygon points="22,4.8 24.2,8.4 22,11.6 19.8,8.4" fill={`url(#${uid}-gem)`} stroke="#E0F2FE" strokeWidth="0.6" />
        {spec.crownGems >= 2 && (
          <circle cx="22" cy="18.2" r="1.9" fill={pal.gemColor} stroke="#F8FAFC" strokeWidth="0.5" />
        )}
        {spec.crownGems >= 3 && (
          <>
            <circle cx="16.5" cy="18.4" r="1.2" fill={pal.rimStart} />
            <circle cx="27.5" cy="18.4" r="1.2" fill={pal.rimStart} />
          </>
        )}
        {spec.crownGems >= 4 && (
          <polygon points="22,26.2 23.8,28.5 22,30.8 20.2,28.5" fill={pal.gemColor} stroke="#FFFFFF" strokeWidth="0.5" />
        )}

        <text
          x="74"
          y="22.1"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize={fontSize}
          fontWeight="900"
          fontStyle="italic"
          fontFamily="system-ui, -apple-system, sans-serif"
          letterSpacing="0.2"
        >
          LV {clamped}
        </text>

        {spec.hasCrystalDiamond ? (
          <g>
            <polygon
              points="119,9.5 127,17 119,24.5 111,17"
              fill={`url(#${uid}-gem)`}
              stroke="#FFFFFF"
              strokeWidth="1.1"
            />
            <polygon
              points="119,12.2 123.6,17 119,21.8 114.4,17"
              fill="#FFFFFF"
              fillOpacity="0.4"
            />
          </g>
        ) : (
          starPositions.map((st, idx) => (
            <path
              key={idx}
              d={makeStarPath(st.cx, st.cy, st.r)}
              fill={pal.starColor}
              stroke={pal.rimMid}
              strokeWidth="0.55"
            />
          ))
        )}

        {spec.accentSparkle && (
          <circle
            cx={clamped >= 12 ? 127 : 102}
            cy="7.5"
            r={clamped >= 12 ? 1.5 : 1.1}
            fill={pal.rimEnd}
          />
        )}
      </svg>
    </span>
  );
}

export const LevelBadgeLV1to14 = LevelBadgeVisual;

/**
 * Renders the bespoke metallic graphic badge across ALL levels (LV 1 to LV 1000),
 * compact for posts/comments (xs) or standard in profiles/headers (sm/md).
 */
export function LevelTierBadge({
  level,
  size = 'sm',
  customTiers,
}: {
  level: number;
  size?: 'xs' | 'sm' | 'md';
  customTiers?: LevelTierRule[];
}) {
  return <LevelBadgeVisual level={level} size={size} customTiers={customTiers} />;
}

/**
 * Styled crest badge for preset & custom community/rank/VIP/support badges.
 * Matches the 3 luxury sheet styles: winged_gold, violet_crystal, and star_medallion.
 */
export function PresetBadgeCrest({
  label,
  styleOverride,
  size = 'sm',
  onRemove,
}: {
  label: string;
  styleOverride?: PresetBadgeStyle;
  size?: 'xs' | 'sm' | 'md';
  onRemove?: () => void;
}) {
  const preset = findPresetBadge(label);
  const styleKey: PresetBadgeStyle = styleOverride || preset?.style || 'winged_gold';
  const displayLabel = preset?.label || label.trim();

  const sizeCls =
    size === 'xs'
      ? 'h-6 px-2 text-[10px] gap-1'
      : size === 'md'
        ? 'h-8 px-3 text-xs gap-1.5'
        : 'h-7 px-2.5 text-[11px] gap-1.5';

  if (styleKey === 'violet_crystal') {
    return (
      <span
        className={`inline-flex items-center rounded-md font-extrabold tracking-tight select-none whitespace-nowrap shadow-sm border ${sizeCls}`}
        style={{
          background: 'linear-gradient(110deg, #2E1065 0%, #5B21B6 50%, #3B0764 100%)',
          borderColor: '#C084FC',
          color: '#F5F3FF',
          boxShadow: '0 0 10px rgba(168,85,247,0.35)',
        }}
        title={displayLabel}
      >
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
          <polygon points="12,2 21,12 12,22 3,12" fill="#E879F9" stroke="#F5D0FE" strokeWidth="1.5" />
        </svg>
        <span>{displayLabel}</span>
        <svg width="9" height="9" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0 opacity-80">
          <polygon points="12,3 20,12 12,21 4,12" fill="#C084FC" />
        </svg>
        {onRemove && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            aria-label={`Remove ${displayLabel}`}
            className="ms-1 text-fuchsia-200 hover:text-white cursor-pointer font-bold"
          >
            ×
          </button>
        )}
      </span>
    );
  }

  if (styleKey === 'star_medallion') {
    return (
      <span
        className={`inline-flex items-center rounded-md font-extrabold tracking-tight select-none whitespace-nowrap shadow-sm border ${sizeCls}`}
        style={{
          background: 'linear-gradient(110deg, #0F172A 0%, #1E293B 55%, #451A03 100%)',
          borderColor: '#FBBF24',
          color: '#FEF3C7',
          boxShadow: '0 0 10px rgba(251,191,36,0.28)',
        }}
        title={displayLabel}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
          <circle cx="12" cy="12" r="9.5" fill="#78350F" stroke="#FDE047" strokeWidth="1.5" />
          <path
            d="M12 5.8L13.7 9.6L17.8 10L14.7 12.7L15.6 16.7L12 14.6L8.4 16.7L9.3 12.7L6.2 10L10.3 9.6L12 5.8Z"
            fill="#FACC15"
          />
        </svg>
        <span>{displayLabel}</span>
        {onRemove && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            aria-label={`Remove ${displayLabel}`}
            className="ms-1 text-amber-200 hover:text-white cursor-pointer font-bold"
          >
            ×
          </button>
        )}
      </span>
    );
  }

  // Default: winged_gold luxury metallic diamond crest
  const isVipGold = displayLabel === 'VIP' || displayLabel === 'VIP PLUS' || displayLabel === 'OWNER' || displayLabel === 'BEST FAN' || displayLabel === 'BEST SUPPORTER';
  return (
    <span
      className={`inline-flex items-center rounded-md font-extrabold tracking-tight select-none whitespace-nowrap shadow-sm border ${sizeCls}`}
      style={{
        background: isVipGold
          ? 'linear-gradient(110deg, #422006 0%, #92400E 50%, #1C1917 100%)'
          : 'linear-gradient(110deg, #07122B 0%, #12244D 52%, #09132B 100%)',
        borderColor: isVipGold ? '#FACC15' : '#D4AF37',
        color: isVipGold ? '#FEF08A' : '#F8FAFC',
        boxShadow: isVipGold ? '0 0 12px rgba(250,204,21,0.35)' : '0 0 8px rgba(56,189,248,0.22)',
      }}
      title={displayLabel}
    >
      <svg width="13" height="12" viewBox="0 0 26 24" fill="none" aria-hidden="true" className="shrink-0">
        <path d="M2 8L7 11L3 16L8 17" stroke="#FDE68A" strokeWidth="1.4" strokeLinecap="round" />
        <polygon points="14,3 22,12 14,21 6,12" fill="#E0F2FE" stroke="#FBBF24" strokeWidth="1.3" />
      </svg>
      <span>{displayLabel}</span>
      <svg width="9" height="12" viewBox="0 0 14 24" fill="none" aria-hidden="true" className="shrink-0 opacity-90">
        <path d="M12 8L6 11L11 16L5 17" stroke="#FDE68A" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          aria-label={`Remove ${displayLabel}`}
          className="ms-1 text-amber-200 hover:text-white cursor-pointer font-bold"
        >
          ×
        </button>
      )}
    </span>
  );
}

/**
 * Compact horizontal golden-winged royal OWNER emblem banner shown strictly on real Owner/Admin profiles.
 */
export function OwnerRoyalBanner({ label = 'OWNER' }: { label?: string }) {
  return (
    <div dir="ltr" className="inline-flex items-center justify-center select-none">
      <svg width="174" height="32" viewBox="0 0 174 32" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label={label}>
        <defs>
          <linearGradient id="ownerWingGold" x1="0" y1="0" x2="174" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#FEF08A" />
          </linearGradient>
          <linearGradient id="ownerCoreBg" x1="36" y1="5" x2="138" y2="27" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E1B4B" />
            <stop offset="50%" stopColor="#422006" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
        </defs>
        {/* Left Golden Wing */}
        <path d="M40 12L8 4L18 13L4 17L20 21L10 27L42 22" stroke="url(#ownerWingGold)" strokeWidth="1.6" fill="#F59E0B" fillOpacity="0.24" strokeLinejoin="round" />
        {/* Right Golden Wing */}
        <path d="M134 12L166 4L156 13L170 17L154 21L164 27L132 22" stroke="url(#ownerWingGold)" strokeWidth="1.6" fill="#F59E0B" fillOpacity="0.24" strokeLinejoin="round" />
        {/* Central Shield */}
        <path d="M42 6H132L140 16L132 26H42L34 16L42 6Z" fill="url(#ownerCoreBg)" stroke="url(#ownerWingGold)" strokeWidth="1.7" />
        <polygon points="87,1 91,5.5 87,9.5 83,5.5" fill="#FEF08A" stroke="#F59E0B" strokeWidth="0.9" />
        <text
          x="87"
          y="20.5"
          textAnchor="middle"
          fill="#FEF3C7"
          fontSize="12.5"
          fontWeight="900"
          letterSpacing="2.2"
          fontFamily="system-ui, -apple-system, sans-serif"
        >
          {label}
        </text>
      </svg>
    </div>
  );
}

export function Level1to14Showcase({
  lang,
  customBadges = [],
  customTiers = [],
}: {
  lang: 'ar' | 'en' | 'tr';
  customBadges?: CustomBadgeDefinition[];
  customTiers?: LevelTierRule[];
}) {
  const [selectedGroupIdx, setSelectedGroupIdx] = React.useState<number>(1);
  const [badgeSearch, setBadgeSearch] = React.useState('');
  const activeGroup =
    LEVEL_TIER_GROUPS.find((g) => g.groupIndex === selectedGroupIdx) || LEVEL_TIER_GROUPS[0];

  const sampleLevels: number[] =
    activeGroup.maxLevel - activeGroup.minLevel <= 15
      ? Array.from(
          { length: activeGroup.maxLevel - activeGroup.minLevel + 1 },
          (_, i) => activeGroup.minLevel + i,
        )
      : [
          activeGroup.minLevel,
          activeGroup.minLevel + Math.floor((activeGroup.maxLevel - activeGroup.minLevel) * 0.25),
          activeGroup.minLevel + Math.floor((activeGroup.maxLevel - activeGroup.minLevel) * 0.5),
          activeGroup.minLevel + Math.floor((activeGroup.maxLevel - activeGroup.minLevel) * 0.75),
          activeGroup.maxLevel,
        ];

  const filteredPresetBadges = PRESET_BADGES_CATALOG.filter((b) =>
    badgeSearch.trim() ? b.label.toLowerCase().includes(badgeSearch.trim().toLowerCase()) : true,
  );

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-5">
        <div className="space-y-1">
          <h2 className="text-lg font-bold">
            {lang === 'ar'
              ? 'نظام شارات المستويات المتطور (LV 1 – LV 1000)'
              : 'Evolved Level Badges Progression (LV 1 – LV 1000)'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'ar'
              ? 'شارات معدنية متدرجة الأجنحة والجواهر والكريستال من LV 1 حتى LV 1000 تظهر تلقائياً بجانب اسم المستخدم.'
              : 'Metallic crest badges with progressive crowns, wings, and crystal diamonds from LV 1 up to LV 1000.'}
          </p>
        </div>

        {/* XP Curve Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/30">
            <div className="font-bold text-blue-500">LV 1 → LV 2</div>
            <div className="font-mono font-bold text-base mt-0.5">{xpStepForNextLevel(1)} XP</div>
          </div>
          <div className="p-3.5 rounded-xl bg-violet-500/10 border border-violet-500/30">
            <div className="font-bold text-violet-500">LV 2 → LV 3</div>
            <div className="font-mono font-bold text-base mt-0.5">{xpStepForNextLevel(2)} XP</div>
          </div>
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30">
            <div className="font-bold text-amber-500">
              {lang === 'ar' ? 'مكافأة الهدايا' : 'Gift Send XP'}
            </div>
            <div className="font-mono font-bold text-base mt-0.5">
              1000 {lang === 'ar' ? 'هدية' : 'gifts'} = 50 XP
            </div>
          </div>
        </div>

        {/* Group Switcher */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {LEVEL_TIER_GROUPS.map((g) => (
            <button
              key={g.groupIndex}
              type="button"
              onClick={() => setSelectedGroupIdx(g.groupIndex)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                selectedGroupIdx === g.groupIndex
                  ? 'bg-violet-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              LV {g.minLevel}–{g.maxLevel}
            </button>
          ))}
        </div>

        <div className="text-xs font-bold text-violet-500">
          {lang === 'ar' ? activeGroup.palette.groupTitleAr : activeGroup.palette.groupTitleEn}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {sampleLevels.map((lv) => {
            const spec = getLevelBadgeSpec(lv, customTiers);
            return (
              <div
                key={lv}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#070E24] text-white px-4 py-3.5 flex items-center justify-between gap-3"
              >
                <LevelBadgeVisual level={lv} size="md" customTiers={customTiers} />
                <div className="text-[11px] text-slate-300 text-end shrink-0 whitespace-nowrap">
                  <div className="font-semibold">LV {lv}</div>
                  <div className="text-[10px] text-cyan-300 whitespace-nowrap">
                    {spec.hasCrystalDiamond ? '◆ Crystal' : `★×${spec.starCount}`} · {lang === 'ar' ? `جواهر ${spec.crownGems}` : `Gems ${spec.crownGems}`}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Preset Badges Gallery */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold">
              {lang === 'ar'
                ? `مكتبة الشارات الرسمية (${PRESET_BADGES_CATALOG.length})`
                : `Official Crest Badges Library (${PRESET_BADGES_CATALOG.length})`}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'ar'
                ? 'يستطيع مالك المنصة إضافة أو إزالة أي شارة من هذه الشارات لأي حساب من لوحة الإدارة.'
                : 'Platform owners can assign or remove any of these crest badges on user profiles.'}
            </p>
          </div>
          <input
            type="text"
            value={badgeSearch}
            onChange={(e) => setBadgeSearch(e.target.value)}
            placeholder={lang === 'ar' ? 'ابحث عن شارة...' : 'Search badges...'}
            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs outline-none focus:border-violet-500"
          />
        </div>
        <div className="p-4 rounded-xl bg-[#070E24] border border-slate-800 flex flex-wrap gap-2">
          {filteredPresetBadges.map((b) => (
            <PresetBadgeCrest key={b.id} label={b.label} styleOverride={b.style} size="sm" />
          ))}
        </div>
      </div>

      {/* Owner Custom Badges & Level Tiers */}
      {(customBadges.length > 0 || customTiers.length > 0) && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-3">
          <h3 className="text-sm font-bold">
            {lang === 'ar' ? 'شارات ومستويات مضافة من مالك المنصة' : 'Owner-Configured Badges & Tiers'}
          </h3>
          {customBadges.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {customBadges.map((b) => (
                <div
                  key={b.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-3 text-xs"
                >
                  <span
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold shrink-0"
                    style={{ backgroundColor: b.colorHex }}
                  >
                    ★
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold truncate">{lang === 'ar' ? b.nameAr : b.nameEn}</div>
                    <div className="text-slate-500 truncate">{b.descriptionAr}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Verified checkmark badge rendered whenever a user account has isVerified === true.
 */
export function VerifiedBadge({ size = 'sm' }: { size?: 'xs' | 'sm' | 'md' }) {
  const px = size === 'xs' ? 14 : size === 'md' ? 18 : 16;
  const uid = useId().replace(/:/g, '');
  return (
    <span
      className="inline-flex items-center justify-center shrink-0 select-none align-middle"
      title="حساب موثق · Verified"
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Verified"
      >
        <defs>
          <linearGradient id={`${uid}-vgrad`} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
        </defs>
        <path
          d="M12 1.8L14.8 3.6L18.1 3.4L19.4 6.5L22.2 8.2L21.3 11.4L22.2 14.6L19.4 16.3L18.1 19.4L14.8 19.2L12 21L9.2 19.2L5.9 19.4L4.6 16.3L1.8 14.6L2.7 11.4L1.8 8.2L4.6 6.5L5.9 3.4L9.2 3.6L12 1.8Z"
          fill={`url(#${uid}-vgrad)`}
          stroke="#BAE6FD"
          strokeWidth="0.9"
        />
        <path
          d="M8.3 11.6L10.8 14.1L15.9 8.9"
          stroke="#FFFFFF"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/**
 * Bespoke horizontal metallic ID crest for Special/VIP IDs (modeled after LevelBadgeVisual).
 */
export function SpecialIdBadge({
  specialId,
  styleKey = 'royal_gold',
  size = 'sm',
}: {
  specialId: string;
  styleKey?: SpecialIdStyle;
  size?: 'xs' | 'sm' | 'md';
}) {
  const uid = useId().replace(/:/g, '');
  const pal = SPECIAL_ID_THEMES[styleKey] || SPECIAL_ID_THEMES.royal_gold;
  const h = size === 'xs' ? 22 : size === 'md' ? 30 : 24;
  const cleanId = specialId.trim().slice(0, 14);
  const svgW = Math.max(size === 'xs' ? 74 : 84, cleanId.length * 10 + 38);

  return (
    <span
      dir="ltr"
      className="inline-flex items-center shrink-0 select-none align-middle"
      title={`VIP: ${cleanId}`}
    >
      <svg
        width={svgW}
        height={h}
        viewBox={`0 0 ${svgW} 28`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={`VIP ${cleanId}`}
      >
        <defs>
          <linearGradient id={`${uid}-sbg`} x1="0" y1="0" x2={svgW} y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={pal.bgStart} />
            <stop offset="55%" stopColor={pal.bgMid} />
            <stop offset="100%" stopColor={pal.bgEnd} />
          </linearGradient>
          <linearGradient id={`${uid}-srim`} x1="0" y1="0" x2={svgW} y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={pal.rimStart} />
            <stop offset="100%" stopColor={pal.rimEnd} />
          </linearGradient>
        </defs>
        <path
          d={`M10 2 H${svgW - 10} L${svgW - 2} 14 L${svgW - 10} 26 H10 L2 14 Z`}
          fill={`url(#${uid}-sbg)`}
          stroke={`url(#${uid}-srim)`}
          strokeWidth="1.6"
        />
        <path
          d="M15 7.5 L19.5 14 L15 20.5 L10.5 14 Z"
          fill={pal.accentHex}
          stroke={pal.rimStart}
          strokeWidth="1"
        />
        <text
          x="27"
          y="18.8"
          fill={pal.textHex}
          fontSize="13.5"
          fontWeight="800"
          letterSpacing="0.5"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        >
          {cleanId}
        </text>
      </svg>
    </span>
  );
}

/**
 * Bespoke horizontal metallic Custom Title ("التسمية") crest badge.
 */
export function CustomTitleBadge({
  title,
  styleKey = 'owner_crown',
  size = 'sm',
}: {
  title: string;
  styleKey?: CustomTitleStyle;
  size?: 'xs' | 'sm' | 'md';
}) {
  const pal = CUSTOM_TITLE_THEMES[styleKey] || CUSTOM_TITLE_THEMES.owner_crown;
  const cleanTitle = title.trim().slice(0, 28);
  if (!cleanTitle) return null;

  const sizeClass =
    size === 'xs'
      ? 'h-[22px] px-2.5 text-[10px]'
      : size === 'md'
        ? 'h-[28px] px-3.5 text-xs'
        : 'h-[24px] px-3 text-[11px]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md font-bold tracking-tight shrink-0 select-none align-middle shadow-sm whitespace-nowrap ${sizeClass}`}
      style={{
        background: `linear-gradient(110deg, ${pal.bgStart} 0%, ${pal.bgMid} 52%, ${pal.bgEnd} 100%)`,
        border: `1.5px solid ${pal.rimStart}`,
        color: pal.textHex,
        boxShadow: `0 0 10px ${pal.accentHex}33`,
      }}
      title={cleanTitle}
    >
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
        <path
          d="M3 18L5 7L12 12L19 7L21 18H3Z"
          fill={pal.accentHex}
          stroke={pal.rimStart}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
      <span>{cleanTitle}</span>
    </span>
  );
}

/**
 * Unified helper rendering Level + optional VIP ID crest + optional Custom Title crest for a user.
 */
export function UserIdentityBadges({
  user,
  size = 'xs',
  customTiers,
  showNumericFallback = false,
}: {
  user: {
    uid: string;
    numericId?: string;
    specialId?: string;
    specialIdStyle?: SpecialIdStyle;
    customTitle?: string;
    customTitleStyle?: CustomTitleStyle;
  };
  size?: 'xs' | 'sm' | 'md';
  customTiers?: LevelTierRule[];
  showNumericFallback?: boolean;
}) {
  void customTiers;
  const idInfo = getDisplayUserId(user);
  return (
    <>
      {user.customTitle && (
        <CustomTitleBadge
          title={user.customTitle}
          styleKey={user.customTitleStyle}
          size={size}
        />
      )}
      {idInfo.isSpecial ? (
        <SpecialIdBadge
          specialId={idInfo.value}
          styleKey={user.specialIdStyle}
          size={size}
        />
      ) : (
        showNumericFallback && (
          <span
            dir="ltr"
            className="text-[11px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap"
          >
            ID {idInfo.value}
          </span>
        )
      )}
    </>
  );
}

