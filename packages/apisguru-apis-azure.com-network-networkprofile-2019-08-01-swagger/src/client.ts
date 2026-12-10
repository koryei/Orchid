/**
 * Zero-dependency TypeScript SDK for the Azure Network Profile API
 * (`apisguru-apis-azure.com-network-networkprofile-2019-08-01-swagger`).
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

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** The current provisioning state of a network profile child resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Reference to container resource in remote resource provider. */
export interface Container extends SubResource {}

/** The ip configuration for a container network interface. */
export interface ContainerNetworkInterfaceIpConfigurationPropertiesFormat {
  readonly provisioningState?: ProvisioningState;
}

/** Container network interface ip configuration child resource. */
export interface ContainerNetworkInterfaceIpConfiguration {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ContainerNetworkInterfaceIpConfigurationPropertiesFormat;
  readonly type?: string;
}

/** IP configuration profile properties. */
export interface IPConfigurationProfilePropertiesFormat {
  readonly provisioningState?: ProvisioningState;
  readonly subnet?: SubResource;
}

/** IP configuration profile child resource. */
export interface IPConfigurationProfile extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: IPConfigurationProfilePropertiesFormat;
  readonly type?: string;
}

/** Container network interface configuration properties. */
export interface ContainerNetworkInterfaceConfigurationPropertiesFormat {
  readonly containerNetworkInterfaces?: readonly SubResource[];
  readonly ipConfigurations?: readonly IPConfigurationProfile[];
  readonly provisioningState?: ProvisioningState;
}

/** Container network interface configuration child resource. */
export interface ContainerNetworkInterfaceConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ContainerNetworkInterfaceConfigurationPropertiesFormat;
  readonly type?: string;
}

/** Properties of container network interface. */
export interface ContainerNetworkInterfacePropertiesFormat {
  readonly container?: Container;
  readonly containerNetworkInterfaceConfiguration?: ContainerNetworkInterfaceConfiguration;
  readonly ipConfigurations?: readonly ContainerNetworkInterfaceIpConfiguration[];
  readonly provisioningState?: ProvisioningState;
}

/** Container network interface child resource. */
export interface ContainerNetworkInterface extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ContainerNetworkInterfacePropertiesFormat;
  readonly type?: string;
}

/** Network profile properties. */
export interface NetworkProfilePropertiesFormat {
  readonly containerNetworkInterfaceConfigurations?: readonly ContainerNetworkInterfaceConfiguration[];
  readonly containerNetworkInterfaces?: readonly ContainerNetworkInterface[];
  readonly provisioningState?: ProvisioningState;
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

/** Response for a ListNetworkProfiles API service call. */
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
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters identifying one network profile. */
export interface NetworkProfileParams {
  readonly resourceGroupName: string;
  readonly networkProfileName: string;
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
const PROFILES_BY_SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles";
const PROFILES_BY_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles";
const NETWORK_PROFILE_PATH = `${PROFILES_BY_RESOURCE_GROUP}/{networkProfileName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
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

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Network Profile API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const profiles = await client.listAll();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value =
        key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../providers/Microsoft.Network/networkProfiles` — all profiles in a subscription. */
  async listAll(options: RequestOptions = {}): Promise<NetworkProfileListResult> {
    return this.request<NetworkProfileListResult>("GET", PROFILES_BY_SUBSCRIPTION, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../networkProfiles` — profiles in one resource group. */
  async list(resourceGroupName: string, options: RequestOptions = {}): Promise<NetworkProfileListResult> {
    return this.request<NetworkProfileListResult>(
      "GET",
      PROFILES_BY_RESOURCE_GROUP,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../networkProfiles/{networkProfileName}` — one network profile. */
  async get(
    params: NetworkProfileParams,
    options: RequestOptions & { expand?: string } = {}
  ): Promise<NetworkProfile> {
    return this.request<NetworkProfile>(
      "GET",
      NETWORK_PROFILE_PATH,
      { ...params },
      undefined,
      options,
      options.expand === undefined ? undefined : { $expand: options.expand }
    );
  }

  /** `PUT .../networkProfiles/{networkProfileName}` — create or update a network profile. */
  async createOrUpdate(
    params: NetworkProfileParams,
    body: NetworkProfile,
    options: RequestOptions = {}
  ): Promise<NetworkProfile> {
    return this.request<NetworkProfile>("PUT", NETWORK_PROFILE_PATH, { ...params }, body, options);
  }

  /** `PATCH .../networkProfiles/{networkProfileName}` — update network profile tags. */
  async updateTags(
    params: NetworkProfileParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<NetworkProfile> {
    return this.request<NetworkProfile>("PATCH", NETWORK_PROFILE_PATH, { ...params }, body, options);
  }

  /** `DELETE .../networkProfiles/{networkProfileName}` — delete a network profile (long running). */
  async deleteNetworkProfile(params: NetworkProfileParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", NETWORK_PROFILE_PATH, { ...params }, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions,
    extraQuery: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...extraQuery,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
