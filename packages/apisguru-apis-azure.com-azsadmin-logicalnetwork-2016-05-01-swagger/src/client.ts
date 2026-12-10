/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Fabric Logical
 * Network API (`apisguru-apis-azure.com-azsadmin-logicalnetwork-2016-05-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/logicalNetworks",
    operationId: "LogicalNetworks_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/logicalNetworks/{logicalNetwork}",
    operationId: "LogicalNetworks_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Properties of a logical network. */
export interface LogicalNetworkModel {
  readonly metadata?: Record<string, string>;
  readonly networkVirtualizationEnabled?: boolean;
  readonly subnets?: readonly string[];
}

/** Base Azure resource shape. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** This resource represents a logical partition of physical network. */
export interface LogicalNetwork extends Resource {
  readonly properties?: LogicalNetworkModel;
}

/** A pageable list of logical networks. */
export interface LogicalNetworkList {
  readonly nextLink?: string;
  readonly value?: readonly LogicalNetwork[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Client API version, defaults to `2016-05-01`. */
  apiVersion?: string;
  /** Subscription id used by templated Azure resource paths. */
  subscriptionId?: string;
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
}

/** Parameters shared by every logical network operation. */
export interface LogicalNetworkScope {
  /** Subscription credentials that uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** Name of the resource group. */
  resourceGroupName: string;
  /** Location of the resource. */
  location: string;
  /** Client API version overriding the client default. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.logicalNetworksList}. */
export interface LogicalNetworksListParams extends LogicalNetworkScope {
  /** OData filter parameter. */
  filter?: string;
}

/** Parameters accepted by {@link OrchidClient.logicalNetworksGet}. */
export interface LogicalNetworksGetParams extends LogicalNetworkScope {
  /** Name of the logical network. */
  logicalNetwork: string;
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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2016-05-01";
const LOGICAL_NETWORKS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/logicalNetworks";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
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

/**
 * Typed client for the Azure Stack Admin Fabric Logical Network API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const networks = await client.logicalNetworksList({
 *   subscriptionId, resourceGroupName: "System.local", location: "local",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Subscription id configured on the client, if any. */
  get defaultSubscriptionId(): string | undefined {
    return this.subscriptionId;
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

  /** Path of the logical networks collection, with encoded parameters. */
  logicalNetworksPath(subscriptionId: string, resourceGroupName: string, location: string): string {
    return LOGICAL_NETWORKS_PATH.replace("{subscriptionId}", encodeSegment(subscriptionId))
      .replace("{resourceGroupName}", encodeSegment(resourceGroupName))
      .replace("{location}", encodeSegment(location));
  }

  /**
   * `GET .../fabricLocations/{location}/logicalNetworks` (`LogicalNetworks_List`)
   * — returns a list of all logical networks at a location.
   */
  async logicalNetworksList(
    params: LogicalNetworksListParams,
    options: RequestOptions = {}
  ): Promise<LogicalNetworkList> {
    return this.request<LogicalNetworkList>(
      "GET",
      this.logicalNetworksPath(params.subscriptionId, params.resourceGroupName, params.location),
      { "api-version": params.apiVersion ?? this.apiVersion, $filter: params.filter },
      options
    );
  }

  /**
   * `GET .../fabricLocations/{location}/logicalNetworks/{logicalNetwork}`
   * (`LogicalNetworks_Get`) — returns the requested logical network.
   */
  async logicalNetworksGet(
    params: LogicalNetworksGetParams,
    options: RequestOptions = {}
  ): Promise<LogicalNetwork> {
    const collection = this.logicalNetworksPath(
      params.subscriptionId,
      params.resourceGroupName,
      params.location
    );
    return this.request<LogicalNetwork>(
      "GET",
      `${collection}/${encodeSegment(params.logicalNetwork)}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
