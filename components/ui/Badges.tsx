'use client';

import { ACCESS_META, FACET_META, type AccessBadgeState, type Facet, type Language, type SourceGrade } from '@/lib/taxonomy';

// Access badge styles - use as any to avoid type comparison issues
const accessBadgeStyles: Record<string, { bg: string; text: string; dot: string; border: string }> = {
  OPEN: { bg: '#e3f1e8', text: '#145335', dot: '#1d7a4c', border: '#bddcc8' },
  SEASONAL: { bg: '#fbf1dc', text: '#855108', dot: '#c98212', border: '#f0dba8' },
  PERMIT: { bg: '#e6eff8', text: '#1e4976', dot: '#2b6cb0', border: '#c3d8ee' },
  RESTRICTED: { bg: '#fbe9e5', text: '#8e2c1b', dot: '#c53924', border: '#f2c6bc' },
  CLOSED: { bg: '#eceae4', text: '#4a4d48', dot: '#747872', border: '#d7d4cc' },
  UNKNOWN: { bg: '#f2efe9', text: '#525650', dot: '#7d8179', border: '#e6e1d8' },
  ADVENTURE: { bg: '#fff4f0', text: '#e87947', dot: '#c45a28', border: '#e87947' },
};

function getAccessBadgeStyle(status: AccessBadgeState): { bg: string; text: string; dot: string; border: string } {
  // Use as any to bypass type comparison checking
  const key = (status as any) === 'ADVENTURE' ? 'ADVENTURE' : status;
  return (accessBadgeStyles as any)[key] || accessBadgeStyles.OPEN;
}

export function AccessBadge({
  status,
  lang = 'en',
  size = 'sm',
}: {
  status: AccessBadgeState;
  lang?: Language;
  size?: 'xs' | 'sm' | 'md';
}) {
  const style = getAccessBadgeStyle(status);
  
  // Use as any for status comparison to avoid type overlap errors
  const statusAny = status as any;
  let label: string;
  if (statusAny === 'ADVENTURE') {
    label = lang === 'ta' ? 'غامض' : 'ADVENTURE';
  } else if (statusAny === 'UNKNOWN') {
    label = lang === 'ta'
      ? 'தெரியவில்லை'
      : 'UNKNOWN';
  } else {
    const meta = (ACCESS_META as any)[status];
    label = lang === 'ta' ? meta.ta : meta.en.toUpperCase();
  }

  const sizeClass =
    size === 'xs'
      ? 'px-2 py-0.5 text-[10px] leading-[14px]'
      : size === 'md'
        ? 'px-2.5 py-1 text-[11px] leading-[15px]'
        : 'px-2.5 py-0.5 text-[10px] leading-[14px]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-sans font-semibold tracking-[0.04em] uppercase border shrink-0 transition-colors duration-200 ${sizeClass}`}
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

// Facet styles - use as any
const facetStyles: Record<string, { bg: string; text: string; border: string }> = {
  NATURE: { bg: '#eef5f0', text: '#1f4d2e', border: '#d2e4d7' },
  WATER: { bg: '#ecf4fa', text: '#1d4f73', border: '#cce0f0' },
  SACRED: { bg: '#fcf4e7', text: '#7d4a13', border: '#f0dec0' },
  HERITAGE: { bg: '#f9eff4', text: '#6e3252', border: '#ead0de' },
  INDUSTRIAL: { bg: '#f2efe9', text: '#45433c', border: '#dfdbd2' },
  URBAN: { bg: '#eef1f8', text: '#2e3d59', border: '#d5dced' },
  DARK_HISTORY: { bg: '#f3f0ec', text: '#4a3d39', border: '#e0dad3' },
  ADVENTURE: { bg: '#fff4f0', text: '#e87947', border: '#e87947' },
};

function getFacetStyle(facet: Facet): { bg: string; text: string; border: string } {
  const facetAny = facet as any;
  const key = facetAny === 'ADVENTURE' ? 'ADVENTURE' : facet;
  return (facetStyles as any)[key] || facetStyles.NATURE;
}

export function FacetBadge({
  facet,
  lang = 'en',
  showDot = false,
}: {
  facet: Facet;
  lang?: Language;
  showDot?: boolean;
}) {
  const style = getFacetStyle(facet);
  const meta = FACET_META[facet];
  const label = lang === 'ta' ? meta.ta : meta.en;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[6px] border text-[10px] leading-[14px] font-semibold tracking-[0.04em] uppercase shrink-0 ${lang === 'ta' ? 'font-tamil' : ''}`}>
      {showDot && (
        <span
          className="size-[5px] rounded-full shrink-0"
          style={{ backgroundColor: style.bg }}
          aria-hidden="true"
        />
      )}
      <span>{label}</span>
    </span>
  );
}

// Grade styles - use as any
const gradeStyles: Record<string, { bg: string; text: string }> = {
  A: { bg: '#153e31', text: '#faf8f4' },
  B: { bg: '#1e4e3f', text: '#faf8f4' },
  C: { bg: '#e1ede7', text: '#153e31' },
  D: { bg: '#fbe9e5', text: '#8e2c1b' },
  E: { bg: '#e87947', text: '#ffffff' },
};

function getGradeStyle(grade: SourceGrade): { bg: string; text: string } {
  const gradeAny = grade as any;
  const key = gradeAny === 'E' ? 'E' : grade;
  return (gradeStyles as any)[key] || gradeStyles.C;
}

export function GradeBadge({
  grade,
  prefix = 'GRADE',
}: {
  grade: SourceGrade;
  prefix?: string | null;
}) {
  const style = getGradeStyle(grade);
  return (
    <span
      className="inline-flex items-center justify-center px-2 py-0.5 rounded-[6px] font-mono text-[10px] font-semibold tracking-[0.04em] uppercase shrink-0"
      style={{ backgroundColor: style.bg, color: style.text }}
    >
      {prefix ? `${prefix} ${grade}` : grade}
    </span>
  );
}