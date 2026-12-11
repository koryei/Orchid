/**
 * Hardened HTTP transport used by the SDK client.
 *
 * Responsibilities:
 * - path parameter validation (traversal / encoded-slash rejection),
 * - origin-pinned URL building (SSRF protection),
 * - header name/value validation (CRLF / header injection),
 * - JSON body validation and serialization (oversized / deep nesting),
 * - bounded retries with `Retry-After` support,
 * - single-flight auth refresh on `401` (no concurrent refresh race),
 * - credential redaction in every surfaced error.
 */
import { buildEndpointUrl, type QueryValue } from "./build-url-snippet";
import {
  assertSafeHeaderName,
  assertSafePathValue,
  redactSecrets,
  sanitizeHeaderValue,
  serializeJsonBody,
  SingleFlight,
} from "./security";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Arbitrary decoded JSON payload. */
export type Json = unknown;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

/** Pluggable credential source with a refresh exchange. */
export interface AuthProvider {
  /** Header carrying the credential (default `Authorization`). */
  readonly headerName?: string;
  /** Prefix prepended to the credential (default `Bearer `). */
  readonly prefix?: string;
  /** Current credential, or `undefined` when none is available yet. */
  getToken(): string | undefined;
  /** Exchange the refresh credential for a fresh access token. */
  refreshToken(): Promise<string>;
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

/** Configuration of an {@link HttpTransport}. */
export interface TransportConfig {
  readonly baseUrl: string;
  readonly headers?: Record<string, string>;
  readonly appId?: string;
  readonly appKey?: string;
  readonly auth?: AuthProvider;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly fetchFn?: FetchLike;
}

/** Deepest nesting accepted when redacting a response payload. */
const MAX_REDACT_DEPTH = 24;

const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, secrets: readonly (string | undefined)[]): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return redactPayload(JSON.parse(text), secrets, 0);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, redactSecrets(text, secrets));
    }
    return redactSecrets(text, secrets);
  }
}

/** Redact credential-shaped substrings from a decoded payload. */
function redactPayload(value: unknown, secrets: readonly (string | undefined)[], depth: number): unknown {
  if (depth > MAX_REDACT_DEPTH) {
    return "[truncated]";
  }
  if (typeof value === "string") {
    return redactSecrets(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactPayload(entry, secrets, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      out[key] = redactPayload(entry, secrets, depth + 1);
    }
    return out;
  }
  return value;
}

/** Interpolate and validate `{name}` placeholders of an endpoint template. */
export function fillPath(template: string, values: Readonly<Record<string, PathValue>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(assertSafePathValue(name, String(value)));
  });
}

/** Bounded, origin-pinned HTTP transport with retries and auth refresh. */
export class HttpTransport {
  private readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly appId: string | undefined;
  private readonly appKey: string | undefined;
  private readonly auth: AuthProvider | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshFlight = new SingleFlight<string>();
  private token: string | undefined;

  constructor(config: TransportConfig) {
    this.baseUrl = config.baseUrl;
    this.headers = config.headers ?? {};
    this.appId = config.appId;
    this.appKey = config.appKey;
    this.auth = config.auth;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.fetchFn = config.fetchFn ?? globalThis.fetch;
    this.token = config.auth?.getToken();
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    return buildEndpointUrl(this.baseUrl, path, query);
  }

  /** Secrets that must never appear in an error message. */
  private secrets(): readonly (string | undefined)[] {
    return [this.appId, this.appKey, this.token];
  }

  private currentToken(): string | undefined {
    if (this.auth !== undefined) {
      const latest = this.auth.getToken();
      if (latest !== undefined) {
        this.token = latest;
      }
    }
    return this.token;
  }

  /** Refresh the credential at most once for a burst of concurrent 401s. */
  private refresh(stale: string | undefined): Promise<string> {
    return this.refreshFlight.run(async () => {
      if (this.token !== undefined && this.token !== stale) {
        return this.token;
      }
      const auth = this.auth;
      if (auth === undefined) {
        return "";
      }
      const next = await auth.refreshToken();
      this.token = sanitizeHeaderValue(next);
      return this.token;
    });
  }

  private applyHeaders(
    target: Headers,
    source: Readonly<Record<string, string>>,
    options: Readonly<Record<string, string>>
  ): void {
    for (const [key, value] of Object.entries(source)) {
      target.set(assertSafeHeaderName(key), sanitizeHeaderValue(value));
    }
    if (this.appId !== undefined) {
      target.set("App-Id", sanitizeHeaderValue(this.appId));
    }
    if (this.appKey !== undefined) {
      target.set("App-Key", sanitizeHeaderValue(this.appKey));
    }
    const token = this.currentToken();
    if (token !== undefined && token.length > 0 && this.auth !== undefined) {
      const headerName = assertSafeHeaderName(this.auth.headerName ?? "Authorization");
      const prefix = this.auth.prefix ?? "Bearer ";
      target.set(headerName, sanitizeHeaderValue(`${prefix}${token}`));
    }
    for (const [key, value] of Object.entries(options)) {
      target.set(assertSafeHeaderName(key), sanitizeHeaderValue(value));
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** Execute one operation with validation, retries and auth refresh. */
  async request<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, PathValue>>,
    query: Readonly<Record<string, QueryValue>>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : serializeJsonBody(body);
    let attempt = 0;
    let refreshed = false;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        this.applyHeaders(headers, this.headers, options.headers ?? {});
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: payload,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, this.secrets());

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.auth !== undefined && !refreshed) {
          refreshed = true;
          await this.refresh(this.token);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.retryDelay(response, attempt - 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.baseDelayMs * attempt);
          continue;
        }
        if (error instanceof Error) {
          const safe = new Error(redactSecrets(error.message, this.secrets()));
          safe.name = error.name;
          throw safe;
        }
        throw new Error("Request failed");
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}
