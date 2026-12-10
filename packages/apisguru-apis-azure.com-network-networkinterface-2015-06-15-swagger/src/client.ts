/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-networkinterface-2015-06-15-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces",
    operationId: "NetworkInterfaces_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces",
    operationId: "NetworkInterfaces_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
    operationId: "NetworkInterfaces_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
    operationId: "NetworkInterfaces_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
    operationId: "NetworkInterfaces_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** An Azure resource-manager sub resource reference. */
export interface SubResource {
  readonly id?: string;
}

/** DNS settings of a network interface. */
export interface NetworkInterfaceDnsSettings {
  readonly appliedDnsServers?: readonly string[];
  readonly dnsServers?: readonly string[];
  readonly internalDnsNameLabel?: string;
  readonly internalFqdn?: string;
}

/** Properties of one IP configuration attached to a network interface. */
export interface NetworkInterfaceIPConfigurationPropertiesFormat {
  readonly privateIPAddress?: string;
  readonly privateIPAllocationMethod?: string;
  readonly provisioningState?: string;
  readonly primary?: boolean;
  readonly subnet?: SubResource;
  readonly publicIPAddress?: SubResource;
  readonly loadBalancerBackendAddressPools?: readonly SubResource[];
  readonly loadBalancerInboundNatRules?: readonly SubResource[];
}

/** An IP configuration of a network interface. */
export interface NetworkInterfaceIPConfiguration extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: NetworkInterfaceIPConfigurationPropertiesFormat;
}

/** Network interface properties. */
export interface NetworkInterfacePropertiesFormat {
  readonly dnsSettings?: NetworkInterfaceDnsSettings;
  readonly enableIPForwarding?: boolean;
  readonly ipConfigurations?: readonly NetworkInterfaceIPConfiguration[];
  readonly macAddress?: string;
  readonly networkSecurityGroup?: SubResource;
  readonly primary?: boolean;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly virtualMachine?: SubResource;
}

/** A network interface in a resource group. */
export interface NetworkInterface {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: NetworkInterfacePropertiesFormat;
}

/** Response for the ListNetworkInterface API service call. */
export interface NetworkInterfaceListResult {
  readonly value?: readonly NetworkInterface[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

/** Parameters shared by every operation (the OpenAPI `api-version` query). */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Parameters of `GET .../{networkInterfaceName}`. */
export interface GetParams extends ApiVersionParams {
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
const DEFAULT_API_VERSION = "2015-06-15";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const LIST_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces";
const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces";
const ITEM_PATH = `${LIST_PATH}/{networkInterfaceName}`;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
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
 * Typed client for the Azure Network Management API.
 *
 * @example
 * const client = new OrchidClient();
 * const all = await client.listAll("00000000-0000-0000-0000-000000000000");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces`. */
  async listAll(
    subscriptionId: string,
    params: ApiVersionParams = {},
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    return this.request<NetworkInterfaceListResult>(
      "GET",
      LIST_ALL_PATH,
      { subscriptionId },
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces`. */
  async list(
    subscriptionId: string,
    resourceGroupName: string,
    params: ApiVersionParams = {},
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    return this.request<NetworkInterfaceListResult>(
      "GET",
      LIST_PATH,
      { subscriptionId, resourceGroupName },
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `GET .../{networkInterfaceName}`. */
  async get(
    subscriptionId: string,
    resourceGroupName: string,
    networkInterfaceName: string,
    params: GetParams = {},
    options: RequestOptions = {}
  ): Promise<NetworkInterface> {
    return this.request<NetworkInterface>(
      "GET",
      ITEM_PATH,
      { subscriptionId, resourceGroupName, networkInterfaceName },
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../{networkInterfaceName}`. */
  async createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    networkInterfaceName: string,
    body: NetworkInterface,
    params: ApiVersionParams = {},
    options: RequestOptions = {}
  ): Promise<NetworkInterface> {
    return this.request<NetworkInterface>(
      "PUT",
      ITEM_PATH,
      { subscriptionId, resourceGroupName, networkInterfaceName },
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      body,
      options
    );
  }

  /** `DELETE .../{networkInterfaceName}`. */
  async delete(
    subscriptionId: string,
    resourceGroupName: string,
    networkInterfaceName: string,
    params: ApiVersionParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>(
      "DELETE",
      ITEM_PATH,
      { subscriptionId, resourceGroupName, networkInterfaceName },
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Readonly<Record<string, string>>,
    query: Readonly<Record<string, QueryValue>>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(fillPath(pathTemplate, pathParams), query);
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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
