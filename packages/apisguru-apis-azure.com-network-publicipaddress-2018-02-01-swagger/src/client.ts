/**
 * Zero-dependency TypeScript SDK for the Azure Network public IP addresses API
 * (`apisguru-apis-azure.com-network-publicipaddress-2018-02-01-swagger`).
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
export const DEFAULT_API_VERSION = "2018-02-01";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The public IP address version. */
export type IpVersion = "IPv4" | "IPv6";

/** The public IP allocation method. */
export type IpAllocationMethod = "Static" | "Dynamic";

/** SKU name of a public IP address. */
export type PublicIpAddressSkuName = "Basic" | "Standard";

/** FQDN of the DNS record associated with the public IP address. */
export interface PublicIpAddressDnsSettings {
  domainNameLabel?: string;
  fqdn?: string;
  reverseFqdn?: string;
}

/** Contains the IpTag associated with the public IP address. */
export interface IpTag {
  ipTagType?: string;
  tag?: string;
}

/** SKU of a public IP address. */
export interface PublicIpAddressSku {
  name?: PublicIpAddressSkuName;
}

/** Public IP address properties. */
export interface PublicIpAddressPropertiesFormat {
  dnsSettings?: PublicIpAddressDnsSettings;
  idleTimeoutInMinutes?: number;
  ipAddress?: string;
  ipConfiguration?: { id?: string };
  ipTags?: IpTag[];
  provisioningState?: string;
  publicIPAddressVersion?: IpVersion;
  publicIPAllocationMethod?: IpAllocationMethod;
  resourceGuid?: string;
}

/** Public IP address resource. */
export interface PublicIpAddress {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  etag?: string;
  properties?: PublicIpAddressPropertiesFormat;
  sku?: PublicIpAddressSku;
  zones?: string[];
}

/** Response for the list public IP addresses API calls. */
export interface PublicIpAddressListResult {
  nextLink?: string;
  value?: PublicIpAddress[];
}

/** Tags object accepted by the PATCH operation. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Status of an Azure long-running operation response. */
export interface LongRunningOperationStatus {
  /** HTTP status code returned by the service (200, 202 or 204). */
  status: number;
  /** Suggested poll delay parsed from `Retry-After`, in milliseconds. */
  retryAfterMs?: number;
  /** URL polled to track the asynchronous operation. */
  azureAsyncOperation?: string;
  /** Parsed response body when the service returned one. */
  body?: unknown;
}

/** Parameters shared by every operation of this API. */
export interface SubscriptionParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** Client API version, defaults to {@link DEFAULT_API_VERSION}. */
  apiVersion?: string;
  /** Caller abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Parameters of the resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters of the operations targeting a single public IP address. */
export interface PublicIpAddressParams extends ResourceGroupParams {
  /** The name of the public IP address. */
  publicIpAddressName: string;
}

/** Parameters accepted by {@link OrchidClient.publicIPAddressesGet}. */
export interface PublicIPAddressesGetParams extends PublicIpAddressParams {
  /** Expands referenced resources. */
  $expand?: string;
}

/** Parameters accepted by {@link OrchidClient.publicIPAddressesUpdateTags}. */
export interface PublicIPAddressesUpdateTagsParams extends PublicIpAddressParams {
  /** Parameters supplied to update public IP address tags. */
  parameters: TagsObject;
}

