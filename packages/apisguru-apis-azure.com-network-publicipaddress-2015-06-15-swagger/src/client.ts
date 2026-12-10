/**
 * Zero-dependency TypeScript SDK for the Azure Network management public IP
 * addresses API (`apisguru-apis-azure.com-network-publicipaddress-2015-06-15-swagger`).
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
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
    operationId: "PublicIPAddresses_CreateOrUpdate",
  },
];

/** Default API version sent as the `api-version` query parameter. */
export const DEFAULT_API_VERSION = "2015-06-15";

/** Server root declared by the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The public IP allocation method. */
export type IPAllocationMethod = "Static" | "Dynamic";

/** Contains FQDN of the DNS record associated with the public IP address. */
export interface PublicIPAddressDnsSettings {
  /** The domain name label. */
  domainNameLabel?: string;
  /** The FQDN of the A DNS record associated with the public IP. */
  fqdn?: string;
  /** The reverse FQDN. */
  reverseFqdn?: string;
}

/** Public IP address properties. */
export interface PublicIPAddressPropertiesFormat {
  /** Contains FQDN of the DNS record associated with the public IP address. */
  dnsSettings?: PublicIPAddressDnsSettings;
  /** The idle timeout of the public IP address. */
  idleTimeoutInMinutes?: number;
  /** The IP address. */
  ipAddress?: string;
  /** The IP configuration referencing this public IP address. */
  ipConfiguration?: Record<string, unknown>;
  /** The provisioning state of the PublicIP resource. */
  provisioningState?: string;
  /** The public IP allocation method. */
  publicIPAllocationMethod?: IPAllocationMethod;
  /** The resource GUID property of the public IP resource. */
  resourceGuid?: string;
}

/** Public IP address resource. */
export interface PublicIPAddress {
  /** A unique read-only string that changes whenever the resource is updated. */
  etag?: string;
  /** Resource Identifier. */
  id?: string;
  /** Resource location. */
  location?: string;
  /** Resource name. */
  name?: string;
  /** Public IP address properties. */
  properties?: PublicIPAddressPropertiesFormat;
  /** Resource tags. */
  tags?: Record<string, string>;
  /** Resource type. */
  type?: string;
}

/** Response for ListPublicIpAddresses API service call. */
export interface PublicIPAddressListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  /** A list of public IP addresses that exists in a resource group. */
  value?: PublicIPAddress[];
}

/** Parameters shared by the subscription-wide list operation. */
export interface ListAllParams {
  /** The subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** Client API version, defaults to {@link DEFAULT_API_VERSION}. */
  apiVersion?: string;
  /** Caller abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Parameters shared by the resource-group list operation. */
export interface ListParams extends ListAllParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters shared by the single-address operations. */
export interface AddressParams extends ListParams {
  /** The name of the public IP address. */
  publicIpAddressName: string;
}

/** Parameters accepted by the get operation. */
export interface GetParams extends AddressParams {
  /** Expands referenced resources. */
  $expand?: string;
}

/** Body of the create-or-update operation. */
export interface CreateOrUpdateParams extends AddressParams {
  /** Parameters supplied to the create or update public IP address operation. */
  body: PublicIPAddress;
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

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const ADDRESS_PATH = `${GROUP_PATH}/{publicIpAddressName}`;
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

function isListResult(value: unknown): value is PublicIPAddressListResult {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const record = value as Record<string, unknown>;
  if (record.value !== undefined && !Array.isArray(record.value)) {
    return false;
  }
  return record.nextLink === undefined || typeof record.nextLink === "string";
}

function isAddress(value: unknown): value is PublicIPAddress {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Typed client for the Azure Network management public IP addresses API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.publicIPAddressesList({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
 *   resourceGroupName: "rg-web",
 * });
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

  /** `GET` publicIPAddresses in a subscription (PublicIPAddresses_ListAll). */
  async publicIPAddressesListAll(params: ListAllParams): Promise<PublicIPAddressListResult> {
    const path = SUBSCRIPTION_PATH.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"));
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    const body = await this.request("GET", url, undefined, params.signal);
    return isListResult(body) ? body : {};
  }

  /** `GET` publicIPAddresses in a resource group (PublicIPAddresses_List). */
  async publicIPAddressesList(params: ListParams): Promise<PublicIPAddressListResult> {
    const path = GROUP_PATH.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId")).replace(
      "{resourceGroupName}",
      segment(params.resourceGroupName, "resourceGroupName")
    );
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    const body = await this.request("GET", url, undefined, params.signal);
    return isListResult(body) ? body : {};
  }

  /** `DELETE` one public IP address (PublicIPAddresses_Delete). */
  async publicIPAddressesDelete(params: AddressParams): Promise<void> {
    const url = this.buildUrl(this.addressPath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    await this.request("DELETE", url, undefined, params.signal);
  }

  /** `GET` one public IP address (PublicIPAddresses_Get). */
  async publicIPAddressesGet(params: GetParams): Promise<PublicIPAddress> {
    const url = this.buildUrl(this.addressPath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
      $expand: params.$expand,
    });
    const body = await this.request("GET", url, undefined, params.signal);
    return isAddress(body) ? body : {};
  }

  /** `PUT` (create or update) one public IP address (PublicIPAddresses_CreateOrUpdate). */
  async publicIPAddressesCreateOrUpdate(params: CreateOrUpdateParams): Promise<PublicIPAddress> {
    const url = this.buildUrl(this.addressPath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    const body = await this.request("PUT", url, params.body, params.signal);
    return isAddress(body) ? body : {};
  }

  private addressPath(params: AddressParams): string {
    return ADDRESS_PATH.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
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
