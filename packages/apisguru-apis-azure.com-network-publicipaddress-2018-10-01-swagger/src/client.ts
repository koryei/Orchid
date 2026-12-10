/**
 * Zero-dependency TypeScript SDK for the Azure Network Public IP Addresses
 * provider (`apisguru-apis-azure.com-network-publicipaddress-2018-10-01-swagger`).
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Resource tags: free-form string map. */
export type ResourceTags = Record<string, string>;

/** The public IP address version. */
export type IPVersion = "IPv4" | "IPv6";

/** The public IP allocation method. */
export type IPAllocationMethod = "Static" | "Dynamic";

/** Name of a public IP address SKU. */
export type PublicIPAddressSkuName = "Basic" | "Standard";

/** Contains the IpTag associated with the object. */
export interface IpTag {
  readonly ipTagType?: string;
  readonly tag?: string;
}

/** Contains FQDN of the DNS record associated with the public IP address. */
export interface PublicIPAddressDnsSettings {
  readonly domainNameLabel?: string;
  readonly fqdn?: string;
  readonly reverseFqdn?: string;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** SKU of a public IP address. */
export interface PublicIPAddressSku {
  readonly name?: PublicIPAddressSkuName | string;
}

/** Public IP address properties. */
export interface PublicIPAddressPropertiesFormat {
  readonly dnsSettings?: PublicIPAddressDnsSettings;
  readonly idleTimeoutInMinutes?: number;
  readonly ipAddress?: string;
  readonly ipConfiguration?: SubResource;
  readonly ipTags?: readonly IpTag[];
  readonly provisioningState?: string;
  readonly publicIPAddressVersion?: IPVersion | string;
  readonly publicIPAllocationMethod?: IPAllocationMethod | string;
  readonly publicIPPrefix?: SubResource;
  readonly resourceGuid?: string;
}

/** Public IP address resource. */
export interface PublicIPAddress {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: ResourceTags;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: PublicIPAddressPropertiesFormat;
  readonly sku?: PublicIPAddressSku;
  readonly zones?: readonly string[];
}

/** Response for the ListPublicIpAddresses API service call. */
export interface PublicIPAddressListResult {
  readonly nextLink?: string;
  readonly value?: readonly PublicIPAddress[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: ResourceTags;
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

/** Options accepted by `PublicIPAddresses_ListAll`. */
export interface ListAllParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `PublicIPAddresses_List`. */
export interface ListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the operations addressing a single public IP address. */
export interface PublicIPAddressParams {
  subscriptionId: string;
  resourceGroupName: string;
  publicIpAddressName: string;
  apiVersion?: string;
}

/** Options accepted by `PublicIPAddresses_Get` (adds `$expand`). */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-10-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const SUBSCRIPTION_SEGMENT = "/subscriptions/";
const RESOURCE_GROUP_SEGMENT = "/resourceGroups/";
const PROVIDER_SUFFIX = "/providers/Microsoft.Network/publicIPAddresses";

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
 * Typed client for the Azure Network public IP addresses provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const addresses = await client.listAll({ subscriptionId: "sub" });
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

  /** Collection path scoped to a subscription. */
  subscriptionPath(subscriptionId: string): string {
    return `${SUBSCRIPTION_SEGMENT}${encodeSegment(subscriptionId, "subscriptionId")}${PROVIDER_SUFFIX}`;
  }

  /** Collection path scoped to a resource group. */
  resourceGroupPath(subscriptionId: string, resourceGroupName: string): string {
    return (
      `${SUBSCRIPTION_SEGMENT}${encodeSegment(subscriptionId, "subscriptionId")}` +
      `${RESOURCE_GROUP_SEGMENT}${encodeSegment(resourceGroupName, "resourceGroupName")}` +
      PROVIDER_SUFFIX
    );
  }

  /** Item path addressing one public IP address. */
  itemPath(subscriptionId: string, resourceGroupName: string, publicIpAddressName: string): string {
    return `${this.resourceGroupPath(subscriptionId, resourceGroupName)}/${encodeSegment(
      publicIpAddressName,
      "publicIpAddressName"
    )}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses` — list all public IP addresses in a subscription. */
  async listAll(params: ListAllParams, options: RequestOptions = {}): Promise<PublicIPAddressListResult> {
    return this.request<PublicIPAddressListResult>(
      "GET",
      this.subscriptionPath(params.subscriptionId),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses` — list public IP addresses in a resource group. */
  async list(params: ListParams, options: RequestOptions = {}): Promise<PublicIPAddressListResult> {
    return this.request<PublicIPAddressListResult>(
      "GET",
      this.resourceGroupPath(params.subscriptionId, params.resourceGroupName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../publicIPAddresses/{publicIpAddressName}` — get one public IP address. */
  async get(params: GetParams, options: RequestOptions = {}): Promise<PublicIPAddress> {
    return this.request<PublicIPAddress>(
      "GET",
      this.itemPath(params.subscriptionId, params.resourceGroupName, params.publicIpAddressName),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../publicIPAddresses/{publicIpAddressName}` — create or update a public IP address. */
  async createOrUpdate(
    params: PublicIPAddressParams,
    body: PublicIPAddress,
    options: RequestOptions = {}
  ): Promise<PublicIPAddress> {
    return this.request<PublicIPAddress>(
      "PUT",
      this.itemPath(params.subscriptionId, params.resourceGroupName, params.publicIpAddressName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../publicIPAddresses/{publicIpAddressName}` — update public IP address tags. */
  async updateTags(
    params: PublicIPAddressParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<PublicIPAddress> {
    return this.request<PublicIPAddress>(
      "PATCH",
      this.itemPath(params.subscriptionId, params.resourceGroupName, params.publicIpAddressName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../publicIPAddresses/{publicIpAddressName}` — delete a public IP address. */
  async delete(params: PublicIPAddressParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>(
      "DELETE",
      this.itemPath(params.subscriptionId, params.resourceGroupName, params.publicIpAddressName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** Follow `nextLink` pagination until every page has been collected. */
  async listAllPages(
    params: ListAllParams,
    options: RequestOptions = {}
  ): Promise<readonly PublicIPAddress[]> {
    const collected: PublicIPAddress[] = [];
    let page: PublicIPAddressListResult | undefined = await this.listAll(params, options);
    let guard = 0;
    while (page !== undefined) {
      collected.push(...(page.value ?? []));
      const next: string | undefined = page.nextLink;
      if (next === undefined || next.length === 0 || guard >= 100) {
        page = undefined;
        break;
      }
      guard += 1;
      const nextUrl: URL = new URL(next);
      page = await this.request<PublicIPAddressListResult>(
        "GET",
        nextUrl.pathname,
        Object.fromEntries(nextUrl.searchParams.entries()),
        undefined,
        options
      );
    }
    return collected;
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
