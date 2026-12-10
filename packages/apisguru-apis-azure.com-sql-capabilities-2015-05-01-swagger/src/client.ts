/**
 * Zero-dependency TypeScript SDK for the Azure SQL capabilities API
 * (`apisguru-apis-azure.com-sql-capabilities-2015-05-01-swagger`).
 *
 * Exposes the subscription location capabilities endpoint of the Azure SQL
 * Database management API using only Web Standards: `fetch`, `URL`, `Headers`
 * and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the SQL capabilities OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/capabilities",
    operationId: "Capabilities_ListByLocation",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A size limit expressed in a unit such as `Megabytes` or `Gigabytes`. */
export interface MaxSizeCapability {
  readonly limit?: number;
  readonly unit?: string;
  readonly status?: string;
  readonly reason?: string;
}

/** A performance level expressed in a unit such as `DTU`. */
export interface PerformanceLevelCapability {
  readonly unit?: string;
  readonly value?: number;
}

/** One service level objective supported by an edition. */
export interface ServiceObjectiveCapability {
  readonly id?: string;
  readonly name?: string;
  readonly status?: string;
  readonly reason?: string;
  readonly performanceLevel?: PerformanceLevelCapability;
  readonly includedMaxSize?: MaxSizeCapability;
  readonly supportedMaxSizes?: readonly MaxSizeCapability[];
}

/** One database edition supported by a server version. */
export interface EditionCapability {
  readonly name?: string;
  readonly status?: string;
  readonly reason?: string;
  readonly supportedServiceLevelObjectives?: readonly ServiceObjectiveCapability[];
}

/** One server version supported by a location. */
export interface ServerVersionCapability {
  readonly name?: string;
  readonly status?: string;
  readonly supportedEditions?: readonly EditionCapability[];
}

/** One elastic pool DTU limit supported by an elastic pool edition. */
export interface ElasticPoolDtuCapability {
  readonly limit?: number;
  readonly maxDatabaseCount?: number;
  readonly status?: string;
  readonly includedMaxSize?: MaxSizeCapability;
  readonly supportedMaxSizes?: readonly MaxSizeCapability[];
}

/** One elastic pool edition supported by a location. */
export interface ElasticPoolEditionCapability {
  readonly name?: string;
  readonly status?: string;
  readonly supportedElasticPoolDtus?: readonly ElasticPoolDtuCapability[];
}

/** Capabilities available for a subscription in a given location. */
export interface LocationCapabilities {
  readonly name?: string;
  readonly status?: string;
  readonly supportedServerVersions?: readonly ServerVersionCapability[];
  readonly supportedElasticPoolEditions?: readonly ElasticPoolEditionCapability[];
}

/** Constructor options for {@link SqlCapabilitiesClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-05-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
}

/** Parameters accepted by {@link SqlCapabilitiesClient.listCapabilitiesByLocation}. */
export interface ListByLocationParams {
  /** The location name whose capabilities are retrieved, for example `eastus2euap`. */
  readonly locationName: string;
  /** The ID of the target subscription. */
  readonly subscriptionId: string;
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
const DEFAULT_API_VERSION = "2015-05-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly signal?: AbortSignal;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    return encodeSegment(key, params[key] ?? "");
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
 * Typed client for the Azure SQL capabilities API.
 *
 * @example
 * const client = new SqlCapabilitiesClient({ token: process.env.AZURE_TOKEN });
 * const capabilities = await client.listCapabilitiesByLocation({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
 *   locationName: "eastus2euap",
 * });
 */
export class SqlCapabilitiesClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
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

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/capabilities`
   *
   * Gets the subscription capabilities available for the specified location.
   */
  async listCapabilitiesByLocation(
    params: ListByLocationParams,
    options: RequestOptions = {}
  ): Promise<LocationCapabilities> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/capabilities",
      { subscriptionId: params.subscriptionId, locationName: params.locationName }
    );
    return this.send<LocationCapabilities>("GET", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new SqlCapabilitiesClient(options)`. */
export function createClient(options: ClientOptions = {}): SqlCapabilitiesClient {
  return new SqlCapabilitiesClient(options);
}
