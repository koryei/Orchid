/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network Tap API
 * (`apisguru-apis-azure.com-network-virtualnetworktap-2019-08-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps",
    operationId: "VirtualNetworkTaps_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps",
    operationId: "VirtualNetworkTaps_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
    operationId: "VirtualNetworkTaps_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
    operationId: "VirtualNetworkTaps_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
    operationId: "VirtualNetworkTaps_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
    operationId: "VirtualNetworkTaps_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The provisioning state of a Virtual Network Tap. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** A reference to another Azure resource by id. */
export interface ResourceReference {
  readonly id?: string;
}

/** One network interface tap configuration attached to a tap. */
export interface NetworkInterfaceTapConfiguration {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Properties of a Virtual Network Tap. */
export interface VirtualNetworkTapPropertiesFormat {
  readonly destinationLoadBalancerFrontEndIPConfiguration?: ResourceReference;
  readonly destinationNetworkInterfaceIPConfiguration?: ResourceReference;
  readonly destinationPort?: number;
  readonly networkInterfaceTapConfigurations?: readonly NetworkInterfaceTapConfiguration[];
  readonly provisioningState?: ProvisioningState;
  readonly resourceGuid?: string;
}

/** Common Azure resource attributes. */
export interface AzureResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Virtual Network Tap resource. */
export interface VirtualNetworkTap extends AzureResource {
  readonly etag?: string;
  readonly properties?: VirtualNetworkTapPropertiesFormat;
}

/** Response for the ListVirtualNetworkTap API service call. */
export interface VirtualNetworkTapListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkTap[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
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

/** Options accepted by the subscription-wide listing. */
export interface ListAllParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group listing. */
export interface ListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the per-tap operations. */
export interface TapParams {
  subscriptionId: string;
  resourceGroupName: string;
  tapName: string;
  apiVersion?: string;
}

/** Options accepted by `VirtualNetworkTaps_UpdateTags`. */
export interface UpdateTagsParams extends TapParams {
  body: TagsObject;
}

/** Options accepted by `VirtualNetworkTaps_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends TapParams {
  body: VirtualNetworkTap;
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
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ABSOLUTE_PATH = /^\/[a-z][a-z0-9+.-]*:/i;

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
 * Typed client for the Azure Virtual Network Tap API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const taps = await client.virtualNetworkTapsListAll({ subscriptionId: "sub" });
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
    if (!path.startsWith("/") || path.startsWith("//") || ABSOLUTE_PATH.test(path)) {
      throw new Error(`Path must be root-relative (SSRF blocked): ${path}`);
    }
    const url = new URL(`${base}${path}`);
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

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps`
   * — gets all the VirtualNetworkTaps in a subscription.
   */
  async virtualNetworkTapsListAll(
    params: ListAllParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkTapListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Network/virtualNetworkTaps";
    return this.request<VirtualNetworkTapListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps`
   * — gets all the VirtualNetworkTaps in a resource group.
   */
  async virtualNetworkTapsListByResourceGroup(
    params: ListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkTapListResult> {
    return this.request<VirtualNetworkTapListResult>(
      "GET",
      this.collectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkTaps/{tapName}` — gets information about the specified tap. */
  async virtualNetworkTapsGet(
    params: TapParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkTap> {
    return this.request<VirtualNetworkTap>(
      "GET",
      this.tapPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../virtualNetworkTaps/{tapName}` — creates or updates a Virtual Network Tap. */
  async virtualNetworkTapsCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkTap> {
    return this.request<VirtualNetworkTap>(
      "PUT",
      this.tapPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../virtualNetworkTaps/{tapName}` — updates the tags of a Virtual Network Tap. */
  async virtualNetworkTapsUpdateTags(
    params: UpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkTap> {
    return this.request<VirtualNetworkTap>(
      "PATCH",
      this.tapPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../virtualNetworkTaps/{tapName}` — deletes the specified tap. */
  async virtualNetworkTapsDelete(params: TapParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.tapPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private collectionPath(params: ListByResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/virtualNetworkTaps"
    );
  }

  private tapPath(params: TapParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.tapName, "tapName")}`;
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
