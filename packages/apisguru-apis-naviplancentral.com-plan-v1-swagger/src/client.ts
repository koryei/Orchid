/**
 * Zero-dependency TypeScript SDK for the NaviPlan API
 * (`apisguru-apis-naviplancentral.com-plan-v1-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every path, query, header and body value is validated by `./guards` so
 * hostile input (SSRF, traversal, prototype pollution, CRLF injection,
 * oversized payloads) is refused before a request is built.
 */
import {
  assertBaseUrl,
  assertHeaderName,
  assertQueryKey,
  assertQueryValue,
  assertSafePayload,
  assertSameOrigin,
  encodePathValue,
  redactSecrets,
  sanitizeHeaderValue,
} from "./guards";
import { SDK_ENDPOINTS } from "./endpoints";

export { SDK_ENDPOINTS };
export type { EndpointSpec } from "./endpoints";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Record<string, string | number>;

/** Constructor options for {@link NaviPlanClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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
  /** Refresh hook invoked at most once per concurrent 401 burst. */
  refreshAuth?: () => Promise<string | undefined>;
  /** Maximum accepted response body size in bytes (default 5 MiB). */
  maxResponseBytes?: number;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** JSON request body for operations that accept one. */
  body?: unknown;
}

/** Parameters of a single operation invocation. */
export interface CallParams {
  /** Values substituted into `{placeholder}` segments of the path. */
  path?: PathParams;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Abort signal forwarded to the request. */
  signal?: AbortSignal;
}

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

const DEFAULT_BASE_URL = "https://demo.uat.naviplancentral.com/plan";
const DEFAULT_MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM_RE = /\{([^}]+)\}/g;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown error";
}

function isNetworkError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  if (error.name === "AbortError") {
    return false;
  }
  return error.name === "TypeError" || error.name === "NetworkError";
}

/** Read a response body while enforcing a hard byte ceiling (anti-DoS). */
async function readCapped(response: Response, limit: number): Promise<string> {
  const stream = response.body;
  if (!stream) {
    return "";
  }
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let total = 0;
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) {
      break;
    }
    if (chunk.value) {
      total += chunk.value.byteLength;
      if (total > limit) {
        await reader.cancel();
        throw new ApiError("Response body too large", response.status, undefined);
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
  }
  return text + decoder.decode();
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

/**
 * Typed client for the NaviPlan API.
 *
 * @example
 * const client = new NaviPlanClient();
 * const households = await client.householdsGetByHouseholdid({ query: { householdId: 42 } });
 */
export class NaviPlanClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshAuth?: () => Promise<string | undefined>;
  private readonly maxResponseBytes: number;
  private authToken: string | undefined = undefined;
  private refreshInFlight: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    const base = assertBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.origin = base.origin;
    this.headers = options.headers ?? {};
    for (const [name, value] of Object.entries(this.headers)) {
      assertHeaderName(name);
      sanitizeHeaderValue(value);
    }
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.refreshAuth = options.refreshAuth;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    assertSameOrigin(url, this.origin);
    for (const [key, value] of Object.entries(query ?? {})) {
      assertQueryKey(key);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, assertQueryValue(key, String(value)));
      }
    }
    return url;
  }

  /** Fill `{placeholder}` segments of an endpoint template. */
  static fillPath(template: string, params: PathParams = {}): string {
    return template.replace(PATH_PARAM_RE, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodePathValue(name, value);
    });
  }

  /** Invoke any endpoint of the API by method, path template and parameters. */
  async call(method: string, pathTemplate: string, params: CallParams = {}): Promise<unknown> {
    const path = NaviPlanClient.fillPath(pathTemplate, params.path);
    if (params.body !== undefined) {
      assertSafePayload(params.body);
    }
    return this.request(method, path, params.query ?? {}, { signal: params.signal, body: params.body });
  }

  /**
   * Run the refresh hook at most once while a refresh is in flight, so a burst
   * of concurrent 401 responses cannot start a refresh race or leak tokens.
   */
  private refreshOnce(): Promise<string | undefined> {
    const hook = this.refreshAuth;
    if (!hook) {
      return Promise.resolve(undefined);
    }
    if (!this.refreshInFlight) {
      this.refreshInFlight = hook()
        .then((token) => {
          if (token) {
            this.authToken = token;
          }
          return token;
        })
        .finally(() => {
          this.refreshInFlight = null;
        });
    }
    return this.refreshInFlight;
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path, query);
    let refreshed = false;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertHeaderName(key), sanitizeHeaderValue(value));
        }
        if (this.authToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.authToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await readCapped(response, this.maxResponseBytes);
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (response.status === 401 && this.refreshAuth && !refreshed) {
          refreshed = true;
          await this.refreshOnce();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (!isNetworkError(error) || attempt >= this.maxRetries) {
          throw new Error(redactSecrets(errorMessage(error)));
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new NaviPlanClient(options)`. */
export function createClient(options: ClientOptions = {}): NaviPlanClient {
  return new NaviPlanClient(options);
}
