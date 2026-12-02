type LogLevel = 'info' | 'warn' | 'error';

export type LogFields = {
  route?: string;
  request_id?: string;
  update_id?: string;
  kind?: string;
  outcome?: string;
  latency_ms?: number;
  status?: number;
  job?: string;
  count?: number;
  [key: string]: string | number | boolean | null | undefined;
};

const SENSITIVE_KEYS = new Set([
  'lat',
  'lon',
  'latitude',
  'longitude',
  'coordinate',
  'coordinates',
  'chat_id',
  'token',
  'token_hash',
  'message',
  'correction_message',
  'database_url',
  'home_geohash5',
]);

const sanitize = (fields: LogFields): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (SENSITIVE_KEYS.has(key)) continue;
    out[key] = value;
  }
  return out;
};

export const logEvent = (level: LogLevel, fields: LogFields): void => {
  const line = JSON.stringify({
    level,
    ts: new Date().toISOString(),
    ...sanitize(fields),
  });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
};

export const logRequest = (
  route: string,
  requestId: string,
  outcome: string,
  startedAt: number,
  extra: LogFields = {},
): void => {
  logEvent(outcome === 'error' ? 'error' : 'info', {
    route,
    request_id: requestId,
    outcome,
    latency_ms: Date.now() - startedAt,
    ...extra,
  });
};
