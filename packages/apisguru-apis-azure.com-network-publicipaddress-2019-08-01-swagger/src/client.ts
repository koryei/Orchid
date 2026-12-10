/**
 * Zero-dependency TypeScript SDK for the Azure Network public IP addresses API
 * (`apisguru-apis-azure.com-network-publicipaddress-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const LIST_ALL_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const ITEM_PATH = `${LIST_PATH}/{publicIpAddressName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: LIST_ALL_PATH, operationId: "PublicIPAddresses_ListAll" },
  { method: "GET", path: LIST_PATH, operationId: "PublicIPAddresses_List" },
  { method: "DELETE", path: ITEM_PATH, operationId: "PublicIPAddresses_Delete" },
  { method: "GET", path: ITEM_PATH, operationId: "PublicIPAddresses_Get" },
  { method: "PATCH", path: ITEM_PATH, operationId: "PublicIPAddresses_UpdateTags" },
  { method: "PUT", path: ITEM_PATH, operationId: "PublicIPAddresses_CreateOrUpdate" },
];

/** Default API version sent as the `api-version` query parameter. */
export const DEFAULT_API_VERSION = "2019-08-01";

/** Management endpoint of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** IP address version. */
export type IPVersion = "IPv4" | "IPv6";

/** IP address allocation method. */
export type IPAllocationMethod = "Static" | "Dynamic";

/** Provisioning state of a resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** DDoS protection policy customizability. */
export type DdosSettingsProtectionCoverage = "Basic" | "Standard";

/** Name of a public IP address SKU. */
export type PublicIPAddressSkuName = "Basic" | "Standard";

/** Resource tags. */
export interface ResourceTags {
  readonly [key: string]: string;
}

/** Reference to another sub-resource. */
export interface SubResource {
  /** Resource ID. */
  id?: string;
}

/** Contains the DDoS protection settings of the public IP. */
export interface DdosSettings {
  /** Reference to the DDoS custom policy. */
  ddosCustomPolicy?: SubResource;
  /** The DDoS protection policy customizability of the public IP. */
  protectionCoverage?: DdosSettingsProtectionCoverage;
}

/** Contains FQDN of the DNS record associated with the public IP address. */
export interface PublicIPAddressDnsSettings {
  /** The domain name label. */
  domainNameLabel?: string;
  /** The fully qualified domain name of the A DNS record. */
  fqdn?: string;
  /** The reverse FQDN. */
  reverseFqdn?: string;
}

/** Contains the IP tag associated with the object. */
export interface IpTag {
  /** The IP tag type, for example FirstPartyUsage. */
  ipTagType?: string;
  /** The value of the IP tag, for example SQL. */
  tag?: string;
}

/** Properties of a public IP address. */
export interface PublicIPAddressPropertiesFormat {
  /** DDoS protection settings. */
  ddosSettings?: DdosSettings;
  /** DNS settings of the public IP address. */
  dnsSettings?: PublicIPAddressDnsSettings;
  /** The idle timeout of the public IP address. */
  idleTimeoutInMinutes?: number;
  /** The IP address associated with the public IP address resource. */
  ipAddress?: string;
  /** The IP configuration the public IP address is bound to. */
  ipConfiguration?: SubResource;
  /** The list of tags associated with the public IP address. */
  ipTags?: IpTag[];
  /** The current provisioning state. */
  provisioningState?: ProvisioningState;
  /** IP address version. */
  publicIPAddressVersion?: IPVersion;
  /** IP address allocation method. */
  publicIPAllocationMethod?: IPAllocationMethod;
  /** The public IP prefix this address belongs to. */
  publicIPPrefix?: SubResource;
  /** The resource GUID property of the public IP address resource. */
  resourceGuid?: string;
}

/** SKU of a public IP address. */
export interface PublicIPAddressSku {
  /** Name of a public IP address SKU. */
  name?: PublicIPAddressSkuName;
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
  tags?: ResourceTags;
  /** Resource type. */
  type?: string;
  /** A unique read-only string that changes whenever the resource is updated. */
  etag?: string;
  /** Public IP address properties. */
  properties?: PublicIPAddressPropertiesFormat;
  /** SKU of a public IP address. */
  sku?: PublicIPAddressSku;
  /** Availability zones for the allocated IP. */
  zones?: string[];
}

/** Response for the list public IP addresses API calls. */
export interface PublicIPAddressListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  /** The public IP addresses for this page. */
  value?: PublicIPAddress[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  /** Resource tags. */
  tags?: ResourceTags;
}

