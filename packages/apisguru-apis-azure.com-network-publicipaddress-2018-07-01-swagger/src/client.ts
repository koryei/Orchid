/**
 * Zero-dependency TypeScript SDK for the Azure Network public IP addresses API
 * (`apisguru-apis-azure.com-network-publicipaddress-2018-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const ADDRESS_PATH = `${RESOURCE_GROUP_PATH}/{publicIpAddressName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_PATH, operationId: "PublicIPAddresses_ListAll" },
  { method: "GET", path: RESOURCE_GROUP_PATH, operationId: "PublicIPAddresses_List" },
  { method: "DELETE", path: ADDRESS_PATH, operationId: "PublicIPAddresses_Delete" },
  { method: "GET", path: ADDRESS_PATH, operationId: "PublicIPAddresses_Get" },
  { method: "PATCH", path: ADDRESS_PATH, operationId: "PublicIPAddresses_UpdateTags" },
  { method: "PUT", path: ADDRESS_PATH, operationId: "PublicIPAddresses_CreateOrUpdate" },
];

/** Default API version sent as the `api-version` query parameter. */
export const DEFAULT_API_VERSION = "2018-07-01";

/** Default API host from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another subresource. */
export interface SubResource {
  /** Resource ID. */
  id?: string;
}

/** Contains the IpTag associated with the object. */
export interface IpTag {
  /** Gets or sets the ipTag type, for example FirstPartyUsage. */
  ipTagType?: string;
  /** Gets or sets value of the IpTag, for example SQL or Storage. */
  tag?: string;
}

/** Contains FQDN of the DNS record associated with the public IP address. */
export interface PublicIPAddressDnsSettings {
  /** The domain name label concatenated with the regionalized DNS zone. */
  domainNameLabel?: string;
  /** The fully qualified domain name of the A DNS record. */
  fqdn?: string;
  /** The reverse FQDN creating a PTR DNS record. */
  reverseFqdn?: string;
}

/** SKU of a public IP address. */
export interface PublicIPAddressSku {
  /** Name of a public IP address SKU. */
  name?: "Basic" | "Standard";
}

/** Public IP address properties. */
export interface PublicIPAddressPropertiesFormat {
  /** Contains FQDN of the DNS record associated with the public IP address. */
  dnsSettings?: PublicIPAddressDnsSettings;
  /** The idle timeout of the public IP address. */
  idleTimeoutInMinutes?: number;
  /** The IP address associated with the public IP address resource. */
  ipAddress?: string;
  /** The IP configuration using this public IP address. */
  ipConfiguration?: SubResource;
  /** The list of tags associated with the public IP address. */
  ipTags?: IpTag[];
  /** The provisioning state of the PublicIP resource. */
  provisioningState?: string;
  /** The public IP address version: `IPv4` or `IPv6`. */
  publicIPAddressVersion?: "IPv4" | "IPv6";
  /** The public IP allocation method: `Static` or `Dynamic`. */
  publicIPAllocationMethod?: "Static" | "Dynamic";
  /** Reference to the public IP prefix. */
  publicIPPrefix?: SubResource;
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
  /** Availability zones denoting where the IP comes from. */
  zones?: string[];
}

/** Response for the ListPublicIpAddresses API call. */
export interface PublicIPAddressListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  /** A list of public IP addresses. */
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
  /** Delay between long-running-operation polls in milliseconds (default 25). */
  pollIntervalMs?: number;
  /** Maximum long-running-operation polls (default 10). */
  maxPollAttempts?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Common parameters of every operation. */
export interface OperationParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** Client API version, defaults to {@link DEFAULT_API_VERSION}. */
  apiVersion?: string;
  /** Caller abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Parameters of resource-group scoped operations. */
export interface ResourceGroupParams extends OperationParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters of operations addressing one public IP address. */
export interface PublicIPAddressParams extends ResourceGroupParams {
  /** The name of the public IP address. */
  publicIpAddressName: string;
}

/** Parameters of {@link OrchidClient.get}. */
export interface GetPublicIPAddressParams extends PublicIPAddressParams {
  /** Expands referenced resources. */
  $expand?: string;
}

/** Parameters of {@link OrchidClient.createOrUpdate}. */
export interface CreateOrUpdateParams extends PublicIPAddressParams {
  /** Parameters supplied to the create or update operation. */
  body: PublicIPAddress;
}

/** Parameters of {@link OrchidClient.updateTags}. */
export interface UpdateTagsParams extends PublicIPAddressParams {
  /** Parameters supplied to update public IP address tags. */
  body: TagsObject;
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
  readonly headers: Headers;
  readonly body: unknown;
}

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPublicIPAddress(value: unknown): value is PublicIPAddress {
  return isRecord(value);
}

