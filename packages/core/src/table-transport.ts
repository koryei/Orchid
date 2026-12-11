/**
 * Shared request pipeline for table-driven SDK transports.
 *
 * A transport is just a configured origin, a header bag, a fetch
 * implementation and a retry budget; everything that turns one operation row
 * plus one flat input object into an HTTP call lives here so every generated
 * package keeps only its endpoint table and its domain wiring.
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController.
 */
import { appendQueryParams, fillPathTemplate, resolveOriginLocked, splitTemplate, type HttpQueryParams } from "./origin-lock";
import { assertBoundedValue, assertSafeHeader, redactBody, redactSecrets } from "./guarded-input";
import { splitRequestInput, type RouteFields } from "./sdk-table";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of an SDK endpoint manifest. */
export interface SdkEndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface SdkRequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration shared by every generated client. */
export interface TableClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Arguments understood by the shared transport. */
export interface SdkCallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: HttpQueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/**
 * Error thrown for every non-2xx response.
 *
 * The message carries only the numeric status and the operation ID; the body
 * is redacted so a credential echoed by the service never reaches a log.
 */
export class SdkApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "SdkApiError";
    this.status = status;
    this.body = redactBody(body);
  }
}

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Base transport shared by every generated endpoint method.
 *
 * Transport concerns (origin locking, header validation, bounded payloads,
 * timeouts, abort signals, retry with backoff) live in one place so endpoint
 * methods stay declarative.
 */
export class TableTransport {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly errorClass: typeof SdkApiError;

  constructor(
    config: TableClientConfig,
    defaults: { baseUrl: string; headers?: Record<string, string>; errorClass?: typeof SdkApiError } = { baseUrl: "" }
  ) {
    this.baseUrl = (config.baseUrl ?? defaults.baseUrl).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...defaults.headers, ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.errorClass = defaults.errorClass ?? SdkApiError;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: HttpQueryParams): string {
    return resolveOriginLocked(this.baseUrl, appendQueryParams(path, query ?? {}));
  }

  /** Runs one operation described by `method`, `operationId` and `template`. */
  protected call<T>(
    method: string,
    operationId: string,
    template: string,
    input?: unknown,
    route: RouteFields = { p: [], q: [] },
    options: SdkRequestOptions = {}
  ): Promise<T> {
    const flat = input !== null && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const split = splitRequestInput(flat, route);
    return this.request<T>(method, operationId, template, {
      pathParams: split.pathParams as SdkCallOptions["pathParams"],
      query: split.query,
      body: split.body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** Executes one HTTP call against the configured origin. */
  protected async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: SdkCallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: HttpQueryParams = { ...options.query };
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    if (options.body !== undefined) {
      assertBoundedValue(options.body);
    }
    const extraHeaders = options.headers ?? {};
    for (const [name, value] of Object.entries(extraHeaders)) {
      assertSafeHeader(name, String(value));
    }
    const url = this.buildUrl(fillPathTemplate(parts.path, options.pathParams ?? {}), query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new this.errorClass(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof SdkApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }
}
