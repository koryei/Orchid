/**
 * Zero-dependency TypeScript SDK for the Azure Security Insights API.
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import { PART_1 } from "./endpoints/part-1";
import { PART_2 } from "./endpoints/part-2";
import { parseRow } from "./row";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Supplies a short-lived bearer token; may be invoked concurrently. */
export type TokenProvider = () => Promise<string>;

/** Workspace-scoped path parameters shared by most operations. */
export interface WorkspaceScope {
  subscriptionId: string;
  resourceGroupName: string;
  operationalInsightsResourceProvider: string;
  workspaceName: string;
}

/** Optional OData query parameters accepted by list operations. */
export interface ODataOptions {
  filter?: string;
  orderBy?: string;
  top?: number;
  skipToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  scope?: WorkspaceScope;
  headers?: Record<string, string>;
  token?: string | TokenProvider;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Arguments accepted by {@link OrchidClient.call}. */
export interface CallArgs {
  params?: Record<string, string>;
  scope?: WorkspaceScope;
  query?: ODataOptions;
  body?: unknown;
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Error thrown when an attempt exceeds the per-attempt timeout. */
export class TimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TimeoutError";
  }
}

/** `{placeholder}` matcher used by path expansion. */
const P = /\{(\w+)\}/g;
/** Control characters, including CR and LF. */
const C = /[\u0000-\u001f\u007f]/;
/** Keys that would enable prototype pollution if copied. */
const K = new Set(["__proto__", "constructor", "prototype"]);
/** Allowed query parameter names. */
const Q = /^[A-Za-z0-9_$.\-[\]]+$/;
/** HTTP statuses worth retrying. */
const S = new Set([429, 502, 503, 504]);
/** Placeholder written instead of a secret. */
const R = "[REDACTED]";
/** Field names whose values may hold credentials. */
const SK = /(?:authorization|cookie|token|secret|password|credential|api[-_]?key)/i;
/** RFC 7230 header-name token characters. */
const HN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
/** Secret-looking substrings inside free-form text. */
const RT = /Bearer\s+\S+|([?&](?:token|access_token|refresh_token|sig|key|code)=)[^&\s]+|\b(?:eyJ[A-Za-z0-9_-]{8,}|sk-[A-Za-z0-9_-]{8,})\b/gi;

/** 100% of the operations defined in the OpenAPI document, one row each. */
const ROWS = [...PART_1, ...PART_2].map(parseRow);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS;

/** Validate a header value, rejecting CRLF and other control characters. */
export function sanitizeHeaderValue(value: string): string {
  if (C.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate a header name against RFC 7230 token characters. */
export function sanitizeHeaderName(name: string): string {
  if (!HN.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject credentials, query strings and non-HTTP protocols in a base URL. */
export function normalizeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not contain credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return url;
}

/** Decode up to three layers of percent-encoding to expose disguised traversal. */
function decodeLayers(raw: string): string {
  let current = raw;
  for (let round = 0; round < 3; round += 1) {
    try {
      const next = decodeURIComponent(current);
      if (next === current) {
        return current;
      }
      current = next;
    } catch {
      return current;
    }
  }
  return current;
}

/**
 * Encode one path parameter, rejecting traversal (raw or percent-encoded),
 * path separators, control characters and oversized values.
 */
export function safeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0 || raw.length > 512) {
    throw new Error("Invalid path parameter length");
  }
  if (C.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  const decoded = decodeLayers(raw);
  if (decoded === "." || decoded.includes("..") || decoded.includes("/") || decoded.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Validate one query parameter value. */
export function safeQueryValue(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length > 2048 || C.test(raw)) {
    throw new Error("Unsafe query parameter value");
  }
  return raw;
}

/**
 * Deep-copy a JSON payload while rejecting prototype-polluting keys and
 * pathological nesting.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > 32) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJson(item, depth + 1));
  }
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (K.has(key)) {
      throw new Error(`Unsafe object key: ${key}`);
    }
    out[key] = sanitizeJson(source[key], depth + 1);
  }
  return out;
}

/** Mask credential-looking substrings inside free-form text. */
export function redactText(value: string): string {
  return value.replace(RT, (_match, query: string | undefined) => (query === undefined ? R : query + R));
}

/** Mask credential-looking fields so they never reach logs or error messages. */
export function redactSecrets(value: unknown, depth = 0): unknown {
  if (depth > 32) {
    return "[TRUNCATED]";
  }
  if (typeof value === "string") {
    return redactText(value);
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item, depth + 1));
  }
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (!K.has(key)) {
      out[key] = SK.test(key) ? R : redactSecrets(source[key], depth + 1);
    }
  }
  return out;
}

/**
 * Compute the delay before the next retry attempt.
 *
 * Honours `Retry-After` in both RFC 7231 forms (delta-seconds and HTTP-date),
 * falls back to capped exponential backoff when the header is absent, zero,
 * negative or unparseable, and never exceeds 30 seconds.
 */
export function retryAfterMs(
  headerValue: string | null,
  attempt: number,
  baseDelayMs: number,
  now: number = Date.now()
): number {
  const fallback = Math.min(baseDelayMs * 2 ** Math.max(0, attempt - 1), 30_000);
  const trimmed = headerValue?.trim();
  if (!trimmed) {
    return fallback;
  }
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return seconds > 0 ? Math.min(seconds * 1000, 30_000) : fallback;
  }
  const delta = Date.parse(trimmed) - now;
  return Number.isNaN(delta) || delta <= 0 ? fallback : Math.min(delta, 30_000);
}

