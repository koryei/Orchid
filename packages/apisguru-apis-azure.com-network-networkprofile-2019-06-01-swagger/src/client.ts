/**
 * Zero-dependency TypeScript SDK for the Azure Network Profiles API
 * (`apisguru-apis-azure.com-network-networkprofile-2019-06-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles",
    operationId: "NetworkProfiles_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles",
    operationId: "NetworkProfiles_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
    operationId: "NetworkProfiles_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
    operationId: "NetworkProfiles_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
    operationId: "NetworkProfiles_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
    operationId: "NetworkProfiles_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form resource tags. */
export type ResourceTags = Record<string, string>;

/** Reference to another subresource or container resource. */
export interface SubResource {
  readonly id?: string;
}

/** Reference to container resource in remote resource provider. */
export type Container = SubResource;

/** Reference to another subresource, as used by child resources. */
export type AzureSubResource = SubResource;

/** The ip configuration for a container network interface. */
export interface ContainerNetworkInterfaceIpConfigurationPropertiesFormat {
  readonly provisioningState?: string;
}

/** Ip configuration child resource of a container network interface. */
export interface ContainerNetworkInterfaceIpConfiguration {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ContainerNetworkInterfaceIpConfigurationPropertiesFormat;
  readonly type?: string;
}

/** Properties of a container network interface. */
export interface ContainerNetworkInterfacePropertiesFormat {
  readonly container?: Container;
  readonly containerNetworkInterfaceConfiguration?: ContainerNetworkInterfaceConfiguration;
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

/** IP configuration profile properties. */
export interface IPConfigurationProfilePropertiesFormat {
  readonly provisioningState?: string;
  readonly subnet?: AzureSubResource;
}

/** IP configuration profile child resource. */
export interface IPConfigurationProfile {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: IPConfigurationProfilePropertiesFormat;
  readonly type?: string;
}

/** Container network interface configuration properties. */
export interface ContainerNetworkInterfaceConfigurationPropertiesFormat {
  readonly containerNetworkInterfaces?: readonly AzureSubResource[];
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

/** Network profile properties. */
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
  readonly tags?: ResourceTags;
  readonly type?: string;
}

/** Response for the ListNetworkProfiles API service call. */
export interface NetworkProfileListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkProfile[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: ResourceTags;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by the subscription-wide list operation. */
export interface ListAllParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group list operation. */
export interface ListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the single-profile operations. */
export interface ProfileParams {
  subscriptionId: string;
  resourceGroupName: string;
  networkProfileName: string;
  apiVersion?: string;
}

/** Options accepted by `NetworkProfiles_Get`. */
export interface GetParams extends ProfileParams {
  /** Expands referenced resources. */
  expand?: string;
}

/** Options accepted by `NetworkProfiles_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends ProfileParams {
  body: NetworkProfile;
}

/** Options accepted by `NetworkProfiles_UpdateTags`. */
export interface UpdateTagsParams extends ProfileParams {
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
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure Network Profiles API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const profiles = await client.networkProfilesList({ subscriptionId: "sub", resourceGroupName: "rg1" });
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
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles`
   * — gets all the network profiles in a subscription.
   */
  async networkProfilesListAll(
    params: ListAllParams,
    options: RequestOptions = {}
  ): Promise<NetworkProfileListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Network/networkProfiles";
    return this.request<NetworkProfileListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles`
   * — gets all network profiles in a resource group.
   */
  async networkProfilesList(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<NetworkProfileListResult> {
    return this.request<NetworkProfileListResult>(
      "GET",
      this.collectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../networkProfiles/{networkProfileName}` — gets the specified
   * network profile in a specified resource group.
   */
  async networkProfilesGet(
    params: GetParams,
    options: RequestOptions = {}
  ): Promise<NetworkProfile> {
    return this.request<NetworkProfile>(
      "GET",
      this.profilePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, "$expand": params.expand },
      undefined,
      options
    );
  }

  /**
   * `PUT .../networkProfiles/{networkProfileName}` — creates or updates a
   * network profile.
   */
  async networkProfilesCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<NetworkProfile> {
    return this.request<NetworkProfile>(
      "PUT",
      this.profilePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `PATCH .../networkProfiles/{networkProfileName}` — updates network profile
   * tags.
   */
  async networkProfilesUpdateTags(
    params: UpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<NetworkProfile> {
    return this.request<NetworkProfile>(
      "PATCH",
      this.profilePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `DELETE .../networkProfiles/{networkProfileName}` — deletes the specified
   * network profile.
   */
  async networkProfilesDelete(
    params: ProfileParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.profilePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private collectionPath(params: ListParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/networkProfiles"
    );
  }

  private profilePath(params: ProfileParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.networkProfileName, "networkProfileName")}`;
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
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
