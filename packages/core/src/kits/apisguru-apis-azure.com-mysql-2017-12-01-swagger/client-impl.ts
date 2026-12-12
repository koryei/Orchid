/**
 * Request engine of the Azure MySQL SDK: origin-pinned URL building, hardened
 * path expansion, single-flight bearer-token refresh, bounded retries with
 * `Retry-After` backoff and per-attempt timeouts with abort forwarding.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ROWS, SDK_ENDPOINTS } from "./endpoints";
import {
  assertSafePayload,
  fillPath,
  isUnsafeKey,
  pathParamNames,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./guards";
import type {
  ClientOptions,
  FetchLike,
  QueryValue,
  RequestOptions,
  TokenProvider,
} from "./models";
import type { Operations } from "./operations";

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

/** Error thrown when a single attempt exceeds the configured timeout. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-12-01";
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Extra arguments accepted after a row's path parameters. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Runtime shape of one table-driven method. */
export type Dispatch = (...args: readonly unknown[]) => Promise<unknown>;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text, (key, value: unknown) => (FORBIDDEN_KEYS.has(key) ? undefined : value));
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/** Parse `Retry-After` as delta-seconds or an HTTP-date into milliseconds. */
function parseRetryAfter(value: string | null): number {
  if (value === null || value.trim().length === 0) {
    return 0;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : 0;
  }
  const date = Date.parse(value);
  if (Number.isNaN(date)) {
    return 0;
  }
  return Math.max(0, date - Date.now());
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/**
 * Client for the Azure MySQL management API.
 *
 * One method per route-table row is installed at construction time, so the
 * typed surface ({@link Operations}) and the runtime dispatch both come from
 * the shared route table.
 *
 * @example
 * const client = new MySqlClient({ token: process.env.AZURE_TOKEN });
 * const servers = await client.listServers("subscription-id");
 */
export class MySqlClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private token: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshPromise: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const methods = this as unknown as Record<string, Dispatch>;
    ROWS.forEach(([, path, , name, tail], index) => {
      const keys = pathParamNames(path);
      methods[name] = (...args: readonly unknown[]) => this.dispatch(index, keys, args, tail);
    });
  }

  /** Remove any known secret from text that may reach a log or an error message. */
  redact(text: string): string {
    return redactSecrets(text, [this.token]);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const parsedBase = new URL(base);
    if (parsedBase.username !== "" || parsedBase.password !== "") {
      throw new Error("Credentials in the base URL are not allowed");
    }
    if (parsedBase.search !== "" || parsedBase.hash !== "") {
      throw new Error("Base URL must not contain a query string or fragment");
    }
    if (path.includes("\\") || path.includes("://")) {
      throw new Error("Absolute or backslash path rejected (SSRF blocked)");
    }
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== parsedBase.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isUnsafeKey(key)) {
        throw new Error(`Forbidden query parameter: ${key}`);
      }
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Resolve the bearer token, collapsing concurrent refreshes into one call.
   * Every caller awaiting the same generation shares the same promise, so a
   * burst of 401 responses triggers exactly one `tokenProvider` invocation.
   */
  private currentToken(forceRefresh: boolean): Promise<string | undefined> {
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return Promise.resolve(this.token);
    }
    if (!forceRefresh && this.token !== undefined) {
      return Promise.resolve(this.token);
    }
    if (this.refreshPromise === null) {
      this.refreshPromise = Promise.resolve()
        .then(() => provider())
        .then((token) => {
          this.token = token;
          return token;
        })
        .finally(() => {
          this.refreshPromise = null;
        });
    }
    return this.refreshPromise;
  }

  /** Exponential backoff honouring a server hint, bounded by `maxDelayMs`. */
  private backoff(attempt: number, retryAfterMs: number): number {
    const exponential = this.baseDelayMs * 2 ** attempt;
    const hinted = retryAfterMs > 0 ? Math.min(retryAfterMs, this.maxDelayMs) : exponential;
    const jitter = Math.floor(Math.random() * (this.baseDelayMs + 1));
    return Math.min(Math.max(hinted, exponential) + jitter, this.maxDelayMs);
  }

  /** Positional arguments of a row: path parameters, then its tail, then options. */
  private dispatch(
    index: number,
    keys: readonly string[],
    args: readonly unknown[],
    tail: string | undefined
  ): Promise<unknown> {
    const endpoint = SDK_ENDPOINTS[index];
    if (endpoint === undefined) {
      return Promise.reject(new Error("Unknown endpoint"));
    }
    const params: Record<string, string> = {};
    keys.forEach((key, position) => {
      params[key] = args[position] as string;
    });
    const extra = args[keys.length];
    const options = args[keys.length + (tail === undefined ? 0 : 1)] as RequestOptions | undefined;
    const send: SendOptions =
      tail === "b"
        ? { body: extra }
        : tail === "q"
          ? { query: { sessionId: (extra as { sessionId?: string } | undefined)?.sessionId } }
          : tail === "a"
            ? { query: { queryIds: extra as readonly string[] } }
            : tail === "d"
              ? { query: { databaseName: extra as string } }
              : {};
    return this.request(endpoint.method, fillPath(endpoint.path, params), { ...send, signal: options?.signal });
  }

  private async request<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    if (options.body !== undefined) {
      assertSafePayload(options.body);
    }
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt += 1) {
      if (isAborted(options.signal)) {
        throw new DOMException("The operation was aborted", "AbortError");
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      const retry = attempt < this.maxRetries;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.currentToken(false);
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.tokenProvider !== undefined && retry) {
          await this.currentToken(true);
          continue;
        }
        if (retry && RETRYABLE_STATUS.includes(response.status)) {
          await sleep(this.backoff(attempt, parseRetryAfter(response.headers.get("Retry-After"))));
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (timedOut) {
          if (!retry) {
            throw new TimeoutError(this.timeoutMs);
          }
          await sleep(this.backoff(attempt, 0));
          continue;
        }
        if (isAbortError(error) || controller.signal.aborted) {
          throw error;
        }
        if (!retry) {
          throw error;
        }
        await sleep(this.backoff(attempt, 0));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** The generated operation methods are part of the public client type. */
export interface MySqlClient extends Operations {}

/** Convenience factory mirroring `new MySqlClient(options)`. */
export function createClient(options: ClientOptions = {}): MySqlClient {
  return new MySqlClient(options);
}
