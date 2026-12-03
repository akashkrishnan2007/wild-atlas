export const CACHE_CONTROL = {
  publicRead: 'public, s-maxage=300, stale-while-revalidate=600',
  dossier: 'public, max-age=0, must-revalidate, s-maxage=3600, stale-while-revalidate=86400',
  suggest: 'public, s-maxage=60',
  pack: 'public, max-age=60, must-revalidate',
  immutable: 'public, max-age=31536000, immutable',
  noStore: 'no-store',
} as const;

export type JsonInit = {
  status?: number;
  cache?: string;
  headers?: Record<string, string>;
};

export const jsonResponse = (data: unknown, init: JsonInit = {}): Response => {
  const headers: Record<string, string> = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': init.cache ?? CACHE_CONTROL.noStore,
    ...(init.headers ?? {}),
  };
  return new Response(JSON.stringify(data), {
    status: init.status ?? 200,
    headers,
  });
};

export const textResponse = (
  body: string,
  init: { status?: number; cache?: string; headers?: Record<string, string> } = {},
): Response =>
  new Response(body, {
    status: init.status ?? 200,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': init.cache ?? CACHE_CONTROL.noStore,
      ...(init.headers ?? {}),
    },
  });

export const methodNotAllowed = (allow: string): Response =>
  jsonResponse(
    {
      error: {
        code: 'METHOD_NOT_ALLOWED',
        message: `Method not allowed. Use ${allow}.`,
        requestId: 'req_method',
      },
    },
    { status: 405, headers: { Allow: allow } },
  );

export const withCache = (cache: string, headers: Record<string, string> = {}) => ({
  cache,
  headers,
});