/**
 * True for failures worth retrying: aborted/timeout signals, undici network
 * errors (`TypeError`) and broken response streams. Validation errors thrown by
 * this SDK are plain `Error` instances and are therefore never retried.
 */
export function isTransientError(error: unknown): boolean {
  if (error instanceof TypeError) {
    return true;
  }
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
}

/** Promise-based delay used by retry backoff. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Typed client for the Azure Security Insights API. */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly scope: WorkspaceScope | undefined;
  private readonly h: Headers;
  private readonly t: string | TokenProvider | undefined;
  private tp: Promise<string> | null = null;
  private g = 0;
  private readonly to: number;
  private readonly mr: number;
  private readonly bd: number;
  private readonly f: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl ?? "https://management.azure.com").origin;
    this.apiVersion = options.apiVersion ?? "2019-01-01-preview";
    this.scope = options.scope;
    const headers = new Headers();
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers.set(sanitizeHeaderName(name), sanitizeHeaderValue(value));
    }
    this.h = headers;
    this.t = options.token;
    if (typeof this.t === "string") {
      sanitizeHeaderValue(this.t);
    }
    this.to = options.timeoutMs ?? 15_000;
    this.mr = options.maxRetries ?? 2;
    this.bd = options.baseDelayMs ?? 50;
    this.f = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (C.test(path) || path.includes("\\")) {
      throw new Error("Unsafe request path");
    }
    const url = new URL(path.startsWith("/") ? path : `/${path}`, this.baseUrl);
    if (url.origin !== this.baseUrl) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL must not contain credentials");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (!Q.test(key) || K.has(key)) {
        throw new Error("Unsafe query parameter name");
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, safeQueryValue(value));
      }
    }
    return url;
  }

  /** Expand a path template with per-call parameters, falling back to the scope. */
  private expand(template: string, args: CallArgs): string {
    const bag = (args.scope ?? this.scope) as unknown as Record<string, string> | undefined;
    return template.replace(P, (_match, name: string) => {
      const value = args.params?.[name] ?? bag?.[name];
      if (value === undefined) {
        throw new Error("Missing required workspace scope");
      }
      return safeSegment(value);
    });
  }

  /** Resolve the bearer token exactly once for concurrent callers (single-flight). */
  private token(): Promise<string> | undefined {
    const option = this.t;
    if (option === undefined) {
      return undefined;
    }
    if (typeof option === "string") {
      return Promise.resolve(option);
    }
    if (this.tp === null) {
      const pending = option().then((value) => {
        sanitizeHeaderValue(value);
        return value;
      });
      this.tp = pending;
      pending.catch(() => {
        if (this.tp === pending) {
          this.tp = null;
          this.g += 1;
        }
      });
    }
    return this.tp;
  }

  /**
   * Drop the cached token so the next call refreshes it. With
   * `expectedGeneration` the token is only dropped if no other caller
   * refreshed it meanwhile, so concurrent 401s trigger one refresh.
   */
  invalidateToken(expectedGeneration?: number): void {
    if (expectedGeneration !== undefined && expectedGeneration !== this.g) {
      return;
    }
    this.tp = null;
    this.g += 1;
  }

  /** Execute one endpoint by `operationId` (see {@link SDK_ENDPOINTS}). */
  call<T = unknown>(operationId: string, args: CallArgs = {}): Promise<T> {
    const row = ROWS.find((entry) => entry.operationId === operationId);
    if (!row) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const query = args.query ?? {};
    return this.req<T>(
      row.method,
      this.expand(row.path, args),
      { $filter: query.filter, $orderby: query.orderBy, $top: query.top, $skipToken: query.skipToken },
      args.body,
      args.signal
    );
  }

  private async req<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const payloadSource = body === undefined ? undefined : sanitizeJson(body);
    let attempt = 0;
    let refreshed = false;

    for (;;) {
      if (signal?.aborted) {
        throw new Error(`Request aborted: ${method} ${path}`);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.to);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(this.h);
        headers.set("Accept", "application/json");
        const generation = this.g;
        const token = await this.token();
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        let payload: string | undefined;
        if (payloadSource !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(payloadSource);
        }

        const response = await this.f(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", 200, text);
            }
            parsed = text;
          }
        }

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && typeof this.t === "function" && !refreshed) {
          refreshed = true;
          this.invalidateToken(generation);
          continue;
        }
        if (S.has(response.status) && attempt < this.mr) {
          attempt += 1;
          await sleep(retryAfterMs(response.headers.get("Retry-After"), attempt, this.bd));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          redactSecrets(parsed)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (signal?.aborted) {
          throw new Error(`Request aborted: ${method} ${path}`);
        }
        const transient = timedOut || isTransientError(error);
        if (transient && attempt < this.mr) {
          attempt += 1;
          await sleep(retryAfterMs(null, attempt, this.bd));
          continue;
        }
        if (timedOut) {
          throw new TimeoutError(`Request timed out after ${this.to}ms: ${method} ${path}`);
        }
        if (transient) {
          throw new Error(`Request failed: ${method} ${path}`);
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