/** Query/abort options shared by every operation. */
export interface OperationOptions {
  /** Client API version, defaults to {@link DEFAULT_API_VERSION}. */
  apiVersion?: string;
  /** Caller abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Parameters of `PublicIPAddresses_ListAll`. */
export interface ListAllParams extends OperationOptions {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
}

/** Parameters of `PublicIPAddresses_List`. */
export interface ListParams extends OperationOptions {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters addressing a single public IP address. */
export interface ItemParams extends ListParams {
  /** The name of the public IP address. */
  publicIpAddressName: string;
}

/** Parameters of `PublicIPAddresses_Get`. */
export interface GetParams extends ItemParams {
  /** Expands referenced resources. */
  $expand?: string;
}

/** Parameters of `PublicIPAddresses_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends ItemParams {
  /** Parameters supplied to the create or update public IP address operation. */
  body: PublicIPAddress;
}

/** Parameters of `PublicIPAddresses_UpdateTags`. */
export interface UpdateTagsParams extends ItemParams {
  /** Resource tags to apply. */
  tags: ResourceTags;
}

/** Parameters of `PublicIPAddresses_Delete`. */
export type DeleteParams = ItemParams;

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

interface RawResponse {
  readonly status: number;
  readonly data: unknown;
}

interface RequestOptions {
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asPublicIPAddress(value: unknown): PublicIPAddress {
  return isRecord(value) ? (value as PublicIPAddress) : {};
}

function asListResult(value: unknown): PublicIPAddressListResult {
  if (!isRecord(value)) {
    return {};
  }
  const result: PublicIPAddressListResult = {};
  if (Array.isArray(value.value)) {
    result.value = value.value.map(asPublicIPAddress);
  }
  if (typeof value.nextLink === "string") {
    result.nextLink = value.nextLink;
  }
  return result;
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

/**
 * Typed client for the Azure Network public IP addresses API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.publicIPAddressesListAll({ subscriptionId });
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
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` all public IP addresses in a subscription. */
  async publicIPAddressesListAll(params: ListAllParams): Promise<PublicIPAddressListResult> {
    const path = LIST_ALL_PATH.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"));
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    const response = await this.request("GET", url, { signal: params.signal });
    return asListResult(response.data);
  }

  /** `GET` all public IP addresses in a resource group. */
  async publicIPAddressesList(params: ListParams): Promise<PublicIPAddressListResult> {
    const path = LIST_PATH.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId")).replace(
      "{resourceGroupName}",
      segment(params.resourceGroupName, "resourceGroupName")
    );
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    const response = await this.request("GET", url, { signal: params.signal });
    return asListResult(response.data);
  }

  /** `GET` a single public IP address. */
  async publicIPAddressesGet(params: GetParams): Promise<PublicIPAddress> {
    const url = this.buildUrl(this.itemPath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
      $expand: params.$expand,
    });
    const response = await this.request("GET", url, { signal: params.signal });
    return asPublicIPAddress(response.data);
  }

  /** `PUT` create or update a public IP address. */
  async publicIPAddressesCreateOrUpdate(params: CreateOrUpdateParams): Promise<PublicIPAddress> {
    const url = this.buildUrl(this.itemPath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    const response = await this.request("PUT", url, { body: params.body, signal: params.signal });
    return asPublicIPAddress(response.data);
  }

  /** `PATCH` the tags of a public IP address. */
  async publicIPAddressesUpdateTags(params: UpdateTagsParams): Promise<PublicIPAddress> {
    const url = this.buildUrl(this.itemPath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    const body: TagsObject = { tags: params.tags };
    const response = await this.request("PATCH", url, { body, signal: params.signal });
    return asPublicIPAddress(response.data);
  }

  /** `DELETE` a public IP address. */
  async publicIPAddressesDelete(params: DeleteParams): Promise<void> {
    const url = this.buildUrl(this.itemPath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    await this.request("DELETE", url, { signal: params.signal });
  }

  private itemPath(params: ItemParams): string {
    const collection = LIST_PATH.replace(
      "{subscriptionId}",
      segment(params.subscriptionId, "subscriptionId")
    ).replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"));
    return `${collection}/${segment(params.publicIpAddressName, "publicIpAddressName")}`;
  }

  private async request(method: string, url: URL, options: RequestOptions = {}): Promise<RawResponse> {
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
        let payload: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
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
          return { status: response.status, data: parsed };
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
        options.signal?.removeEventListener("abort", forwardAbort);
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
