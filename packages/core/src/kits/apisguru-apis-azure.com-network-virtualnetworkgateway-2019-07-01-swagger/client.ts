/**
 * One generic request engine for Azure Resource Manager APIs.
 *
 * The client expands a route template with hardened, URL-encoded segments,
 * adds the `api-version` query parameter and the bearer token, and retries
 * throttled or transient responses with `Retry-After`-aware backoff.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ROUTES } from "./routes";
import {
  ApiError,
  MAX_BODY_BYTES,
  MAX_RESPONSE_BYTES,
  MAX_TIMER_MS,
  UnsafeInputError,
  clampDelay,
  encodeSegment,
  fail,
  headerName,
  headerValue,
  isAbort,
  isHttp,
  noControl,
  noPollution,
  parseBody,
  redactSecrets,
  retryAfterMs,
  sleep,
  toError,
} from "./security";
import type { ClientOptions, FetchLike, QueryValue, RequestOptions, Route, Selector } from "./types";

/** Default API root of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

const RETRYABLE = [429, 502, 503, 504];
const BAD_KEYS = ["__proto__", "constructor", "prototype"];
const TRAVERSAL = /\.\.|%2e|%2f|%5c|\\/i;
const QUERY_KEY = /^[A-Za-z0-9._-]{1,64}$/;

export { ApiError, UnsafeInputError };
export { encodeSegment, redactSecrets, retryAfterMs };

/**
 * Typed client for the Azure Virtual Network Gateway API.
 *
 * @example
 * const client = new VirtualNetworkGatewayClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const gateways = await client.op(16, { resourceGroupName: "rg1" });
 */
export class VirtualNetworkGatewayClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private tokenRefresh: Promise<string> | null = null;
  private cachedToken: string | null = null;
  private tokenEpoch = 0;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = VirtualNetworkGatewayClient.normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.apiVersion = encodeSegment(options.apiVersion ?? "2019-07-01", "api version");
    this.subscriptionId = options.subscriptionId;
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers[headerName(name)] = headerValue(String(value));
    }
    this.headers = headers;
    this.timeoutMs = Math.min(Math.max(options.timeoutMs ?? 15_000, 1), 600_000);
    this.maxRetries = Math.min(Math.max(options.maxRetries ?? 2, 0), 10);
    this.baseDelayMs = Math.min(Math.max(options.baseDelayMs ?? 50, 0), 10_000);
    this.maxRetryAfterMs = Math.min(Math.max(options.maxRetryAfterMs ?? 2_000, 0), 60_000);
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokenProvider = options.getAccessToken;
  }

  /** Reject credentials, fragments and non-HTTP(S) schemes in the configured origin. */
  static normalizeBaseUrl(raw: string): string {
    noControl(raw, "base URL");
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      throw new UnsafeInputError("Invalid base URL");
    }
    if (!isHttp(parsed)) fail("Unsupported protocol");
    if (parsed.username || parsed.password) fail("Credentials in base URL");
    if (parsed.hash || parsed.search) fail("Query or fragment in base URL");
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (path.length === 0 || path.length > 4096) fail("Invalid path");
    noControl(path, "path");
    if (TRAVERSAL.test(path)) fail("Unsafe path");
    const base = new URL(this.baseUrl);
    const url = new URL(path.startsWith("/") ? path : `/${path}`, `${base.origin}/`);
    if (!isHttp(url) || url.origin !== base.origin) fail("SSRF blocked");
    const prefix = base.pathname === "/" ? "" : base.pathname;
    if (prefix && !url.pathname.startsWith(prefix)) fail("SSRF blocked");
    const entries = Object.entries(query ?? {});
    if (entries.length > 32) fail("Too many query parameters");
    for (const [key, value] of entries) {
      if (value !== undefined && value !== null && value !== "") {
        if (BAD_KEYS.includes(key) || !QUERY_KEY.test(key)) fail("Bad query key");
        const text = String(value);
        noControl(text, "query value");
        if (text.length > 512) fail("Long query value");
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Expand one route suffix (`/connections/{name}`) against its selector. */
  pathOf(suffix: string, params: Selector): string {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (!subscriptionId) throw new Error("Missing required path parameter: subscriptionId");
    const named: Record<string, string | undefined> = {
      virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      localNetworkGatewayName: params.localNetworkGatewayName,
    };
    const expanded = suffix.replace(/\{(\w+)\}/g, (_template, key: string) => encodeSegment(named[key] ?? "", key));
    const sub = encodeSegment(subscriptionId, "subscriptionId");
    const rg = encodeSegment(params.resourceGroupName, "resourceGroupName");
    return `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.Network${expanded}`;
  }

  /**
   * Resolve an access token with a single-flight mutex: concurrent callers share
   * one refresh so a racing rotation can neither duplicate requests nor leak a
   * stale token into a later attempt. A refresh that started before an
   * invalidation (401) never re-populates the cache, and a failed refresh always
   * releases the mutex for the next caller.
   */
  private async accessToken(): Promise<string | null> {
    const provider = this.tokenProvider;
    if (!provider) return null;
    if (this.cachedToken) return this.cachedToken;
    if (this.tokenRefresh) return this.tokenRefresh;
    const epoch = this.tokenEpoch;
    const refresh = Promise.resolve()
      .then(() => provider())
      .then((token) => {
        if (typeof token !== "string" || token.length === 0) fail("Empty access token");
        noControl(token, "access token");
        if (this.tokenEpoch === epoch) this.cachedToken = token;
        return token;
      });
    this.tokenRefresh = refresh;
    const settle = (): void => {
      if (this.tokenRefresh === refresh) this.tokenRefresh = null;
    };
    refresh.then(settle, settle);
    return refresh;
  }

  /** Drop the cached token (used after an authentication failure). */
  invalidateAccessToken(): void {
    this.tokenEpoch += 1;
    this.cachedToken = null;
    this.tokenRefresh = null;
  }

  /**
   * Dispatch one route through the shared request pipeline. `async` so hostile
   * path/query input always surfaces as a rejected promise.
   */
  async op<T>(
    index: number,
    p: Selector,
    o?: RequestOptions,
    body?: unknown,
    query?: Record<string, QueryValue>
  ): Promise<T> {
    const row: Route = ROUTES[index] ?? ["GET", "", ""];
    return this.request<T>(row[0], this.pathOf(row[1], p), query ?? {}, body, o ?? {}, row[3] === true);
  }

  /** Run one table row with a name-keyed input bag (used by the MCP layer). */
  call<T>(index: number, input: Record<string, unknown>, query?: Record<string, QueryValue>): Promise<T> {
    return this.op<T>(index, input as unknown as Selector, undefined, input["body"], query);
  }

  /**
   * One request through the retry pipeline. Retries `429/502/503/504` and
   * network failures with `Retry-After`-aware exponential backoff, never
   * retries a caller abort, and always clears its timeout timer.
   */
  async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    isText: boolean
  ): Promise<T> {
    const verb = method.toUpperCase();
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const signal = options.signal;
    if (signal?.aborted) throw new Error(`Request aborted before dispatch: ${verb} ${path}`);
    let payload: string | undefined;
    if (body !== undefined) {
      noPollution(body);
      payload = JSON.stringify(body);
      if (new TextEncoder().encode(payload).length > MAX_BODY_BYTES) fail("Body too large");
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (signal?.aborted) throw toError(lastError ?? new Error("Request aborted"));
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Math.min(this.timeoutMs, MAX_TIMER_MS));
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(this.headers);
        headers.set("Accept", "application/json");
        const token = await this.accessToken();
        if (token !== null) headers.set("Authorization", `Bearer ${headerValue(token)}`);
        if (payload !== undefined) headers.set("Content-Type", "application/json");

        const response = await this.fetchFn(url, { method: verb, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const declared = Number(response.headers.get("Content-Length") ?? "0");
        if ((Number.isFinite(declared) && declared > MAX_RESPONSE_BYTES) || text.length > MAX_RESPONSE_BYTES) {
          throw new ApiError("Response body exceeds the maximum size", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok, isText);

        if (response.ok) return parsed as T;
        if (response.status === 401) this.invalidateAccessToken();
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          const hinted = clampDelay(retryAfterMs(response.headers.get("Retry-After")), this.maxRetryAfterMs);
          const backoff = clampDelay(this.baseDelayMs * 2 ** attempt, this.maxRetryAfterMs);
          await sleep(hinted > 0 ? hinted : backoff);
          continue;
        }
        throw new ApiError(redactSecrets(`HTTP ${response.status} for ${verb} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof UnsafeInputError) throw error;
        lastError = error;
        if (signal?.aborted) throw toError(error);
        if (isAbort(error) && attempt >= this.maxRetries) {
          throw new Error(redactSecrets(`Request timed out after ${this.timeoutMs}ms: ${verb} ${path}`));
        }
        if (attempt < this.maxRetries) {
          await sleep(clampDelay(this.baseDelayMs * 2 ** attempt, this.maxRetryAfterMs));
          continue;
        }
        throw toError(error);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw toError(lastError);
  }
}
