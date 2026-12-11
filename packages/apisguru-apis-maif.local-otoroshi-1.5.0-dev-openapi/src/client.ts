/**
 * Zero-dependency TypeScript SDK for the Otoroshi Admin API (1.5.0-dev).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`, `btoa`.
 * No runtime npm dependencies.
 *
 * The API surface is table driven: every operation is one row in
 * `./endpoints/part-1` / `./endpoints/part-2` (`"<M> <path>|<operationId>"`)
 * and every client method is installed on the prototype from that table, so
 * 100% `(METHOD, path)` parity with
 * `specs/valid/apisguru-apis-maif.local-otoroshi-1.5.0-dev-openapi.json` is
 * guaranteed while each path is stored exactly once.
 *
 * Hostile input is rejected: origin escapes (SSRF), path traversal, header
 * injection (CRLF), prototype-polluting or cyclic request bodies, and
 * credential leakage in error messages.
 */
import { PART1 } from "./endpoints/part-1";
import { PART2 } from "./endpoints/part-2";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every generated client method. */
export interface RequestOptions {
  /** Values substituted into `{name}` path segments (URL-encoded). */
  pathParams?: Record<string, string | number>;
  /** Query string parameters; `undefined` values are skipped. */
  query?: Record<string, string | number | boolean | undefined>;
  /** JSON request body. */
  body?: unknown;
  /** Extra headers for this call. */
  headers?: Record<string, string>;
  /** Aborts the call. */
  signal?: AbortSignal;
}

/** Configuration for {@link OtoroshiClient}. */
export interface OtoroshiClientOptions {
  /** API root, defaults to the spec server `http://otoroshi-api.oto.tools/`. */
  baseUrl?: string;
  /** Basic-auth client id (`Otoroshi-Client-Id`). */
  clientId?: string;
  /** Basic-auth client secret (`Otoroshi-Client-Secret`). */
  clientSecret?: string;
  /** Static bearer token, used when no client id is supplied. */
  token?: string;
  /**
   * Auth refresh hook invoked at most once per request after a `401`.
   * Concurrent refreshes are collapsed into a single call. Return the new
   * `Authorization` header value, or `undefined` to keep the current one.
   */
  onUnauthorized?: () => Promise<string | undefined>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class OtoroshiApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "OtoroshiApiError";
    this.status = status;
    this.body = body;
  }
}

/** Error thrown when untrusted input would be unsafe to send. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

const MAX_RETRY_AFTER_MS = 5000;
const RETRYABLE_STATUS = new Set([408, 429, 502, 503, 504]);
const DEFAULT_BASE_URL = "http://otoroshi-api.oto.tools";
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_PAYLOAD_DEPTH = 32;

/**
 * Rejects CRLF, NUL and other control characters that would allow header
 * injection, and returns the value unchanged when it is safe.
 */
export function assertSafeHeader(name: string, value: string): string {
  if (/[\r\n\0]/.test(name) || /[\r\n\0]/.test(value)) {
    throw new SecurityError("Header name or value contains control characters");
  }
  return value;
}

/** Rejects traversal segments and absolute URLs smuggled in a path. */
export function assertSafePath(path: string): string {
  if (!path.startsWith("/")) {
    throw new SecurityError(`Path must be absolute: ${path}`);
  }
  if (/[\r\n\0\\]/.test(path) || /(^|\/)\.\.(\/|$)/.test(path) || /^\/\//.test(path)) {
    throw new SecurityError(`Unsafe path: ${path}`);
  }
  return path;
}

/**
 * Walks a JSON payload rejecting prototype-polluting keys, cycles and
 * excessive nesting before anything is serialized.
 */
export function assertSafePayload(value: unknown): void {
  const seen = new WeakSet<object>();
  const walk = (node: unknown, depth: number): void => {
    if (depth > MAX_PAYLOAD_DEPTH) {
      throw new SecurityError("Payload nesting is too deep");
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (seen.has(node)) {
      throw new SecurityError("Payload contains a cycle");
    }
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    for (const [key, child] of Object.entries(node)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new SecurityError(`Forbidden payload key: ${key}`);
      }
      walk(child, depth + 1);
    }
  };
  walk(value, 0);
}

/** Removes credentials from a URL before it is put in an error message. */
export function redactUrl(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.username = "";
    parsed.password = "";
    return parsed.toString();
  } catch {
    return url;
  }
}

/**
 * Joins the configured base URL with an API path, rejecting anything that
 * could escape the configured origin (SSRF / protocol smuggling) or walk up
 * the path with traversal segments.
 */
export function buildUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    throw new SecurityError(`Unsupported protocol: ${base.protocol}`);
  }
  assertSafePath(path);
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin) {
    throw new SecurityError("Resolved URL escaped the configured origin");
  }
  if (basePath !== "" && !url.pathname.startsWith(`${basePath}/`)) {
    throw new SecurityError("Resolved URL escaped the configured base path");
  }
  return url.toString();
}

