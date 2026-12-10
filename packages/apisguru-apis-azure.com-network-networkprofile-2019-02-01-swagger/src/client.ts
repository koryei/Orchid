/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`NetworkProfiles`, api-version 2019-02-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles";
const PROFILE_PATH = `${RESOURCE_GROUP_PATH}/{networkProfileName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_PATH, operationId: "NetworkProfiles_ListAll" },
  { method: "GET", path: RESOURCE_GROUP_PATH, operationId: "NetworkProfiles_List" },
  { method: "DELETE", path: PROFILE_PATH, operationId: "NetworkProfiles_Delete" },
  { method: "GET", path: PROFILE_PATH, operationId: "NetworkProfiles_Get" },
  { method: "PATCH", path: PROFILE_PATH, operationId: "NetworkProfiles_UpdateTags" },
  { method: "PUT", path: PROFILE_PATH, operationId: "NetworkProfiles_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Reference to a container resource in a remote resource provider. */
export interface Container {
  readonly id?: string;
}

/** Properties of one container network interface IP configuration. */
export interface ContainerNetworkInterfaceIpConfigurationPropertiesFormat {
  readonly provisioningState?: string;
}

/** IP configuration of a container network interface. */
export interface ContainerNetworkInterfaceIpConfiguration {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ContainerNetworkInterfaceIpConfigurationPropertiesFormat;
  readonly type?: string;
}

/** Properties of a container network interface. */
export interface ContainerNetworkInterfacePropertiesFormat {
  readonly container?: Container;
  readonly containerNetworkInterfaceConfiguration?: SubResource;
  readonly ipConfigurations?: readonly ContainerNetworkInterfaceIpConfiguration[];
  readonly provisioningState?: string;
}

/** Container network interface child resource. */
export interface ContainerNetworkInterface {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ContainerNetworkInterfacePropertiesFormat;
  readonly type?: string;
}

/** Properties of an IP configuration profile. */
export interface IPConfigurationProfilePropertiesFormat {
  readonly provisioningState?: string;
  readonly subnet?: SubResource;
}

/** IP configuration profile child resource. */
export interface IPConfigurationProfile {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: IPConfigurationProfilePropertiesFormat;
  readonly type?: string;
}

/** Properties of a container network interface configuration. */
export interface ContainerNetworkInterfaceConfigurationPropertiesFormat {
  readonly containerNetworkInterfaces?: readonly SubResource[];
  readonly ipConfigurations?: readonly IPConfigurationProfile[];
  readonly provisioningState?: string;
}

/** Container network interface configuration child resource. */
export interface ContainerNetworkInterfaceConfiguration {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ContainerNetworkInterfaceConfigurationPropertiesFormat;
  readonly type?: string;
}

/** Properties of a network profile. */
export interface NetworkProfilePropertiesFormat {
  readonly containerNetworkInterfaceConfigurations?: readonly ContainerNetworkInterfaceConfiguration[];
  readonly containerNetworkInterfaces?: readonly ContainerNetworkInterface[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

/** Network profile resource. */
export interface NetworkProfile {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: NetworkProfilePropertiesFormat;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Response for the ListNetworkProfiles API call. */
export interface NetworkProfileListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkProfile[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Parameters shared by every operation. */
export interface CommonParams {
  /** The subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters of the resource-group scoped operations. */
export interface ResourceGroupParams extends CommonParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters identifying a single network profile. */
export interface NetworkProfileParams extends ResourceGroupParams {
  /** The name of the network profile. */
  networkProfileName: string;
}

/** Parameters of `NetworkProfiles_Get`. */
export interface GetNetworkProfileParams extends NetworkProfileParams {
  /** Expands referenced resources. */
  expand?: string;
}

/** Parameters of `NetworkProfiles_CreateOrUpdate`. */
export interface CreateOrUpdateNetworkProfileParams extends NetworkProfileParams {
  /** Parameters supplied to the create or update network profile operation. */
  body: NetworkProfile;
}

/** Parameters of `NetworkProfiles_UpdateTags`. */
export interface UpdateNetworkProfileTagsParams extends NetworkProfileParams {
  /** Parameters supplied to update network profile tags. */
  body: TagsObject;
}

/** Error payload returned by Azure Resource Manager. */
export interface AzureErrorBody {
  readonly code?: string;
  readonly message?: string;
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
const DEFAULT_API_VERSION = "2019-02-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const EMPTY_LIST: NetworkProfileListResult = {};

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decodeJson<T>(text: string): T | undefined {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure Network Profiles API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const profiles = await client.listAllNetworkProfiles({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** `GET` on the subscription collection path. */
  async listAllNetworkProfiles(params: CommonParams): Promise<NetworkProfileListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/networkProfiles`;
    const result = await this.request<NetworkProfileListResult>("GET", path, params);
    return result ?? EMPTY_LIST;
  }

  /** `GET` on the resource group collection path. */
  async listNetworkProfiles(params: ResourceGroupParams): Promise<NetworkProfileListResult> {
    const result = await this.request<NetworkProfileListResult>(
      "GET",
      this.collectionPath(params),
      params
    );
    return result ?? EMPTY_LIST;
  }

  /** `GET` a single network profile. */
  async getNetworkProfile(params: GetNetworkProfileParams): Promise<NetworkProfile> {
    const result = await this.request<NetworkProfile>(
      "GET",
      this.profilePath(params),
      params,
      { $expand: params.expand }
    );
    return result ?? {};
  }

  /** `PUT` (create or update) a network profile. */
  async createOrUpdateNetworkProfile(
    params: CreateOrUpdateNetworkProfileParams
  ): Promise<NetworkProfile> {
    const result = await this.request<NetworkProfile>(
      "PUT",
      this.profilePath(params),
      params,
      {},
      params.body
    );
    return result ?? {};
  }

  /** `PATCH` the tags of a network profile. */
  async updateNetworkProfileTags(params: UpdateNetworkProfileTagsParams): Promise<NetworkProfile> {
    const result = await this.request<NetworkProfile>(
      "PATCH",
      this.profilePath(params),
      params,
      {},
      params.body
    );
    return result ?? {};
  }

  /** `DELETE` a network profile (long running operation). */
  async deleteNetworkProfile(params: NetworkProfileParams): Promise<NetworkProfile | undefined> {
    return this.request<NetworkProfile>("DELETE", this.profilePath(params), params);
  }

  private collectionPath(params: ResourceGroupParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}/providers/Microsoft.Network/networkProfiles`;
  }

  private profilePath(params: NetworkProfileParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.networkProfileName, "networkProfileName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    params: CommonParams,
    extraQuery: Record<string, QueryValue> = {},
    body?: unknown
  ): Promise<T | undefined> {
    const query: Record<string, QueryValue> = {
      "api-version": params.apiVersion ?? this.apiVersion,
      ...extraQuery,
    };
    const response = await this.send(method, path, query, body, params.signal);
    return decodeJson<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
