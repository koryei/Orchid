/**
 * Request engine of the PandaScore SDK: one generic request function with
 * timeout, retry, auth and JSON handling, shared by every endpoint.
 */
import { appendQueryParams, encodePathParam, resolveOriginLocked } from "../../origin-lock";
import { asQueryParams, type QueryMap } from "./query";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for the client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API token sent as an `Authorization: Bearer` header. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Resolved transport settings shared by every request. */
export interface TransportConfig {
  readonly baseUrl: string;
  readonly token: string | undefined;
  readonly headers: Readonly<Record<string, string>>;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly fetchFn: FetchLike;
}

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function fillPath(
  path: string,
  values: Record<string, string | number | boolean | undefined>
): string {
  return path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined || value === null || String(value).length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathParam(value);
  });
}

/** Fills a path template and appends the query string, origin-locked. */
export function buildUrl(
  baseUrl: string,
  path: string,
  query?: QueryMap,
  pathParams: Record<string, string | number | boolean | undefined> = {}
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const filled = fillPath(path, pathParams);
  const withQuery = appendQueryParams(filled, asQueryParams(query ?? {}));
  return new URL(resolveOriginLocked(baseUrl, withQuery));
}

/** Defaults and normalises the constructor options of the SDK. */
export function resolveTransport(options: ClientOptions, defaultBaseUrl: string): TransportConfig {
  return {
    baseUrl: options.baseUrl ?? defaultBaseUrl,
    token: options.token,
    headers: options.headers ?? {},
    timeoutMs: options.timeoutMs ?? 15_000,
    maxRetries: options.maxRetries ?? 2,
    baseDelayMs: options.baseDelayMs ?? 50,
    fetchFn: options.fetch ?? globalThis.fetch,
  };
}

function requestHeaders(cfg: TransportConfig): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(cfg.headers)) {
    headers.set(key, sanitizeHeaderValue(value));
  }
  headers.set("Accept", "application/json");
  if (cfg.token !== undefined && cfg.token.length > 0) {
    headers.set("Authorization", `Bearer ${sanitizeHeaderValue(cfg.token)}`);
  }
  return headers;
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Performs one HTTP request with timeout, abort forwarding, retry with
 * backoff and JSON decoding. Non-2xx responses become {@link ApiError}.
 */
export async function sendRequest<T>(
  cfg: TransportConfig,
  method: string,
  path: string,
  query: QueryMap,
  options: RequestOptions,
  pathParams: Record<string, string | number | boolean | undefined> = {}
): Promise<T> {
  const url = buildUrl(cfg.baseUrl, path, query, pathParams);
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= cfg.maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const response = await cfg.fetchFn(url, {
        method,
        headers: requestHeaders(cfg),
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text, response.ok);

      if (response.ok) {
        return parsed as T;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < cfg.maxRetries) {
        await sleep(retryDelay(response, attempt, cfg.baseDelayMs));
        continue;
      }
      throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      lastError = error;
      if (attempt < cfg.maxRetries) {
        await sleep(cfg.baseDelayMs * (attempt + 1));
        continue;
      }
      throw error;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  if (lastError instanceof Error) {
    throw lastError;
  }
  throw new Error(`Request failed: ${method} ${path}`);
}