/** Collapses concurrent calls into one in-flight promise. */
export function createSingleFlight<T>(): (task: () => Promise<T>) => Promise<T> {
  let inFlight: Promise<T> | undefined;
  return (task: () => Promise<T>): Promise<T> => {
    if (inFlight === undefined) {
      inFlight = task().finally(() => {
        inFlight = undefined;
      });
    }
    return inFlight;
  };
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof OtoroshiApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Parses a `Retry-After` header (delta seconds or HTTP date) into a bounded
 * millisecond delay, or `undefined` when absent/unparseable.
 */
function parseRetryAfter(value: string | null): number | undefined {
  if (value === null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    if (seconds < 0) {
      return undefined;
    }
    return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return undefined;
  }
  const delta = date - Date.now();
  return delta > 0 ? Math.min(delta, MAX_RETRY_AFTER_MS) : 0;
}

/** Names of the `{param}` placeholders of a path template. */
export function pathParamNames(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Substitutes `{name}` placeholders with URL-encoded parameter values. */
export function fillPath(path: string, params: Record<string, string | number> = {}): string {
  return path.replace(/\{([^}]+)\}/g, (_whole, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new SecurityError(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/** Appends the query parameters that are defined. */
export function withQuery(
  path: string,
  query: Record<string, string | number | boolean | undefined> = {}
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      search.append(key, String(value));
    }
  }
  const qs = search.toString();
  return qs.length === 0 ? path : `${path}?${qs}`;
}

/** Typed client for the Otoroshi Admin API. */
export class OtoroshiClient {
  readonly baseUrl: string;
  private authorization?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly refreshAuthFn?: () => Promise<string | undefined>;
  private readonly refreshFlight: (task: () => Promise<string | undefined>) => Promise<string | undefined>;

  constructor(options: OtoroshiClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    if (options.clientId !== undefined) {
      this.authorization = `Basic ${btoa(`${options.clientId}:${options.clientSecret ?? ""}`)}`;
    } else if (options.token !== undefined) {
      this.authorization = `Bearer ${options.token}`;
    }
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.refreshAuthFn = options.onUnauthorized;
    this.refreshFlight = createSingleFlight<string | undefined>();
  }

  /** Low-level transport with retries, timeouts, auth refresh and abort support. */
  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    if (options.body !== undefined) {
      assertSafePayload(options.body);
    }
    let resolved = fillPath(assertSafePath(path), options.pathParams);
    resolved = withQuery(resolved, options.query);
    const url = buildUrl(this.baseUrl, resolved);
    const extraHeaders = options.headers ?? {};
    let attempt = 0;
    let refreshed = false;
    for (;;) {
      try {
        return await this.attempt<T>(method, url, options.body, extraHeaders, options.signal);
      } catch (err) {
        if (!refreshed && err instanceof OtoroshiApiError && err.status === 401 && this.refreshAuthFn !== undefined) {
          refreshed = true;
          const next = await this.refreshFlight(this.refreshAuthFn);
          if (next !== undefined) {
            this.authorization = next;
          }
          continue;
        }
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const delay =
          err instanceof OtoroshiApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        attempt += 1;
        await sleep(delay);
      }
    }
  }

  private async attempt<T>(
    method: string,
    url: string,
    body: unknown,
    extraHeaders: Record<string, string>,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
      headers.set(assertSafeHeader(key, value), value);
    }
    if (this.authorization !== undefined) {
      headers.set("Authorization", assertSafeHeader("Authorization", this.authorization));
    }
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onAbort = (): void => controller.abort();
    signal?.addEventListener("abort", onAbort, { once: true });
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new OtoroshiApiError(`HTTP ${response.status} for ${method} ${redactUrl(url)}`, response.status, parsed);
      if (RETRYABLE_STATUS.has(response.status)) {
        const hinted = parseRetryAfter(response.headers.get("Retry-After"));
        if (hinted !== undefined) {
          error.retryAfterMs = hinted;
        }
      }
      throw error;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  }
}

/** Parses one table row into an endpoint descriptor. */
function parseRow(row: string): SdkEndpoint {
  const space = row.indexOf(" ");
  const sep = row.indexOf("|");
  return {
    method: row.slice(0, space),
    path: row.slice(space + 1, sep),
    operationId: row.slice(sep + 1),
  };
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [...PART1, ...PART2].map(parseRow);

/** Callable shape of a generated client method. */
export type ClientMethod = <T = unknown>(options?: RequestOptions) => Promise<T>;

// The generated prototype methods are declared here so consumers keep
// IntelliSense and strict typing even though they are installed at runtime.
export interface OtoroshiClient {
  [operationId: string]: ClientMethod | unknown;
}

for (const endpoint of SDK_ENDPOINTS) {
  Object.defineProperty(OtoroshiClient.prototype, endpoint.operationId, {
    value: function (this: OtoroshiClient, options?: RequestOptions): Promise<unknown> {
      return this.request(endpoint.method, endpoint.path, options ?? {});
    },
    writable: true,
    configurable: true,
  });
}
