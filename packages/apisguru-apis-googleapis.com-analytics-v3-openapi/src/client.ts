/**
 * Zero-dependency TypeScript SDK for the Google Analytics API v3
 * (`apisguru-apis-googleapis.com-analytics-v3-openapi`).
 *
 * Built on Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 * Every caller-controlled value (path, query, body, headers, base URL) is
 * sanitised before it reaches the wire; see `./security`.
 */

import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";
import {
  TokenSource,
  assertResponseSize,
  assertSafeKey,
  parseBaseUrl,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJsonBody,
  sanitizePathParam,
  sanitizeQueryValue,
} from "./security";

export { SDK_ENDPOINTS, type EndpointSpec };

/** Operation id of every endpoint in {@link SDK_ENDPOINTS}. */
export type OperationId = string;

/** Index of the endpoint table by operation id. */
const BY_OPERATION: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Constructor options for {@link AnalyticsClient}. */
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
  /** OAuth bearer token, or a loader that is refreshed single-flight. */
  accessToken?: string | (() => string | Promise<string>);
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Standard Google API query parameters shared by every operation. */
export interface StandardParams {
  [param: string]: QueryValue;
  alt?: "json";
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  userIp?: string;
}

/** `max-results` / `start-index` pagination parameters. */
export interface PagingParams {
  "max-results"?: number;
  "start-index"?: number;
}

/** Extra query parameters accepted by the custom dimension/metric write calls. */
export interface IgnoreLinksParams {
  ignoreCustomDataSourceLinks?: boolean;
}

/** Query parameters of the Core Reporting (`/data/ga`) endpoint. */
export interface GaQueryParams extends StandardParams {
  ids: string;
  "start-date": string;
  "end-date": string;
  metrics: string;
  dimensions?: string;
  filters?: string;
  "include-empty-rows"?: boolean;
  "max-results"?: number;
  output?: "dataTable" | "json";
  samplingLevel?: "DEFAULT" | "FASTER" | "HIGHER_PRECISION";
  segment?: string;
  sort?: string;
  "start-index"?: number;
}

/** Query parameters of the Multi-Channel Funnels (`/data/mcf`) endpoint. */
export interface McfQueryParams extends StandardParams {
  ids: string;
  "start-date": string;
  "end-date": string;
  metrics: string;
  dimensions?: string;
  filters?: string;
  "max-results"?: number;
  samplingLevel?: "DEFAULT" | "FASTER" | "HIGHER_PRECISION";
  sort?: string;
  "start-index"?: number;
}

/** Query parameters of the Real Time (`/data/realtime`) endpoint. */
export interface RealtimeQueryParams extends StandardParams {
  ids: string;
  metrics: string;
  dimensions?: string;
  filters?: string;
  "max-results"?: number;
  sort?: string;
}

/** Column header of an Analytics data response. */
export interface ColumnHeader {
  readonly name?: string;
  readonly columnType?: string;
  readonly dataType?: string;
}

/** Core reporting response (`GaData`). */
export interface GaData {
  readonly kind?: string;
  readonly id?: string;
  readonly columnHeaders?: readonly ColumnHeader[];
  readonly containsSampledData?: boolean;
  readonly dataLastRefreshed?: string;
  readonly itemsPerPage?: number;
  readonly nextLink?: string;
  readonly previousLink?: string;
  readonly rows?: readonly (readonly string[])[];
  readonly sampleSize?: string;
  readonly sampleSpace?: string;
  readonly selfLink?: string;
  readonly totalResults?: number;
  readonly totalsForAllResults?: Readonly<Record<string, string>>;
  readonly profileInfo?: Readonly<Record<string, unknown>>;
  readonly query?: Readonly<Record<string, unknown>>;
}

/** Multi-Channel Funnels response (`McfData`), whose rows hold union objects. */
export type McfData = Omit<GaData, "rows"> & {
  readonly rows?: readonly (readonly (Readonly<Record<string, unknown>>)[])[];
};

/** Real time response (`RealtimeData`). */
export type RealtimeData = GaData;

/** Generic Analytics management resource payload. */
export interface AnalyticsResource {
  readonly [key: string]: unknown;
}

/** Analytics management collection envelope. */
export interface AnalyticsCollection {
  readonly kind?: string;
  readonly items?: readonly AnalyticsResource[];
  readonly itemsPerPage?: number;
  readonly startIndex?: number;
  readonly totalResults?: number;
  readonly nextLink?: string;
  readonly previousLink?: string;
  readonly username?: string;
  readonly [key: string]: unknown;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://analytics.googleapis.com/analytics/v3";
const RETRYABLE = new Set([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  assertResponseSize(text);
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, undefined);
    return text;
  }
}

