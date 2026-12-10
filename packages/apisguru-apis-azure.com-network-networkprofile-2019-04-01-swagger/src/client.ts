/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-networkprofile-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PROFILE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles";
const PROFILE_ITEM_PATH = `${PROFILE_PATH}/{networkProfileName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles",
    operationId: "NetworkProfiles_ListAll",
  },
  { method: "GET", path: PROFILE_PATH, operationId: "NetworkProfiles_List" },
  { method: "DELETE", path: PROFILE_ITEM_PATH, operationId: "NetworkProfiles_Delete" },
  { method: "GET", path: PROFILE_ITEM_PATH, operationId: "NetworkProfiles_Get" },
  { method: "PATCH", path: PROFILE_ITEM_PATH, operationId: "NetworkProfiles_UpdateTags" },
  { method: "PUT", path: PROFILE_ITEM_PATH, operationId: "NetworkProfiles_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another subresource. */
export interface SubResource {
  id?: string;
}

/** Tags dictionary of a resource. */
export type Tags = Record<string, string>;

/** Tags payload used by PATCH operations. */
export interface TagsObject {
  tags?: Tags;
}

/** IP configuration profile child resource. */
export interface IpConfigurationProfile extends SubResource {
  etag?: string;
  name?: string;
  type?: string;
  properties?: {
    provisioningState?: string;
    subnet?: SubResource;
  };
}

/** Container network interface configuration child resource. */
export interface ContainerNetworkInterfaceConfiguration extends SubResource {
  etag?: string;
  name?: string;
  type?: string;
  properties?: {
    containerNetworkInterfaces?: SubResource[];
    ipConfigurations?: IpConfigurationProfile[];
    provisioningState?: string;
  };
}

/** The ip configuration for a container network interface. */
export interface ContainerNetworkInterfaceIpConfiguration {
  etag?: string;
  name?: string;
  type?: string;
  properties?: {
    provisioningState?: string;
  };
}

/** Container network interface child resource. */
export interface ContainerNetworkInterface extends SubResource {
  etag?: string;
  name?: string;
  type?: string;
  properties?: {
    container?: SubResource;
    containerNetworkInterfaceConfiguration?: ContainerNetworkInterfaceConfiguration;
    ipConfigurations?: ContainerNetworkInterfaceIpConfiguration[];
    provisioningState?: string;
  };
}

/** Network profile resource. */
export interface NetworkProfile {
  id?: string;
  location?: string;
  name?: string;
  tags?: Tags;
  type?: string;
  etag?: string;
  properties?: {
    containerNetworkInterfaceConfigurations?: ContainerNetworkInterfaceConfiguration[];
    containerNetworkInterfaces?: ContainerNetworkInterface[];
    provisioningState?: string;
    resourceGuid?: string;
  };
}

/** Response for ListNetworkProfiles API service call. */
export interface NetworkProfileListResult {
  value?: NetworkProfile[];
  nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-04-01`). */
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
}

/** Parameters shared by every operation (the API version is always sent). */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Subscription-scoped parameters. */
export interface SubscriptionParams extends ApiVersionParams {
  subscriptionId: string;
}

/** Resource-group-scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Network-profile-scoped parameters. */
export interface NetworkProfileParams extends ResourceGroupParams {
  networkProfileName: string;
}

/** Parameters of `NetworkProfiles_Get`. */
export interface GetNetworkProfileParams extends NetworkProfileParams {
  expand?: string;
}

/** Parameters of `NetworkProfiles_CreateOrUpdate`. */
export interface CreateOrUpdateNetworkProfileParams extends NetworkProfileParams {
  body: NetworkProfile;
}

/** Parameters of `NetworkProfiles_UpdateTags`. */
export interface UpdateNetworkProfileTagsParams extends NetworkProfileParams {
  body: TagsObject;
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
const DEFAULT_API_VERSION = "2019-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function seg(value: string): string {
  if (value.length === 0 || value === "." || value === "..") {
    throw new Error(`Invalid path parameter: "${value}"`);
  }
  return encodeURIComponent(value);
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

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function profilePath(subscriptionId: string, resourceGroupName: string, networkProfileName?: string): string {
  const base = `/subscriptions/${seg(subscriptionId)}/resourceGroups/${seg(
    resourceGroupName
  )}/providers/Microsoft.Network/networkProfiles`;
  return networkProfileName === undefined ? base : `${base}/${seg(networkProfileName)}`;
}

/**
 * Typed client for the Azure Network Management network profile API.
 *
 * @example
 * const client = new OrchidClient({ headers: { authorization: "Bearer <token>" } });
 * const profiles = await client.listNetworkProfiles({ subscriptionId: "subid", resourceGroupName: "rg1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles`. */
  async listAllNetworkProfiles(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<NetworkProfileListResult> {
    return this.request<NetworkProfileListResult>(
      "GET",
      `/subscriptions/${seg(params.subscriptionId)}/providers/Microsoft.Network/networkProfiles`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles`. */
  async listNetworkProfiles(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<NetworkProfileListResult> {
    return this.request<NetworkProfileListResult>(
      "GET",
      profilePath(params.subscriptionId, params.resourceGroupName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../networkProfiles/{networkProfileName}`. */
  async getNetworkProfile(
    params: GetNetworkProfileParams,
    options: RequestOptions = {}
  ): Promise<NetworkProfile> {
    return this.request<NetworkProfile>(
      "GET",
      profilePath(params.subscriptionId, params.resourceGroupName, params.networkProfileName),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../networkProfiles/{networkProfileName}`. */
  async createOrUpdateNetworkProfile(
    params: CreateOrUpdateNetworkProfileParams,
    options: RequestOptions = {}
  ): Promise<NetworkProfile> {
    return this.request<NetworkProfile>(
      "PUT",
      profilePath(params.subscriptionId, params.resourceGroupName, params.networkProfileName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../networkProfiles/{networkProfileName}`. */
  async updateNetworkProfileTags(
    params: UpdateNetworkProfileTagsParams,
    options: RequestOptions = {}
  ): Promise<NetworkProfile> {
    return this.request<NetworkProfile>(
      "PATCH",
      profilePath(params.subscriptionId, params.resourceGroupName, params.networkProfileName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../networkProfiles/{networkProfileName}`. */
  async deleteNetworkProfile(
    params: NetworkProfileParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>(
      "DELETE",
      profilePath(params.subscriptionId, params.resourceGroupName, params.networkProfileName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
