import { createHash, randomUUID } from 'node:crypto';
import { env } from '@/lib/env';
import { badRequest, unauthorized, ApiError } from './errors';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type Lang = 'en' | 'ta';

export const parseCookies = (request: Request): Record<string, string> => {
  const raw = request.headers.get('cookie');
  if (!raw) return {};
  const out: Record<string, string> = {};
  for (const pair of raw.split(';')) {
    const index = pair.indexOf('=');
    if (index < 0) continue;
    const key = pair.slice(0, index).trim();
    const value = pair.slice(index + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
};

export const getLang = (request: Request): Lang => {
  const url = new URL(request.url);
  const query = url.searchParams.get('lang');
  if (query === 'en' || query === 'ta') return query;
  const cookie = parseCookies(request).wa_lang;
  if (cookie === 'en' || cookie === 'ta') return cookie;
  return env.DEFAULT_LANG;
};

export const getDeviceId = (request: Request): string | null => {
  if (env.NODE_ENV !== 'production') {
    const override = request.headers.get('x-device-id');
    if (override && UUID_RE.test(override)) return override;
  }
  const cookie = parseCookies(request).wa_device;
  return cookie && UUID_RE.test(cookie) ? cookie : null;
};

export const ensureDevice = (request: Request): { id: string; isNew: boolean } => {
  const existing = getDeviceId(request);
  if (existing) return { id: existing, isNew: false };
  return { id: randomUUID(), isNew: true };
};

export const requireDevice = (request: Request): { id: string; isNew: boolean } => {
  const device = getDeviceId(request);
  if (!device) throw unauthorized('A device identity is required.');
  return { id: device, isNew: false };
};

export const deviceCookie = (id: string): string => {
  const secure = env.NODE_ENV === 'production' ? '; Secure' : '';
  return `wa_device=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}`;
};

export const langCookie = (lang: Lang): string => {
  const secure = env.NODE_ENV === 'production' ? '; Secure' : '';
  return `wa_lang=${lang}; Path=/; SameSite=Lax; Max-Age=31536000${secure}`;
};

export const clientIp = (request: Request): string => {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') ?? '0.0.0.0';
};

/** We only ever store a salted hash of an IP address. */
export const ipHash = (request: Request): string =>
  createHash('sha256')
    .update(`${clientIp(request)}:${env.RATE_LIMIT_SALT}`)
    .digest('hex')
    .slice(0, 40);

export const deviceRateKey = (deviceId: string, action: string): string =>
  createHash('sha256').update(`${action}:${deviceId}`).digest('hex').slice(0, 40);

export const parseJsonBody = async <T>(request: Request, maxBytes = 8 * 1024): Promise<T> => {
  const length = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(length) && length > maxBytes) {
    throw new ApiError('PAYLOAD_TOO_LARGE', 'Request body is too large.');
  }
  const text = await request.text();
  if (Buffer.byteLength(text, 'utf8') > maxBytes) {
    throw new ApiError('PAYLOAD_TOO_LARGE', 'Request body is too large.');
  }
  if (!text.trim()) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw badRequest('Request body must be valid JSON.');
  }
};

export const requireCronAuth = (request: Request): void => {
  if (!env.CRON_SECRET) throw unauthorized('CRON_SECRET is not configured.');
  const header = request.headers.get('authorization') ?? '';
  const expected = `Bearer ${env.CRON_SECRET}`;
  if (header.length !== expected.length) throw unauthorized('Missing or invalid bearer token.');
  let mismatch = 0;
  for (let i = 0; i < expected.length; i += 1) {
    mismatch |= header.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  if (mismatch !== 0) throw unauthorized('Missing or invalid bearer token.');
};

export const isUuid = (value: string): boolean => UUID_RE.test(value);

export const withSetCookie = (response: Response, cookie: string): Response => {
  response.headers.append('set-cookie', cookie);
  return response;
};
