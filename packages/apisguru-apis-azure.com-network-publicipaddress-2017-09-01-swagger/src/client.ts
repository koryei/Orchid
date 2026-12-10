/**
 * Zero-dependency TypeScript SDK for the Azure Network public IP addresses API
 * (`apisguru-apis-azure.com-network-publicipaddress-2017-09-01-swagger`).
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
export const DEFAULT_API_VERSION = "2017-09-01";

/** Default service root (the `servers` entry of the OpenAPI document). */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Tags object accepted by the PATCH operation. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** SKU of a public IP address. */
export interface PublicIPAddressSku {
  name?: "Basic" | "Standard";
}

/** DNS settings of a public IP address. */
export interface PublicIPAddressDnsSettings {
  domainNameLabel?: string;
  fqdn?: string;
  reverseFqdn?: string;
}

/** Properties of a public IP address. */
export interface PublicIPAddressPropertiesFormat {
  dnsSettings?: PublicIPAddressDnsSettings;
  idleTimeoutInMinutes?: number;
  ipAddress?: string;
  ipConfiguration?: { id?: string };
  provisioningState?: string;
  publicIPAddressVersion?: "IPv4" | "IPv6";
  publicIPAllocationMethod?: "Static" | "Dynamic";
  resourceGuid?: string;
}

/** Public IP address resource. */
export interface PublicIPAddress {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  etag?: string;
  properties?: PublicIPAddressPropertiesFormat;
  sku?: PublicIPAddressSku;
  zones?: string[];
}

/** Response for the list public IP addresses calls. */
export interface PublicIPAddressListResult {
  nextLink?: string;
  value?: PublicIPAddress[];
}

/** Subscription-scoped parameters. */
export interface SubscriptionParams {
  /** Subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** Client API version, defaults to {@link DEFAULT_API_VERSION}. */
  apiVersion?: string;
  /** Caller abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Resource-group-scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters of the get/delete operations. */
export interface PublicIPAddressNameParams extends ResourceGroupParams {
  /** The name of the public IP address. */
  publicIpAddressName: string;
}

/** Parameters of the GET operation (`$expand` is optional). */
export interface PublicIPAddressGetParams extends PublicIPAddressNameParams {
  /** Expands referenced resources. */
  $expand?: string;
}

/** Parameters of the PUT operation. */
export interface PublicIPAddressCreateOrUpdateParams extends PublicIPAddressNameParams {
  /** Parameters supplied to the create or update public IP address operation. */
  body: PublicIPAddress;
}

/** Parameters of the PATCH operation. */
export interface PublicIPAddressUpdateTagsParams extends PublicIPAddressNameParams {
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

const SUBSCRIPTION_ROOT = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP_ROOT = `${SUBSCRIPTION_ROOT}/resourceGroups/{resourceGroupName}`;
const IP_ROOT = `${RESOURCE_GROUP_ROOT}/providers/Microsoft.Network/publicIPAddresses`;
const IP_PATH = `${IP_ROOT}/{publicIpAddressName}`;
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

function isIpAddress(value: unknown): value is PublicIPAddress {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIpAddressList(value: unknown): value is PublicIPAddressListResult {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const record = value as Record<string, unknown>;
  if (record.value !== undefined && !Array.isArray(record.value)) {
    return false;
  }
  return record.nextLink === undefined || typeof record.nextLink === "string";
}

/**
 * Typed client for the Azure Network public IP addresses API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.publicIPAddressesList({ subscriptionId, resourceGroupName: "rg1" });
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

  /** `GET` all public IP addresses in a subscription. */
  async publicIPAddressesListAll(params: SubscriptionParams): Promise<PublicIPAddressListResult> {
    const path = `${SUBSCRIPTION_ROOT}/providers/Microsoft.Network/publicIPAddresses`.replace(
      "{subscriptionId}",
      segment(params.subscriptionId, "subscriptionId")
    );
    const body = await this.request(
      "GET",
      this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION }),
      undefined,
      params.signal
    );
    return isIpAddressList(body) ? body : {};
  }

  /** `GET` all public IP addresses in a resource group. */
  async publicIPAddressesList(params: ResourceGroupParams): Promise<PublicIPAddressListResult> {
    const path = IP_ROOT.replace(
      "{subscriptionId}",
      segment(params.subscriptionId, "subscriptionId")
    ).replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"));
    const body = await this.request(
      "GET",
      this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION }),
      undefined,
      params.signal
    );
    return isIpAddressList(body) ? body : {};
  }

  /** `DELETE` the specified public IP address. */
  async publicIPAddressesDelete(params: PublicIPAddressNameParams): Promise<void> {
    const url = this.buildUrl(this.ipPath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    await this.request("DELETE", url, undefined, params.signal);
  }

  /** `GET` the specified public IP address in a resource group. */
  async publicIPAddressesGet(params: PublicIPAddressGetParams): Promise<PublicIPAddress> {
    const url = this.buildUrl(this.ipPath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
      $expand: params.$expand,
    });
    const body = await this.request("GET", url, undefined, params.signal);
    return isIpAddress(body) ? body : {};
  }

  /** `PATCH` tags of the specified public IP address. */
  async publicIPAddressesUpdateTags(params: PublicIPAddressUpdateTagsParams): Promise<PublicIPAddress> {
    const url = this.buildUrl(this.ipPath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    const body = await this.request("PATCH", url, params.body, params.signal);
    return isIpAddress(body) ? body : {};
  }

  /** `PUT` creates or updates a static or dynamic public IP address. */
  async publicIPAddressesCreateOrUpdate(
    params: PublicIPAddressCreateOrUpdateParams
  ): Promise<PublicIPAddress> {
    const url = this.buildUrl(this.ipPath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    const body = await this.request("PUT", url, params.body, params.signal);
    return isIpAddress(body) ? body : {};
  }

  private ipPath(params: PublicIPAddressNameParams): string {
    return IP_PATH.replace(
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
