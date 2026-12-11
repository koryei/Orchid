/**
 * Zero-dependency TypeScript SDK for the Azure Front Door management API
 * (`apisguru-apis-azure.com-frontdoor-2020-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation comes from the route table in `./endpoints`, so one generic
 * request path serves the whole API surface and keeps the bundle tiny.
 */
import { ROUTES, expand, type Route } from "./endpoints";
import { assertHeader, assertSafePayload, encodeSegment, isPollutedKey, isSafeSegment, redact } from "./guard";
import type { ClientOptions, EndpointSpec, FetchLike, QueryValue } from "./types";

export * from "./types";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES;

/** API root used when no `baseUrl` option is given. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** ARM API version used when no `apiVersion` option is given. */
export const DEFAULT_API_VERSION = "2020-01-01";

const RETRYABLE = new Set([429, 502, 503, 504]);
const CRLF = /[\r\n]/;
const MAX_BACKOFF_MS = 2_000;
const TIMEOUT_STATUS = 408;
const ABORT_STATUS = 499;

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

/** Per-call arguments of {@link FrontDoorClient.call}. */
export interface CallInit {
  /** Concrete values of the route's path parameters. */
  params?: object;
  /** Extra query-string parameters merged with `api-version`. */
  query?: Readonly<Record<string, QueryValue>>;
  /** JSON request body. */
  body?: unknown;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** OAuth style bearer token hook merged into {@link ClientOptions}. */
export interface AuthOptions {
  /** Loader of the bearer token, resolved once and shared by concurrent calls. */
  getToken?: () => Promise<string>;
}

/** Full option set accepted by {@link FrontDoorClient}. */
export type FrontDoorOptions = ClientOptions & AuthOptions;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Delay requested by a `Retry-After` header, capped at 2 seconds.
 * Returns `-1` when the header is absent or unparsable so the caller can
 * fall back to its own exponential backoff.
 */
function retryAfterMs(value: string | null): number {
  if (!value) {
    return -1;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? Math.min(seconds * 1000, MAX_BACKOFF_MS) : 0;
  }
  const at = Date.parse(value);
  if (Number.isNaN(at)) {
    return -1;
  }
  return Math.min(Math.max(at - Date.now(), 0), MAX_BACKOFF_MS);
}

/** Single-flight bearer token cache used for OAuth style refresh races. */
export interface TokenSource {
  /** Resolve the current token, sharing one in-flight load between callers. */
  get(): Promise<string>;
  /** Drop the cached token so the next call loads a fresh one. */
  clear(): void;
}

/** Build a single-flight {@link TokenSource} from a token loader. */
export function tokenSource(load: () => Promise<string>): TokenSource {
  let pending: Promise<string> | null = null;
  return {
    get: (): Promise<string> => {
      if (pending === null) {
        pending = load().catch((error: unknown) => {
          pending = null;
          throw error;
        });
      }
      return pending;
    },
    clear: (): void => {
      pending = null;
    },
  };
}

interface AttemptGuard {
  readonly signal: AbortSignal;
  readonly timedOut: () => boolean;
  readonly dispose: () => void;
}

/**
 * Per-attempt abort signal: the caller signal when given (so the exact
 * object reaches `fetch`), otherwise a controller armed with the timeout.
 */
function guard(timeoutMs: number, caller?: AbortSignal): AttemptGuard {
  if (caller) {
    return { signal: caller, timedOut: () => false, dispose: () => {} };
  }
  const controller = new AbortController();
  let timedOut = false;
  const timer =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : undefined;
  return {
    signal: controller.signal,
    timedOut: () => timedOut,
    dispose: () => {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    },
  };
}

/** Reject with a timeout error if `work` does not settle in `timeoutMs`. */
function withTimeout<T>(work: Promise<T>, timeoutMs: number): Promise<T> {
  if (timeoutMs <= 0) {
    return work;
  }
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new ApiError(`Request timed out after ${timeoutMs}ms`, TIMEOUT_STATUS, undefined)),
      timeoutMs
    );
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

/**
 * Typed client for the Azure Front Door management API.
 *
 * @example
 * const client = new FrontDoorClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const list = await client.endpoint("FrontDoors_List")();
 */
