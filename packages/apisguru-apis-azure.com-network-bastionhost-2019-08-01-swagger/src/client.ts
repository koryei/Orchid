/**
 * Zero-dependency TypeScript SDK for the Azure Network Bastion Hosts API
 * (`apisguru-apis-azure.com-network-bastionhost-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PATH_LIST_SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/bastionHosts";
const PATH_LIST_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts";
const PATH_BASTION_HOST =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PATH_LIST_SUBSCRIPTION, operationId: "BastionHosts_List" },
  { method: "GET", path: PATH_LIST_RESOURCE_GROUP, operationId: "BastionHosts_ListByResourceGroup" },
  { method: "DELETE", path: PATH_BASTION_HOST, operationId: "BastionHosts_Delete" },
  { method: "GET", path: PATH_BASTION_HOST, operationId: "BastionHosts_Get" },
  { method: "PUT", path: PATH_BASTION_HOST, operationId: "BastionHosts_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Allocation method of a private IP address. */
export type IpAllocationMethod = "Static" | "Dynamic";

/** Provisioning state of an Azure resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** IP configuration properties of a Bastion Host. */
export interface BastionHostIPConfigurationPropertiesFormat {
  readonly privateIPAllocationMethod?: IpAllocationMethod;
  readonly provisioningState?: ProvisioningState;
  readonly publicIPAddress: SubResource;
  readonly subnet: SubResource;
}

/** IP configuration of a Bastion Host. */
export interface BastionHostIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: BastionHostIPConfigurationPropertiesFormat;
  readonly type?: string;
}

/** Properties of the Bastion Host. */
export interface BastionHostPropertiesFormat {
  readonly dnsName?: string;
  readonly ipConfigurations?: readonly BastionHostIPConfiguration[];
  readonly provisioningState?: ProvisioningState;
}

/** Bastion Host resource. */
export interface BastionHost extends Resource {
  readonly etag?: string;
  readonly properties?: BastionHostPropertiesFormat;
}

/** Response for the ListBastionHosts API service call. */
export interface BastionHostListResult {
  readonly nextLink?: string;
  readonly value?: readonly BastionHost[];
}

/** Path + query parameters shared by every operation. */
export interface SubscriptionParams {
  /** The subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** Client API version, defaults to the spec version (`2019-08-01`). */
  apiVersion?: string;
}

/** Parameters for operations scoped to a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters for operations scoped to a single Bastion Host. */
export interface BastionHostParams extends ResourceGroupParams {
  /** The name of the Bastion Host. */
  bastionHostName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-08-01`). */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Returns a bearer token (or `Authorization` header value) for each attempt. */
  getAuthHeader?: () => Promise<string | undefined> | string | undefined;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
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

/** Fill `{placeholders}` of an OpenAPI path template with URL-encoded values. */
export function resolvePath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
}

/**
 * Typed client for the Azure Network Bastion Hosts API.
 *
 * @example
 * const client = new OrchidClient({ getAuthHeader: () => `Bearer ${token}` });
 * const hosts = await client.listBastionHosts({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly getAuthHeader: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.getAuthHeader = options.getAuthHeader;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bastionHosts` — lists all Bastion Hosts in a subscription. */
  async listBastionHosts(params: SubscriptionParams, options: RequestOptions = {}): Promise<BastionHostListResult> {
    const path = resolvePath(PATH_LIST_SUBSCRIPTION, { subscriptionId: params.subscriptionId });
    return this.request<BastionHostListResult>("GET", path, this.query(params.apiVersion), undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts` — lists all Bastion Hosts in a resource group. */
  async listBastionHostsByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<BastionHostListResult> {
    const path = resolvePath(PATH_LIST_RESOURCE_GROUP, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
    });
    return this.request<BastionHostListResult>("GET", path, this.query(params.apiVersion), undefined, options);
  }

  /** `DELETE .../bastionHosts/{bastionHostName}` — deletes the specified Bastion Host. */
  async deleteBastionHost(params: BastionHostParams, options: RequestOptions = {}): Promise<void> {
    const path = this.bastionHostPath(params);
    await this.request<unknown>("DELETE", path, this.query(params.apiVersion), undefined, options);
  }

  /** `GET .../bastionHosts/{bastionHostName}` — gets the specified Bastion Host. */
  async getBastionHost(params: BastionHostParams, options: RequestOptions = {}): Promise<BastionHost> {
    const path = this.bastionHostPath(params);
    return this.request<BastionHost>("GET", path, this.query(params.apiVersion), undefined, options);
  }

  /** `PUT .../bastionHosts/{bastionHostName}` — creates or updates the specified Bastion Host. */
  async createOrUpdateBastionHost(
    params: BastionHostParams & { bastionHost: BastionHost },
    options: RequestOptions = {}
  ): Promise<BastionHost> {
    const path = this.bastionHostPath(params);
    return this.request<BastionHost>("PUT", path, this.query(params.apiVersion), params.bastionHost, options);
  }

  private query(apiVersion: string | undefined): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private bastionHostPath(params: BastionHostParams): string {
    return resolvePath(PATH_BASTION_HOST, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      bastionHostName: params.bastionHostName,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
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
        if (this.getAuthHeader) {
          const auth = await this.getAuthHeader();
          if (auth) {
            headers.set("Authorization", sanitizeHeaderValue(auth));
          }
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
