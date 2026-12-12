/**
 * Typed client for the Azure Event Hubs management API.
 *
 * Every operation method is generated at class initialisation from the route
 * table, and every request funnels through one positional dispatch core, so an
 * operation costs one table row instead of a hand-written wrapper.
 */
import {
  CONTROL_CHARS,
  assertSafeJson,
  assertSafeKey,
  encodeSegment,
  normalizePath,
  parseBaseUrl,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./security";
import { BODY, PAGED, PLAIN, ROUTES } from "./routes";
import type {
  ClientOptions,
  FetchLike,
  ListOptions,
  QueryValue,
  RequestOptions,
  TokenProvider,
} from "./types";

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-04-01";
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

/** Error thrown when an attempt exceeds `timeoutMs`. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.trim().length === 0) {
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

/** Parse `Retry-After` as delta-seconds or an HTTP-date into milliseconds. */
function parseRetryAfter(header: string | null): number | undefined {
  if (header === null) {
    return undefined;
  }
  const trimmed = header.trim();
  const seconds = Number(trimmed);
  if (trimmed.length > 0 && Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1_000 : undefined;
  }
  const date = Date.parse(trimmed);
  const delta = date - Date.now();
  return Number.isNaN(date) || delta <= 0 ? undefined : delta;
}

function abortReason(signal: AbortSignal, method: string, path: string): Error {
  const reason: unknown = signal.reason;
  return reason instanceof Error ? reason : new Error(`Request aborted: ${method} ${path}`);
}

/** Base class holding the request state and the single dispatch core. */
export class EventHubCore {
  /** API root used to build every request URL. */
  readonly baseUrl: string;
  /** `api-version` query value sent with every request. */
  readonly apiVersion: string;
  private readonly o: string;
  private readonly t: string | TokenProvider | undefined;
  private readonly hd: Headers;
  private readonly tm: number;
  private readonly mr: number;
  private readonly bd: number;
  private readonly md: number;
  private readonly f: FetchLike;
  private r: Promise<string> | null = null;
  private c: string | null = null;
  private s: string | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.o = parseBaseUrl(this.baseUrl).origin;
    this.apiVersion = sanitizeHeaderValue(options.apiVersion ?? DEFAULT_API_VERSION);
    if (typeof options.token === "string") {
      sanitizeHeaderValue(options.token);
    }
    this.t = options.token;
    const headers = new Headers();
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      assertSafeKey(key);
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    this.hd = headers;
    this.tm = options.timeoutMs ?? 15_000;
    this.mr = options.maxRetries ?? 2;
    this.bd = options.baseDelayMs ?? 50;
    this.md = options.maxDelayMs ?? 30_000;
    this.f = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const relative = normalizePath(path);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== this.o) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeKey(key);
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (CONTROL_CHARS.test(text) || text.length > 2_048) {
          throw new Error("Invalid query parameter value");
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Mark a token as rejected (e.g. after a 401) so the next resolve refreshes it. */
  invalidateToken(token: string | undefined): void {
    if (token !== undefined && this.t !== undefined && typeof this.t !== "string") {
      this.s = token;
    }
  }

  /**
   * Resolve the bearer token, collapsing concurrent refreshes into a single
   * in-flight request so a token race can never issue parallel refreshes or
   * hand a half-refreshed token to a request.
   */
  private async tok(): Promise<string | undefined> {
    const source = this.t;
    if (source === undefined) {
      return undefined;
    }
    if (typeof source === "string") {
      return source;
    }
    if (this.c !== null && this.c !== this.s) {
      return this.c;
    }
    if (this.r === null) {
      const pending: Promise<string> = Promise.resolve()
        .then(() => source())
        .then((value) => sanitizeHeaderValue(value));
      this.r = pending;
      try {
        const token = await pending;
        this.c = token;
        this.s = null;
        return token;
      } finally {
        if (this.r === pending) {
          this.r = null;
        }
      }
    }
    return this.r;
  }

  /** Exponential backoff capped at `maxDelayMs`, honouring `Retry-After` when present. */
  private backoff(retryAfter: string | null, attempt: number): number {
    const hinted = parseRetryAfter(retryAfter);
    return Math.min(hinted === undefined ? this.bd * 2 ** attempt : hinted, this.md);
  }

  /**
   * Single dispatch core. Path parameters are positional, so an operation only
   * names its method, template and values instead of building a descriptor.
   */
  async send<T>(
    method: string,
    template: string,
    values: readonly string[],
    options: RequestOptions,
    body?: unknown,
    query?: Record<string, QueryValue>
  ): Promise<T> {
    let index = 0;
    const path = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
      const key = rawKey.trim();
      const value = values[index];
      index += 1;
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeSegment(key, value);
    });
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const safeBody = body === undefined ? undefined : assertSafeJson(body);
    const bodyText = safeBody === undefined ? undefined : JSON.stringify(safeBody);
    const callerSignal = options.signal;
    if (callerSignal?.aborted) {
      throw new Error(`Request aborted before send: ${method} ${path}`);
    }

    for (let attempt = 0; ; attempt += 1) {
      const token = await this.tok();
      if (callerSignal?.aborted) {
        throw abortReason(callerSignal, method, path);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.tm);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(this.hd);
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }

        const response = await this.f(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401) {
          this.invalidateToken(token);
        }
        if (RETRYABLE.has(response.status) && attempt < this.mr) {
          await sleep(this.backoff(response.headers.get("Retry-After"), attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, token),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (callerSignal?.aborted) {
          throw abortReason(callerSignal, method, path);
        }
        const failure = timedOut
          ? new TimeoutError(this.tm)
          : error instanceof Error
            ? new Error(redactSecrets(error.message, token))
            : new Error("Network request failed");
        if (attempt >= this.mr) {
          throw failure;
        }
        await sleep(this.backoff(null, attempt));
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Runtime shape of one generated operation method. */
type OperationMethod = (this: EventHubCore, ...args: unknown[]) => Promise<unknown>;

/**
 * Install one prototype method per route row: path parameters are positional
 * (in template order), then the optional JSON body or paging object, then the
 * per-call options.
 */
export function installRoutes(proto: object): void {
  const target = proto as Record<string, unknown>;
  for (const [name, method, path, shape] of ROUTES) {
    const slots = path.split("{").length - 1;
    const fn: OperationMethod = function (this: EventHubCore, ...args: unknown[]): Promise<unknown> {
      const rest = args.slice(slots);
      const paged = shape === PAGED ? ((rest[0] ?? {}) as ListOptions) : undefined;
      const options = (rest[shape === PLAIN ? 0 : 1] ?? {}) as RequestOptions;
      return this.send(
        method,
        path,
        args.slice(0, slots) as string[],
        options,
        shape === BODY ? rest[0] : undefined,
        paged === undefined ? undefined : { $skip: paged.skip, $top: paged.top }
      );
    };
    target[name] = fn;
  }
}

/** Convenience factory mirroring `new EventHubClient(options)`. */
export function createClient(options: ClientOptions = {}): EventHubCore {
  return new EventHubCore(options);
}

/** Alias of {@link EventHubCore} used as the runtime base of a typed client. */
export { EventHubCore as EventHubClientBase };
