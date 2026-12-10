/**
 * Zero-dependency TypeScript SDK for the Azure Network public IP addresses API
 * (`apisguru-apis-azure.com-network-publicipaddress-2018-04-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Azure ARM resource envelope shared by every public IP address payload. */
export interface AzureResource {
  /** Resource ID. */
  id?: string;
  /** Resource location. */
  location?: string;
  /** Resource name (read-only). */
  name?: string;
  /** Resource tags. */
  tags?: Record<string, string>;
  /** Resource type (read-only). */
  type?: string;
}

/** Tags payload accepted by the PATCH operation. */
export interface TagsObject {
  /** Resource tags. */
  tags?: Record<string, string>;
}

/** Contains the IpTag associated with the public IP address. */
export interface IpTag {
  /** The ipTag type, for example FirstPartyUsage. */
  ipTagType?: string;
  /** The value of the IpTag associated with the public IP, for example SQL or Storage. */
  tag?: string;
}

/** Contains FQDN of the DNS record associated with the public IP address. */
export interface PublicIPAddressDnsSettings {
  /** Domain name label; combined with the regionalized DNS zone to build the FQDN. */
  domainNameLabel?: string;
  /** Fully qualified domain name of the A DNS record. */
  fqdn?: string;
  /** Reverse FQDN, used to create a PTR DNS record. */
  reverseFqdn?: string;
}

/** SKU of a public IP address. */
export interface PublicIPAddressSku {
  /** Name of a public IP address SKU. */
  name?: "Basic" | "Standard";
}

/** Public IP address properties. */
export interface PublicIPAddressPropertiesFormat {
  /** FQDN settings of the DNS record associated with the public IP address. */
  dnsSettings?: PublicIPAddressDnsSettings;
  /** The idle timeout of the public IP address. */
  idleTimeoutInMinutes?: number;
  /** The IP address associated with the public IP address resource. */
  ipAddress?: string;
  /** The IP configuration that references this public IP address. */
  ipConfiguration?: { id?: string };
  /** The list of tags associated with the public IP address. */
  ipTags?: IpTag[];
  /** The provisioning state of the public IP resource. */
  provisioningState?: string;
  /** The public IP address version: `IPv4` or `IPv6`. */
  publicIPAddressVersion?: "IPv4" | "IPv6";
  /** The public IP allocation method: `Static` or `Dynamic`. */
  publicIPAllocationMethod?: "Static" | "Dynamic";
  /** The resource GUID property of the public IP resource. */
  resourceGuid?: string;
}

/** Public IP address resource. */
export interface PublicIPAddress extends AzureResource {
  /** A unique read-only string that changes whenever the resource is updated. */
  etag?: string;
  /** Public IP address properties. */
  properties?: PublicIPAddressPropertiesFormat;
  /** SKU of the public IP address. */
  sku?: PublicIPAddressSku;
  /** Availability zones denoting where the IP address must come from. */
  zones?: string[];
}

/** Response for a list public IP addresses call. */
export interface PublicIPAddressListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  /** The list of public IP addresses in this page. */
  value?: PublicIPAddress[];
}

/** Path parameters shared by every operation of this API. */
export interface SubscriptionParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
}

/** Path parameters of the resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Path parameters of the single public IP address operations. */
export interface PublicIPAddressNameParams extends ResourceGroupParams {
  /** The name of the public IP address. */
  publicIpAddressName: string;
}

