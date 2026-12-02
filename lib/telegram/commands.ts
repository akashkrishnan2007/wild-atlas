export type ParsedCommand = {
  name: string;
  args: string[];
};

/** Parses `/radius@WildAtlasBot 15` into `{ name: 'radius', args: ['15'] }`. */
export const parseCommand = (text: string): ParsedCommand | null => {
  const trimmed = text.trim();
  if (!trimmed.startsWith('/')) return null;
  const [head, ...args] = trimmed.split(/\s+/);
  const name = head.slice(1).split('@')[0].toLowerCase();
  if (!name) return null;
  return { name, args };
};

export const RADIUS_CHOICES_KM = [5, 10, 15, 25] as const;

export const parseRadiusKm = (raw: string | undefined): 5000 | 10000 | 15000 | 25000 | null => {
  if (!raw) return null;
  const value = Number(raw);
  if (!(RADIUS_CHOICES_KM as readonly number[]).includes(value)) return null;
  return (value * 1000) as 5000 | 10000 | 15000 | 25000;
};

export const isLinkCode = (text: string): boolean => /^[A-Za-z0-9]{4}$/.test(text.trim());
