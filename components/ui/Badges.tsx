'use client';

import { ACCESS_META, FACET_META, type AccessBadgeState, type Facet, type Language, type SourceGrade } from '@/lib/taxonomy';

const ACCESS_STYLES: Record<
  AccessBadgeState,
  { bg: string; text: string; dot: string; border: string }
> = {
  OPEN: { bg: '#bbedd9', text: '#003729', dot: '#16a34a', border: '#a3dfc8' },
  SEASONAL: { bg: '#fef3c7', text: '#92400e', dot: '#eab308', border: '#fde68a' },
  PERMIT: { bg: '#ffedd5', text: '#c2410c', dot: '#f97316', border: '#fed7aa' },
  RESTRICTED: { bg: '#ffdad6', text: '#93000a', dot: '#ba1a1a', border: '#fecaca' },
  CLOSED: { bg: '#ebe8e4', text: '#404945', dot: '#6b7280', border: '#d6d3ce' },
  UNKNOWN: { bg: '#f0edea', text: '#5c5f5a', dot: '#9ca3af', border: '#e5e2de' },
};

export function AccessBadge({
  status,
  lang = 'en',
  size = 'sm',
}: {
  status: AccessBadgeState;
  lang?: Language;
  size?: 'xs' | 'sm' | 'md';
}) {
  const style = ACCESS_STYLES[status] ?? ACCESS_STYLES.UNKNOWN;
  const label =
    status === 'UNKNOWN'
      ? lang === 'ta'
        ? 'தெரியவில்லை'
        : 'UNKNOWN'
      : lang === 'ta'
        ? ACCESS_META[status].ta
        : ACCESS_META[status].en.toUpperCase();

  const sizeClass =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[10px] leading-[14px]'
      : size === 'md'
        ? 'px-2.5 py-1 text-[11px] leading-[14px]'
        : 'px-2 py-0.5 text-[10px] leading-[14px]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[4px] font-mono font-bold tracking-[0.6px] uppercase border shrink-0 ${sizeClass}`}
      style={{
        backgroundColor: style.bg,
        color: style.text,
        borderColor: style.border,
      }}
    >
      <span
        className="size-[6px] rounded-full shrink-0"
        style={{ backgroundColor: style.dot }}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  );
}

const FACET_STYLES: Record<Facet, { bg: string; text: string; dot: string }> = {
  NATURE: { bg: 'rgba(60, 122, 74, 0.1)', text: '#3c7a4a', dot: '#3c7a4a' },
  WATER: { bg: 'rgba(43, 110, 143, 0.1)', text: '#2b6e8f', dot: '#2b6e8f' },
  SACRED: { bg: 'rgba(190, 24, 93, 0.08)', text: '#9d174d', dot: '#be185d' },
  HERITAGE: { bg: 'rgba(180, 83, 9, 0.09)', text: '#92400e', dot: '#b45309' },
  INDUSTRIAL: { bg: '#f0edea', text: '#404945', dot: '#5c5f5a' },
  URBAN: { bg: 'rgba(49, 46, 129, 0.08)', text: '#312e81', dot: '#4338ca' },
  DARK_HISTORY: { bg: '#ebe8e4', text: '#44403c', dot: '#57534e' },
};

export function FacetBadge({
  facet,
  lang = 'en',
  showDot = false,
}: {
  facet: Facet;
  lang?: Language;
  showDot?: boolean;
}) {
  const style = FACET_STYLES[facet] ?? FACET_STYLES.NATURE;
  const meta = FACET_META[facet];
  const label = lang === 'ta' ? meta.ta : meta.en;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] text-[10px] leading-[14px] font-semibold tracking-[0.5px] uppercase shrink-0 ${
        lang === 'ta' ? 'font-tamil' : ''
      }`}
      style={{ backgroundColor: style.bg, color: style.text }}
    >
      {showDot && (
        <span
          className="size-[5px] rounded-full shrink-0"
          style={{ backgroundColor: style.dot }}
          aria-hidden="true"
        />
      )}
      <span>{label}</span>
    </span>
  );
}

const GRADE_STYLES: Record<SourceGrade, { bg: string; text: string }> = {
  A: { bg: '#003729', text: '#ffffff' },
  B: { bg: '#1e4e3f', text: '#ffffff' },
  C: { bg: '#bbedd9', text: '#003729' },
  D: { bg: '#ffdad6', text: '#93000a' },
};

export function GradeBadge({
  grade,
  prefix = 'GRADE',
}: {
  grade: SourceGrade;
  prefix?: string | null;
}) {
  const s = GRADE_STYLES[grade] ?? GRADE_STYLES.C;
  return (
    <span
      className="inline-flex items-center justify-center px-2 py-0.5 rounded-[2px] font-mono text-[10px] font-bold tracking-[0.6px] uppercase shrink-0"
      style={{ backgroundColor: s.bg, color: s.text }}
    >
      {prefix ? `${prefix} ${grade}` : grade}
    </span>
  );
}
