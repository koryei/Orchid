/**
 * Zero-dependency TypeScript SDK for the Azure Network management API,
 * network profile surface (`apisguru-apis-azure.com-network-networkprofile-2018-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the NetworkProfile OpenAPI document. */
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

/** Resource tags. */
export type ResourceTags = Record<string, string>;

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Reference to container resource in remote resource provider. */
export interface Container extends SubResource {}

/** Ip configuration profile properties. */
export interface IpConfigurationProfilePropertiesFormat {
  readonly provisioningState?: string;
  readonly subnet?: SubResource;
}

/** IP configuration profile child resource. */
export interface IpConfigurationProfile extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: IpConfigurationProfilePropertiesFormat;
  readonly type?: string;
}

/** Container network interface configuration properties. */
export interface ContainerNetworkInterfaceConfigurationPropertiesFormat {
  readonly containerNetworkInterfaces?: readonly SubResource[];
  readonly ipConfigurations?: readonly IpConfigurationProfile[];
  readonly provisioningState?: string;
}

/** Container network interface configuration child resource. */
export interface ContainerNetworkInterfaceConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ContainerNetworkInterfaceConfigurationPropertiesFormat;
  readonly type?: string;
}

/** Properties of a container network interface ip configuration. */
export interface ContainerNetworkInterfaceIpConfigurationPropertiesFormat {
  readonly provisioningState?: string;
}

/** The ip configuration for a container network interface. */
export interface ContainerNetworkInterfaceIpConfiguration {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ContainerNetworkInterfaceIpConfigurationPropertiesFormat;
  readonly type?: string;
}

/** Container network interface properties. */
export interface ContainerNetworkInterfacePropertiesFormat {
  readonly container?: Container;
  readonly containerNetworkInterfaceConfiguration?: ContainerNetworkInterfaceConfiguration;
  readonly ipConfigurations?: readonly ContainerNetworkInterfaceIpConfiguration[];
  readonly provisioningState?: string;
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

/** Constructor options for {@link NetworkProfileClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-11-01`. */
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
const DEFAULT_API_VERSION = "2018-11-01";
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
  readonly body?: unknown;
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
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Network management network profile API.
 *
 * @example
 * const client = new NetworkProfileClient({ token: process.env.AZURE_TOKEN });
 * const profiles = await client.listNetworkProfiles(subscriptionId, resourceGroupName);
 */
export class NetworkProfileClient {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles` - gets all network profiles in a subscription. */
  async listNetworkProfilesAll(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<NetworkProfileListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles", {
      subscriptionId,
    });
    return this.send<NetworkProfileListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles` - gets all network profiles in a resource group. */
  async listNetworkProfiles(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<NetworkProfileListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles",
      { subscriptionId, resourceGroupName }
    );
    return this.send<NetworkProfileListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}` - deletes the specified network profile. */
  async deleteNetworkProfile(
    subscriptionId: string,
    resourceGroupName: string,
    networkProfileName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.profilePath(subscriptionId, resourceGroupName, networkProfileName);
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}` - gets the specified network profile. */
  async getNetworkProfile(
    subscriptionId: string,
    resourceGroupName: string,
    networkProfileName: string,
    params: { expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<NetworkProfile> {
    const path = this.profilePath(subscriptionId, resourceGroupName, networkProfileName);
    return this.send<NetworkProfile>("GET", path, {
      query: { "$expand": params.expand },
      signal: options.signal,
    });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}` - updates network profile tags. */
  async updateNetworkProfileTags(
    subscriptionId: string,
    resourceGroupName: string,
    networkProfileName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<NetworkProfile> {
    const path = this.profilePath(subscriptionId, resourceGroupName, networkProfileName);
    return this.send<NetworkProfile>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}` - creates or updates a network profile. */
  async createOrUpdateNetworkProfile(
    subscriptionId: string,
    resourceGroupName: string,
    networkProfileName: string,
    body: NetworkProfile,
    options: RequestOptions = {}
  ): Promise<NetworkProfile> {
    const path = this.profilePath(subscriptionId, resourceGroupName, networkProfileName);
    return this.send<NetworkProfile>("PUT", path, { body, signal: options.signal });
  }

  private profilePath(subscriptionId: string, resourceGroupName: string, networkProfileName: string): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
      { subscriptionId, resourceGroupName, networkProfileName }
    );
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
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

/** Convenience factory mirroring `new NetworkProfileClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkProfileClient {
  return new NetworkProfileClient(options);
}
