/**
 * Zero-dependency TypeScript SDK for the Azure Network public IP addresses API
 * (`apisguru-apis-azure.com-network-publicipaddress-2017-10-01-swagger`).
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
export const DEFAULT_API_VERSION = "2017-10-01";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** SKU name of a public IP address. */
export type PublicIPAddressSkuName = "Basic" | "Standard";

/** IP version of a public IP address. */
export type IPVersion = "IPv4" | "IPv6";

/** Allocation method of a public IP address. */
export type IPAllocationMethod = "Static" | "Dynamic";

/** SKU of a public IP address. */
export interface PublicIPAddressSku {
  /** Name of a public IP address SKU. */
  name?: PublicIPAddressSkuName;
}

/** FQDN information of the DNS record associated with a public IP address. */
export interface PublicIPAddressDnsSettings {
  /** Domain name label concatenated with the regionalized DNS zone. */
  domainNameLabel?: string;
  /** Fully qualified domain name of the A DNS record. */
  fqdn?: string;
  /** Reverse FQDN resolved by a PTR DNS record. */
  reverseFqdn?: string;
}

/** IP configuration referencing the public IP address. */
export interface IPConfigurationReference {
  /** Resource ID of the referencing IP configuration. */
  id?: string;
}

/** Public IP address properties. */
export interface PublicIPAddressPropertiesFormat {
  /** DNS record associated with the public IP address. */
  dnsSettings?: PublicIPAddressDnsSettings;
  /** Idle timeout of the public IP address. */
  idleTimeoutInMinutes?: number;
  /** IP address associated with the resource. */
  ipAddress?: string;
  /** Reference to the IP configuration using this address. */
  ipConfiguration?: IPConfigurationReference;
  /** Provisioning state of the resource. */
  provisioningState?: string;
  /** Public IP address version. */
  publicIPAddressVersion?: IPVersion;
  /** Public IP allocation method. */
  publicIPAllocationMethod?: IPAllocationMethod;
  /** Resource GUID of the public IP resource. */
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
  /** Unique read-only etag. */
  etag?: string;
  /** Properties of the public IP address. */
  properties?: PublicIPAddressPropertiesFormat;
  /** SKU of the public IP address. */
  sku?: PublicIPAddressSku;
  /** Availability zones the IP may come from. */
  zones?: string[];
}

/** Response of the list operations. */
export interface PublicIPAddressListResult {
  /** URL of the next result page. */
  nextLink?: string;
  /** Public IP addresses of this page. */
  value?: PublicIPAddress[];
}

/** Tags object accepted by the patch operation. */
export interface TagsObject {
  /** Resource tags. */
  tags?: Record<string, string>;
}

/** Constructor options shared by every operation. */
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

/** Common parameters of every operation. */
export interface RequestParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** Client API version, defaults to {@link DEFAULT_API_VERSION}. */
  apiVersion?: string;
  /** Caller abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Parameters of {@link AzClient.publicIPAddressesListAll}. */
export type PublicIPAddressesListAllParams = RequestParams;

/** Parameters of {@link AzClient.publicIPAddressesList}. */
export interface PublicIPAddressesListParams extends RequestParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters of {@link AzClient.publicIPAddressesDelete}. */
export interface PublicIPAddressesDeleteParams extends PublicIPAddressesListParams {
  /** The name of the public IP address. */
  publicIpAddressName: string;
}

/** Parameters of {@link AzClient.publicIPAddressesGet}. */
export interface PublicIPAddressesGetParams extends PublicIPAddressesDeleteParams {
  /** Expands referenced resources. */
  $expand?: string;
}

/** Parameters of {@link AzClient.publicIPAddressesUpdateTags}. */
export interface PublicIPAddressesUpdateTagsParams extends PublicIPAddressesDeleteParams {
  /** Parameters supplied to update public IP address tags. */
  body: TagsObject;
}