/** Per-call parameter bag accepted by {@link AnalyticsClient.invoke}. */
export interface InvokeParams {
  path?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  options?: RequestOptions;
}

/**
 * Typed, zero-dependency client for the Google Analytics API v3.
 *
 * @example
 * const client = new AnalyticsClient();
 * const accounts = await client.accountsList();
 */
export class AnalyticsClient {
  readonly baseUrl: string;
  private readonly headers: readonly (readonly [string, string])[];
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokens: TokenSource | null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = parseBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL).toString();
    this.headers = Object.entries(options.headers ?? {}).map(([name, value]) => [name, value]);
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const token = options.accessToken;
    if (typeof token === "string") {
      this.tokens = new TokenSource(() => Promise.resolve(token));
    } else if (typeof token === "function") {
      this.tokens = new TokenSource(async () => await token());
    } else {
      this.tokens = null;
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = parseBaseUrl(this.baseUrl);
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) throw new Error(`Missing required path parameter: ${key}`);
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) throw new Error("URL origin mismatch (SSRF blocked)");
    if (url.pathname.includes("..")) throw new Error("URL path traversal blocked");
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeKey(key);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeQueryValue(String(value)));
      }
    }
    return url;
  }

  /** Look up the endpoint descriptor for an OpenAPI operation id. */
  endpoint(operationId: string): EndpointSpec {
    const found = BY_OPERATION.get(operationId);
    if (!found) throw new Error(`Unknown operationId: ${operationId}`);
    return found;
  }

  /** Execute any operation by its OpenAPI operation id. */
  invoke<T = unknown>(operationId: string, params: InvokeParams = {}): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(
      endpoint.method,
      endpoint.path,
      params.path ?? {},
      params.query,
      params.body,
      params.options ?? {}
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJsonBody(body));
    let refreshed = false;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of this.headers) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (this.tokens !== null) {
          headers.set("Authorization", `Bearer ${await this.tokens.get()}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) return parsed as T;
        if (response.status === 401 && this.tokens !== null && !refreshed && attempt < this.maxRetries) {
          refreshed = true;
          this.tokens.invalidate();
          continue;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1);
          await sleep(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** `GET /data/ga` - Analytics data for a view (profile). */
  gaGet(query: GaQueryParams, options: RequestOptions = {}): Promise<GaData> {
    return this.invoke<GaData>("analytics.data.ga.get", { query, options });
  }

  /** `GET /data/mcf` - Multi-Channel Funnels data for a view (profile). */
  mcfGet(query: McfQueryParams, options: RequestOptions = {}): Promise<McfData> {
    return this.invoke<McfData>("analytics.data.mcf.get", { query, options });
  }

  /** `GET /data/realtime` - real time data for a view (profile). */
  realtimeGet(query: RealtimeQueryParams, options: RequestOptions = {}): Promise<RealtimeData> {
    return this.invoke<RealtimeData>("analytics.data.realtime.get", { query, options });
  }

  /** `GET /management/accounts` */
  accountsList(query: StandardParams & PagingParams = {}, options: RequestOptions = {}): Promise<AnalyticsCollection> {
    return this.invoke("analytics.management.accounts.list", { query, options });
  }

  /** `POST /management/accounts/{accountId}/filters` */
  filtersInsert(accountId: string, body: AnalyticsResource, query: StandardParams = {}, options: RequestOptions = {}): Promise<AnalyticsResource> {
    return this.invoke("analytics.management.filters.insert", { path: { accountId }, query, body, options });
  }

  /** `GET .../webproperties/{webPropertyId}/profiles/{profileId}` */
  profilesGet(accountId: string, webPropertyId: string, profileId: string, query: StandardParams = {}, options: RequestOptions = {}): Promise<AnalyticsResource> {
    return this.invoke("analytics.management.profiles.get", { path: { accountId, webPropertyId, profileId }, query, options });
  }

  /** `GET /management/segments` */
  segmentsList(query: StandardParams & PagingParams = {}, options: RequestOptions = {}): Promise<AnalyticsCollection> {
    return this.invoke("analytics.management.segments.list", { query, options });
  }

  /** `GET /metadata/{reportType}/columns` */
  metadataColumnsList(reportType: string, query: StandardParams = {}, options: RequestOptions = {}): Promise<AnalyticsCollection> {
    return this.invoke("analytics.metadata.columns.list", { path: { reportType }, query, options });
  }
}

/** Convenience factory mirroring `new AnalyticsClient(options)`. */
export function createClient(options: ClientOptions = {}): AnalyticsClient {
  return new AnalyticsClient(options);
}
