/**
 * Shared HTTP primitives of the Batch AI SDK: URL building, sanitisation,
 * retry/backoff, timeouts and single-flight bearer-token refresh.
 *
 * Every hostile input (path parameter, query key, header name/value, bearer
 * token, request body, error detail) is routed through `./security` so the
 * SDK never builds an off-origin URL, never smuggles a CRLF sequence and
 * never echoes a credential.
 */
import {
  SecurityError,
  assertBoundedString,
  assertHttpUrl,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafeKey,
  assertSafePathParam,
  redactSecrets,
  safeJsonStringify,
} from "./security";

/** Query-string value accepted by the request builder. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter value accepted by the request builder. */
export type PathValue = string | number | boolean;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Error thrown for non-2xx responses, timeouts or malformed payloads. */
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

/** Internal marker error raised when an attempt is aborted. */
class AbortSignalError extends Error {
  constructor() {
    super("aborted");
    this.name = "AbortSignalError";
  }
}

/** Header values must never smuggle CR/LF sequences. */
export const sanitizeHeaderValue = (value: string): string => assertSafeHeaderValue(value);

/** Path parameters must not escape their segment. */
export const sanitizePathParam = (value: PathValue): string => assertSafePathParam(value);

/** Resolve a templated path against the configured base origin. */
export function resolveUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams: object = {},
  query: Record<string, QueryValue> = {}
): URL {
  const base = assertHttpUrl(baseUrl);
  const params = pathParams as Record<string, PathValue | undefined>;
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}/${resolved.replace(/^\//, "")}`);
  if (url.origin !== base.origin) {
    throw new SecurityError("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    assertSafeKey(key);
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, assertBoundedString(String(value), "query value"));
    }
  }
  return url;
}

/** Bearer token provider with single-flight refresh semantics. */
export class TokenSource {
  private readonly source: string | (() => string | Promise<string>) | undefined;
  private cached: string | undefined;
  private inflight: Promise<string | undefined> | undefined;
  private refreshes = 0;
  private generation = 0;

  constructor(source?: string | (() => string | Promise<string>)) {
    this.source = source;
  }

  /** True when the token is produced by a refresh callback. */
  get isDynamic(): boolean {
    return typeof this.source === "function";
  }

  /** Number of refresh callback invocations (diagnostics/tests). */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Resolve the current token, sharing one in-flight refresh. */
  get(): Promise<string | undefined> {
    const source = this.source;
    if (typeof source !== "function") {
      return Promise.resolve(source);
    }
    if (this.cached !== undefined) {
      return Promise.resolve(this.cached);
    }
    if (this.inflight) {
      return this.inflight;
    }
    this.refreshes += 1;
    const generation = this.generation;
    const pending = (async (): Promise<string | undefined> => {
      try {
        const value = await source();
        // A refresh invalidated while in flight must not resurrect the token
        // it replaced (concurrent 401 race).
        if (generation === this.generation) {
          this.cached = value;
        }
        return value;
      } finally {
        this.inflight = undefined;
      }
    })();
    this.inflight = pending;
    return pending;
  }

  /**
   * Drop the cached token so the next request refreshes it. When `expected`
   * is given the cache is only dropped if it still holds that token, so
   * concurrent 401s for the same token trigger a single refresh.
   */
  invalidate(expected?: string): void {
    if (expected === undefined || this.cached === expected) {
      this.cached = undefined;
      this.generation += 1;
    }
  }
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const parseBody = (text: string, ok: boolean, status: number): unknown => {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, redactSecrets(text));
    }
    return redactSecrets(text);
  }
};

const retryAfterMs = (header: string | null, fallback: number, max: number): number => {
  if (header === null || header === "") {
    return Math.min(fallback, max);
  }
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, max);
  }
  const date = Date.parse(header);
  if (Number.isFinite(date)) {
    return Math.min(Math.max(date - Date.now(), 0), max);
  }
  return Math.min(fallback, max);
};

const isRetryableStatus = (status: number): boolean => status === 429 || (status > 501 && status < 505);

/** Everything one HTTP request needs. */
export interface RequestSpec {
  readonly url: URL;
  readonly method: string;
  readonly label: string;
  readonly auth: TokenSource;
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
  readonly fetchImpl: FetchLike;
}

/** Reject as soon as `signal` aborts, even if the fetch implementation ignores it. */
function withAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) {
    promise.catch(() => undefined);
    return Promise.reject(new AbortSignalError());
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => reject(new AbortSignalError());
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      }
    );
  });
}

/** Execute a request with retries, timeouts and one 401 re-authentication. */
export async function requestWithRetry<T>(spec: RequestSpec): Promise<T> {
  const staticHeaders = new Headers();
  for (const [key, value] of Object.entries(spec.headers)) {
    staticHeaders.set(assertSafeHeaderName(key), sanitizeHeaderValue(value));
  }
  staticHeaders.set("Accept", "application/json");
  let payload: string | undefined;
  if (spec.body !== undefined) {
    staticHeaders.set("Content-Type", "application/json");
    payload = safeJsonStringify(spec.body);
  }
  let reauthenticated = false;
  for (let attempt = 0; ; attempt += 1) {
    if (spec.signal?.aborted) {
      throw new ApiError("Request aborted by caller", 0, undefined);
    }
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, spec.timeoutMs);
    const forward = (): void => controller.abort();
    spec.signal?.addEventListener("abort", forward, { once: true });
    let token: string | undefined;
    try {
      const headers = new Headers(staticHeaders);
      token = await spec.auth.get();
      if (token) {
        headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
      }
      const response = await withAbort(
        spec.fetchImpl(spec.url, {
          method: spec.method,
          headers,
          body: payload,
          signal: controller.signal,
        }),
        controller.signal
      );
      const status = response.status;
      const parsed = parseBody(await response.text(), response.ok, status);
      if (response.ok) {
        return parsed as T;
      }
      if (status === 401 && spec.auth.isDynamic && !reauthenticated) {
        reauthenticated = true;
        spec.auth.invalidate(token);
        continue;
      }
      if (isRetryableStatus(status) && attempt < spec.maxRetries) {
        await sleep(
          retryAfterMs(response.headers.get("Retry-After"), spec.baseDelayMs * (attempt + 1), spec.maxDelayMs)
        );
        continue;
      }
      const detail = redactSecrets(typeof parsed === "string" ? parsed : JSON.stringify(parsed ?? null), [token]);
      throw new ApiError(`HTTP ${status} for ${spec.method} ${spec.label}: ${detail}`, status, parsed);
    } catch (error) {
      if (timedOut) {
        if (attempt < spec.maxRetries) {
          await sleep(Math.min(spec.baseDelayMs * (attempt + 1), spec.maxDelayMs));
          continue;
        }
        throw new ApiError(`Request timed out after ${spec.timeoutMs}ms`, 0, undefined);
      }
      if (spec.signal?.aborted) {
        throw new ApiError("Request aborted by caller", 0, undefined);
      }
      if (error instanceof AbortSignalError) {
        throw new ApiError("Request aborted by caller", 0, undefined);
      }
      if (error instanceof ApiError) {
        throw error;
      }
      if (attempt >= spec.maxRetries) {
        throw error;
      }
      await sleep(Math.min(spec.baseDelayMs * (attempt + 1), spec.maxDelayMs));
    } finally {
      clearTimeout(timer);
      spec.signal?.removeEventListener("abort", forward);
    }
  }
}
