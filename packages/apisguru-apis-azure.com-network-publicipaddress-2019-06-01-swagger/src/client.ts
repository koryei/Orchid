/**
 * Zero-dependency TypeScript SDK for the Azure Network Public IP Addresses API
 * (`apisguru-apis-azure.com-network-publicipaddress-2019-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

const PATH_ALL = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const PATH_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const PATH_ITEM = `${PATH_GROUP}/{publicIpAddressName}`;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PATH_ALL, operationId: "PublicIPAddresses_ListAll" },
  { method: "GET", path: PATH_GROUP, operationId: "PublicIPAddresses_List" },
  { method: "DELETE", path: PATH_ITEM, operationId: "PublicIPAddresses_Delete" },
  { method: "GET", path: PATH_ITEM, operationId: "PublicIPAddresses_Get" },
  { method: "PATCH", path: PATH_ITEM, operationId: "PublicIPAddresses_UpdateTags" },
  { method: "PUT", path: PATH_ITEM, operationId: "PublicIPAddresses_CreateOrUpdate" },
];

/** API version pinned by the OpenAPI document. */
export const API_VERSION = "2019-06-01";

/** Default service root (first server of the OpenAPI document). */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A path parameter value. */
export type ParamValue = string | number | boolean;

/** Tags attached to a resource. */
export type ResourceTags = Record<string, string>;

/** The name of a public IP address SKU. */
export type PublicIPAddressSkuName = "Basic" | "Standard";

/** IP address version. */
export type IPVersion = "IPv4" | "IPv6";

/** IP address allocation method. */
export type IPAllocationMethod = "Static" | "Dynamic";

/** SKU of a public IP address. */
export interface PublicIPAddressSku {
  readonly name?: PublicIPAddressSkuName;
}

/** Contains the FQDN of the DNS record associated with the public IP address. */
export interface PublicIPAddressDnsSettings {
  readonly domainNameLabel?: string;
  readonly fqdn?: string;
  readonly reverseFqdn?: string;
}

/** Contains the IpTag associated with the object. */
export interface IpTag {
  readonly ipTagType?: string;
  readonly tag?: string;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Contains the DDoS protection settings of the public IP. */
export interface DdosSettings {
  readonly ddosCustomPolicy?: SubResource;
  readonly protectionCoverage?: "Basic" | "Standard";
}

/** Public IP address properties. */
export interface PublicIPAddressPropertiesFormat {
  readonly ddosSettings?: DdosSettings;
  readonly dnsSettings?: PublicIPAddressDnsSettings;
  readonly idleTimeoutInMinutes?: number;
  readonly ipAddress?: string;
  readonly ipConfiguration?: SubResource;
  readonly ipTags?: readonly IpTag[];
  readonly provisioningState?: string;
  readonly publicIPAddressVersion?: IPVersion;
  readonly publicIPAllocationMethod?: IPAllocationMethod;
  readonly publicIPPrefix?: SubResource;
  readonly resourceGuid?: string;
}

/** Public IP address resource. */
export interface PublicIPAddress {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: ResourceTags;
  readonly etag?: string;
  readonly zones?: readonly string[];
  readonly sku?: PublicIPAddressSku;
  readonly properties?: PublicIPAddressPropertiesFormat;
}

/** Response for the list public IP addresses API call. */
export interface PublicIPAddressListResult {
  readonly value?: readonly PublicIPAddress[];
  readonly nextLink?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: ResourceTags;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Service root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version sent as the required `api-version` query parameter. */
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

/** Parameters accepted by subscription-wide listings. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters accepted by resource-group scoped listings. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters identifying a single public IP address resource. */
export interface PublicIPAddressParams extends ResourceGroupParams {
  publicIpAddressName: string;
}

/** Parameters accepted by {@link OrchidClient.getPublicIpAddress}. */
export interface GetParams extends PublicIPAddressParams {
  expand?: string;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: ParamValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function fillPath(template: string, params: Record<string, ParamValue>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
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
 * Typed client for the Azure Network Public IP Addresses API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: `Bearer ${token}` } });
 * const all = await client.listAllPublicIpAddresses({ subscriptionId: "subid" });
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
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, ParamValue>,
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${fillPath(pathTemplate, pathParams)}`);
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses` */
  async listAllPublicIpAddresses(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<PublicIPAddressListResult> {
    return this.request<PublicIPAddressListResult>(
      "GET",
      PATH_ALL,
      { subscriptionId: params.subscriptionId },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses` */
  async listPublicIpAddresses(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<PublicIPAddressListResult> {
    return this.request<PublicIPAddressListResult>(
      "GET",
      PATH_GROUP,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../publicIPAddresses/{publicIpAddressName}` */
  async getPublicIpAddress(params: GetParams, options: RequestOptions = {}): Promise<PublicIPAddress> {
    return this.request<PublicIPAddress>(
      "GET",
      PATH_ITEM,
      this.addressPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../publicIPAddresses/{publicIpAddressName}` */
  async createOrUpdatePublicIpAddress(
    params: PublicIPAddressParams,
    body: PublicIPAddress,
    options: RequestOptions = {}
  ): Promise<PublicIPAddress> {
    return this.request<PublicIPAddress>(
      "PUT",
      PATH_ITEM,
      this.addressPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../publicIPAddresses/{publicIpAddressName}` */
  async updatePublicIpAddressTags(
    params: PublicIPAddressParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<PublicIPAddress> {
    return this.request<PublicIPAddress>(
      "PATCH",
      PATH_ITEM,
      this.addressPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../publicIPAddresses/{publicIpAddressName}` */
  async deletePublicIpAddress(params: PublicIPAddressParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      PATH_ITEM,
      this.addressPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private addressPath(params: PublicIPAddressParams): Record<string, ParamValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      publicIpAddressName: params.publicIpAddressName,
    };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, ParamValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
