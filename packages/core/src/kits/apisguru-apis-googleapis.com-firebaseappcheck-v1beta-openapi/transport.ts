/**
 * HTTP transport for the Firebase App Check SDK.
 *
 * One generic request function serves every operation: it validates path
 * values, query keys and JSON bodies before anything reaches the network,
 * retries throttled or transient responses with capped backoff, and coalesces
 * concurrent OAuth refreshes into a single in-flight promise.
 */
import type {
  CallOptions,
  ClientOptions,
  FetchLike,
  QueryValue,
  RequestOptions,
  TokenProvider,
} from "./types";

const DEFAULT_BASE_URL = "https://firebaseappcheck.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);
const HEADER_NAME_RE = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Hard cap on a serialised request body (bytes of UTF-8 JSON). */
export const MAX_BODY_BYTES = 1_048_576;
/** Hard cap on nested JSON container depth accepted by the SDK. */
export const MAX_BODY_DEPTH = 32;
/** Hard cap on the length of any single query or path value. */
export const MAX_VALUE_LENGTH = 8_192;
/** Hard cap on any server-requested retry delay, in milliseconds. */
export const MAX_RETRY_DELAY_MS = 2_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Removes bearer credentials from any text that may be logged or rethrown. */
export function redactSecrets(text: string): string {
  return text
    .replace(/Bearer\s+[^\s"',;]+/gi, "Bearer [redacted]")
    .replace(/([?&](?:key|access_token|token)=)[^&\s"']+/gi, "$1[redacted]");
}

/** Rejects keys that would pollute prototypes when copied into a plain object. */
export function assertSafeKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Prototype pollution attempt blocked: ${key}`);
  }
}

/**
 * Guards a JSON value against prototype-pollution keys, excessive nesting and
 * oversized payloads. Cycles are rejected as well.
 */
export function assertSafeJson(value: unknown, depth = 0, seen: WeakSet<object> = new WeakSet()): void {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error(`JSON payload exceeds maximum depth of ${MAX_BODY_DEPTH}`);
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (seen.has(value)) {
    throw new Error("JSON payload contains a cyclic reference");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    if (value.length > 10_000) {
      throw new Error("JSON array exceeds maximum length of 10000");
    }
    for (const item of value) {
      assertSafeJson(item, depth + 1, seen);
    }
    return;
  }
  for (const [key, entry] of Object.entries(value)) {
    assertSafeKey(key);
    assertSafeJson(entry, depth + 1, seen);
  }
}

/** Serialises a request body after validating it for size, depth and pollution. */
export function serializeBody(body: unknown): string {
  assertSafeJson(body);
  const payload = JSON.stringify(body);
  if (payload === undefined) {
    throw new Error("Request body is not JSON serialisable");
  }
  if (Buffer.byteLength(payload, "utf8") > MAX_BODY_BYTES) {
    throw new Error(`Request body exceeds maximum size of ${MAX_BODY_BYTES} bytes`);
  }
  return payload;
}

function assertSafeValue(value: string): void {
  if (value.length > MAX_VALUE_LENGTH) {
    throw new Error(`Value exceeds maximum length of ${MAX_VALUE_LENGTH}`);
  }
  if (/[\u0000-\u0008\u000a-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in value");
  }
}

function mergeQuery(
  ...records: readonly (Readonly<Record<string, QueryValue>> | undefined)[]
): Record<string, QueryValue> {
  const merged: Record<string, QueryValue> = {};
  for (const record of records) {
    if (!record) continue;
    for (const [key, value] of Object.entries(record)) {
      assertSafeKey(key);
      if (value !== undefined && value !== null) merged[key] = value;
    }
  }
  return merged;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertSameOrigin(url: URL, allowedOrigin: string): void {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== allowedOrigin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
}

function encodePathValue(value: string): string {
  assertSafeValue(value);
  return value
    .split("/")
    .map((segment) => {
      let decoded = segment;
      try {
        decoded = decodeURIComponent(segment);
      } catch {
        decoded = segment;
      }
      for (const candidate of [segment, decoded]) {
        if (candidate === "." || candidate === ".." || /\.\.[/\\]|[/\\]\.\./.test(candidate)) {
          throw new Error("Invalid path segment (path traversal blocked)");
        }
        if (/[\\\u0000-\u001f\u007f]/.test(candidate)) {
          throw new Error("Invalid path segment (illegal character)");
        }
      }
      return encodeURIComponent(segment).replace(/%3A/gi, ":");
    })
    .join("/");
}

function fillPath(template: string, params: Readonly<Record<string, string>> | undefined): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string) => {
    const value = params ? params[key] : undefined;
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathValue(value);
  });
}

function parseBody(text: string, ok: boolean): unknown {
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

/**
 * Parses a `Retry-After` header (delta-seconds or HTTP-date) into
 * milliseconds, capped by {@link MAX_RETRY_DELAY_MS}. Returns `null` when the
 * header is absent or unparseable so the caller falls back to backoff.
 */
export function parseRetryAfter(header: string | null): number | null {
  if (header === null) return null;
  const text = header.trim();
  if (text.length === 0) return null;
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    return Math.min(Math.round(Number(text) * 1000), MAX_RETRY_DELAY_MS);
  }
  const date = Date.parse(text);
  if (Number.isNaN(date)) return null;
  const delta = date - Date.now();
  if (delta <= 0) return 0;
  return Math.min(delta, MAX_RETRY_DELAY_MS);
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

/** Error thrown when the caller aborts a request (never retried). */
export class AbortError extends Error {
  constructor(message = "Request aborted by caller") {
    super(message);
    this.name = "AbortError";
  }
}

/** True when an error was caused by aborting the request. */
export function isAbortError(error: unknown): boolean {
  if (error instanceof AbortError) return true;
  if (error instanceof Error) {
    return error.name === "AbortError" || /abort/i.test(error.message);
  }
  return false;
}

/**
 * Origin-locked, retrying HTTP client shared by every App Check operation.
 *
 * Typed methods of `client.ts` only choose a verb and a path template; every
 * transport concern (validation, auth, timeouts, aborts, retries) lives here.
 */
export class Transport {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || /^[/\\]{2}/.test(relative)) {
      throw new Error("Protocol-relative paths are not allowed (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    assertSameOrigin(url, origin);
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeKey(key);
      if (value === undefined || value === null || value === "") continue;
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        const text = String(value);
        assertSafeValue(text);
        url.searchParams.set(key, text);
      } else {
        for (const item of value) {
          assertSafeValue(item);
          url.searchParams.append(key, item);
        }
      }
    }
    return url;
  }

  /**
   * Resolve the bearer token, coalescing concurrent refreshes into one
   * in-flight promise so parallel requests never race the OAuth endpoint.
   */
  async getAccessToken(): Promise<string | undefined> {
    if (!this.tokenProvider) {
      return this.accessToken;
    }
    if (!this.pendingToken) {
      this.pendingToken = this.tokenProvider().finally(() => {
        this.pendingToken = null;
      });
    }
    return this.pendingToken;
  }

  /** Sends one request for a verb and a path template. */
  async call<T>(method: string, pathTemplate: string, options: CallOptions = {}): Promise<T> {
    const path = fillPath(pathTemplate, options.pathParams);
    const query = mergeQuery(this.apiKey ? { key: this.apiKey } : undefined, options.query);
    const url = this.buildUrl(path, query);
    if (options.signal?.aborted) {
      throw new AbortError();
    }
    const token = await this.getAccessToken();
    const payload = options.body === undefined ? undefined : serializeBody(options.body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (!HEADER_NAME_RE.test(key)) {
            throw new Error("Invalid header name");
          }
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
          await sleep(retryAfter ?? this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${pathTemplate}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw new AbortError();
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(redactSecrets(error instanceof Error ? error.message : "Request failed"));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw new Error(redactSecrets(`Request failed: ${method} ${pathTemplate}`));
  }
}

/** Shared option merging used by every typed SDK method. */
export function mergeRequestQuery(
  query: Record<string, QueryValue> | undefined,
  extra: RequestOptions["query"]
): Record<string, QueryValue> {
  return mergeQuery(query, extra);
}
