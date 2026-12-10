/**
 * Zero-dependency TypeScript SDK for the Azure Network public IP addresses API
 * (`apisguru-apis-azure.com-network-publicipaddress-2017-11-01-swagger`).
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
export const DEFAULT_API_VERSION = "2017-11-01";

/** Default service root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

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

/** Contains the IpTag associated with the public IP address. */
export interface IpTag {
  /** The ipTag type, for example `FirstPartyUsage`. */
  ipTagType?: string;
  /** Value of the IpTag, for example `SQL` or `Storage`. */
  tag?: string;
}

/** Contains FQDN of the DNS record associated with the public IP address. */
export interface PublicIPAddressDnsSettings {
  /** Domain name label concatenated with the regionalized DNS zone. */
  domainNameLabel?: string;
  /** Fully qualified domain name of the A DNS record. */
  fqdn?: string;
  /** Reverse FQDN pointing a PTR record at this public IP address. */
  reverseFqdn?: string;
}

/** Reference to an IP configuration attached to the public IP address. */
export interface IPConfigurationRef {
  /** Resource ID of the referencing IP configuration. */
  id?: string;
}

/** Public IP address properties. */
export interface PublicIPAddressPropertiesFormat {
  /** DNS settings of the public IP address. */
  dnsSettings?: PublicIPAddressDnsSettings;
  /** The idle timeout of the public IP address. */
  idleTimeoutInMinutes?: number;
  /** The IP address associated with the public IP address resource. */
  ipAddress?: string;
  /** The IP configuration currently attached to the public IP address. */
  ipConfiguration?: IPConfigurationRef;
  /** The list of tags associated with the public IP address. */
  ipTags?: IpTag[];
  /** Provisioning state of the PublicIP resource. */
  provisioningState?: string;
  /** The public IP address version. */
  publicIPAddressVersion?: IPVersion;
  /** The public IP allocation method. */
  publicIPAllocationMethod?: IPAllocationMethod;
  /** The resource GUID property of the public IP resource. */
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
  /** Availability zones denoting where the IP address comes from. */
  zones?: string[];
}

/** Response for the ListPublicIpAddresses API service call. */
export interface PublicIPAddressListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  /** A list of public IP addresses that exists in a resource group. */
  value?: PublicIPAddress[];
}

/** Tags object accepted by the PATCH operation. */
export interface TagsObject {
  /** Resource tags. */
  tags?: Record<string, string>;
}

/** Parameters shared by every operation of this API. */
export interface BaseParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** Client API version, defaults to {@link DEFAULT_API_VERSION}. */
  apiVersion?: string;
  /** Caller abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Parameters of the subscription-wide list operation. */
export type PublicIPAddressesListAllParams = BaseParams;

/** Parameters of the resource-group list operation. */
export interface PublicIPAddressesListParams extends BaseParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters addressing a single public IP address. */
export interface PublicIPAddressNameParams extends BaseParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the public IP address. */
  publicIpAddressName: string;
}

/** Parameters of the get operation. */
export interface PublicIPAddressesGetParams extends PublicIPAddressNameParams {
  /** Expands referenced resources. */
  $expand?: string;
}

/** Parameters of the create-or-update operation. */
export interface PublicIPAddressesCreateOrUpdateParams extends PublicIPAddressNameParams {
  /** Parameters supplied to the create or update public IP address operation. */
  body: PublicIPAddress;
}

