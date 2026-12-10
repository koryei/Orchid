/**
 * Zero-dependency TypeScript SDK for the Azure Stack Network Admin quotas API
 * (`apisguru-apis-azure.com-azsadmin-quotas-2015-06-15-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/locations/{location}/quotas",
    operationId: "Quotas_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/locations/{location}/quotas/{resourceName}",
    operationId: "Quotas_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/locations/{location}/quotas/{resourceName}",
    operationId: "Quotas_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/locations/{location}/quotas/{resourceName}",
    operationId: "Quotas_CreateOrUpdate",
  },
];

/** Default API version sent as the `api-version` query parameter. */
export const DEFAULT_API_VERSION = "2015-06-15";

/** Default service root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** State of migration such as None, Prepare, Commit and Abort. */
export type MigrationPhase = "None" | "Prepare" | "Commit" | "Abort";

/** Properties of a network quota. */
export interface QuotaProperties {
  /** Maximum number of load balancers a tenant subscription can provision. */
  maxLoadBalancersPerSubscription?: number;
  /** Maximum number of NICs a tenant subscription can provision. */
  maxNicsPerSubscription?: number;
  /** Maximum number of public IP addresses a tenant subscription can provision. */
  maxPublicIpsPerSubscription?: number;
  /** Maximum number of security groups a tenant subscription can provision. */
  maxSecurityGroupsPerSubscription?: number;
  /** Maximum number of virtual network gateway connections a tenant subscription can provision. */
  maxVirtualNetworkGatewayConnectionsPerSubscription?: number;
  /** Maximum number of virtual network gateways a tenant subscription can provision. */
  maxVirtualNetworkGatewaysPerSubscription?: number;
  /** Maximum number of virtual networks a tenant subscription can provision. */
  maxVnetsPerSubscription?: number;
  /** State of migration. */
  migrationPhase?: MigrationPhase;
  /** The provisioning state. */
  provisioningState?: string;
}

/** Network quota resource. */
export interface Quota {
  /** URI of the resource. */
  id?: string;
  /** Region location of resource. */
  location?: string;
  /** Name of the resource. */
  name?: string;
  /** List of key value pairs. */
  tags?: Record<string, string>;
  /** Type of resource. */
  type?: string;
  /** Quota properties. */
  properties?: QuotaProperties;
}

/** A pageable list of network quotas. */
export interface QuotaList {
  /** The URI to the next page. */
  nextLink?: string;
  /** List of quotas on this page. */
  value?: Quota[];
}

/** Path parameters of the quota collection operations. */
export interface QuotaCollectionPathParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** Location of the resource. */
  location: string;
}

/** Path parameters of the single quota operations. */
export interface QuotaPathParams extends QuotaCollectionPathParams {
  /** Name of the resource. */
  resourceName: string;
}

/** Optional overrides shared by every operation. */
export interface CallOptions {
  /** Client API version, defaults to {@link DEFAULT_API_VERSION}. */
  apiVersion?: string;
  /** Caller abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Parameters accepted by {@link OrchidClient.quotasList}. */
export interface QuotasListParams extends QuotaCollectionPathParams, CallOptions {
  /** OData filter parameter. */
  filter?: string;
}

/** Parameters accepted by {@link OrchidClient.quotasGet}. */
export interface QuotasGetParams extends QuotaPathParams, CallOptions {}

/** Parameters accepted by {@link OrchidClient.quotasDelete}. */
export interface QuotasDeleteParams extends QuotaPathParams, CallOptions {}

/** Parameters accepted by {@link OrchidClient.quotasCreateOrUpdate}. */
export interface QuotasCreateOrUpdateParams extends QuotaPathParams, CallOptions {
  /** New network quota to create. */
  body: Quota;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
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

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/locations/{location}/quotas";
const ITEM_PATH = `${COLLECTION_PATH}/{resourceName}`;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, name: string): string {
  if (value.length === 0 || /[/\\?#]/.test(value) || value === "." || value === ".." || /[\u0000-\u001f]/.test(value)) {
    throw new Error(`Invalid path parameter ${name}`);
  }
  return encodeURIComponent(value);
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

function isQuotaList(value: unknown): value is QuotaList {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const record = value as Record<string, unknown>;
  if (record.value !== undefined && !Array.isArray(record.value)) {
    return false;
  }
  return record.nextLink === undefined || typeof record.nextLink === "string";
}

/**
 * Typed client for the Azure Stack Network Admin quotas API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const quotas = await client.quotasList({ subscriptionId: "fc8456aa", location: "local" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private collectionUrl(params: QuotaCollectionPathParams, apiVersion: string, filter?: string): URL {
    const path = COLLECTION_PATH.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId")).replace(
      "{location}",
      segment(params.location, "location")
    );
    return this.buildUrl(path, { "api-version": apiVersion, $filter: filter });
  }

  private itemUrl(params: QuotaPathParams, apiVersion: string): URL {
    const path = ITEM_PATH.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{location}", segment(params.location, "location"))
      .replace("{resourceName}", segment(params.resourceName, "resourceName"));
    return this.buildUrl(path, { "api-version": apiVersion });
  }

  /** `GET` quotas collection — list all quotas. */
  async quotasList(params: QuotasListParams): Promise<QuotaList> {
    const url = this.collectionUrl(params, params.apiVersion ?? DEFAULT_API_VERSION, params.filter);
    const body = await this.request("GET", url, undefined, params.signal);
    return isQuotaList(body) ? body : {};
  }

  /** `GET` quotas/{resourceName} — get a quota by name. */
  async quotasGet(params: QuotasGetParams): Promise<Quota> {
    const url = this.itemUrl(params, params.apiVersion ?? DEFAULT_API_VERSION);
    const body = await this.request("GET", url, undefined, params.signal);
    return (body ?? {}) as Quota;
  }

  /** `DELETE` quotas/{resourceName} — delete a quota by name. */
  async quotasDelete(params: QuotasDeleteParams): Promise<void> {
    const url = this.itemUrl(params, params.apiVersion ?? DEFAULT_API_VERSION);
    await this.request("DELETE", url, undefined, params.signal);
  }

  /** `PUT` quotas/{resourceName} — create or update a quota. */
  async quotasCreateOrUpdate(params: QuotasCreateOrUpdateParams): Promise<Quota> {
    const url = this.itemUrl(params, params.apiVersion ?? DEFAULT_API_VERSION);
    const body = await this.request("PUT", url, params.body, params.signal);
    return (body ?? {}) as Quota;
  }

  private async request(method: string, url: URL, body: unknown, signal: AbortSignal | undefined): Promise<unknown> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
