/**
 * Retrying JSON transport shared by the SDK client.
 *
 * Everything transport-related lives here: header validation, timeouts, abort
 * signals, retry with backoff and hostile-payload parsing. A client only has
 * to supply the endpoint row and the call arguments.
 */
import { assertSafeHeaders, redactSecrets, sanitizeJson } from "./hardened";
import { appendQuery, fillPath, resolveSameOrigin, type QueryValue } from "./urls";

/** Loose JSON object shape used for free-form payloads and responses. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of an endpoint table. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-request overrides accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Per-call arguments accepted by {@link Transport.request}. */
export interface CallArgs {
  p?: Record<string, string | number | boolean | undefined>;
  q?: Record<string, QueryValue>;
  b?: unknown;
  o?: RequestOptions;
}

/** Configuration shared by the client and the transport. */
export interface TransportConfig {
  baseUrl: string;
  headers: Record<string, string>;
  fetch: typeof globalThis.fetch;
  timeoutMs: number;
  maxRetries: number;
  baseDelayMs: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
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

/** Error thrown when a caller aborts a request (in flight or while backing off). */
export class AbortError extends Error {
  constructor(message = "Request aborted") {
    super(message);
    this.name = "AbortError";
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Longest error detail echoed into an error message. */
const MAX_ERROR_DETAIL = 200;

/** Largest request body serialised before the transport refuses it. */
const MAX_BODY_BYTES = 8 * 1024 * 1024;

/** Drops the synthetic `#fragment` marker used to name query-only parameters. */
export function template(path: string): string {
  return path.replace(/#.*/s, "");
}

/**
 * Parses a response body, dropping prototype-polluting keys and capping the
 * nesting depth so a hostile payload can never exhaust the stack.
 */
export function parseBody(text: string): unknown {
  if (text === "") {
    return undefined;
  }
  try {
    return sanitizeJson(JSON.parse(text) as unknown);
  } catch {
    return text;
  }
}

/** Serialises a request body, refusing documents that are absurdly large. */
export function serializeBody(body: unknown): string {
  const text = JSON.stringify(body) ?? "";
  if (text.length > MAX_BODY_BYTES) {
    throw new Error("Refusing oversized request body");
  }
  return text;
}

/** Redacted, length-capped excerpt of a response body for error messages. */
export function errorDetail(parsed: unknown): string {
  const text = typeof parsed === "string" ? parsed : JSON.stringify(parsed) ?? "";
  if (text === "") {
    return "";
  }
  return `: ${redactSecrets(text.slice(0, MAX_ERROR_DETAIL))}`;
}

/**
 * Waits `ms`, rejecting early with {@link AbortError} if `signal` aborts.
 * Without this, an abort during retry backoff would be ignored and the request
 * would still be retried.
 */
export function delay(ms: number, signal: AbortSignal | undefined): Promise<void> {
  if (signal?.aborted === true) {
    return Promise.reject(new AbortError());
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort(): void {
      clearTimeout(timer);
      reject(new AbortError());
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Delay before the next attempt, honouring a bounded `Retry-After` header. */
export function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2e3);
  }
  return baseDelayMs * (attempt + 1);
}

/** Origin-locked, retrying JSON transport for one API. */
export class Transport {
  readonly config: TransportConfig;

  constructor(config: TransportConfig) {
    this.config = config;
    assertSafeHeaders(config.headers);
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.config.baseUrl, template(path));
  }

  /** Sends one endpoint request, retrying transient failures. */
  async request<T>(endpoint: EndpointSpec, args: CallArgs = {}): Promise<T> {
    const { timeoutMs, maxRetries, baseDelayMs, fetch, headers: defaults, signal } = this.config;
    const withParams = fillPath(template(endpoint.path), args.p ?? {});
    const url = resolveSameOrigin(this.config.baseUrl, appendQuery(withParams, args.q ?? {}));
    const external = args.o?.signal ?? signal;
    const payload = args.b === undefined ? undefined : serializeBody(args.b);
    const extraHeaders = args.o?.headers ?? {};
    assertSafeHeaders(extraHeaders);
    let lastError: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(defaults);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await fetch(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          clearTimeout(timer);
          external?.removeEventListener("abort", onAbort);
          await delay(backoffMs(attempt, baseDelayMs, response.headers.get("Retry-After")), external);
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${endpoint.operationId}${errorDetail(parsed)}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError) {
          throw error;
        }
        if (external?.aborted === true || attempt >= maxRetries) {
          throw error;
        }
        await delay(backoffMs(attempt, baseDelayMs, null), external);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }
}
