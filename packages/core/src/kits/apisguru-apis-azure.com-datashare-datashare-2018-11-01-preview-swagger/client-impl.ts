/**
 * Request engine of the DataShare SDK: origin-pinned URL building, path
 * expansion, bearer-token coalescing, bounded retries with `Retry-After`
 * backoff and per-attempt timeouts with abort forwarding.
 */
import { ROUTES, routePath } from "./endpoints";
import {
  assertSafeKey,
  CONTROL,
  encodeSegment,
  redactSecrets,
  safeJsonBody,
  sanitizeHeaderValue,
} from "./guards";
import type {
  ClientOptions,
  FetchLike,
  QueryValue,
  RequestOptions,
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

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2018-11-01-preview";
const RETRYABLE = [429, 502, 503, 504];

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

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(Math.max(value, min), max);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** One generated operation method. */
type OperationFn = (params?: Record<string, unknown>, options?: RequestOptions) => Promise<unknown>;

/**
 * Typed client for the Azure DataShare management API.
 *
 * The 50 OpenAPI operations are generated from the route table at
 * construction time and typed through the {@link Operations} interface.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const operations = await client.operationsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly provider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private tokenPromise: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.provider = options.accessTokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = clamp(options.timeoutMs ?? 15_000, 1, 600_000);
    this.maxRetries = clamp(options.maxRetries ?? 2, 0, 10);
    this.baseDelayMs = clamp(options.baseDelayMs ?? 50, 0, 60_000);
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const methods: Record<string, OperationFn> = {};
    for (const route of ROUTES) {
      methods[route.name] = (params = {}, callOptions = {}) =>
        this.request(route.method, routePath(route), params, callOptions);
    }
    Object.assign(this, methods);
  }

  /**
   * Resolve the bearer token, collapsing concurrent refreshes into a single
   * in-flight promise so parallel requests cannot race the OAuth flow.
   */
  private async resolveToken(): Promise<string | undefined> {
    const provider = this.provider;
    if (provider === undefined) {
      return this.accessToken;
    }
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    const refresh =
      this.tokenPromise ??
      provider().then((token: string) => {
        this.cachedToken = token;
        this.tokenPromise = undefined;
        return token;
      });
    this.tokenPromise = refresh;
    return refresh;
  }

  /** Drop the cached token so the next request performs a fresh refresh. */
  invalidateToken(): void {
    this.cachedToken = undefined;
    this.tokenPromise = undefined;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\") || CONTROL.test(path)) {
      throw new Error("Invalid endpoint path");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Credentials in the base URL are not allowed");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeKey(key);
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (CONTROL.test(text)) {
          throw new Error(`Unsafe query parameter: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Interpolate path parameters, then dispatch with retries and timeouts. */
  private async request<T>(
    method: string,
    template: string,
    bag: Record<string, unknown>,
    options: RequestOptions
  ): Promise<T> {
    const path = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = bag[key];
      if (typeof value !== "string") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value, key);
    });
    const version = bag.apiVersion;
    const skipToken = bag.skipToken;
    const url = this.buildUrl(path, {
      "api-version": typeof version === "string" ? version : this.apiVersion,
      $skipToken: typeof skipToken === "string" ? skipToken : undefined,
    });
    const body = bag.body;
    const token = await this.resolveToken();
    const secrets = token === undefined ? [] : [token];

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertSafeKey(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = safeJsonBody(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
        const delay =
          Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs;
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(delay * (attempt + 1));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${template}`, secrets),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw new Error(error instanceof Error ? redactSecrets(error.message, secrets) : "Request failed");
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** The generated operation methods are part of the public client type. */
export interface OrchidClient extends Operations {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