function isPublicIPAddressList(value: unknown): value is PublicIPAddressListResult {
  if (!isRecord(value)) {
    return false;
  }
  if (value.value !== undefined && !Array.isArray(value.value)) {
    return false;
  }
  return value.nextLink === undefined || typeof value.nextLink === "string";
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, name: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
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
 * const page = await client.list({ subscriptionId: "subid", resourceGroupName: "rg1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly pollIntervalMs: number;
  private readonly maxPollAttempts: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.pollIntervalMs = options.pollIntervalMs ?? 25;
    this.maxPollAttempts = options.maxPollAttempts ?? 10;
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
  async listAll(params: OperationParams): Promise<PublicIPAddressListResult> {
    const path = SUBSCRIPTION_PATH.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"));
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    const response = await this.execute("GET", url, undefined, params.signal);
    return this.asListResult(response);
  }

  /** `GET` publicIPAddresses — gets all public IP addresses in a resource group. */
  async list(params: ResourceGroupParams): Promise<PublicIPAddressListResult> {
    const path = this.addressCollectionPath(params);
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    const response = await this.execute("GET", url, undefined, params.signal);
    return this.asListResult(response);
  }

  /** `GET` publicIPAddresses/{name} — gets the specified public IP address. */
  async get(params: GetPublicIPAddressParams): Promise<PublicIPAddress> {
    const path = this.addressPath(params);
    const url = this.buildUrl(path, {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
      $expand: params.$expand,
    });
    const response = await this.execute("GET", url, undefined, params.signal);
    return this.asAddress(response);
  }

  /** `PUT` publicIPAddresses/{name} — creates or updates a public IP address. */
  async createOrUpdate(params: CreateOrUpdateParams): Promise<PublicIPAddress> {
    const path = this.addressPath(params);
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    const response = await this.execute("PUT", url, params.body, params.signal);
    return this.asAddress(response);
  }

  /** `PATCH` publicIPAddresses/{name} — updates public IP address tags. */
  async updateTags(params: UpdateTagsParams): Promise<PublicIPAddress> {
    const path = this.addressPath(params);
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    const response = await this.execute("PATCH", url, params.body, params.signal);
    return this.asAddress(response);
  }

  /** `DELETE` publicIPAddresses/{name} — deletes the specified public IP address. */
  async delete(params: PublicIPAddressParams): Promise<void> {
    const path = this.addressPath(params);
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    const response = await this.execute("DELETE", url, undefined, params.signal);
    if (response.status >= 400) {
      throw new ApiError(`HTTP ${response.status} for DELETE ${url.pathname}`, response.status, response.body);
    }
  }

  private addressCollectionPath(params: ResourceGroupParams): string {
    return RESOURCE_GROUP_PATH.replace(
      "{subscriptionId}",
      segment(params.subscriptionId, "subscriptionId")
    ).replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"));
  }

  private addressPath(params: PublicIPAddressParams): string {
    return `${this.addressCollectionPath(params)}/${segment(params.publicIpAddressName, "publicIpAddressName")}`;
  }

  private asListResult(response: RawResponse): PublicIPAddressListResult {
    if (isPublicIPAddressList(response.body)) {
      return response.body;
    }
    if (response.body === undefined) {
      return {};
    }
    throw new ApiError("Unexpected public IP address list payload", response.status, response.body);
  }

  private asAddress(response: RawResponse): PublicIPAddress {
    if (isPublicIPAddress(response.body)) {
      return response.body;
    }
    if (response.body === undefined) {
      return {};
    }
    throw new ApiError("Unexpected public IP address payload", response.status, response.body);
  }

  private async execute(
    method: string,
    url: URL,
    payload: unknown,
    signal: AbortSignal | undefined
  ): Promise<RawResponse> {
    const first = await this.send(method, url, payload, signal);
    if (first.status !== 202) {
      return first;
    }
    const location = first.headers.get("azure-asyncoperation") ?? first.headers.get("location");
    if (location === null) {
      return first;
    }
    let target: URL;
    try {
      target = new URL(location, this.baseUrl);
    } catch {
      return first;
    }
    if (target.origin !== new URL(this.baseUrl).origin) {
      return first;
    }
    let current = first;
    for (let poll = 0; poll < this.maxPollAttempts && current.status === 202; poll += 1) {
      const retryAfter = Number(current.headers.get("retry-after") ?? "0");
      const delay = Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 2_000)
        : this.pollIntervalMs;
      await sleep(delay);
      current = await this.send("GET", target, undefined, signal);
    }
    return current;
  }

  private async send(
    method: string,
    url: URL,
    payload: unknown,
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
        let body: string | undefined;
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(payload);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok || response.status === 202) {
          return { status: response.status, headers: response.headers, body: parsed };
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
