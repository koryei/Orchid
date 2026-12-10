/**
 * Zero-dependency TypeScript SDK for the Press Association TV API v2.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-pressassociation.io-2.0-openapi.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Primitive query parameter value. */
export type QueryValue = string | number | boolean | undefined;

/** Configuration for {@link TvClient}. */
export interface TvClientOptions {
  /** API root, defaults to `https://tv.api.pressassociation.io/v2`. */
  baseUrl?: string;
  /** API key sent in the `apikey` header. */
  apiKey?: string;
  /** Async API key supplier, invoked before every request. */
  getApiKey?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class TvApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TvApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://tv.api.pressassociation.io/v2";

function assertHeaderSafe(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, QueryValue>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof TvApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Press Association TV API v2. */
export class TvClient {
  readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly getApiKey?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: TvClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.getApiKey = options.getApiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof TvApiError && err.retryAfterMs !== undefined ? err.retryAfterMs : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertHeaderSafe(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, assertHeaderSafe(value));
      }
    }
    const key = this.apiKey ?? (this.getApiKey ? await this.getApiKey() : undefined);
    if (key) {
      headers.set("apikey", assertHeaderSafe(key));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new TvApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** `GET /asset` - Asset Collection. */
  listAssets(query: { updatedAfter?: string; limit?: number; aliases?: boolean } = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/asset", { query });
  }

  /** `GET /asset/{assetId}` - Asset Detail. */
  getAsset(assetId: string, query: { aliases?: boolean } = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/asset/{assetId}", { pathParams: { assetId }, query });
  }

  /** `GET /asset/{assetId}/contributor` - Asset Contributors. */
  getAssetContributors(assetId: string, query: { aliases?: boolean } = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/asset/{assetId}/contributor", { pathParams: { assetId }, query });
  }

  /** `GET /catalogue` - Catalogue Collection. */
  listCatalogues(): Promise<unknown> {
    return this.request<unknown>("GET", "/catalogue");
  }

  /** `GET /catalogue/{catalogueId}` - Catalogue Detail. */
  getCatalogue(catalogueId: string): Promise<unknown> {
    return this.request<unknown>("GET", "/catalogue/{catalogueId}", { pathParams: { catalogueId } });
  }

  /** `GET /catalogue/{catalogueId}/asset` - Catalogue Asset Collection. */
  getCatalogueAsset(
    catalogueId: string,
    query: {
      title?: string;
      start?: string;
      end?: string;
      updatedAfter?: string;
      limit?: number;
      aliases?: boolean;
    } = {}
  ): Promise<unknown> {
    return this.request<unknown>("GET", "/catalogue/{catalogueId}/asset", { pathParams: { catalogueId }, query });
  }

  /** `GET /catalogue/{catalogueId}/asset/{assetId}` - Catalogue Asset Detail. */
  getCatalogueAssetDetail(catalogueId: string, assetId: string): Promise<unknown> {
    return this.request<unknown>("GET", "/catalogue/{catalogueId}/asset/{assetId}", {
      pathParams: { catalogueId, assetId },
    });
  }

  /** `GET /channel` - Channel Collection. */
  listChannels(
    query: {
      platformId?: string;
      regionId?: string;
      aliases?: boolean;
      date?: string;
      scheduleStart?: string;
      scheduleEnd?: string;
      scheduleUpdatedSince?: string;
    } = {}
  ): Promise<unknown> {
    return this.request<unknown>("GET", "/channel", { query });
  }

  /** `GET /channel/{channelId}` - Channel Detail. */
  getChannel(channelId: string, query: { aliases?: boolean } = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/channel/{channelId}", { pathParams: { channelId }, query });
  }

  /** `GET /contributor` - Contributor Collection. */
  listContributor(query: { updatedAfter?: string; limit?: number; aliases?: boolean } = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/contributor", { query });
  }

  /** `GET /contributor/{contributorId}` - Contributor Detail. */
  getContributor(contributorId: string, query: { aliases?: boolean } = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/contributor/{contributorId}", { pathParams: { contributorId }, query });
  }

  /** `GET /feature` - Feature Collection. */
  listFeatures(query: { type?: string; date?: string; start?: string; end?: string } = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/feature", { query });
  }

  /** `GET /feature-type` - Feature Type Collection. */
  listFeatureTypes(): Promise<unknown> {
    return this.request<unknown>("GET", "/feature-type");
  }

  /** `GET /feature/{featureId}` - Feature Detail. */
  getFeature(featureId: string): Promise<unknown> {
    return this.request<unknown>("GET", "/feature/{featureId}", { pathParams: { featureId } });
  }

  /** `GET /platform` - Platform Collection. */
  listPlatforms(query: { aliases?: boolean } = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/platform", { query });
  }

  /** `GET /platform/{platformId}` - Platform Detail. */
  getPlatform(platformId: string): Promise<unknown> {
    return this.request<unknown>("GET", "/platform/{platformId}", { pathParams: { platformId } });
  }

  /** `GET /platform/{platformId}/region` - Platform Region Collection. */
  listPlatformRegions(platformId: string, query: { aliases?: boolean } = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/platform/{platformId}/region", { pathParams: { platformId }, query });
  }

  /** `GET /schedule` - Schedule Collection. */
  listSchedule(
    query: { channelId: string; start: string; end?: string; aliases?: boolean }
  ): Promise<unknown> {
    return this.request<unknown>("GET", "/schedule", { query });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/asset", operationId: "listAssets" },
  { method: "GET", path: "/asset/{assetId}", operationId: "getAsset" },
  { method: "GET", path: "/asset/{assetId}/contributor", operationId: "getAssetContributors" },
  { method: "GET", path: "/catalogue", operationId: "listCatalogues" },
  { method: "GET", path: "/catalogue/{catalogueId}", operationId: "getCatalogue" },
  { method: "GET", path: "/catalogue/{catalogueId}/asset", operationId: "getCatalogueAsset" },
  { method: "GET", path: "/catalogue/{catalogueId}/asset/{assetId}", operationId: "getCatalogueAssetDetail" },
  { method: "GET", path: "/channel", operationId: "listChannels" },
  { method: "GET", path: "/channel/{channelId}", operationId: "getChannel" },
  { method: "GET", path: "/contributor", operationId: "listContributor" },
  { method: "GET", path: "/contributor/{contributorId}", operationId: "getContributor" },
  { method: "GET", path: "/feature", operationId: "listFeatures" },
  { method: "GET", path: "/feature-type", operationId: "listFeatureTypes" },
  { method: "GET", path: "/feature/{featureId}", operationId: "getFeature" },
  { method: "GET", path: "/platform", operationId: "listPlatforms" },
  { method: "GET", path: "/platform/{platformId}", operationId: "getPlatform" },
  { method: "GET", path: "/platform/{platformId}/region", operationId: "listPlatformRegions" },
  { method: "GET", path: "/schedule", operationId: "listSchedule" },
];
