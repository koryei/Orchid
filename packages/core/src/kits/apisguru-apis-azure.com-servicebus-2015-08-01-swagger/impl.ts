/**
 * Generic request engine of the Service Bus SDK: URL hardening, JSON body
 * sanitising, retries, per-attempt timeouts, abort forwarding and single-flight
 * bearer-token refresh.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import type { RowShape } from "./rows";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Constructor options for the generated clients. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
  /** Fallback subscription id used when a call omits it. */
  subscriptionId?: string;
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE: readonly number[] = [429, 502, 503, 504];
const ALLOWED_HOSTS: readonly string[] = ["management.azure.com"];
const PROTECTED_HEADERS: readonly string[] = ["host", "content-length", "transfer-encoding", "connection"];
const DANGEROUS_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];
const MAX_BODY_BYTES = 1_048_576;
const MAX_DEPTH = 16;
const CTL = /[\u0000-\u001f\u007f]/;

function bad(message: string): Error {
  return new Error(message);
}

function hName(name: string): string {
  const lower = name.toLowerCase();
  if (/[^!#$%&'*+.^_`|~0-9a-z-]/.test(lower)) {
    throw bad("Invalid header name");
  }
  if (PROTECTED_HEADERS.includes(lower)) {
    throw bad(`Header not allowed: ${lower}`);
  }
  return name;
}

function hValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw bad("Invalid CRLF sequence in header value");
  }
  if (CTL.test(value)) {
    throw bad("Invalid control character in header value");
  }
  return value;
}

/**
 * Canonicalize a path parameter: decode repeatedly so an encoded traversal
 * cannot slip through, then reject dot segments, separators and control
 * characters before percent-encoding exactly once.
 */
function seg(value: PathValue): string {
  let raw = String(value);
  for (let i = 0; i < 3; i += 1) {
    let next: string;
    try {
      next = decodeURIComponent(raw);
    } catch {
      throw bad("Malformed path parameter encoding");
    }
    if (next === raw) {
      break;
    }
    raw = next;
  }
  if (raw.length === 0) {
    throw bad("Empty path parameter");
  }
  if (raw.length > 256) {
    throw bad("Path parameter too long");
  }
  if (CTL.test(raw)) {
    throw bad("Control character in path parameter");
  }
  if (/\.\.|[/\\:]/.test(raw)) {
    throw bad("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.includes(key);
}

/** Deep-copy into null-prototype containers, rejecting pollution keys. */
function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw bad("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of Object.keys(source)) {
      if (isDangerousKey(key)) {
        throw bad(`Forbidden key in payload: ${key}`);
      }
      out[key] = sanitizeJson(source[key], depth + 1);
    }
    return out;
  }
  return value;
}

function serializeBody(body: unknown): string {
  const text = JSON.stringify(sanitizeJson(body));
  if (text !== undefined && text.length > MAX_BODY_BYTES) {
    throw bad("Request body too large");
  }
  return text ?? "null";
}

function redact(message: string, secret?: string): string {
  if (!secret || secret.length === 0) {
    return message;
  }
  return message.split(secret).join("[redacted]");
}

/** Hardened primitives, exposed for regression testing. */
export const SANITIZERS = {
  headerName: hName,
  headerValue: hValue,
  pathParam: seg,
  json: sanitizeJson,
  body: serializeBody,
  redact,
} as const;

function abortError(): Error {
  return bad("The operation was aborted");
}

/** Await `ms`, rejecting early with `abortError` when `signal` fires. */
function delay(ms: number, signal?: AbortSignal): Promise<void> {
  if (!signal) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  if (signal.aborted) {
    return Promise.reject(abortError());
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError());
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

type Params = Record<string, PathValue>;
type CallOptions = RequestOptions | undefined;
type GeneratedFn = (a?: unknown, b?: unknown, c?: CallOptions) => Promise<unknown>;

/**
 * Table-driven client base: every row of the operation table is installed as a
 * dispatcher method that funnels into one generic request function.
 */
export class BaseClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string | undefined> | null = null;
  private lastToken: string | undefined;

  constructor(options: ClientOptions, rows: readonly RowShape[]) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? "2015-08-01";
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const self = this as unknown as Record<string, GeneratedFn>;
    for (const row of rows) {
      self[row.name] = (a?: unknown, b?: unknown, c?: CallOptions): Promise<unknown> =>
        row.flag === 2
          ? this.call(row.method, row.path, {}, a as CallOptions)
          : row.flag === 1
            ? this.call(row.method, row.path, a as Params, c, b)
            : this.call(row.method, row.path, a as Params, b as CallOptions);
    }
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(pathTemplate: string, pathParams: object = {}, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw bad(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw bad("Credentials in base URL are not allowed");
    }
    if (!ALLOWED_HOSTS.includes(base.hostname.toLowerCase())) {
      throw bad("Base URL host not allowed (SSRF blocked)");
    }
    const pp = pathParams as Record<string, PathValue>;
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pp[key] === undefined ? this.subscriptionId : pp[key];
      if (value === undefined || value === "") {
        throw bad(`Missing required path parameter: ${key}`);
      }
      return seg(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.origin !== base.origin || url.hostname.toLowerCase() !== base.hostname.toLowerCase()) {
      throw bad("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (isDangerousKey(key)) {
        throw bad(`Forbidden query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** The most recently used bearer token, kept only for message redaction. */
  get lastUsedToken(): string | undefined {
    return this.lastToken;
  }

  /**
   * Resolve the bearer token at most once per in-flight window: concurrent
   * callers share one refresh promise, so an OAuth refresh race can never fire
   * two refreshes or mix a stale token into a later request.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken !== "function") {
      return this.accessToken;
    }
    if (this.pendingToken === null) {
      const refresh = this.accessToken;
      this.pendingToken = (async (): Promise<string | undefined> => {
        try {
          return await refresh();
        } finally {
          this.pendingToken = null;
        }
      })();
    }
    return await this.pendingToken;
  }

  /**
   * Execute one endpoint with retries. A caller abort is terminal: it is never
   * retried and it cancels any pending backoff sleep.
   */
  private async call<T>(
    method: string,
    pathTemplate: string,
    pathParams: object,
    o: CallOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, { "api-version": o?.apiVersion ?? this.apiVersion });
    const payload = body === undefined ? undefined : serializeBody(body);

    for (let attempt = 0; ; attempt += 1) {
      if (o?.signal?.aborted) {
        throw abortError();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      o?.signal?.addEventListener("abort", forwardAbort, { once: true });
      let token: string | undefined;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(hName(key), hValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        token = await this.resolveToken();
        if (token) {
          this.lastToken = token;
          headers.set("Authorization", hValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await delay(this.retryDelay(response, attempt), o?.signal);
          continue;
        }
        throw new ApiError(redact(`HTTP ${response.status} for ${method} ${pathTemplate}`, token), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || o?.signal?.aborted) {
          throw o?.signal?.aborted && !(error instanceof ApiError) ? abortError() : error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1), o?.signal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        o?.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}