/** Parameters accepted by {@link OrchidClient.publicIPAddressesCreateOrUpdate}. */
export interface PublicIPAddressesCreateOrUpdateParams extends PublicIpAddressParams {
  /** Parameters supplied to the create or update public IP address operation. */
  parameters: PublicIpAddress;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const LIST_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const ITEM_PATH = `${LIST_PATH}/{publicIpAddressName}`;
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
    return JSON.parse(text) as unknown;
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

function asListResult(value: unknown): PublicIpAddressListResult {
  return isRecord(value) ? (value as PublicIpAddressListResult) : {};
}

function asResource(value: unknown): PublicIpAddress {
  return isRecord(value) ? (value as PublicIpAddress) : {};
}

function fillPath(template: string, values: Record<string, string>): string {
  let path = template;
  for (const [key, value] of Object.entries(values)) {
    path = path.replace(`{${key}}`, value);
  }
  return path;
}

interface RawResponse {
  status: number;
  headers: Headers;
  body: unknown;
}

/**
 * Typed client for the Azure Network public IP addresses API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.publicIPAddressesList({ subscriptionId: "subid", resourceGroupName: "rg1" });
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

  /** `GET` publicIPAddresses (subscription scope) — list all public IP addresses. */
  async publicIPAddressesListAll(params: SubscriptionParams): Promise<PublicIpAddressListResult> {
    const path = fillPath(LIST_ALL_PATH, {
      subscriptionId: segment(params.subscriptionId, "subscriptionId"),
    });
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    return asListResult((await this.request("GET", url, undefined, params.signal)).body);
  }

  /** `GET` publicIPAddresses (resource group scope) — list public IP addresses. */
  async publicIPAddressesList(params: ResourceGroupParams): Promise<PublicIpAddressListResult> {
    const url = this.buildUrl(this.collectionPath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    return asListResult((await this.request("GET", url, undefined, params.signal)).body);
  }

  /** `GET` publicIPAddresses/{publicIpAddressName} — get one public IP address. */
  async publicIPAddressesGet(params: PublicIPAddressesGetParams): Promise<PublicIpAddress> {
    const url = this.buildUrl(this.itemPath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
      $expand: params.$expand,
    });
    return asResource((await this.request("GET", url, undefined, params.signal)).body);
  }

  /** `PUT` publicIPAddresses/{publicIpAddressName} — create or update. */
  async publicIPAddressesCreateOrUpdate(
    params: PublicIPAddressesCreateOrUpdateParams
  ): Promise<PublicIpAddress> {
    const url = this.buildUrl(this.itemPath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    const response = await this.request("PUT", url, params.parameters, params.signal);
    return asResource(response.body);
  }

  /** `PATCH` publicIPAddresses/{publicIpAddressName} — update tags. */
  async publicIPAddressesUpdateTags(
    params: PublicIPAddressesUpdateTagsParams
  ): Promise<PublicIpAddress> {
    const url = this.buildUrl(this.itemPath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    const response = await this.request("PATCH", url, params.parameters, params.signal);
    return asResource(response.body);
  }

  /** `DELETE` publicIPAddresses/{publicIpAddressName} — delete a public IP address. */
  async publicIPAddressesDelete(params: PublicIpAddressParams): Promise<LongRunningOperationStatus> {
    const url = this.buildUrl(this.itemPath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    const response = await this.request("DELETE", url, undefined, params.signal);
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    const status: LongRunningOperationStatus = { status: response.status };
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      status.retryAfterMs = retryAfter * 1000;
    }
    const pollUrl = response.headers.get("Azure-AsyncOperation") ?? response.headers.get("Location");
    if (pollUrl !== null) {
      status.azureAsyncOperation = pollUrl;
    }
    if (response.body !== undefined) {
      status.body = response.body;
    }
    return status;
  }

  private collectionPath(params: ResourceGroupParams): string {
    return fillPath(LIST_PATH, {
      subscriptionId: segment(params.subscriptionId, "subscriptionId"),
      resourceGroupName: segment(params.resourceGroupName, "resourceGroupName"),
    });
  }

  private itemPath(params: PublicIpAddressParams): string {
    return fillPath(ITEM_PATH, {
      subscriptionId: segment(params.subscriptionId, "subscriptionId"),
      resourceGroupName: segment(params.resourceGroupName, "resourceGroupName"),
      publicIpAddressName: segment(params.publicIpAddressName, "publicIpAddressName"),
    });
  }

  private async request(
    method: string,
    url: URL,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<RawResponse> {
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
          return { status: response.status, headers: response.headers, body: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response.headers, attempt));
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
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(headers: Headers, attempt: number): number {
    const retryAfter = Number(headers.get("Retry-After") ?? "0");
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
