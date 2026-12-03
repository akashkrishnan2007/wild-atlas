import { z } from 'zod';
import { randomUUID } from 'node:crypto';

export const ERROR_CODES = {
  VALIDATION_FAILED: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  CONFLICT: 409,
  GONE: 410,
  PAYLOAD_TOO_LARGE: 413,
  UNPROCESSABLE: 422,
  RATE_LIMITED: 429,
  INTERNAL: 500,
  UNAVAILABLE: 503,
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

export type ErrorDetail = { path: string; message: string };

export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details?: ErrorDetail[];
  readonly headers?: Record<string, string>;

  constructor(
    code: ErrorCode,
    message: string,
    options: { details?: ErrorDetail[]; headers?: Record<string, string>; status?: number } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = options.status ?? ERROR_CODES[code];
    this.details = options.details;
    this.headers = options.headers;
  }
}

export const badRequest = (message: string, details?: ErrorDetail[]): ApiError =>
  new ApiError('VALIDATION_FAILED', message, { details });

export const notFound = (message = 'Resource not found.'): ApiError =>
  new ApiError('NOT_FOUND', message);

export const gone = (message = 'This resource has been retired.'): ApiError =>
  new ApiError('GONE', message);

export const unauthorized = (message = 'Missing or invalid credentials.'): ApiError =>
  new ApiError('UNAUTHORIZED', message);

export const forbidden = (message = 'Forbidden.'): ApiError =>
  new ApiError('FORBIDDEN', message);

export const conflict = (message: string): ApiError => new ApiError('CONFLICT', message);

export const unprocessable = (message: string): ApiError =>
  new ApiError('UNPROCESSABLE', message);

export const rateLimited = (retryAfterSeconds: number, limit: number): ApiError =>
  new ApiError('RATE_LIMITED', 'Rate limit exceeded.', {
    headers: {
      'Retry-After': String(Math.max(1, retryAfterSeconds)),
      'X-RateLimit-Limit': String(limit),
      'X-RateLimit-Remaining': '0',
    },
  });

export const unavailable = (message = 'Service temporarily unavailable.'): ApiError =>
  new ApiError('UNAVAILABLE', message, { headers: { 'Retry-After': '30' } });

export const getRequestId = (request: Request): string => {
  const supplied = request.headers.get('x-request-id');
  if (supplied && /^[A-Za-z0-9_.:-]{1,80}$/.test(supplied)) return supplied;
  return `req_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
};

const zodDetails = (error: z.ZodError): ErrorDetail[] =>
  error.issues.map((issue) => ({
    path: issue.path.length ? issue.path.join('.') : '(root)',
    message: issue.message,
  }));

const DATABASE_UNAVAILABLE_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'EAI_AGAIN',
  'ETIMEDOUT',
  'CONNECT_TIMEOUT',
  'ENETUNREACH',
  'EHOSTUNREACH',
  '57P01',
  '08006',
]);

/**
 * Drizzle wraps driver failures in a `DrizzleQueryError`, so the useful socket
 * code (for example `CONNECT_TIMEOUT`) lives on `error.cause` rather than the
 * top-level error. Walk the chain so a DNS/network outage becomes a retryable
 * 503 instead of a generic 500.
 */
const isDatabaseUnavailable = (error: unknown): boolean => {
  let current: unknown = error;

  for (let depth = 0; depth < 4 && current instanceof Error; depth += 1) {
    const code = (current as Error & { code?: string }).code;
    if (code && DATABASE_UNAVAILABLE_CODES.has(code)) return true;

    if (
      /ECONNREFUSED|ECONNRESET|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|CONNECT_TIMEOUT|ENETUNREACH|EHOSTUNREACH|connection refused|connect timeout|getaddrinfo|database .* unavailable/i.test(
        current.message,
      )
    ) {
      return true;
    }

    current = (current as Error & { cause?: unknown }).cause;
  }

  return false;
};

export const errorResponse = (error: unknown, requestId: string): Response => {
  let apiError: ApiError;

  if (error instanceof ApiError) {
    apiError = error;
  } else if (error instanceof z.ZodError) {
    apiError = new ApiError('VALIDATION_FAILED', 'Request validation failed.', {
      details: zodDetails(error),
    });
  } else if (isDatabaseUnavailable(error)) {
    apiError = unavailable('Database check failed.');
  } else {
    apiError = new ApiError('INTERNAL', 'An unexpected error occurred.');
  }

  const body = {
    error: {
      code: apiError.code,
      message: apiError.message,
      ...(apiError.details ? { details: apiError.details } : {}),
      requestId,
    },
  };

  const headers: Record<string, string> = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-request-id': requestId,
    ...(apiError.headers ?? {}),
  };

  return new Response(JSON.stringify(body), { status: apiError.status, headers });
};

/**
 * Runs a route handler with a stable request id, error envelope and structured
 * logging. Never leaks a stack trace or SQL to the client.
 */
export const runApi = async (
  route: string,
  request: Request,
  handler: (requestId: string) => Promise<Response>,
): Promise<Response> => {
  const requestId = getRequestId(request);
  const startedAt = Date.now();
  try {
    const response = await handler(requestId);
    response.headers.set('x-request-id', requestId);
    return response;
  } catch (error) {
    const response = errorResponse(error, requestId);
    // Imported lazily so edge bundles that only use pure helpers stay small.
    const { logRequest } = await import('@/lib/logger');
    logRequest(route, requestId, 'error', startedAt, {
      status: response.status,
    });
    return response;
  }
};
