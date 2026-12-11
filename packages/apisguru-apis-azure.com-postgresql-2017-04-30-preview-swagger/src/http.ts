/**
 * Hardened HTTP engine for the SDK: URL construction, parameter filling,
 * retries and error redaction. All hostile input crosses the guards in
 * `guard.ts` before it can reach a URL, a header or a request body.
 */
import {
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafeHeaders,
  assertSafeKeyName,
  assertSafeSegment,
  forwardAbort,
  safeJsonStringify,
} from "./guard";
import type { ClientOptions, FetchLike, QueryValue, RequestOptions } from "./types";

/** Client settings kept in one place to keep the bundle small. */
export interface Cfg {
  v: string;
  t: string | undefined;
  h: Record<string, string>;
  ms: number;
  r: number;
  d: number;
  f: FetchLike;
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

const RETRYABLE = new Set<number>([429, 502, 503, 504]);

/** Default API root used when no base URL is supplied. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Build the immutable client configuration from constructor options. */
export function makeCfg(options: ClientOptions): Cfg {
  const headers = options.headers ?? {};
  assertSafeHeaders(headers);
  if (options.timeoutMs !== undefined && (!Number.isFinite(options.timeoutMs) || options.timeoutMs <= 0)) {
    throw new Error("Invalid timeoutMs: must be a positive number");
  }
  return {
    v: options.apiVersion ?? "2017-04-30-preview",
    t: options.accessToken,
    h: headers,
    ms: options.timeoutMs ?? 15_000,
    r: Math.max(0, Math.min(options.maxRetries ?? 2, 10)),
    d: options.baseDelayMs ?? 50,
    f: options.fetch ?? globalThis.fetch,
  };
}

/** Remove a secret (and any bearer fragment of it) from a message. */
export function redact(message: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return message;
  }
  let out = message;
  if (secret.length >= 4 && out.includes(secret)) {
    out = out.split(secret).join("[REDACTED]");
  }
  const bearer = /bearer\s+([^\s"',;]+)/gi;
  out = out.replace(bearer, (match, token: string) =>
    token.toLowerCase() === "[redacted]" ? match : "Bearer [REDACTED]"
  );
  return out;
}

/** Replace every `{name}` placeholder with a guarded, encoded parameter value. */
export function fill(path: string, params: object): string {
  const source = params as Record<string, unknown>;
  return path.replace(/\{(\w+)\}/g, (_match, key: string) => {
    assertSafeKeyName(key);
    const value = source[key];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafeSegment(value, key));
  });
}

/** Build a same-origin URL for a known endpoint path, refusing SSRF targets. */
export function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue> = {}): URL {
  const base = assertSafeBaseUrl(baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl);
  const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== new URL(base).origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    assertSafeKeyName(key);
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, assertSafeHeader(String(value), key));
    }
  }
  return url;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parse(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function backoff(response: Response, attempt: number, base: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  return retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : base * (attempt + 1);
}

/** One request, with bounded retries and redacted error messages. */
export async function send(
  cfg: Cfg,
  baseUrl: string,
  method: string,
  path: string,
  apiVersion: string,
  body: unknown,
  options: RequestOptions
): Promise<unknown> {
  const url = buildUrl(baseUrl, path, { "api-version": apiVersion });
  const payload = body === undefined ? undefined : safeJsonStringify(body);

  for (let attempt = 0; ; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.ms);
    const forward = forwardAbort(options.signal, controller);
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(cfg.h)) {
        headers.set(key, assertSafeHeader(value, key));
      }
      headers.set("Accept", "application/json");
      if (cfg.t !== undefined) {
        headers.set("Authorization", `Bearer ${assertSafeHeader(cfg.t, "authorization")}`);
      }
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
        init.body = payload;
      }

      const response = await cfg.f(url, init);
      const parsed = parse(await response.text(), response.ok);
      if (response.ok) {
        return parsed;
      }
      if (RETRYABLE.has(response.status) && attempt < cfg.r) {
        await sleep(backoff(response, attempt, cfg.d));
        continue;
      }
      throw new ApiError(redact(`HTTP ${response.status} for ${method} ${path}`, cfg.t), response.status, parsed);
    } catch (error) {
      const retryable = !(error instanceof ApiError) && attempt < cfg.r;
      if (!retryable) {
        if (error instanceof Error && !(error instanceof ApiError)) {
          const message = redact(error.message, cfg.t);
          if (message !== error.message) {
            throw new Error(message);
          }
        }
        throw error;
      }
      await sleep(cfg.d * (attempt + 1));
    } finally {
      clearTimeout(timer);
      if (forward) {
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}
