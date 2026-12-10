/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-networkprofile-2018-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PROFILES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles";
const GROUP_PROFILES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles";
const PROFILE_PATH = `${GROUP_PROFILES_PATH}/{networkProfileName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PROFILES_PATH, operationId: "NetworkProfiles_ListAll" },
  { method: "GET", path: GROUP_PROFILES_PATH, operationId: "NetworkProfiles_List" },
  { method: "DELETE", path: PROFILE_PATH, operationId: "NetworkProfiles_Delete" },
  { method: "GET", path: PROFILE_PATH, operationId: "NetworkProfiles_Get" },
  { method: "PATCH", path: PROFILE_PATH, operationId: "NetworkProfiles_UpdateTags" },
  { method: "PUT", path: PROFILE_PATH, operationId: "NetworkProfiles_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Resource tags. */
export type Tags = Record<string, string>;

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Reference to a container resource in a remote resource provider. */
export interface Container extends SubResource {}

/** Properties of a container network interface IP configuration. */
export interface ContainerNetworkInterfaceIpConfigurationPropertiesFormat {
  readonly provisioningState?: string;
}

/** The ip configuration for a container network interface. */
export interface ContainerNetworkInterfaceIpConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ContainerNetworkInterfaceIpConfigurationPropertiesFormat;
}

/** Container network interface configuration properties. */
export interface ContainerNetworkInterfaceConfigurationPropertiesFormat {
  readonly containerNetworkInterfaces?: readonly ContainerNetworkInterface[];
  readonly ipConfigurations?: readonly IPConfigurationProfile[];
  readonly provisioningState?: string;
}

/** Container network interface configuration child resource. */
export interface ContainerNetworkInterfaceConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ContainerNetworkInterfaceConfigurationPropertiesFormat;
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
  readonly type?: string;
  readonly properties?: ContainerNetworkInterfacePropertiesFormat;
}

/** IP configuration profile properties. */
export interface IPConfigurationProfilePropertiesFormat {
  readonly provisioningState?: string;
  readonly subnet?: SubResource;
}

/** IP configuration profile child resource. */
export interface IPConfigurationProfile extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: IPConfigurationProfilePropertiesFormat;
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
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Tags;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: NetworkProfilePropertiesFormat;
}

/** Response for the ListNetworkProfiles API service call. */
export interface NetworkProfileListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkProfile[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Tags;
}

/** Common path parameters for subscription-scoped calls. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Path parameters for resource-group-scoped calls. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Path parameters for a single network profile. */
export interface ProfileParams extends ResourceGroupParams {
  readonly networkProfileName: string;
}

/** Parameters for {@link OrchidClient.getNetworkProfile}. */
export interface GetProfileParams extends ProfileParams {
  readonly expand?: string;
}

/** Parameters for {@link OrchidClient.createOrUpdateNetworkProfile}. */
export interface CreateProfileParams extends ProfileParams {
  readonly body: NetworkProfile;
}

/** Parameters for {@link OrchidClient.updateNetworkProfileTags}. */
export interface UpdateTagsParams extends ProfileParams {
  readonly body: TagsObject;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (2018-08-01 when omitted). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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
const DEFAULT_API_VERSION = "2018-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (whole, key: string) => {
    const value = values[key];
    if (value === undefined) {
      return whole;
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network Management network profile API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const profiles = await client.listAllNetworkProfiles({ subscriptionId: "subid" });
 */
export class OrchidClient {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles`. */
  async listAllNetworkProfiles(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<NetworkProfileListResult> {
    return this.request<NetworkProfileListResult>(
      "GET",
      PROFILES_PATH,
      { subscriptionId: params.subscriptionId },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles`. */
  async listNetworkProfiles(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<NetworkProfileListResult> {
    return this.request<NetworkProfileListResult>(
      "GET",
      GROUP_PROFILES_PATH,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../networkProfiles/{networkProfileName}`. */
  async getNetworkProfile(params: GetProfileParams, options: RequestOptions = {}): Promise<NetworkProfile> {
    return this.request<NetworkProfile>(
      "GET",
      PROFILE_PATH,
      this.profilePathValues(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../networkProfiles/{networkProfileName}`. */
  async createOrUpdateNetworkProfile(
    params: CreateProfileParams,
    options: RequestOptions = {}
  ): Promise<NetworkProfile> {
    return this.request<NetworkProfile>(
      "PUT",
      PROFILE_PATH,
      this.profilePathValues(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../networkProfiles/{networkProfileName}`. */
  async updateNetworkProfileTags(
    params: UpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<NetworkProfile> {
    return this.request<NetworkProfile>(
      "PATCH",
      PROFILE_PATH,
      this.profilePathValues(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../networkProfiles/{networkProfileName}`. */
  async deleteNetworkProfile(params: ProfileParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      PROFILE_PATH,
      this.profilePathValues(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private profilePathValues(params: ProfileParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      networkProfileName: params.networkProfileName,
    };
  }

  private async request<T>(
    method: string,
    template: string,
    pathValues: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathValues);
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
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