/** Parameters of the update-tags operation. */
export interface PublicIPAddressesUpdateTagsParams extends PublicIPAddressNameParams {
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

/** Azure long-running operation acceptance (202 / 204). */
export interface LongRunningOperationResult {
  /** HTTP status code returned by the service. */
  readonly status: number;
  /** Resource body when the service returned one. */
  readonly body?: PublicIPAddress;
  /** Polling location advertised by the service, when present. */
  readonly location?: string;
  /** Delay before polling the operation URL, when present. */
  readonly retryAfter?: string;
}

const LIST_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface RawResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly body: unknown;
  readonly headers: Headers;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPublicIPAddressListResult(value: unknown): value is PublicIPAddressListResult {
  if (!isRecord(value)) {
    return false;
  }
  if (value.value !== undefined && !Array.isArray(value.value)) {
    return false;
  }
  return value.nextLink === undefined || typeof value.nextLink === "string";
}

function asPublicIPAddress(value: unknown): PublicIPAddress {
  return isRecord(value) ? (value as PublicIPAddress) : {};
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

  /** `GET` publicIPAddresses — gets all public IP addresses in a subscription. */
  async publicIPAddressesListAll(params: PublicIPAddressesListAllParams): Promise<PublicIPAddressListResult> {
    const path = LIST_ALL_PATH.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"));
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    const raw = await this.send("GET", url, undefined, params.signal);
    return isPublicIPAddressListResult(raw.body) ? raw.body : {};
  }

  /** `GET` publicIPAddresses — gets all public IP addresses in a resource group. */
  async publicIPAddressesList(params: PublicIPAddressesListParams): Promise<PublicIPAddressListResult> {
    const path = this.itemPath(LIST_PATH, params);
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    const raw = await this.send("GET", url, undefined, params.signal);
    return isPublicIPAddressListResult(raw.body) ? raw.body : {};
  }

  /** `GET` publicIPAddresses/{publicIpAddressName} — gets a public IP address. */
  async publicIPAddressesGet(params: PublicIPAddressesGetParams): Promise<PublicIPAddress> {
    const path = this.itemPath(ITEM_PATH, params);
    const url = this.buildUrl(path, {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
      $expand: params.$expand,
    });
    const raw = await this.send("GET", url, undefined, params.signal);
    return asPublicIPAddress(raw.body);
  }

  /** `PUT` publicIPAddresses/{publicIpAddressName} — creates or updates a public IP address. */
  async publicIPAddressesCreateOrUpdate(
    params: PublicIPAddressesCreateOrUpdateParams
  ): Promise<PublicIPAddress> {
    const path = this.itemPath(ITEM_PATH, params);
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    const raw = await this.send("PUT", url, params.body, params.signal);
    return asPublicIPAddress(raw.body);
  }

  /** `PATCH` publicIPAddresses/{publicIpAddressName} — updates public IP address tags. */
  async publicIPAddressesUpdateTags(
    params: PublicIPAddressesUpdateTagsParams
  ): Promise<PublicIPAddress> {
    const path = this.itemPath(ITEM_PATH, params);
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    const raw = await this.send("PATCH", url, params.body, params.signal);
    return asPublicIPAddress(raw.body);
  }

  /** `DELETE` publicIPAddresses/{publicIpAddressName} — deletes a public IP address. */
  async publicIPAddressesDelete(
    params: PublicIPAddressNameParams
  ): Promise<LongRunningOperationResult> {
    const path = this.itemPath(ITEM_PATH, params);
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    const raw = await this.send("DELETE", url, undefined, params.signal);
    const result: LongRunningOperationResult = {
      status: raw.status,
      location: raw.headers.get("Location") ?? undefined,
      retryAfter: raw.headers.get("Retry-After") ?? undefined,
    };
    if (raw.body === undefined) {
      return result;
    }
    return { ...result, body: asPublicIPAddress(raw.body) };
  }

  private itemPath(
    template: string,
    params: { subscriptionId: string; resourceGroupName: string; publicIpAddressName?: string }
  ): string {
    let path = template.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"));
    path = path.replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"));
    if (path.includes("{publicIpAddressName}")) {
      path = path.replace(
        "{publicIpAddressName}",
        segment(params.publicIpAddressName ?? "", "publicIpAddressName")
      );
    }
    return path;
  }

  private async send(
    method: string,
    url: URL,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<RawResponse> {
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
          return { status: response.status, ok: true, body: parsed, headers: response.headers };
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
