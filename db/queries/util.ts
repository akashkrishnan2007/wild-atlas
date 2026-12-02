import type { Localized } from '@/lib/types';

/** postgres-js returns a RowList; accept both RowList and a plain array. */
export const toRows = <T>(result: unknown): T[] => {
  if (Array.isArray(result)) return result as T[];
  if (result && typeof result === 'object' && 'rows' in result) {
    return (result as { rows: T[] }).rows;
  }
  return Array.from(result as ArrayLike<T>);
};

export const num = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const int = (value: unknown): number | null => {
  const parsed = num(value);
  return parsed === null ? null : Math.trunc(parsed);
};

export const dateOnly = (value: unknown): string | null => {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = String(value);
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : null;
};

export const iso = (value: unknown): string | null => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

export const hhmm = (value: unknown): string | null => {
  if (!value) return null;
  const text = String(value);
  return /^\d{2}:\d{2}/.test(text) ? text.slice(0, 5) : null;
};

export const localized = (en: unknown, ta: unknown): Localized => ({
  en: en == null ? '' : String(en),
  ta: ta == null ? '' : String(ta),
});

export const localizedOrNull = (en: unknown, ta: unknown): Localized | null => {
  if (en == null || ta == null || en === '' || ta === '') return null;
  return { en: String(en), ta: String(ta) };
};

export const stringArray = <T extends string>(value: unknown): T[] => {
  if (Array.isArray(value)) return value as T[];
  if (typeof value === 'string' && value.startsWith('{')) {
    return value
      .slice(1, -1)
      .split(',')
      .map((item) => item.replace(/^"|"$/g, ''))
      .filter(Boolean) as T[];
  }
  return [];
};

/** "human:r.kumar" -> "R Kumar"; "human:content-team" -> "Content Team". */
export const displayName = (value: unknown, fallback = 'Wild Atlas reviewer'): string => {
  if (!value) return fallback;
  const raw = String(value).replace(/^human:/, '').replace(/[_-]+/g, ' ').trim();
  if (!raw) return fallback;
  return raw.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
};