/** Common optional parameters of every operation. */
export interface RequestOptions {
  /** Client API version, defaults to {@link DEFAULT_API_VERSION}. */
  apiVersion?: string;
  /** Caller abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Parameters accepted by {@link OrchidClient.publicIPAddressesGet}. */
export interface PublicIPAddressesGetParams extends PublicIPAddressNameParams, RequestOptions {
  /** Expands referenced resources. */
  $expand?: string;
}

/** Parameters accepted by {@link OrchidClient.publicIPAddressesCreateOrUpdate}. */
export interface PublicIPAddressesCreateOrUpdateParams extends PublicIPAddressNameParams, RequestOptions {
  /** Parameters supplied to the create or update public IP address operation. */
  body: PublicIPAddress;
}

/** Parameters accepted by {@link OrchidClient.publicIPAddressesUpdateTags}. */
export interface PublicIPAddressesUpdateTagsParams extends PublicIPAddressNameParams, RequestOptions {
  /** Parameters supplied to update public IP address tags. */
  body: TagsObject;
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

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
export const DEFAULT_API_VERSION = "2018-04-01";

const DEFAULT_BASE_URL = "https://management.azure.com";
const COLLECTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const GROUP_COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const ITEM_PATH = `${GROUP_COLLECTION_PATH}/{publicIpAddressName}`;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
  const result: PublicIPAddressListResult = {};
  if (Array.isArray(record.value)) {
    result.value = record.value as PublicIPAddress[];
  }
  if (typeof record.nextLink === "string") {
    result.nextLink = record.nextLink;
  }
  return result;
}

function asPublicIPAddress(value: unknown): PublicIPAddress {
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

  /** `GET` publicIPAddresses — gets all public IP addresses in a subscription. */
  async publicIPAddressesListAll(
    params: SubscriptionParams & RequestOptions
  ): Promise<PublicIPAddressListResult> {
    const path = COLLECTION_PATH.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"));
    const body = await this.request(
      "GET",
      this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION }),
      undefined,
      params.signal
    );
    return asListResult(body);
  }

  /** `GET` publicIPAddresses — gets all public IP addresses in a resource group. */
  async publicIPAddressesList(
    params: ResourceGroupParams & RequestOptions
  ): Promise<PublicIPAddressListResult> {
    const path = GROUP_COLLECTION_PATH.replace(
      "{subscriptionId}",
      segment(params.subscriptionId, "subscriptionId")
    ).replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"));
    const body = await this.request(
      "GET",
      this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION }),
      undefined,
      params.signal
    );
    return asListResult(body);
  }

  /** `GET` publicIPAddresses/{publicIpAddressName} — gets one public IP address. */
  async publicIPAddressesGet(params: PublicIPAddressesGetParams): Promise<PublicIPAddress> {
    const path = this.itemPath(params);
    const body = await this.request(
      "GET",
      this.buildUrl(path, {
        "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
        $expand: params.$expand,
      }),
      undefined,
      params.signal
    );
    return asPublicIPAddress(body);
  }

  /** `PUT` publicIPAddresses/{publicIpAddressName} — creates or updates a public IP address. */
  async publicIPAddressesCreateOrUpdate(
    params: PublicIPAddressesCreateOrUpdateParams
  ): Promise<PublicIPAddress> {
    const path = this.itemPath(params);
    const body = await this.request(
      "PUT",
      this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION }),
      params.body,
      params.signal
    );
    return asPublicIPAddress(body);
  }

  /** `PATCH` publicIPAddresses/{publicIpAddressName} — updates public IP address tags. */
  async publicIPAddressesUpdateTags(
    params: PublicIPAddressesUpdateTagsParams
  ): Promise<PublicIPAddress> {
    const path = this.itemPath(params);
    const body = await this.request(
      "PATCH",
      this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION }),
      params.body,
      params.signal
    );
    return asPublicIPAddress(body);
  }

  /** `DELETE` publicIPAddresses/{publicIpAddressName} — deletes a public IP address. */
  async publicIPAddressesDelete(params: PublicIPAddressNameParams & RequestOptions): Promise<void> {
    const path = this.itemPath(params);
    await this.request(
      "DELETE",
      this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION }),
      undefined,
      params.signal
    );
  }

  private itemPath(params: PublicIPAddressNameParams): string {
    return ITEM_PATH.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{publicIpAddressName}", segment(params.publicIpAddressName, "publicIpAddressName"));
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
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parsed
        );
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