/** Parameters of {@link AzClient.publicIPAddressesCreateOrUpdate}. */
export interface PublicIPAddressesCreateOrUpdateParams extends PublicIPAddressesDeleteParams {
  /** Parameters supplied to the create or update operation. */
  body: PublicIPAddress;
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
const COLLECTION_PATH = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const RESOURCE_PATH = `${RESOURCE_GROUP_PATH}/{publicIpAddressName}`;
const ALL_PATH = `${COLLECTION_PATH}/providers/Microsoft.Network/publicIPAddresses`;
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

function asListResult(value: unknown): PublicIPAddressListResult {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {};
  }
  const record = value as Record<string, unknown>;
  if (record.value !== undefined && !Array.isArray(record.value)) {
    return {};
  }
  return record.nextLink === undefined || typeof record.nextLink === "string"
    ? (record as PublicIPAddressListResult)
    : {};
}

function asResource(value: unknown): PublicIPAddress {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {};
  }
  return value as PublicIPAddress;
}

function validateBody(body: unknown): void {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new Error("Request body must be a JSON object");
  }
}

/**
 * Typed client for the Azure Network public IP addresses API.
 *
 * @example
 * const client = new AzClient({ accessToken });
 * const page = await client.publicIPAddressesList({
 *   subscriptionId,
 *   resourceGroupName: "rg1",
 * });
 */
export class AzClient {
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

  /** `GET` publicIPAddresses — gets all public IP addresses in a subscription. */
  async publicIPAddressesListAll(
    params: PublicIPAddressesListAllParams
  ): Promise<PublicIPAddressListResult> {
    const path = ALL_PATH.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"));
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    return asListResult(await this.request("GET", url, undefined, params.signal));
  }

  /** `GET` publicIPAddresses in a resource group. */
  async publicIPAddressesList(
    params: PublicIPAddressesListParams
  ): Promise<PublicIPAddressListResult> {
    const path = this.collectionPath(params);
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    return asListResult(await this.request("GET", url, undefined, params.signal));
  }

  /** `DELETE` a public IP address. */
  async publicIPAddressesDelete(params: PublicIPAddressesDeleteParams): Promise<void> {
    const url = this.buildUrl(this.resourcePath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    await this.request("DELETE", url, undefined, params.signal);
  }

  /** `GET` a public IP address. */
  async publicIPAddressesGet(params: PublicIPAddressesGetParams): Promise<PublicIPAddress> {
    const url = this.buildUrl(this.resourcePath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
      $expand: params.$expand,
    });
    return asResource(await this.request("GET", url, undefined, params.signal));
  }

  /** `PATCH` public IP address tags. */
  async publicIPAddressesUpdateTags(
    params: PublicIPAddressesUpdateTagsParams
  ): Promise<PublicIPAddress> {
    validateBody(params.body);
    const url = this.buildUrl(this.resourcePath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    return asResource(await this.request("PATCH", url, params.body, params.signal));
  }

  /** `PUT` a static or dynamic public IP address. */
  async publicIPAddressesCreateOrUpdate(
    params: PublicIPAddressesCreateOrUpdateParams
  ): Promise<PublicIPAddress> {
    validateBody(params.body);
    const url = this.buildUrl(this.resourcePath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    return asResource(await this.request("PUT", url, params.body, params.signal));
  }

  private collectionPath(params: PublicIPAddressesListParams): string {
    return RESOURCE_GROUP_PATH.replace(
      "{subscriptionId}",
      segment(params.subscriptionId, "subscriptionId")
    ).replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"));
  }

  private resourcePath(params: PublicIPAddressesDeleteParams): string {
    return RESOURCE_PATH.replace(
      "{subscriptionId}",
      segment(params.subscriptionId, "subscriptionId")
    )
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{publicIpAddressName}", segment(params.publicIpAddressName, "publicIpAddressName"));
  }

  private async request(
    method: string,
    url: URL,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<unknown> {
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
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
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

/** Convenience factory mirroring `new AzClient(options)`. */
export function createClient(options: ClientOptions = {}): AzClient {
  return new AzClient(options);
}
