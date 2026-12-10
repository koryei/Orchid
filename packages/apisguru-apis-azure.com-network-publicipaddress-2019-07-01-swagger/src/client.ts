/**
 * Zero-dependency TypeScript SDK for the Azure Network public IP addresses
 * API (`apisguru-apis-azure.com-network-publicipaddress-2019-07-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses",
    operationId: "PublicIPAddresses_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses",
    operationId: "PublicIPAddresses_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
    operationId: "PublicIPAddresses_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
    operationId: "PublicIPAddresses_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
    operationId: "PublicIPAddresses_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
    operationId: "PublicIPAddresses_CreateOrUpdate",
  },
];

/** Default API version sent as the `api-version` query parameter. */
export const DEFAULT_API_VERSION = "2019-07-01";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** IP address version. */
export type IpVersion = "IPv4" | "IPv6";

/** IP address allocation method. */
export type IpAllocationMethod = "Static" | "Dynamic";

/** Current provisioning state of the resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** SKU name of a public IP address. */
export type PublicIPAddressSkuName = "Basic" | "Standard";

/** DDoS protection policy customizability. */
export type DdosSettingsProtectionCoverage = "Basic" | "Standard";

/** Reference to another subresource. */
export interface SubResource {
  /** Resource ID. */
  id?: string;
}

/** Contains the IpTag associated with the object. */
export interface IpTag {
  /** The IP tag type. Example: FirstPartyUsage. */
  ipTagType?: string;
  /** The value of the IP tag associated with the public IP. Example: SQL. */
  tag?: string;
}

/** Contains FQDN of the DNS record associated with the public IP address. */
export interface PublicIPAddressDnsSettings {
  /** The domain name label. */
  domainNameLabel?: string;
  /** The Fully Qualified Domain Name of the A DNS record. */
  fqdn?: string;
  /** The reverse FQDN. */
  reverseFqdn?: string;
}

/** Contains the DDoS protection settings of the public IP. */
export interface DdosSettings {
  /** DDoS custom policy reference. */
  ddosCustomPolicy?: SubResource;
  /** The DDoS protection policy customizability of the public IP. */
  protectionCoverage?: DdosSettingsProtectionCoverage;
}

/** SKU of a public IP address. */
export interface PublicIPAddressSku {
  /** Name of a public IP address SKU. */
  name?: PublicIPAddressSkuName;
}

/** Public IP address properties. */
export interface PublicIPAddressPropertiesFormat {
  /** DDoS protection settings. */
  ddosSettings?: DdosSettings;
  /** DNS record settings. */
  dnsSettings?: PublicIPAddressDnsSettings;
  /** The idle timeout of the public IP address. */
  idleTimeoutInMinutes?: number;
  /** The IP address associated with the resource. */
  ipAddress?: string;
  /** The list of tags associated with the public IP address. */
  ipTags?: IpTag[];
  /** The current provisioning state. */
  provisioningState?: ProvisioningState;
  /** IP address version. */
  publicIPAddressVersion?: IpVersion;
  /** IP address allocation method. */
  publicIPAllocationMethod?: IpAllocationMethod;
  /** Public IP prefix reference. */
  publicIPPrefix?: SubResource;
  /** The resource GUID property of the public IP address resource. */
  resourceGuid?: string;
}

/** Public IP address resource. */
export interface PublicIPAddress {
  /** Resource ID. */
  id?: string;
  /** Resource location. */
  location?: string;
  /** Resource name. */
  name?: string;
  /** Resource tags. */
  tags?: Record<string, string>;
  /** Resource type. */
  type?: string;
  /** A unique read-only string that changes whenever the resource is updated. */
  etag?: string;
  /** Public IP address properties. */
  properties?: PublicIPAddressPropertiesFormat;
  /** SKU of a public IP address. */
  sku?: PublicIPAddressSku;
  /** Availability zones denoting the IP allocated for the resource. */
  zones?: string[];
}

