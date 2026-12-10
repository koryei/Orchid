/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database recommended
 * elastic pools API
 * (`apisguru-apis-azure.com-sql-recommendedelasticpoolsdecoupled-2014-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/recommendedElasticPools",
    operationId: "RecommendedElasticPools_ListByServer",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/recommendedElasticPools/{recommendedElasticPoolName}",
    operationId: "RecommendedElasticPools_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/recommendedElasticPools/{recommendedElasticPoolName}/metrics",
    operationId: "RecommendedElasticPools_ListMetrics",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ARM resource envelope shared by every Azure SQL response body. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** A single metric sample of a recommended elastic pool. */
export interface RecommendedElasticPoolMetric {
  readonly dateTime?: string;
  readonly dtu?: number;
  readonly sizeGB?: number;
}

/** A database housed inside a recommended elastic pool. */
export interface RecommendedElasticPoolDatabase extends ArmResource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Editable/observable properties of a recommended elastic pool. */
export interface RecommendedElasticPoolProperties {
  readonly databaseDtuMax?: number;
  readonly databaseDtuMin?: number;
  readonly databaseEdition?: string;
  readonly databases?: readonly RecommendedElasticPoolDatabase[];
  readonly dtu?: number;
  readonly maxObservedDtu?: number;
  readonly maxObservedStorageMB?: number;
  readonly metrics?: readonly RecommendedElasticPoolMetric[];
  readonly observationPeriodEnd?: string;
  readonly observationPeriodStart?: string;
  readonly storageMB?: number;
}

/** Represents a recommended elastic pool. */
export interface RecommendedElasticPool extends ArmResource {
  readonly properties?: RecommendedElasticPoolProperties;
}

/** Response of the list recommended elastic pools operation. */
export interface RecommendedElasticPoolListResult {
  readonly value: readonly RecommendedElasticPool[];
}

/** Response of the list recommended elastic pool metrics operation. */
export interface RecommendedElasticPoolListMetricsResult {
  readonly value: readonly RecommendedElasticPoolMetric[];
}

/** Path parameters of the recommended elastic pool operations. */
export interface RecommendedElasticPoolPathParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serverName: string;
  readonly recommendedElasticPoolName: string;
  readonly [param: string]: string;
}

/** Path parameters of the list-by-server operation (no pool name). */
export interface RecommendedElasticPoolListPathParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serverName: string;
  readonly [param: string]: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** `api-version` query value, defaults to `2014-04-01`. */
  apiVersion?: string;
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
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** Overrides the client-level `api-version` query value for this call. */
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2014-04-01";
const POOLS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/recommendedElasticPools";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

/**
 * Typed client for the Azure SQL Database recommended elastic pools API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const pools = await client.recommendedElasticPoolsListByServer({
 *   subscriptionId: "00000000-1111-2222-3333-444444444444",
 *   resourceGroupName: "sqlcrudtest-6852",
 *   serverName: "sqlcrudtest-2080",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams?: Record<string, string | number | boolean>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../recommendedElasticPools` — returns recommended elastic pools. */
  async recommendedElasticPoolsListByServer(
    params: RecommendedElasticPoolListPathParams,
    options: RequestOptions = {}
  ): Promise<RecommendedElasticPoolListResult> {
    return this.request<RecommendedElasticPoolListResult>(POOLS_PATH, params, options);
  }

  /** `GET .../recommendedElasticPools/{recommendedElasticPoolName}` — gets one pool. */
  async recommendedElasticPoolsGet(
    params: RecommendedElasticPoolPathParams,
    options: RequestOptions = {}
  ): Promise<RecommendedElasticPool> {
    return this.request<RecommendedElasticPool>(
      `${POOLS_PATH}/{recommendedElasticPoolName}`,
      params,
      options
    );
  }

  /** `GET .../recommendedElasticPools/{recommendedElasticPoolName}/metrics` — pool metrics. */
  async recommendedElasticPoolsListMetrics(
    params: RecommendedElasticPoolPathParams,
    options: RequestOptions = {}
  ): Promise<RecommendedElasticPoolListMetricsResult> {
    return this.request<RecommendedElasticPoolListMetricsResult>(
      `${POOLS_PATH}/{recommendedElasticPoolName}/metrics`,
      params,
      options
    );
  }

  private async request<T>(
    path: string,
    pathParams: Record<string, string | number | boolean>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }

        const response = await this.fetchFn(url, {
          method: "GET",
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: GET ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1_000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