export class FrontDoorClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly h: Readonly<Record<string, string>>;
  private readonly t: number;
  private readonly r: number;
  private readonly d: number;
  private readonly f: FetchLike;
  private readonly token: TokenSource | undefined;

  constructor(options: FrontDoorOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.h = options.headers ?? {};
    this.t = options.timeoutMs ?? 15_000;
    this.r = options.maxRetries ?? 2;
    this.d = options.baseDelayMs ?? 50;
    this.f = options.fetch ?? globalThis.fetch;
    this.token = options.getToken ? tokenSource(options.getToken) : undefined;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * The configured origin is the only one ever contacted: a path that could
   * change the origin (absolute URLs, `//host`, `@host`, backslashes) is
   * rejected, which blocks SSRF and origin-override injection.
   */
  buildUrl(path: string, query: Readonly<Record<string, QueryValue>> = {}): URL {
    if (CRLF.test(path)) {
      throw new Error("Invalid CRLF sequence");
    }
    const baseRaw = this.baseUrl.replace(/\/+$/, "");
    const base = new URL(baseRaw);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (path.includes("\\") || path.startsWith("//") || path.includes("://") || path.includes("@")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(baseRaw + (path.startsWith("/") ? path : `/${path}`));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin || url.username !== "" || url.password !== "") {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== "") {
        if (isPollutedKey(k)) {
          throw new Error("Prototype pollution key rejected");
        }
        const text = String(v);
        if (CRLF.test(text)) {
          throw new Error("Invalid CRLF sequence");
        }
        url.searchParams.set(k, text);
      }
    }
    return url;
  }

  /** Look a route up by its OpenAPI `operationId`. */
  route(operationId: string): Route {
    const route = ROUTES.find((entry) => entry.operationId === operationId);
    if (!route) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return route;
  }

  /** Bind one operation into a reusable request function. */
  endpoint<T = unknown>(operationId: string): (init?: CallInit) => Promise<T> {
    return (init: CallInit = {}): Promise<T> => this.call<T>(operationId, init);
  }

  /** Execute any operation of {@link SDK_ENDPOINTS}. */
  async call<T = unknown>(operationId: string, init: CallInit = {}): Promise<T> {
    const route = this.route(operationId);
    const p = (init.params ?? {}) as Readonly<Record<string, unknown>>;
    const path = expand(route.path, (name) => {
      const v = p[name];
      const raw = typeof v === "string" && v.length > 0 ? v : name === "subscriptionId" ? this.subscriptionId : undefined;
      return raw === undefined ? undefined : encodeSegment(raw);
    });
    const url = this.buildUrl(path, { ...init.query, "api-version": this.apiVersion });
    assertSafePayload(init.body);
    const headers = new Headers();
    for (const [k, v] of Object.entries(this.h)) {
      assertHeader(k, v);
      headers.set(k, v);
    }
    headers.set("Accept", "application/json");
    let secret: string | undefined;
    if (this.token) {
      const bearer = await this.token.get();
      assertHeader("Authorization", bearer);
      secret = bearer;
      headers.set("Authorization", `Bearer ${bearer}`);
    }
    const body = init.body === undefined ? undefined : JSON.stringify(init.body);
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    const method = route.method;

    for (let attempt = 0; ; attempt += 1) {
      if (init.signal?.aborted) {
        throw new ApiError("Request aborted", ABORT_STATUS, init.signal.reason);
      }
      const attemptGuard = guard(this.t, init.signal);
      try {
        const response = await withTimeout(
          this.f(url, { method, headers, body, signal: attemptGuard.signal }),
          this.t
        );
        const text = await response.text();
        let data: unknown;
        try {
          data = text.length === 0 ? undefined : JSON.parse(text);
        } catch {
          if (response.ok) {
            throw new ApiError("Malformed JSON response", 200, text);
          }
          data = text;
        }
        if (response.ok) {
          return data as T;
        }
        if (response.status === 401) {
          this.token?.clear();
        }
        const error = new ApiError(
          redact(`HTTP ${response.status} for ${method} ${path}`, secret),
          response.status,
          data
        );
        if (!RETRYABLE.has(response.status) || attempt >= this.r) {
          throw error;
        }
        const after = retryAfterMs(response.headers.get("Retry-After"));
        await sleep(after >= 0 ? after : this.d * (attempt + 1));
      } catch (caught) {
        const timedOut = caught instanceof ApiError && caught.status === TIMEOUT_STATUS;
        if (timedOut || attemptGuard.timedOut()) {
          if (attempt >= this.r) {
            throw caught;
          }
          await sleep(this.d * (attempt + 1));
          continue;
        }
        if (init.signal?.aborted || caught instanceof ApiError || attempt >= this.r) {
          throw caught;
        }
        await sleep(this.d * (attempt + 1));
      } finally {
        attemptGuard.dispose();
      }
    }
  }
}

/** Convenience factory mirroring `new FrontDoorClient(options)`. */
export function createClient(options: FrontDoorOptions = {}): FrontDoorClient {
  return new FrontDoorClient(options);
}

/** Re-exported for callers that want to screen their own payloads. */
export { isSafeSegment };
