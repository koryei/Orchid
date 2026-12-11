/**
 * Resilience primitives shared by the SDK client: retry policy with
 * `Retry-After` support, per-attempt timeouts, abort propagation, defensive
 * body parsing and single-flight OAuth token caching.
 *
 * Only Web Standards are used (`fetch`, `Headers`, `AbortController`).
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Caller owned signal; aborting it cancels the call and all of its retries. */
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
  }
}

/** Error thrown when a single attempt exceeds the configured timeout. */
export class TimeoutError extends Error {
  constructor(readonly timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
  }
}

/** Options passed to a {@link TokenProvider}. */
export interface TokenProviderOptions {
  /** True when the service rejected the previously cached token. */
  forceRefresh: boolean;
}

/**
 * Asynchronous source of OAuth bearer tokens.
 *
 * The client calls it at most once per refresh wave: concurrent requests share
 * the same in-flight promise (single-flight), so an expiring token never
 * triggers a refresh stampede.
 */
export type TokenProvider = (options: TokenProviderOptions) => Promise<string>;

/** Statuses that are worth retrying: rate limits and transient outages. */
const RETRYABLE = new Set([429, 502, 503, 504]);

/** Replace bearer credentials and known secrets before a message is surfaced. */
export function redact(text: string, secrets: readonly string[] = []): string {
  let out = text.replace(/\b(bearer|basic)\s+[^\s,;]+/gi, "$1 [REDACTED]");
  out = out.replace(/\b(?:sig|token|key|secret|password)=[^&\s]+/gi, "[REDACTED]");
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

/**
 * Validate an HTTP header name.
 *
 * RFC 7230 token characters only: anything else (CR, LF, colon, space) could
 * split the header block and smuggle a second header.
 */
export function assertHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject header values that could smuggle a second header (CRLF injection). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Parse a `Retry-After` header into milliseconds.
 *
 * Supports both RFC 7231 forms: delta-seconds (`120`) and HTTP-date
 * (`Wed, 21 Oct 2015 07:28:00 GMT`). Returns `undefined` for absent or
 * unparseable values.
 */
export function parseRetryAfter(header: string | null, now: number = Date.now()): number | undefined {
  const value = header?.trim();
  if (!value) {
    return undefined;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : Math.max(0, date - now);
}

/**
 * Parse a response body.
 *
 * Empty bodies (for example a `204 No Content`) yield `undefined`; malformed
 * JSON on a successful response is an error, while malformed JSON on an error
 * response is preserved as raw text so callers can still inspect it.
 */
function parseBody(text: string, ok: boolean): unknown {
  if (!text) {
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

/** Abort-aware delay used between retry attempts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("The operation was aborted"));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("The operation was aborted"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Construction options of an {@link HttpTransport}. */
export interface TransportOptions {
  /** Fetch implementation, defaults to `globalThis.fetch` at call time. */
  fetch?: FetchLike;
  /** Per-attempt timeout in milliseconds (default 30000, `0` disables it). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504, timeouts and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Static bearer token. */
  accessToken?: string;
  /** OAuth token source; enables single-flight refresh after a 401. */
  tokenProvider?: TokenProvider;
}

/**
 * Retrying HTTP transport: honours `Retry-After`, caps the number of retries,
 * never retries a caller abort, and refreshes OAuth tokens exactly once per
 * rejected token.
 */
export class HttpTransport {
  private readonly fetchOption: FetchLike | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly headers: Record<string, string>;
  private readonly accessToken: string | undefined;
  private readonly provider: TokenProvider | undefined;
  private cached: string | undefined;
  private pending: Promise<string> | undefined;

  constructor(options: TransportOptions = {}) {
    this.fetchOption = options.fetch;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.provider = options.tokenProvider;
  }

  /** Secrets that must never appear in a surfaced message. */
  private secrets(): string[] {
    const values = [this.cached, this.accessToken].filter(
      (value): value is string => typeof value === "string" && value.length > 0
    );
    for (const value of Object.values(this.headers)) {
      if (value.length >= 4) {
        values.push(value);
      }
    }
    return values;
  }

  /** Redact this transport's credentials from an arbitrary message. */
  private scrub(message: string): string {
    return redact(message, this.secrets());
  }

  /**
   * Resolve the bearer token, sharing one in-flight refresh between callers.
   *
   * A rejected token triggers at most one refresh: concurrent 401s join the
   * in-flight promise instead of starting their own.
   */
  private async token(force = false): Promise<string | undefined> {
    if (!this.provider) {
      return this.accessToken;
    }
    if (this.pending) {
      return this.pending;
    }
    if (force) {
      this.cached = undefined;
    }
    if (this.cached !== undefined) {
      return this.cached;
    }
    this.pending = this.provider({ forceRefresh: force })
      .then((value) => {
        this.cached = value;
        return value;
      })
      .finally(() => {
        this.pending = undefined;
      });
    return this.pending;
  }

  /** Perform one logical request, retrying transient failures. */
  async request<T>(method: string, url: URL, body: unknown, options: RequestOptions = {}): Promise<T> {
    const signal = options.signal;
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let attempt = 0;
    let authRetried = false;

    for (;;) {
      if (signal?.aborted) {
        throw new Error("The operation was aborted");
      }
      const token = await this.token();
      const timeout = this.timeoutMs > 0 ? AbortSignal.timeout(this.timeoutMs) : undefined;
      const control = signal && timeout ? AbortSignal.any([signal, timeout]) : (signal ?? timeout);
      let response: Response;
      let text: string;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const fetchFn: FetchLike = this.fetchOption ?? globalThis.fetch;
        response = await fetchFn(url, { method, headers, body: payload, signal: control });
        text = await response.text();
      } catch (error) {
        if (signal?.aborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.baseDelayMs * attempt, signal);
          continue;
        }
        if (timeout?.aborted) {
          throw new TimeoutError(this.timeoutMs);
        }
        throw this.scrubError(error);
      }

      const parsed = parseBody(text, response.ok);
      if (response.ok) {
        return parsed as T;
      }
      if (response.status === 401 && !authRetried && this.provider) {
        authRetried = true;
        if (this.cached === token) {
          await this.token(true);
        } else {
          await this.token();
        }
        continue;
      }
      if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
        const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
        attempt += 1;
        await sleep(
          retryAfter === undefined ? this.baseDelayMs * attempt : Math.min(retryAfter, 2_000),
          signal
        );
        continue;
      }
      throw new ApiError(
        this.scrub(`HTTP ${response.status} for ${method} ${url.pathname}`),
        response.status,
        parsed
      );
    }
  }

  /** Re-throw an error with credentials redacted, preserving its type when clean. */
  private scrubError(error: unknown): unknown {
    const message = error instanceof Error ? error.message : String(error);
    const clean = this.scrub(message);
    if (clean === message) {
      return error;
    }
    const replacement = error instanceof Error ? new Error(clean) : new Error("Request failed");
    return replacement;
  }
}