/** Response for the ListPublicIpAddresses API service call. */
export interface PublicIPAddressListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  /** A list of public IP addresses that exists in a resource group. */
  value?: PublicIPAddress[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  /** Resource tags. */
  tags?: Record<string, string>;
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

/** Query parameters shared by the subscription and resource-group scopes. */
export interface ScopedParams {
  /** The subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** Client API version, defaults to {@link DEFAULT_API_VERSION}. */
  apiVersion?: string;
  /** Caller abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Parameters accepted by {@link OrchidClient.publicIPAddressesListAll}. */
export type PublicIPAddressesListAllParams = ScopedParams;

/** Parameters accepted by {@link OrchidClient.publicIPAddressesList}. */
export interface PublicIPAddressesListParams extends ScopedParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters accepted by {@link OrchidClient.publicIPAddressesGet}. */
export interface PublicIPAddressesGetParams extends PublicIPAddressesListParams {
  /** The name of the public IP address. */
  publicIpAddressName: string;
  /** Expands referenced resources. */
  $expand?: string;
}

/** Parameters accepted by {@link OrchidClient.publicIPAddressesCreateOrUpdate}. */
export interface PublicIPAddressesCreateOrUpdateParams extends PublicIPAddressesListParams {
  /** The name of the public IP address. */
  publicIpAddressName: string;
  /** Parameters supplied to the create or update public IP address operation. */
  body: PublicIPAddress;
}

/** Parameters accepted by {@link OrchidClient.publicIPAddressesUpdateTags}. */
export interface PublicIPAddressesUpdateTagsParams extends PublicIPAddressesListParams {
  /** The name of the public IP address. */
  publicIpAddressName: string;
  /** Parameters supplied to update public IP address tags. */
  body: TagsObject;
}

/** Parameters accepted by {@link OrchidClient.publicIPAddressesDelete}. */
export interface PublicIPAddressesDeleteParams extends PublicIPAddressesListParams {
  /** The name of the public IP address. */
  publicIpAddressName: string;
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
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const RESOURCE_PATH = `${RESOURCE_GROUP_PATH}/{publicIpAddressName}`;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, name: string): string {
  if (value.length === 0 || /[/\\?#\s]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter ${name}`);
  }
  return encodeURIComponent(value);
}

function fill(template: string, values: Readonly<Record<string, string>>): string {
  let path = template;
  for (const [name, value] of Object.entries(values)) {
    path = path.replace(`{${name}}`, segment(value, name));
  }
  return path;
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

function asResourceList(value: unknown): PublicIPAddressListResult {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {};
  }
  const record = value as Record<string, unknown>;
  if (record.value !== undefined && !Array.isArray(record.value)) {
    return {};
  }
  const nextLink = typeof record.nextLink === "string" ? record.nextLink : undefined;
  const items = Array.isArray(record.value) ? (record.value as PublicIPAddress[]) : undefined;
  return nextLink === undefined ? { value: items } : { value: items, nextLink };
}

function asResource(value: unknown): PublicIPAddress {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {};
  }
  return value as PublicIPAddress;
}

/**
 * Typed client for the Azure Network public IP addresses API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.publicIPAddressesListAll({ subscriptionId: "subid" });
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

  /** `GET` listAll — gets all public IP addresses in a subscription. */
  async publicIPAddressesListAll(params: PublicIPAddressesListAllParams): Promise<PublicIPAddressListResult> {
    const path = fill(SUBSCRIPTION_PATH, { subscriptionId: params.subscriptionId });
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    return asResourceList(await this.request("GET", url, undefined, params.signal));
  }

  /** `GET` list — gets all public IP addresses in a resource group. */
  async publicIPAddressesList(params: PublicIPAddressesListParams): Promise<PublicIPAddressListResult> {
    const url = this.buildUrl(this.resourceGroupPath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    return asResourceList(await this.request("GET", url, undefined, params.signal));
  }

  /** `GET` get — gets the specified public IP address in a resource group. */
  async publicIPAddressesGet(params: PublicIPAddressesGetParams): Promise<PublicIPAddress> {
    const url = this.buildUrl(this.resourcePath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
      $expand: params.$expand,
    });
    return asResource(await this.request("GET", url, undefined, params.signal));
  }

  /** `PUT` createOrUpdate — creates or updates a static or dynamic public IP address. */
  async publicIPAddressesCreateOrUpdate(
    params: PublicIPAddressesCreateOrUpdateParams
  ): Promise<PublicIPAddress> {
    const url = this.buildUrl(this.resourcePath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    return asResource(await this.request("PUT", url, params.body, params.signal));
  }

  /** `PATCH` updateTags — updates public IP address tags. */
  async publicIPAddressesUpdateTags(params: PublicIPAddressesUpdateTagsParams): Promise<PublicIPAddress> {
    const url = this.buildUrl(this.resourcePath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    return asResource(await this.request("PATCH", url, params.body, params.signal));
  }

  /** `DELETE` delete — deletes the specified public IP address. */
  async publicIPAddressesDelete(params: PublicIPAddressesDeleteParams): Promise<void> {
    const url = this.buildUrl(this.resourcePath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    await this.request("DELETE", url, undefined, params.signal);
  }

  private resourceGroupPath(params: PublicIPAddressesListParams): string {
    return fill(RESOURCE_GROUP_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
    });
  }

  private resourcePath(params: PublicIPAddressesDeleteParams): string {
    return fill(RESOURCE_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      publicIpAddressName: params.publicIpAddressName,
    });
  }

  private async request(
    method: string,
    url: URL,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<unknown> {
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
