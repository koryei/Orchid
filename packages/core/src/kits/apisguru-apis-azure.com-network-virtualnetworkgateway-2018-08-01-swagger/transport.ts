/**
 * Request engine of the Azure Virtual Network Gateway SDK: origin-pinned URL
 * building, bearer-token coalescing, bounded retries with `Retry-After`
 * backoff and per-attempt timeouts with abort forwarding.
 */
import {
  assertPath,
  assertPathSegment,
  assertQueryParam,
  assertSafeKey,
  headerName,
  headerValue,
  redact,
  serializePayload,
} from "./guards";
import type {
  ApiResult,
  ClientOptions,
  FetchLike,
  QueryValue,
  RequestOptions,
  TokenProvider,
} from "./types";

/** API root of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://management.azure.com";
/** `api-version` of the OpenAPI document. */
export const DEFAULT_API_VERSION = "2018-08-01";

const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const RETRY_AFTER_CAP_MS = 2_000;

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

/** Options passed to {@link Transport.send}. */
export interface SendOptions {
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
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

/** Bounded `Retry-After` delay, falling back to linear backoff. */
function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const header = response.headers.get("Retry-After");
  if (header !== null) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1_000, RETRY_AFTER_CAP_MS);
    }
    const date = Date.parse(header);
    if (Number.isFinite(date)) {
      const delta = date - Date.now();
      if (delta > 0) {
        return Math.min(delta, RETRY_AFTER_CAP_MS);
      }
    }
  }
  return baseDelayMs * (attempt + 1);
}

/** Validate and fill every `{param}` placeholder of a route path. */
export function fillPath(path: string, args: readonly unknown[], slot: number): string {
  let index = slot;
  let filled = "";
  let cursor = 0;
  for (let open = path.indexOf("{"); open >= 0; open = path.indexOf("{", cursor)) {
    const close = path.indexOf("}", open);
    if (close < 0) {
      break;
    }
    const key = path.slice(open + 1, close);
    const value = args[index++] as string | undefined;
    if (!value) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    assertPathSegment(key, value);
    filled += path.slice(cursor, open) + encodeURIComponent(value);
    cursor = close + 1;
  }
  return filled + path.slice(cursor);
}

/**
 * Transport shared by every generated client: it owns the origin-pinned URL
 * builder, the single-flight token cache and the retry loop.
 */
export class Transport {
  readonly baseUrl: string;
  readonly apiVersion: string;
  protected readonly hdr: Readonly<Record<string, string>>;
  private readonly src: string | TokenProvider | undefined;
  private readonly tmo: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly ff: FetchLike;
  private cached: string | undefined;
  private inflight: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.src = options.token;
    this.hdr = { ...(options.headers ?? {}) };
    this.tmo = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
    this.ff = options.fetch ?? globalThis.fetch;
    for (const [key, value] of Object.entries(this.hdr)) {
      headerName(key);
      headerValue(value);
    }
  }

  /**
   * Resolve the bearer token exactly once per concurrent window: parallel
   * callers share a single refresh promise, so a refresh race cannot issue
   * duplicate refreshes or expose a half-written token.
   */
  async resolveToken(): Promise<string | undefined> {
    const source = this.src;
    if (source === undefined) {
      return undefined;
    }
    if (typeof source === "string") {
      return source;
    }
    if (this.cached !== undefined) {
      return this.cached;
    }
    if (this.inflight === undefined) {
      this.inflight = Promise.resolve()
        .then(() => source())
        .then((token) => {
          this.cached = token;
          return token;
        })
        .finally(() => {
          this.inflight = undefined;
        });
    }
    return this.inflight;
  }

  /** Drop the cached token so the next call performs a fresh refresh. */
  invalidateToken(): void {
    this.cached = undefined;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.username.length > 0 || origin.password.length > 0) {
      throw new Error("Credentials in base URL rejected");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    assertPath(relative);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("Credentials in request URL rejected");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      const text = String(value);
      assertQueryParam(key, text);
      url.searchParams.set(key, text);
    }
    return url;
  }

  /** Execute one operation and wrap the raw response in an {@link ApiResult}. */
  protected async send(
    method: string,
    path: string,
    options: SendOptions
  ): Promise<ApiResult<unknown>> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const body = options.body === undefined ? undefined : serializePayload(options.body);
    const token = await this.resolveToken();
    const secrets: string[] = token === undefined ? [] : [token];
    for (const [key, value] of Object.entries(this.hdr)) {
      if (/authorization|key|secret|token/i.test(key)) {
        secrets.push(value);
      }
    }
    let refreshed = token === undefined;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.tmo);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.hdr)) {
          headerName(key);
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const active = await this.resolveToken();
        if (active !== undefined) {
          headers.set("Authorization", `Bearer ${headerValue(active)}`);
        }
        const response = await this.ff(url, { method, headers, body, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          const location = response.headers.get("Location");
          const retryAfter = response.headers.get("Retry-After");
          return {
            status: response.status,
            data: parsed,
            ...(location === null ? {} : { location }),
            ...(retryAfter === null ? {} : { retryAfter }),
          };
        }
        if (response.status === 401 && !refreshed && attempt < this.retries) {
          refreshed = true;
          this.invalidateToken();
          continue;
        }
        if (RETRYABLE.has(response.status) && attempt < this.retries) {
          await sleep(retryDelay(response, attempt, this.delay));
          continue;
        }
        throw new ApiError(
          redact(`HTTP ${response.status} for ${method} ${path}`, secrets),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        // A caller-initiated abort is final: retrying would ignore the signal.
        if (options.signal?.aborted === true) {
          throw new Error(redact("Request aborted by caller", secrets));
        }
        if (attempt < this.retries) {
          await sleep(this.delay * (attempt + 1));
          continue;
        }
        throw new Error(redact(error instanceof Error ? error.message : "Request failed", secrets));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** Dispatch one table row: fill the path, then forward body or query slot. */
  protected async dispatch(
    method: string,
    path: string,
    arg: string | undefined,
    args: readonly unknown[],
    slots: number
  ): Promise<ApiResult<unknown>> {
    const filled = fillPath(path, args, 0);
    const options = (args[arg === undefined ? slots : slots + 1] ?? {}) as RequestOptions;
    const extra: SendOptions =
      arg === "body"
        ? { body: args[slots], signal: options.signal }
        : arg === undefined
          ? { signal: options.signal }
          : { query: { [arg.replace("?", "")]: args[slots] as QueryValue }, signal: options.signal };
    return this.send(method, filled, extra);
  }
}

/** Re-exported so callers can validate a single parameter without the transport. */
export { assertPathSegment, assertSafeKey };
